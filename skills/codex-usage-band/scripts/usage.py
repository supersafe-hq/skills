#!/usr/bin/env python3
"""Report aggregate telemetry from one local Codex rollout."""

import argparse
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID


def thread_rollout(codex_home, thread_id):
    for folder in ("sessions", "archived_sessions"):
        matches = list((codex_home / folder).rglob(f"rollout-*-{thread_id}.jsonl"))
        if matches:
            return max(matches, key=lambda path: path.stat().st_mtime_ns)
    return None


def read_usage(path):
    context = None
    latest = None
    limits = {}
    model = None
    measured_model = None
    with path.open("rb") as rollout:
        for line in rollout:
            if not any(
                marker in line
                for marker in (
                    b'"token_count"', b'"compacted"', b'"context_compacted"',
                    b'"turn_context"', b'"model_reroute"',
                )
            ):
                continue
            try:
                event = json.loads(line)
            except (UnicodeDecodeError, json.JSONDecodeError):
                continue
            event_type = event.get("type")
            payload = event.get("payload") or {}
            kind = payload.get("type")
            if event_type == "turn_context":
                model = payload.get("model")
            if event_type == "event_msg" and kind == "model_reroute":
                model = payload.get("to_model")
            if event_type == "compacted" or (
                event_type == "event_msg" and kind == "context_compacted"
            ):
                context = None
            if event_type != "event_msg" or kind != "token_count":
                continue

            info = payload.get("info") or {}
            timestamp = event.get("timestamp")
            last = info.get("last_token_usage")
            if last and (latest is None or latest[1] != info):
                context = latest = (timestamp, info, last)
                measured_model = model
            quota = payload.get("rate_limits")
            if quota and (quota.get("primary") or quota.get("secondary")):
                limits[quota.get("limit_id") or "codex"] = (timestamp, quota)
    return context, latest, limits, measured_model


def window_label(minutes, fallback):
    if not minutes:
        return fallback
    if minutes % 1440 == 0:
        return f"{minutes // 1440}-day"
    if minutes % 60 == 0:
        return f"{minutes // 60}-hour"
    return f"{minutes}-minute"


def quota_pace(window, recorded_at):
    percent = window.get("used_percent")
    reset = window.get("resets_at")
    minutes = window.get("window_minutes")
    if percent is not None and reset and minutes and recorded_at:
        try:
            recorded = datetime.fromisoformat(recorded_at.replace("Z", "+00:00"))
        except ValueError:
            return None
        elapsed = 1 - (reset - recorded.timestamp()) / (minutes * 60)
        if 0.05 <= elapsed <= 1:
            return percent / elapsed
    return None


def quota_value(window, recorded_at, now, details):
    percent = window.get("used_percent")
    reset = window.get("resets_at")
    if reset and reset <= now.timestamp():
        return "Window reset. Waiting for a newer reading."
    remaining = f"{100 - percent:.1f}% left" if percent is not None else "Usage unavailable"
    if reset:
        reset_time = datetime.fromtimestamp(reset, timezone.utc)
        remaining += f" · resets {reset_time:%Y-%m-%d %H:%M UTC}"
    pace = quota_pace(window, recorded_at) if details else None
    if pace is not None:
        remaining += f" · projected {pace:.0f}% used by reset at recorded pace"
    return remaining


def report(context, latest, limits, now, details):
    print("| Metric | Reading | Recorded at (UTC) |")
    print("| --- | --- | --- |")
    if limits:
        for bucket, (timestamp, quota) in limits.items():
            for key, label in (("primary", "Primary"), ("secondary", "Secondary")):
                window = quota.get(key)
                if window:
                    label = window_label(window.get("window_minutes"), label)
                    value = quota_value(window, timestamp, now, details)
                    print(f"| {bucket} {label} quota | {value} | {timestamp or 'Unknown'} |")
    else:
        print("| Codex quota | No recorded windows |  |")

    if context:
        timestamp, info, last = context
        used = last.get("total_tokens")
        window = info.get("model_context_window")
        if used is not None:
            value = f"{used:,} tokens"
            if window:
                value = f"{used / window:.1%} · {used:,} / {window:,} tokens"
        else:
            value = "No context measurement"
        print(f"| Context at last request | {value} | {timestamp or 'Unknown'} |")
    elif latest:
        print("| Context | Waiting for the first measurement after compaction |  |")
    else:
        print("| Context | No recorded measurement |  |")

    if latest:
        timestamp, _, last = latest
        cached = last.get("cached_input_tokens")
        input_tokens = last.get("input_tokens")
        if cached is not None:
            value = f"{cached:,} cached input tokens"
            if input_tokens:
                value = f"{cached / input_tokens:.1%} · {cached:,} / {input_tokens:,} input tokens"
        else:
            value = "No cache measurement"
        print(f"| Prompt cache on last measured request | {value} | {timestamp or 'Unknown'} |")
    else:
        print("| Prompt cache | No recorded measurement |  |")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--thread", type=UUID, default=os.environ.get("CODEX_THREAD_ID"))
    parser.add_argument("--details", action="store_true", help="include recorded quota pace")
    args = parser.parse_args()
    if args.thread is None:
        parser.error("Pass --thread UUID when CODEX_THREAD_ID is unavailable.")

    codex_home = Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex").expanduser()
    try:
        path = thread_rollout(codex_home, args.thread)
        if path is None:
            parser.exit(1, "The selected thread has no local rollout.\n")
        context, latest, limits, _ = read_usage(path)
    except OSError:
        parser.exit(1, "The selected thread's local rollout could not be read.\n")
    report(context, latest, limits, datetime.now(timezone.utc), args.details)


if __name__ == "__main__":
    main()
