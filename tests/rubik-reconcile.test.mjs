import assert from "node:assert/strict";
import test from "node:test";
import { applyMoves, FACE_ORDER, solvedFaces } from "../rubik-engine.mjs";
import { compareTurnFace, createTurnComparison, faceStickers, standardHoldTurns } from "../rubik-reconcile.mjs";

const before = applyMoves(solvedFaces(3), "R U' F2 L D2 B R' U B2");
const model = createTurnComparison(before, "R");
const readFace = (state, face) => faceStickers(state, face).join("");
const readAll = (state) => Object.fromEntries([...FACE_ORDER].map((face) => [face, readFace(state, face)]));

test("Rubik comparison recommends a changed face and preserves unresolved cells", () => {
  assert.equal(compareTurnFace(model).nextFace, model.initialFace);
  assert.notDeepEqual(faceStickers(model.before, model.initialFace), faceStickers(model.expected, model.initialFace));
  const observed = faceStickers(model.expected, model.initialFace);
  observed[2] = "";
  observed[6] = "?";
  const result = compareTurnFace(model, { [model.initialFace]: observed });
  assert.deepEqual(result.unresolved, [2, 6]);
  assert.deepEqual(result.mismatches, []);
  assert.equal(result.observedCount, 7);
  assert.deepEqual(result.coverageFaces, []);
  assert.equal(result.expectedFits, true);
  assert.equal(result.completeFacelets, null);
});

test("A matching observed face cannot conceal a wrong move on the opposite layer", () => {
  const actual = applyMoves(before, "R L");
  assert.equal(readFace(actual, "R"), readFace(model.expected, "R"));
  const seen = { R: readFace(actual, "R") };
  const first = compareTurnFace(model, seen, "R");
  assert.equal(first.status, "partial-match");
  assert.equal(first.observedCount, 9);
  assert.deepEqual(first.coverageFaces, ["R"]);
  assert.equal(first.candidate, null);
  assert.ok(first.nextFace && first.nextFace !== "R");
  seen[first.nextFace] = readFace(actual, first.nextFace);
  const next = compareTurnFace(model, seen, first.nextFace);
  assert.ok(next.mismatches.length);
  assert.equal(next.status, "mismatch");
  assert.equal(next.candidate, null);
  const all = compareTurnFace(model, readAll(actual));
  assert.equal(all.status, "mismatch");
  assert.equal(all.completeFacelets, actual);
});

test("Comparison requests a discriminating face before presenting common single-turn mistakes", () => {
  for (const [move, kind, undo] of [
    ["R'", "opposite", "R"], ["R2", "half-turn", "R2"], ["L", "wrong-face", "L'"], ["", "skipped", ""]
  ]) {
    const actual = applyMoves(before, move);
    const firstFace = model.initialFace;
    const samples = { [firstFace]: readFace(actual, firstFace) };
    const one = compareTurnFace(model, samples, firstFace);
    assert.equal(one.status, "ambiguous");
    assert.ok(one.nextFace && one.nextFace !== firstFace);
    assert.equal(one.candidate, null);
    samples[one.nextFace] = readFace(actual, one.nextFace);
    const two = compareTurnFace(model, samples, one.nextFace);
    assert.equal(two.status, "likely-mistake");
    assert.deepEqual(two.candidate, { move, undo, kind, facelets: actual });
    assert.equal(applyMoves(actual, undo), before);
    assert.equal(two.completeFacelets, null);
  }
});

test("All six observed faces are needed for complete confirmation", () => {
  const result = compareTurnFace(model, readAll(model.expected));
  assert.equal(result.status, "all-matched");
  assert.equal(result.observedCount, 54);
  assert.equal(result.completeFacelets, model.expected);
  assert.equal(result.nextFace, null);
  assert.deepEqual(result.coverageFaces, [...FACE_ORDER]);
});

test("Canonical hold instructions rotate the whole cube back for all 24 possible orientations", () => {
  let validOrientations = 0;
  for (const front of FACE_ORDER) {
    for (const top of FACE_ORDER) {
      const direction = standardHoldTurns(front, top);
      if (!direction) continue;
      validOrientations += 1;
      assert.equal(faceStickers(direction.facelets, "F")[4], front);
      assert.equal(faceStickers(direction.facelets, "U")[4], top);
      assert.ok(direction.moves.every((turn) => /^[xyz](?:2|')?$/.test(turn)));
      assert.equal(applyMoves(direction.facelets, direction.moves), solvedFaces(3));
    }
  }
  assert.equal(validOrientations, 24);
  assert.deepEqual(standardHoldTurns("F", "U")?.moves, []);
  assert.deepEqual(standardHoldTurns("R", "U")?.moves, ["y'"]);
  assert.equal(standardHoldTurns("F", "B"), null);
});
