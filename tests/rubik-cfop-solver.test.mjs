import test from "node:test";
import assert from "node:assert/strict";
import { CASES } from "../rubik-cases.mjs";
import { applyMoves, scramble, solvedFaces } from "../rubik-engine.mjs";
import { solveCfop } from "../rubik-cfop-solver.mjs";
import { verifiedCfopStages } from "../rubik-timing.mjs";

const solved = solvedFaces(3);
const slotStickers = {
  FR: [29, 26, 15, 23, 12], FL: [27, 44, 24, 21, 41],
  BL: [33, 53, 42, 50, 39], BR: [35, 17, 51, 48, 14]
};
const stageIds = ["cross", "f2l-fr", "f2l-fl", "f2l-bl", "f2l-br", "oll", "pll", "auf"];

function randomFor(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

test("CFOP completes a canonical cube through genuine Cross, each F2L slot, OLL, PLL and AUF", () => {
  const random = randomFor(86739);
  for (let i = 0; i < 96; i++) {
    const start = applyMoves(solved, scramble(3, 25, random), 3);
    const { moves, stages } = solveCfop(start);
    assert.deepEqual(stages.map(({ id }) => id), stageIds);
    assert.ok(moves.every((move) => /^[URFDLB](?:2|')?$/u.test(move)));
    assert.equal(applyMoves(start, moves, 3), solved);
    const fixedSlots = [];
    let previousEnd = 0;
    for (const { id, start: begin, end, slot, blocks } of stages) {
      assert.equal(begin, previousEnd);
      assert.ok(end >= begin);
      previousEnd = end;
      const reached = applyMoves(start, moves.slice(0, end), 3);
      const verified = verifiedCfopStages(reached);
      if (slot) {
        let blockEnd = begin;
        for (const block of blocks) {
          assert.equal(block.start, blockEnd);
          const state = applyMoves(start, moves.slice(0, block.end), 3);
          assert.ok(verifiedCfopStages(state).includes("cross"));
          assert.ok(fixedSlots.every((index) => state[index] === solved[index]));
          blockEnd = block.end;
        }
        assert.equal(blockEnd, end);
        assert.ok(end === begin || blocks.at(-1)?.kind === "insert");
        fixedSlots.push(...slotStickers[slot]);
      }
      assert.ok(verified.includes("cross"));
      assert.ok(fixedSlots.every((index) => reached[index] === solved[index]));
      if (id === "f2l-br") assert.ok(verified.includes("f2l"));
      if (id === "oll" || id === "pll") assert.ok(verified.includes("oll"));
      if (id === "pll") assert.ok(["", "U", "U2", "U'"].some((move) => applyMoves(reached, move, 3) === solved));
    }
    assert.equal(previousEnd, moves.length);
  }
});

test("CFOP recognizes catalogue OLL and PLL cases with an upper-layer offset", () => {
  for (const item of CASES.filter(({ group }) => group === "oll" || group === "pll")) {
    for (const up of ["", "U", "U2", "U'"]) {
      const start = applyMoves(solved, item.setup + " " + up, 3);
      const { moves, stages } = solveCfop(start);
      const phase = stages.find(({ id }) => id === item.group);
      assert.ok(phase.end > phase.start, item.id);
      assert.ok(phase.caseId?.startsWith(item.group + "-"), item.id);
      assert.equal(applyMoves(start, moves, 3), solved, item.id);
    }
  }
});

test("CFOP separates final top alignment and skips work already done", () => {
  const plan = solveCfop(applyMoves(solved, "U2", 3));
  assert.deepEqual(plan.moves, ["U2"]);
  assert.deepEqual(plan.stages.slice(0, -1).map(({ end }) => end), Array(7).fill(0));
  assert.equal(plan.stages.at(-1).end, 1);
  assert.equal(solveCfop(solved).moves.length, 0);
  assert.throws(() => solveCfop(solved.replace("U", "B")), /9 ô/u);
  const request = new AbortController();
  request.abort();
  assert.throws(() => solveCfop(solved, { signal: request.signal }), { name: "AbortError" });
});
