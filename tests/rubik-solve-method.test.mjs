import test from "node:test";
import assert from "node:assert/strict";
import { applyMoves, scramble, solvedFaces } from "../rubik-engine.mjs";
import { solveBeginner3x3 } from "../rubik-beginner-solver.mjs";
import { solveCfop } from "../rubik-cfop-solver.mjs";
import { loadProgress, saveSolveSession } from "../rubik-progress.mjs";
import { fastSolveStages, verifySolvePlan } from "../rubik-solve-method.mjs";

const initial = applyMoves(solvedFaces(3), "R U F2 L D' B R2", 3);

test("methods verify independent checkpoint paths for the same cubes", () => {
  let seed = 901936;
  function next() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < 64; i++) {
    const start = applyMoves(solvedFaces(3), scramble(3, 12 + i % 15, next), 3);
    const beginner = solveBeginner3x3(start);
    const cfop = solveCfop(start);
    const layered = verifySolvePlan("beginner", start, { ...beginner, algorithm: beginner.moves.join(" ") });
    const pairs = verifySolvePlan("cfop", start, { ...cfop, algorithm: cfop.moves.join(" ") });
    assert.equal(layered.stages.length, 7);
    assert.equal(pairs.stages.filter((stage) => stage.id.startsWith("f2l-")).length, 4);
    assert.equal(applyMoves(start, layered.moves), solvedFaces(3));
    assert.equal(applyMoves(start, pairs.moves), solvedFaces(3));
  }
});

test("stage verification rejects a solved sequence with incorrect checkpoints", () => {
  const raw = solveBeginner3x3(initial);
  const stages = raw.stages.map((stage, i) => ({ id: stage.id, start: 0, end: i === 6 ? raw.moves.length : 0 }));
  assert.throws(() => verifySolvePlan("beginner", initial, { algorithm: raw.moves.join(" "), stages }), /chưa xác nhận mục tiêu/);
  const fast = fastSolveStages(["R", "U", "F2", "D'"]);
  assert.equal(fast[0].phaseTwo, 1);
});

test("a saved CFOP session retains phase details and the active position", () => {
  const output = solveCfop(initial);
  const plan = verifySolvePlan("cfop", initial, { algorithm: output.moves.join(" "), stages: output.stages });
  const data = new Map();
  const storage = { getItem: (key) => data.get(key) || null, setItem: (key, value) => data.set(key, value) };
  const store = loadProgress(null, storage);
  saveSolveSession(store.value, {
    facelets: initial, method: plan.method, algorithm: plan.algorithm, index: 2, angle: [-20, -25],
    mode: "faces", stages: plan.stages
  });
  assert.equal(store.save(), true);
  const saved = loadProgress(null, storage).value.solveSession;
  assert.equal(saved.method, "cfop");
  assert.equal(saved.index, 2);
  assert.deepEqual(saved.stages, plan.stages);
  assert.deepEqual(verifySolvePlan(saved.method, initial, saved).stages, plan.stages);
});
