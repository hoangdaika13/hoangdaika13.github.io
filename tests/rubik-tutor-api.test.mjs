import test from "node:test";
import assert from "node:assert/strict";
import handler from "../utils/rubik-tutor-handler.js";
import gateway from "../api/modules/[moduleId]/actions.js";
import { solvedFaces } from "../rubik-engine.mjs";

const GEMINI_TEST_KEY = "explicit-test-gemini-key-0000";
const OPENAI_TEST_KEY = "explicit-test-openai-key-0000";
const reply = (overrides = {}) => ({
  intent: "fix",
  answer: "Hãy đối chiếu mặt phải có tâm đỏ trước khi tính tiếp.",
  stageId: "white-cross",
  move: "R",
  method: "",
  ...overrides
});
const request = (body, overrides = {}) => ({
  method: body === undefined ? "GET" : "POST",
  query: { moduleId: "rubik" },
  headers: { origin: "https://hoang8.com", "x-forwarded-for": "192.0.2.55" },
  body,
  ...overrides
});
const response = () => ({
  headers: {},
  setHeader(name, value) { this.headers[name] = value; },
  status(number) { this.statusCode = number; return this; },
  json(data) { this.data = data; return this; },
  end() { return this; }
});

function createFixture(overrides = {}) {
  return handler.createHandler({
    getUser: async () => ({ _id: "rubik-test-user" }),
    getDb: async () => ({}),
    rateLimit: async () => {},
    getGeminiKeys: () => [GEMINI_TEST_KEY],
    getOpenAIKeys: () => [],
    runAI: async () => ({ value: reply(), model: "gemini-test" }),
    ...overrides
  });
}

test("Rubik module routes a private AI readiness response without requiring a database", async () => {
  const res = response();
  await gateway(request(), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.data.ok, true);
  assert.equal(typeof res.data.configured, "boolean");
  assert.equal(res.data.requiresLogin, true);
  assert.deepEqual(Object.keys(res.data).sort(), ["configured", "ok", "requiresLogin"]);
  assert.equal(res.headers["Cache-Control"], "no-store");
});

test("Rubik AI uses existing Gemini transport with a server-only key and curriculum facts", async () => {
  const calls = [];
  const fixture = createFixture({
    runAI: undefined,
    rateLimit: async (_db, key) => calls.push(key),
    fetchImpl: async (url, init) => {
      assert.match(url, /^https:\/\/generativelanguage\.googleapis\.com\//u);
      assert.equal(url.includes(GEMINI_TEST_KEY), false);
      assert.equal(init.headers["x-goog-api-key"], GEMINI_TEST_KEY);
      assert.ok(init.signal instanceof AbortSignal);
      const providerBody = JSON.parse(init.body);
      assert.equal(providerBody.tools, undefined);
      assert.match(providerBody.systemInstruction.parts[0].text, /Không tạo lời giải thay thế/u);
      const [part] = providerBody.contents[0].parts;
      const sent = JSON.parse(part.text);
      assert.deepEqual(Object.keys(part), ["text"]);
      assert.equal(sent.goal, "f2l");
      assert.equal(sent.context.phase.title, "Dấu cộng trắng");
      assert.equal(sent.context.methodLabel, "Cơ bản · Từng tầng");
      assert.match(sent.context.direction, /tâm xanh dương/u);
      assert.deepEqual(sent.context.observedFaces, ["F"]);
      return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(reply()) }] } }] });
    }
  });
  const res = response();
  await fixture(request({
    question: "Tôi vừa xoay R thay vì R′",
    mode: "turn",
    goal: "f2l",
    context: { facelets: solvedFaces(), method: "beginner", stageId: "white-cross", moveIndex: 0, totalMoves: 1, currentMove: "F'", observedFaces: ["F", "F"] }
  }), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.data.result.intent, "fix");
  assert.equal(res.data.result.move, "R");
  assert.equal(res.data.result.lessonId, "white-cross");
  assert.equal(res.data.result.provider, "gemini");
  assert.deepEqual(calls, ["rubik-tutor-user:rubik-test-user", "rubik-tutor-ip:192.0.2.55"]);
  assert.doesNotMatch(JSON.stringify(res.data), /explicit-test-/u);
});

