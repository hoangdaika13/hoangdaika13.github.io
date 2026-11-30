import test from "node:test";
import assert from "node:assert/strict";
import { applyMoves, solvedFaces } from "../rubik-engine.mjs";
import { mergeRecords, solveScore } from "../rubik-progress.mjs";
import {
  cfopWeeklySolves, completeSplitMarks, recentCfopComparison, splitDurations, verifiedCfopStages
} from "../rubik-timing.mjs";

function solve(id, time, overrides = {}) {
  return {
    id, time, puzzle: "3x3x3", method: "cfop", splitSource: "manual",
    ms: 15000, scramble: "R U", penalty: "ok", splits: [2000, 9000, 12000, 15000],
    ...overrides
  };
}

test("finishing after three manual marks records the fourth at the exact raw total", () => {
  const marks = [1000, 6500, 8000];
  assert.deepEqual(completeSplitMarks(marks, 10000), [1000, 6500, 8000, 10000]);
  assert.deepEqual(marks, [1000, 6500, 8000]);
  assert.deepEqual(completeSplitMarks(marks.slice(0, 2), 10000), [1000, 6500]);

  const record = solve("cfop", 1000, { penalty: "+2" });
  assert.deepEqual(mergeRecords([], [record]), [record]);
  assert.deepEqual(splitDurations(record), [2000, 7000, 3000, 3000]);
  assert.equal(solveScore(record), 17000);
  assert.equal(splitDurations(solve("partial", 1000, { splits: [2000, 9000] })), null);
  assert.equal(splitDurations(solve("mismatch", 1000, { splits: [2000, 9000, 12000, 15001] })), null);
  assert.equal(splitDurations(solve("order", 1000, { splits: [2000, 12000, 9000, 15000] })), null);
});

test("comparison uses five prior completed CFOP times from the same puzzle and manual source", () => {
  const target = solve("latest", 10);
  const earlier = Array.from({ length: 7 }, (_, i) => solve("prior-" + i, i + 1, {
    splits: [2000 + i * 100, 9000, 12000, 15000]
  }));
  const extra = [
    solve("future", 12),
    solve("other-cube", 9, { puzzle: "4x4x4" }),
    solve("other-method", 9, { method: "roux" }),
    solve("model-source", 9, { splitSource: "model" }),
    solve("dnf", 9, { penalty: "DNF" }),
    solve("partial", 9, { splits: [2000] }),
    target
  ];
  assert.deepEqual(recentCfopComparison([...extra, ...earlier], target), {
    count: 5, averages: [2400, 6600, 3000, 3000]
  });
  assert.deepEqual(recentCfopComparison(extra, target), { count: 0, averages: [] });
});

test("weekly practice counts actual CFOP attempts in four local Monday buckets", () => {
  const now = +new Date(2026, 4, 20, 12);
  const rows = [
    solve("previous-month", +new Date(2026, 3, 26, 23)),
    solve("first-boundary", +new Date(2026, 3, 27)),
    solve("last-week", +new Date(2026, 4, 11), { penalty: "DNF", splits: [] }),
    solve("this-week", +new Date(2026, 4, 18, 10), { splits: [2000] }),
    solve("future", +new Date(2026, 4, 21)),
    solve("regular", +new Date(2026, 4, 18, 11), { method: undefined }),
    solve("other-cube", +new Date(2026, 4, 18, 11), { puzzle: "4x4x4" })
  ];
  assert.deepEqual(cfopWeeklySolves(rows, "3x3x3", now), [
    { start: +new Date(2026, 3, 27), count: 1 },
    { start: +new Date(2026, 4, 4), count: 0 },
    { start: +new Date(2026, 4, 11), count: 1 },
    { start: +new Date(2026, 4, 18), count: 1 }
  ]);
});

test("model checkpoints distinguish aligned cross, two layers, yellow top and solved state", () => {
  const start = solvedFaces(3);
  const faces = (moves) => applyMoves(start, moves);
  assert.deepEqual(verifiedCfopStages(""), []);
  assert.deepEqual(verifiedCfopStages(faces("x")), []);
  assert.deepEqual(verifiedCfopStages(faces("D")), []);
  assert.deepEqual(verifiedCfopStages(faces("U R U' R'")), ["cross"]);
  assert.deepEqual(verifiedCfopStages(faces("R U R' U R U2 R'")), ["cross", "f2l"]);
  assert.deepEqual(verifiedCfopStages(faces("U")), ["cross", "f2l", "oll"]);
  assert.deepEqual(verifiedCfopStages(start), ["cross", "f2l", "oll", "pll"]);
});
