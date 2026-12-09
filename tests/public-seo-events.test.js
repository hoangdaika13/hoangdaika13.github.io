"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const assert = require("node:assert/strict");
const test = require("node:test");

const read = (file) => readFileSync(join(__dirname, "..", file), "utf8");
const script = read("public-seo-events.js");
const legacy = "hh-tracking-consent";
const choices = "hh-consent-preferences.v1";

function fixture(pathname, initial = []) {
  const values = new Map(initial);
  const scheduled = [];
  const requests = [];
  const context = {
    window: {}, location: { pathname, search: "?private=omit", hash: "#omit" },
    localStorage: { getItem: (key) => values.get(key) ?? null },
    crypto: { randomUUID: () => "public-session-id" },
    queueMicrotask: (fn) => scheduled.push(fn),
    fetch: (url, request) => {
      requests.push({ url, ...request, body: JSON.parse(request.body) });
      return Promise.resolve();
    }
  };
  runInNewContext(script, context);
  return {
    values, requests, record: context.window.HHPublicSeoEvents?.record,
    flush() { while (scheduled.length) scheduled.shift()(); }
  };
}

test("public usage requires analytics consent and honors an explicit refusal", () => {
  for (const initial of [[], [[legacy, "no"]], [[legacy, "yes"], [choices, '{"preferences":{"analytics":false}}']]]) {
    const page = fixture("/dinh-dang-json/", initial);
    page.record("json-formatter", "started");
    page.record("json-formatter", "completed");
    page.flush();
    assert.deepEqual(page.requests, []);
  }
  assert.equal(fixture("/unsupported/", [[legacy, "yes"]]).record, undefined);
});

test("public usage sends an ordered, deduplicated funnel without input values or URL parameters", () => {
  const page = fixture("/projects/hh-voice-studio/index.html", [[legacy, "yes"]]);
  page.record("srt-shift", "completed");
  page.record("srt-shift", "started", "private subtitle");
  page.record("srt-shift", "started");
  page.record("json-formatter", "completed");
  page.record("srt-shift", "completed");
  page.record("srt-shift", "completed");
  page.flush();
  const [request] = page.requests;
  assert.equal(page.requests.length, 1);
  assert.equal(request.url, "/api/platform/summary");
  assert.equal(request.credentials, "omit");
  assert.equal(request.body.page, "/projects/hh-voice-studio/");
  assert.equal(request.body.analyticsConsent, true);
  assert.deepEqual(request.body.events.map(({ type, module, action }) => [type, module, action]), [
    ["page_view", "srt-shift", "seo-tool-opened"],
    ["action", "srt-shift", "seo-tool-started"],
    ["conversion", "srt-shift", "seo-tool-completed"]
  ]);
  assert.doesNotMatch(JSON.stringify(request.body), /private subtitle|\?private|#omit/);
});

test("revoking consent before sending drops queued usage", () => {
  const page = fixture("/dinh-dang-json/", [[legacy, "yes"]]);
  page.values.set(legacy, "no");
  page.flush();
  assert.deepEqual(page.requests, []);
  page.values.set(legacy, "yes");
  page.record("json-formatter", "started");
  page.flush();
  assert.deepEqual(page.requests[0].body.events.map(({ action }) => action), ["seo-tool-opened", "seo-tool-started"]);
});

test("the 28-day public-tool totals use the existing administrator-only telemetry view", () => {
  const api = read("api/platform/summary.js");
  const fence = api.indexOf('if (!isAdminUser(user)) return res.status(403).json({ error: "Tài khoản không có quyền truy cập Admin Panel.');
  const report = api.indexOf("publicToolUsage: { windowDays:");
  assert.ok(fence >= 0 && report > fence);
  assert.match(api, /const seoWindowDays = 28/);
  assert.match(api, /const events = analyticsConsent \? incoming\.map/);
});
