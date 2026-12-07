import test from "node:test";
import assert from "node:assert/strict";
import {
  createMistakeSession, currentMistakeId, gradeMistakeSession, isMistakeDue, orderMistakes, readMistakeSession
} from "../rubik-mistake-session.mjs";

const history = [
  { id: "latest", time: 190, occurrences: 1 },
  { id: "previously-practiced", time: 150, lastPracticed: 150, occurrences: 15 },
  { id: "repeated", time: 110, occurrences: 5 },
  { id: "due-again", time: 170, lastPracticed: 120, occurrences: 5 },
  { id: "older", time: 100, occurrences: 1 }
];

test("orders due mistakes by repeat count and recency before already practised mistakes", () => {
  const ids = (records) => records.map(({ id }) => id);
  assert.deepEqual(ids(orderMistakes(history)), ["due-again", "repeated", "latest", "older", "previously-practiced"]);
  assert.equal(isMistakeDue(history[1]), false);
  assert.equal(isMistakeDue(history[3]), true);
  assert.equal(history[0].id, "latest");
  assert.deepEqual(createMistakeSession(history, { limit: 3, now: 200 }), {
    ids: ["due-again", "repeated", "latest"], results: {}, mode: "priority", startedAt: 200
  });
  assert.deepEqual(createMistakeSession(history, { mode: "all", now: 200 }).ids, ids(orderMistakes(history)));
  assert.equal(createMistakeSession([history[1]], { now: 200 }), null);
  assert.equal(createMistakeSession([history[1]], { mode: "all", now: 200 }).ids.length, 1);
  assert.equal(createMistakeSession(history, { mode: "unknown", now: 200 }), null);
});

test("limits a session to its chosen length even when more practice rows are available", () => {
  const rows = Array.from({ length: 12 }, (_, index) => ({ id: String(index), time: index + 1, occurrences: 1 }));
  for (const limit of [3, 5, 10]) assert.equal(createMistakeSession(rows, { limit, now: 200 }).ids.length, limit);
  assert.equal(createMistakeSession(rows, { limit: 99, now: 200 }).ids.length, 5);
});

test("restores a fixed session after reload when new errors arrive or an old row is evicted", () => {
  const initial = createMistakeSession(history, { now: 200 });
  const started = gradeMistakeSession(initial, "due-again", "skipped");
  const stored = JSON.parse(JSON.stringify(gradeMistakeSession(started, "repeated", "correct")));
  const latestHistory = [
    { id: "new", time: 250, occurrences: 9 },
    ...history.filter(({ id }) => id !== "due-again")
  ];
  const restored = readMistakeSession(stored, latestHistory);
  assert.deepEqual(restored.ids, ["repeated", "latest", "older"]);
  assert.deepEqual(restored.results, { repeated: "correct" });
  assert.equal(currentMistakeId(restored), "latest");
  assert.equal(readMistakeSession(stored, [latestHistory[0]]), null);
});

test("allows exactly one result for the current row and retains a completed session", () => {
  const initial = createMistakeSession(history, { limit: 3, now: 200 });
  assert.equal(gradeMistakeSession(initial, "repeated", "correct"), null);
  assert.equal(gradeMistakeSession(initial, "due-again", "failure"), null);
  const first = gradeMistakeSession(initial, "due-again", "skipped");
  assert.deepEqual(initial.results, {});
  assert.equal(gradeMistakeSession(first, "due-again", "correct"), null);
  const second = gradeMistakeSession(first, "repeated", "correct");
  const final = gradeMistakeSession(second, "latest", "correct");
  assert.equal(currentMistakeId(final), undefined);
  assert.equal(gradeMistakeSession(final, undefined, "correct"), null);
  assert.deepEqual(readMistakeSession(final, history), final);
});

test("ignores inherited grades and persisted results that would skip an ungraded row", () => {
  const session = createMistakeSession(history, { limit: 3, now: 200 });
  const results = Object.create({ "due-again": "correct" });
  results.repeated = "correct";
  assert.deepEqual(readMistakeSession({ ...session, results }, history), session);
  assert.equal(readMistakeSession({ ...session, ids: Array(11).fill("latest") }, history), null);
  assert.equal(readMistakeSession({ ...session, startedAt: 0 }, history), null);
});
