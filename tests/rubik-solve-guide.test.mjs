import assert from "node:assert/strict";
import { test } from "node:test";
import { applyMoves, solvedFaces, validateFacelets } from "../rubik-engine.mjs";
import { orientSolverState, solutionCheckpoints, solutionSegment } from "../rubik-solve-guide.mjs";

test("the solver restores the physical center frame without changing sticker identities", () => {
  const state = applyMoves(solvedFaces(3), "R U2 F' L D", 3);
  for (const notation of ["", "x", "y2", "z'", "x y", "z2 x", "y z x'"]) {
    const held = applyMoves(state, notation, 3);
    assert.equal(orientSolverState(held), state, notation);
  }
  assert.equal(validateFacelets(orientSolverState(applyMoves(state, "M E'", 3))).ok, true);
});

test("checkpoints label only observable positions in a solution", () => {
  const finalLayer = applyMoves(solvedFaces(3), "U", 3);
  assert.deepEqual(solutionCheckpoints(finalLayer, ["U'"]), [
    { index: 0, label: "Dấu cộng" }, { index: 0, label: "F2L" },
    { index: 0, label: "OLL" }, { index: 1, label: "Giải xong" }
  ]);
  const mixed = applyMoves(solvedFaces(3), "R U", 3);
  assert.deepEqual(solutionCheckpoints(mixed, ["U'", "R'"]), [{ index: 2, label: "Giải xong" }]);
});

test("a saved drill keeps the exact pre-segment state, moves and viewing angle", () => {
  const state = applyMoves(solvedFaces(3), "R U' F2", 3);
  const solution = ["F2", "U", "R'"];
  const segment = solutionSegment(state, solution, 2, 3, [-35, 125]);
  assert.deepEqual(segment, {
    facelets: applyMoves(state, "F2", 3),
    algorithm: "U R'",
    camera: { pitch: -35, yaw: 125 }
  });
  assert.equal(applyMoves(segment.facelets, segment.algorithm, 3), solvedFaces(3));
  assert.equal(solutionSegment(state, solution, 0, 2), null);
  assert.equal(solutionSegment(state, solution, 3, 2), null);
  assert.equal(solutionSegment(state, solution, 1, 4), null);
});
