import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const html = readFileSync(new URL("../scripts/panel.html", import.meta.url), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

class Element {
  dataset = {};
  hidden = true;
  children = [];

  classList = { add() {} };

  addEventListener() {}
  setAttribute() {}

  append(...children) {
    this.children.push(...children);
  }

  replaceChildren() {
    this.children = [];
  }
}

test("the panel initializes and refreshes through the MCP Apps bridge", async () => {
  const threadId = "11111111-1111-4111-8111-111111111111";
  const snapshot = { thread_id: threadId, windows: [], cache: null, estimates: [] };
  const messages = [];
  const elements = new Map([["form", new Element()]]);
  elements.get("form").hidden = false;
  let onMessage;
  let tick;
  const parent = {
    postMessage(message) {
      // The desktop bridge receives the object via structured clone, which retains undefined keys.
      messages.push(structuredClone(message));
    },
  };
  const deliver = (message) => onMessage({ source: parent, data: { jsonrpc: "2.0", ...message } });
  const nextMicrotask = () => new Promise(setImmediate);

  vm.runInNewContext(script, {
    document: {
      documentElement: { dataset: { mode: "mcp" } },
      querySelector(selector) {
        if (!elements.has(selector)) elements.set(selector, new Element());
        return elements.get(selector);
      },
      createElement: () => new Element(),
    },
    window: {
      parent,
      addEventListener(type, handler) {
        assert.equal(type, "message");
        onMessage = handler;
      },
    },
    location: { protocol: "https:" },
    setTimeout() {},
    clearTimeout() {},
    setInterval(callback, ms) {
      assert.equal(ms, 30000);
      tick = callback;
    },
  });

  const init = messages.shift();
  assert.equal(init.method, "ui/initialize");
  assert.equal(typeof init.id, "number");
  deliver({ id: init.id, result: {} });
  await nextMicrotask();

  const initialized = messages.shift();
  assert.equal(initialized.method, "ui/notifications/initialized");
  assert.equal(Object.hasOwn(initialized, "id"), false, "notifications must omit the id field");

  deliver({ method: "ui/notifications/tool-result", params: { structuredContent: snapshot } });
  assert.equal(elements.get("#thread").value, threadId);
  assert.equal(elements.get("form").hidden, true);
  assert.equal(elements.get("#band").hidden, false);

  tick();
  await nextMicrotask();
  const refresh = messages.shift();
  assert.equal(refresh.method, "tools/call");
  assert.equal(refresh.params.name, "read_usage_band");
  assert.equal(refresh.params.arguments.thread_id, threadId);
  deliver({ id: refresh.id, result: { structuredContent: { ...snapshot, cache: { input: 10, cached: 9 } } } });
  await nextMicrotask();
  assert.equal(elements.get("#cache-state").textContent, "WARM");
});
