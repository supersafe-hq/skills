#!/usr/bin/env python3
"""Serve a read-only Usage Band MCP App over stdio."""

import argparse
import json
import os
import secrets
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from uuid import UUID

from usage import quota_pace, read_usage, thread_rollout


URI = "ui://usage-band/panel-v2.html"
LEGACY_URI = "ui://usage-band/panel.html"
MIME_TYPE = "text/html;profile=mcp-app"
HTML = Path(__file__).with_name("panel.html")
PROTOCOLS = {"2025-03-26", "2025-06-18", "2025-11-25"}
THREAD_ID = {"type": "string", "format": "uuid", "description": "Chat ID from Codex /status."}
TOOLS = [
    {
        "name": "open_usage_band",
        "title": "Usage Band",
        "description": "Open the Usage Band panel. When known, pass the active Codex chat ID.",
        "inputSchema": {"type": "object", "properties": {"thread_id": THREAD_ID}},
        "annotations": {"readOnlyHint": True},
        "_meta": {
            "ui": {"resourceUri": URI},
            "openai/ui": {"entrypoints": [{"type": "thread"}]},
        },
    },
    {
        "name": "read_usage_band",
        "description": "Refresh the selected chat's recorded usage in the Usage Band panel.",
        "inputSchema": {
            "type": "object",
            "properties": {"thread_id": THREAD_ID},
            "required": ["thread_id"],
        },
        "annotations": {"readOnlyHint": True},
        "_meta": {"ui": {"resourceUri": URI, "visibility": ["app"]}},
    },
]

# Standard-speed rates per million input, cached input, and output tokens.
# https://learn.chatgpt.com/docs/pricing#token-rates
STANDARD_CREDIT_RATES = {
    "gpt-6.2-sol": ("6.2 Sol", (50, 2.5, 250)),
    "gpt-6.2-astra": ("6.2 Astra", (200, 10, 1000)),
    "gpt-6.1-terra": ("6.1 Terra", (25, 1.25, 125)),
    "gpt-6-luna": ("6 Luna", (2.5, 0.25, 12.5)),
    "gpt-6.1-sol": ("6.1 Sol", (50, 2.5, 250)),
    "gpt-6-sol": ("6 Sol", (50, 5, 250)),
    "gpt-6-astra": ("6 Astra", (250, 25, 1250)),
}
# Standard API short-context rates in USD per million tokens, in the same order.
# https://developers.openai.com/api/docs/pricing#standard
STANDARD_API_RATES = {
    "gpt-6.2-sol": (2, 0.10, 10),
    "gpt-6.2-astra": (8, 0.40, 40),
    "gpt-6.1-terra": (1, 0.05, 5),
    "gpt-6-luna": (0.10, 0.01, 0.50),
    "gpt-6.1-sol": (2, 0.10, 10),
    "gpt-6-sol": (2, 0.20, 10),
    "gpt-6-astra": (10, 1, 50),
}
LONG_CONTEXT_INPUT = 272_000
COMPARISON_MODELS = ("gpt-6.2-sol", "gpt-6.2-astra", "gpt-6.1-terra", "gpt-6-luna")


def replay_cost(rates, input_tokens, cached, output):
    full_rate, cached_rate, output_rate = rates
    cold = (input_tokens * full_rate + output * output_rate) / 1_000_000
    observed = None if cached is None else cold - cached * (full_rate - cached_rate) / 1_000_000
    return {"cold": cold, "observed": observed}


def cold_break_even_input(usd_cost, input_rate, output_rate, output):
    """Largest cold input budget at the same API token cost and output size."""
    budget = usd_cost * 1_000_000
    short = (budget - output * output_rate) / input_rate
    long = (budget - output * output_rate * 1.5) / (input_rate * 2)
    return int(max(0, min(short, LONG_CONTEXT_INPUT), long))


def cost_estimates(last, measured_model):
    input_tokens = last.get("input_tokens")
    output = last.get("output_tokens")
    cached = last.get("cached_input_tokens")
    if not all(isinstance(value, int) and value >= 0 for value in (input_tokens, output)):
        return []
    model_ids = COMPARISON_MODELS
    if measured_model in STANDARD_CREDIT_RATES and measured_model not in model_ids:
        model_ids = (measured_model, *model_ids)

    estimates = []
    for model in model_ids:
        label, rates = STANDARD_CREDIT_RATES[model]
        same_model = model == measured_model
        observed_cache = cached if same_model and isinstance(cached, int) and 0 <= cached <= input_tokens else None
        usd_input, usd_cached, usd_output = STANDARD_API_RATES[model]
        base_input, base_output = usd_input, usd_output
        if input_tokens > LONG_CONTEXT_INPUT:
            usd_input *= 2
            usd_cached *= 2
            usd_output *= 1.5
        dollars = replay_cost((usd_input, usd_cached, usd_output), input_tokens, observed_cache, output)
        estimates.append({
            "model": label,
            "recorded_model": same_model,
            "credits": replay_cost(rates, input_tokens, observed_cache, output),
            "usd": dollars,
            "cold_break_even_input": (
                cold_break_even_input(dollars["observed"], base_input, base_output, output)
                if observed_cache else None
            ),
        })
    return estimates


