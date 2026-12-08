const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const source = readFileSync(path.join(root, "sw.js"), "utf8");
const origin = "https://hoang8.com";
const offlineShell = { page: "offline app shell" };

function loadFetchHandler() {
  let handler;
  const entries = new Map([["./index.html", offlineShell]]);
  const fetches = [];
  let online = true;
  vm.runInNewContext(source, {
    URL,
    self: {
      location: { origin },
      addEventListener(type, listener) {
        if (type === "fetch") handler = listener;
      }
    },
    caches: {
      open: async () => ({ put: async (key, value) => entries.set(key, value) }),
      match: async (key) => entries.get(key)
    },
    async fetch(request) {
      fetches.push(request.url);
      if (!online) throw new Error("Offline");
      const copy = { page: request.url };
      return { ok: true, type: "basic", ...copy, clone: () => copy };
    }
  });
  return {
    entries,
    fetches,
    goOffline() { online = false; },
    async navigate(route) {
      const tasks = [];
      let response;
      handler({
        request: { url: origin + route, method: "GET", mode: "navigate", cache: "default", headers: new Headers() },
        respondWith(promise) { response = promise; },
        waitUntil(promise) { tasks.push(promise); }
      });
      const result = await response;
      await Promise.all(tasks);
      return result;
    }
  };
}

test("public pages use normal browser navigation and cannot replace the offline shell", async () => {
  const worker = loadFetchHandler();
  for (const route of ["/gioi-thieu/", "/gioi-thieu", "/gioi-thieu/index.html", "/projects/kich-ban-ai/", "/unknown"]) {
    assert.equal(await worker.navigate(route), undefined, route);
  }
  assert.deepEqual(worker.fetches, []);
  assert.deepEqual([...worker.entries], [["./index.html", offlineShell]]);

  worker.goOffline();
  assert.equal(await worker.navigate("/gioi-thieu/"), undefined);
  assert.equal(await worker.navigate("/#/rubik"), offlineShell);
});

test("root and explicit shell keep network-first refresh with offline fallback", async () => {
  for (const route of ["/?source=public", "/index.html#/rubik"]) {
    const worker = loadFetchHandler();
    const response = await worker.navigate(route);
    assert.equal(response.page, origin + route);
    assert.equal(worker.entries.get("./index.html").page, response.page);

    worker.goOffline();
    assert.equal((await worker.navigate("/")).page, response.page);
  }
});
