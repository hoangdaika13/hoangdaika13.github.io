import test from "node:test";
import assert from "node:assert/strict";
import { createPracticeRoute } from "../rubik-guidance.mjs";
import { applyMoves, solvedFaces } from "../rubik-engine.mjs";
import { puzzles } from "../vendor/rubik-cubing/special.mjs";

const start = { step: 0, aligned: true };
const applyCube = (state, move) => applyMoves(state, move, 3);

test("a guided technique detects a skipped checkpoint and re-aligns after undo", () => {
  const initial = solvedFaces(3);
  const route = createPracticeRoute(initial, ["R", "R"], applyCube, Object.is, "sequence");
  const skipped = route.checkpoint(applyCube(initial, "R2"), start);
  assert.deepEqual(skipped, { step: 0, aligned: false });
  assert.deepEqual(route.checkpoint(initial, skipped), start);
  const first = applyCube(initial, "R");
  const firstCheckpoint = route.checkpoint(first, start);
  assert.deepEqual(firstCheckpoint, { step: 1, aligned: true });
  const deviated = route.checkpoint(applyCube(first, "U"), firstCheckpoint);
  assert.deepEqual(deviated, { step: 1, aligned: false });
  assert.deepEqual(route.checkpoint(first, deviated), firstCheckpoint);
  assert.deepEqual(route.checkpoint(applyCube(first, "R"), firstCheckpoint), { step: 2, aligned: true });
});

test("two quarter turns can reach one guided half-turn checkpoint", () => {
  const initial = solvedFaces(3);
  const course = createPracticeRoute(initial, ["R2", "U"], applyCube, Object.is, "sequence");
  const first = applyCube(initial, "R");
  const midTurn = course.checkpoint(first, start);
  assert.deepEqual(midTurn, { step: 0, aligned: false });
  const checkpoint = applyCube(first, "R");
  assert.deepEqual(course.checkpoint(checkpoint, midTurn), { step: 1, aligned: true });
  assert.deepEqual(course.checkpoint(course.target, start), { step: 0, aligned: false });
});

test("a goal exercise accepts an equivalent final state and never skips a repeated initial checkpoint by default", () => {
  const initial = solvedFaces(3);
  const shorter = createPracticeRoute(initial, ["R", "R"], applyCube);
  assert.equal(shorter.target, applyCube(initial, "R2"));
  assert.deepEqual(shorter.checkpoint(applyCube(initial, "R2"), start), { step: 2, aligned: true });
  const repeated = createPracticeRoute(initial, ["U", "U'", "R"], applyCube);
  const first = applyCube(initial, "U");
  const firstCheckpoint = repeated.checkpoint(first, start);
  assert.deepEqual(firstCheckpoint, { step: 1, aligned: true });
  assert.deepEqual(repeated.checkpoint(initial, firstCheckpoint), { step: 2, aligned: true });
});

test("the reference uses native Clock state equality and permits equivalent dial sequences", async () => {
  const model = await puzzles.clock.kpuzzle();
  const initial = model.defaultPattern();
  const route = createPracticeRoute(initial, ["UR1+", "UR1+"], (pattern, move) => pattern.applyAlg(move),
    (pattern, checkpoint) => pattern.isIdentical(checkpoint));
  const alternate = initial.applyAlg("UR2+");
  assert.ok(route.target.isIdentical(alternate));
  assert.deepEqual(route.checkpoint(alternate, start), { step: 2, aligned: true });
});
