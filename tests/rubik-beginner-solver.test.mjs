import test from "node:test";
import assert from "node:assert/strict";
import { applyMoves, FACE_ORDER, scramble, solvedFaces } from "../rubik-engine.mjs";
import { solveBeginner3x3, solveWhiteCross } from "../rubik-beginner-solver.mjs";

const stageIds = ["white-cross", "first-layer", "middle-layer", "yellow-cross", "yellow-face", "last-corners", "last-edges"];
const solved = solvedFaces();
const face = (state, code) => state.slice(FACE_ORDER.indexOf(code) * 9, FACE_ORDER.indexOf(code) * 9 + 9);
const sides = [..."FRBL"];

function assertCross(state) {
  assert.ok([1, 3, 5, 7].every((index) => face(state, "D")[index] === "D"));
  assert.ok(sides.every((code) => face(state, code)[7] === code));
}

function assertLayers(state, rows) {
  assert.equal(face(state, "D"), "D".repeat(9));
  assert.ok(sides.every((code) => face(state, code).endsWith(code.repeat(rows * 3))));
}

function assertYellowCross(state) {
  assert.ok([1, 3, 5, 7].every((index) => face(state, "U")[index] === "U"));
}

function deterministicRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

test("the beginner solution reaches each of its seven layer-by-layer goals on seeded scrambles", () => {
  const random = deterministicRandom(608447);
  for (let index = 0; index < 100; index++) {
    const state = applyMoves(solved, scramble(3, 5 + index % 28, random));
    const plan = solveBeginner3x3(state);
    assert.deepEqual(plan.stages.map(({ id }) => id), stageIds);
    assert.equal(plan.algorithm, plan.moves.join(" "));
    assert.ok(plan.moves.every((move) => /^[URFDLB](?:'|2)?$/u.test(move)));
    let previous = 0;
    for (const stage of plan.stages) {
      assert.equal(stage.start, previous);
      for (const step of stage.steps) {
        assert.equal(step.start, previous);
        assert.ok(step.end > previous && step.title && step.detail);
        previous = step.end;
      }
      assert.equal(stage.end, previous);
    }
    const checkpoints = plan.stages.map(({ end }) => applyMoves(state, plan.moves.slice(0, end)));
    checkpoints.slice(0, 7).forEach(assertCross);
    assertLayers(checkpoints[1], 1);
    checkpoints.slice(2).forEach((checkpoint) => assertLayers(checkpoint, 2));
    checkpoints.slice(3).forEach(assertYellowCross);
    checkpoints.slice(4).forEach((checkpoint) => assert.equal(face(checkpoint, "U"), "U".repeat(9)));
    assert.ok(sides.every((code) => [0, 2].every((index) => face(checkpoints[5], code)[index] === code)));
    assert.equal(checkpoints[6], solved);
  }
});

test("the reusable cross solver matches the beginner plan and supports an already solved cube", () => {
  const state = applyMoves(solved, "R U F' R2 D L2 F B U2 D' F2");
  const plan = solveBeginner3x3(state);
  const crossMoves = solveWhiteCross(state);
  assert.deepEqual(crossMoves, plan.moves.slice(0, plan.stages[0].end));
  assertCross(applyMoves(state, crossMoves));
  assert.deepEqual(solveWhiteCross(solved), []);
  const finished = solveBeginner3x3(solved);
  assert.equal(finished.algorithm, "");
  assert.ok(finished.stages.every(({ start, end, steps }) => start === 0 && end === 0 && steps.length === 0));
});

test("the beginner solver rejects impossible input, a different center frame and a cancelled solve", () => {
  assert.throws(() => solveBeginner3x3(solved.slice(0, -1)), /54/);
  assert.throws(() => solveBeginner3x3(applyMoves(solved, "x")), /trắng dưới/);
  const controller = new AbortController();
  controller.abort();
  assert.throws(() => solveBeginner3x3(solved, { signal: controller.signal }), { name: "AbortError" });
});
