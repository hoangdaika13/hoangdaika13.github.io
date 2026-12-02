import test from "node:test";
import assert from "node:assert/strict";
import { applyMoves, solvedFaces } from "../rubik-engine.mjs";
import { solveBeginner3x3 } from "../rubik-beginner-solver.mjs";
import { compareSolvePlans, summarizeSolvePlan } from "../rubik-compare-plans.mjs";
import { fastSolveStages, verifySolvePlan } from "../rubik-solve-method.mjs";

const initial = applyMoves(solvedFaces(3), "R U F2");

function planFor(method, facelets, moves, stages) {
  return verifySolvePlan(method, facelets, { algorithm: moves.join(" "), stages });
}

function beginnerPlan(facelets) {
  const { moves, stages } = solveBeginner3x3(facelets);
  return planFor("beginner", facelets, moves, stages);
}

function fastPlan(facelets, moves) {
  return planFor("fast", facelets, moves, fastSolveStages(moves));
}

test("comparison reports exact face turns, quarter turns and active stages", () => {
  assert.deepEqual(summarizeSolvePlan({
    moves: ["R", "F2", "R'", "U2", "D"],
    stages: [{ start: 0, end: 0 }, { start: 0, end: 5 }]
  }), {
    turns: 5,
    quarterTurns: 7,
    halfTurns: 2,
    quarterTurnMoves: 3,
    activeStages: 1,
    totalStages: 2,
    byFace: { U: 1, R: 2, F: 1, D: 1, L: 0, B: 0 }
  });
});

test("methods use the same initial cube and a failure leaves other results available", async () => {
  const controller = new AbortController();
  const calls = [];
  const events = [];
  const rows = await compareSolvePlans(initial, {
    methods: ["fast", "zz", "beginner", "beginner"],
    signal: controller.signal,
    onUpdate: ({ method, status }) => events.push([method, status]),
    solve: async (method, facelets, { signal }) => {
      calls.push(method);
      assert.equal(facelets, initial);
      assert.equal(signal, controller.signal);
      if (method === "zz") throw new Error("Chưa tải được.");
      if (method === "beginner") return beginnerPlan(facelets);
      return fastPlan(facelets, ["F2", "U'", "R'"]);
    }
  });

  assert.deepEqual(calls, ["zz", "beginner", "fast"]);
  assert.deepEqual(events, [
    ["fast", "queued"], ["zz", "queued"], ["beginner", "queued"],
    ["zz", "running"], ["zz", "error"], ["beginner", "running"], ["beginner", "ready"],
    ["fast", "running"], ["fast", "ready"]
  ]);
  assert.deepEqual(rows.map(({ method, status }) => [method, status]), [
    ["fast", "ready"], ["zz", "error"], ["beginner", "ready"]
  ]);
  assert.equal(rows[1].error, "Chưa tải được.");
  for (const { plan } of rows.filter(({ status }) => status === "ready")) {
    assert.equal(applyMoves(initial, plan.moves), solvedFaces(3));
  }
});

test("valid cache results can be reused while a result for another cube is recomputed", async () => {
  const differentCube = applyMoves(solvedFaces(3), "R");
  const calls = [];
  const rows = await compareSolvePlans(initial, {
    methods: ["beginner", "fast"],
    cachedPlans: new Map([
      ["beginner", beginnerPlan(initial)],
      ["fast", fastPlan(differentCube, ["R'"])]
    ]),
    solve: async (method, facelets) => {
      calls.push(method);
      return fastPlan(facelets, ["F2", "U'", "R'"]);
    }
  });
  assert.deepEqual(calls, ["fast"]);
  assert.equal(rows[0].plan.method, "beginner");
  assert.equal(rows[1].plan.algorithm, "F2 U' R'");
});

test("aborting a comparison preserves reported results, stops the worker and skips the remaining methods", async () => {
  const controller = new AbortController();
  const calls = [];
  const events = [];
  let markStarted;
  const started = new Promise((resolve) => { markStarted = resolve; });
  const pending = compareSolvePlans(initial, {
    methods: ["beginner", "zz", "fast"],
    signal: controller.signal,
    onUpdate: ({ method, status }) => events.push([method, status]),
    solve: (method, facelets, { signal }) => {
      calls.push(method);
      if (method === "beginner") return Promise.resolve(beginnerPlan(facelets));
      return new Promise((_, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
        markStarted();
      });
    }
  });
  await started;
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.deepEqual(calls, ["beginner", "zz"]);
  assert.deepEqual(events.slice(-2), [["beginner", "ready"], ["zz", "running"]]);
});
