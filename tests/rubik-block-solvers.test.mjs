import test from "node:test";
import assert from "node:assert/strict";
import { applyMoves, solvedFaces, scramble } from "../rubik-engine.mjs";
import { solvePetrus, solveZz, edgeOrientationMask, placedPieces, petrusWide, zzLine } from "../rubik-block-solvers.mjs";
import { solveCfop } from "../rubik-cfop-solver.mjs";
import { describePhaseProgress } from "../rubik-method-lessons.mjs";
import { verifySolvePlan } from "../rubik-solve-method.mjs";

const solved = solvedFaces(3);

test("ZZ and Petrus satisfy their specific milestones across random states", () => {
  let seed = 181207;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 160; i++) {
    const initial = applyMoves(solved, scramble(3, 13 + i % 25, random));
    for (const [id, solve, restricted, milestone, pieces] of [
      ["zz", solveZz, ["zz-left", "zz-right"], "zz-line", zzLine],
      ["petrus", solvePetrus, ["petrus-f2l"], "petrus-eo", petrusWide]
    ]) {
      const raw = solve(initial);
      const plan = verifySolvePlan(id, initial, { algorithm: raw.moves.join(" "), stages: raw.stages });
      assert.equal(applyMoves(initial, plan.moves), solved);
      const edgePhase = plan.stages.find((stage) => stage.id === milestone);
      const position = applyMoves(initial, plan.moves.slice(0, edgePhase.end));
      assert.ok(placedPieces(position, pieces));
      assert.equal(edgeOrientationMask(position), 0);
      for (const stage of plan.stages) {
        if (restricted.includes(stage.id)) {
          const allowed = stage.id === "zz-left" ? "ULR" : "UR";
          assert.ok(plan.moves.slice(stage.start, stage.end).every((turn) => allowed.includes(turn[0])));
        }
        const target = applyMoves(initial, plan.moves.slice(0, stage.end));
        const progress = describePhaseProgress(id, stage.id, target);
        assert.equal(progress.done, progress.total, id + " " + stage.id);
      }
    }
  }
});

test("CFOP 2-look keeps independent edge and corner phases in OLL and PLL", () => {
  const initial = applyMoves(solved, "R U F2 L D' B R2");
  const raw = solveCfop(initial, { twoLook: true });
  const plan = verifySolvePlan("two-look", initial, { algorithm: raw.moves.join(" "), stages: raw.stages });
  assert.deepEqual(plan.stages.slice(-4).map(({ id }) => id), ["oll-edges", "oll-corners", "pll-corners", "pll-edges"]);
  assert.notDeepEqual(plan.moves, solveCfop(initial).moves);
  assert.equal(applyMoves(initial, plan.moves), solved);
  for (const method of [solvePetrus, solveZz, (state) => solveCfop(state, { twoLook: true })]) {
    assert.deepEqual(method(solved).moves, []);
  }
});