test("Rubik AI can use configured OpenAI when Gemini is absent", async () => {
  const fixture = createFixture({
    runAI: undefined,
    getGeminiKeys: () => [],
    getOpenAIKeys: () => [OPENAI_TEST_KEY],
    fetchImpl: async (url, init) => {
      assert.equal(url, "https://api.openai.com/v1/responses");
      assert.equal(init.headers.Authorization, "Bearer " + OPENAI_TEST_KEY);
      const body = JSON.parse(init.body);
      assert.equal(body.store, false);
      assert.equal(body.tools, undefined);
      assert.equal(body.text.format.schema.additionalProperties, false);
      return Response.json({ output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(reply({
        intent: "compare", method: "cfop", move: "", stageId: ""
      })) }] }] });
    }
  });
  const res = response();
  await fixture(request({ question: "Tôi muốn thử CFOP.", goal: "f2l" }), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.data.result.provider, "openai");
  assert.equal(res.data.result.method, "cfop");
});

test("Rubik AI validates browser trust, login, credential presence, and shared rate limits", async () => {
  const valid = request({ question: "Tôi ở bước nào?" });
  const cases = [
    [request(valid.body, { headers: { origin: "https://external.invalid", "sec-fetch-site": "cross-site" } }), {}, 403],
    [valid, { getUser: async () => null }, 401],
    [valid, { getGeminiKeys: () => [] }, 503],
    [valid, { rateLimit: async () => { throw Object.assign(new Error("private rate detail"), { statusCode: 429, retryAfter: 120 }); } }, 429]
  ];
  for (const [req, overrides, status] of cases) {
    const res = response();
    await createFixture({ ...overrides, runAI: async () => assert.fail("provider cannot be called") })(req, res);
    assert.equal(res.statusCode, status);
    assert.doesNotMatch(JSON.stringify(res.data), /private rate detail/u);
    if (status === 429) assert.equal(res.headers["Retry-After"], "120");
  }
});

test("only bounded cube context reaches provider and model cannot supply an unobserved correction", async () => {
  const fixture = createFixture({ runAI: async () => assert.fail("invalid data never reaches provider") });
  const invalid = [
    { question: "data:image/png;base64,AAA" },
    { question: "Hỏi bài", image: "placeholder" },
    { question: "Hỏi bài", context: { image: "placeholder" } },
    { question: "Hỏi bài", context: { facelets: "U".repeat(54) } },
    { question: "Hỏi bài", context: { method: "beginner", stageId: "zz-line" } },
    { question: "Hỏi bài", context: { observedFaces: ["U", "X"] } },
    { question: "Hỏi bài", context: { moveIndex: 3, totalMoves: 2 } },
    { question: "x".repeat(1001) }
  ];
  for (const body of invalid) {
    const res = response();
    await fixture(request(body), res);
    assert.equal(res.statusCode, 400);
  }

  const rejected = response();
  const forged = createFixture({ runAI: async () => ({ value: reply({ move: "B", stageId: "imaginary", method: "wrong" }) }) });
  await forged(request({ question: "Tôi vừa xoay R thay cho R'.", context: { method: "beginner" } }), rejected);
  assert.equal(rejected.statusCode, 200);
  assert.equal(rejected.data.result.move, "");
  assert.equal(rejected.data.result.stageId, "");
  assert.equal(rejected.data.result.method, "");
  assert.equal(Object.hasOwn(rejected.data.result, "lessonId"), false);
});

test("hint mode withholds notation and protocol failures can fall back to local guidance", async () => {
  const res = response();
  const fixture = createFixture({ runAI: async ({ input }) => {
    assert.equal(Object.hasOwn(input.context, "currentMove"), false);
    return { value: reply({ intent: "hint", move: "", answer: "Xoay F′." }) };
  } });
  await fixture(request({ question: "Cho gợi ý", mode: "hint", context: { currentMove: "F'" } }), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.data.result.answer, "");
  assert.equal(res.data.result.move, "");
  for (const runAI of [
    async () => { throw Object.assign(new Error("secret and upstream detail"), { status: 504 }); },
    async () => ({ value: reply({ answer: "Mở https://external.invalid/" }) })
  ]) {
    const unavailable = response();
    await createFixture({ runAI })(request({ question: "Nước tiếp theo?" }), unavailable);
    assert.equal(unavailable.statusCode, 502);
    assert.doesNotMatch(JSON.stringify(unavailable.data), /secret and upstream detail|external\.invalid/u);
  }
});