def snapshot(thread_id, *, allow_empty=False):
    home = Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex").expanduser()
    path = thread_rollout(home, thread_id)
    if path is None and not allow_empty:
        raise ValueError("This host has no session log for that chat ID.")
    context, latest, limits, measured_model = read_usage(path) if path else (None, None, {}, None)
    context_row = None
    if context:
        recorded_at, info, last = context
        context_row = {
            "used": last.get("total_tokens"),
            "capacity": info.get("model_context_window"),
            "recorded_at": recorded_at,
        }
    cache_row = None
    estimates = []
    if latest:
        recorded_at, _, last = latest
        cache_row = {
            "cached": last.get("cached_input_tokens"),
            "input": last.get("input_tokens"),
            "recorded_at": recorded_at,
        }
        estimates = cost_estimates(last, measured_model)
    windows = []
    for bucket, (recorded_at, quota) in limits.items():
        for kind in ("primary", "secondary"):
            window = quota.get(kind)
            if window:
                windows.append({
                    "bucket": bucket,
                    "kind": kind,
                    "minutes": window.get("window_minutes"),
                    "used_percent": window.get("used_percent"),
                    "resets_at": window.get("resets_at"),
                    "projected_used_percent": quota_pace(window, recorded_at),
                    "recorded_at": recorded_at,
                })
    return {
        "thread_id": str(thread_id),
        "windows": windows,
        "context": context_row,
        "after_compaction": context is None and latest is not None,
        "cache": cache_row,
        "estimates": estimates,
    }


def call_tool(params):
    name = params.get("name")
    if name not in {"open_usage_band", "read_usage_band"}:
        raise ValueError("Unknown tool.")
    args = params.get("arguments") or {}
    host_thread_id = (params.get("_meta") or {}).get("threadId")
    value = args.get("thread_id")
    if value is None and name == "open_usage_band":
        value = host_thread_id
        if value is None:
            return {
                "content": [{"type": "text", "text": "Open Usage Band and enter the chat ID shown by /status."}],
                "structuredContent": {},
            }
    try:
        thread_id = UUID(value) if isinstance(value, str) else None
    except ValueError:
        thread_id = None
    if thread_id is None:
        raise ValueError("Enter the chat ID shown by /status.")
    data = snapshot(thread_id, allow_empty=str(thread_id) == host_thread_id)
    return {
        "content": [{"type": "text", "text": "Usage Band loaded the selected chat's recorded telemetry."}],
        "structuredContent": data,
    }


def handle(method, params):
    if method == "initialize":
        requested = params.get("protocolVersion")
        return {
            "protocolVersion": requested if requested in PROTOCOLS else "2025-11-25",
            "capabilities": {"tools": {}, "resources": {}},
            "serverInfo": {"name": "usage-band", "version": "0.1.0"},
        }
    if method == "tools/list":
        return {"tools": TOOLS}
    if method == "tools/call":
        try:
            return call_tool(params)
        except ValueError as error:
            return {"isError": True, "content": [{"type": "text", "text": str(error)}]}
        except OSError:
            return {"isError": True, "content": [{"type": "text", "text": "Could not read the selected chat's log."}]}
    if method == "resources/list":
        return {"resources": [{"uri": URI, "name": "Usage Band", "mimeType": MIME_TYPE}]}
    if method == "resources/read":
        uri = params.get("uri")
        if uri not in (URI, LEGACY_URI):
            raise ValueError("Unknown resource.")
        return {"contents": [{"uri": uri, "mimeType": MIME_TYPE, "text": HTML.read_text(encoding="utf-8")}]}
    if method == "resources/templates/list":
        return {"resourceTemplates": []}
    if method == "prompts/list":
        return {"prompts": []}
    if method == "ping":
        return {}
    raise NotImplementedError


def serve_mcp():
    for line in sys.stdin:
        try:
            message = json.loads(line)
        except json.JSONDecodeError:
            continue
        if not isinstance(message, dict) or "id" not in message:
            continue
        response = {"jsonrpc": "2.0", "id": message["id"]}
        try:
            response["result"] = handle(message.get("method"), message.get("params") or {})
        except NotImplementedError:
            response["error"] = {"code": -32601, "message": "Method not found."}
        except ValueError as error:
            response["error"] = {"code": -32602, "message": str(error)}
        print(json.dumps(response), flush=True)


def serve_browser(thread_id):
    session_path = "/" + secrets.token_urlsafe(24) + "/"
    page = HTML.read_text(encoding="utf-8").replace('data-mode="mcp"', 'data-mode="local"', 1)

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            return

        def do_GET(self):
            if self.headers.get("Host") != f"127.0.0.1:{self.server.server_port}":
                self.send_error(404)
                return

            if self.path == session_path:
                body = page.encode()
                content_type = "text/html; charset=utf-8"
            elif self.path == session_path + "usage":
                try:
                    data = snapshot(thread_id)
                except (ValueError, OSError):
                    data = {"error": "Could not read the selected chat on this host."}
                body = json.dumps(data).encode()
                content_type = "application/json"
            else:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(body)

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        print(f"http://127.0.0.1:{server.server_port}{session_path}", flush=True)
        server.serve_forever()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--web", nargs="?", const=True, type=UUID, metavar="CHAT_ID",
                        help="serve one chat on loopback (default: CODEX_THREAD_ID)")
    args = parser.parse_args()
    if args.web is None:
        serve_mcp()
    else:
        thread_id = args.web
        if thread_id is True:
            try:
                thread_id = UUID(os.environ.get("CODEX_THREAD_ID", ""))
            except ValueError:
                parser.error("Pass --web CHAT_ID when CODEX_THREAD_ID is unavailable.")
        try:
            snapshot(thread_id)
        except (ValueError, OSError):
            parser.exit(1, "Could not read the selected chat on this host.\n")
        serve_browser(thread_id)


if __name__ == "__main__":
    main()
