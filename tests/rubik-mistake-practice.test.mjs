import test from "node:test";
import assert from "node:assert/strict";
import { applyMoves, scramble, solvedFaces } from "../rubik-engine.mjs";
import {
  completeRubikMistake, makeMistakeDrill, readRubikMistakes, recordRubikMistake, RUBIK_MISTAKE_LIMIT
} from "../rubik-mistake-practice.mjs";

const before = applyMoves(solvedFaces(3), "U L'", 3);
const evidence = {
  id: "mistake-1", before, intendedMove: "R'", reportedMove: "R",
  method: "beginner", stageId: "white-cross", source: "manual", time: 100
};

test("a confirmed report becomes a drill from the exact position before the mistaken turn", () => {
  const { items, record } = recordRubikMistake([], evidence);
  const drill = makeMistakeDrill(items[0]);
  assert.equal(drill.facelets, before);
  assert.equal(drill.algorithm, "R'");
  assert.equal(drill.target, applyMoves(before, "R'", 3));
  assert.equal(drill.wrongState, applyMoves(before, "R", 3));
  assert.equal(record.source, "manual");
  assert.equal(record.occurrences, 1);
  assert.equal(record.completions, 0);
});

test("camera classification requires a canonical six-face state matching the declared turn", () => {
  const cameraEvidence = { ...evidence, source: "camera" };
  assert.equal(recordRubikMistake([], cameraEvidence), null);
  assert.equal(recordRubikMistake([], { ...cameraEvidence, confirmedFacelets: applyMoves(before, "R'", 3) }), null);
  const admitted = recordRubikMistake([], { ...cameraEvidence,
    confirmedFacelets: applyMoves(before, "R", 3), observedFaces: ["U", "R", "F", "D", "L", "B"] });
  assert.equal(admitted.record.source, "camera");
  assert.equal("confirmedFacelets" in admitted.record, false);
  assert.equal("observedFaces" in admitted.record, false);
});

test("identical mistakes share their practice count and retain a stable entry ID", () => {
  const first = recordRubikMistake([], evidence);
  const completed = completeRubikMistake(first.items, first.record.id, 120);
  const repeated = completeRubikMistake(completed.items, first.record.id, 120);
  assert.equal(repeated.record.completions, 1);
  const duplicate = recordRubikMistake(repeated.items, { ...evidence, id: "new", time: 200 });
  assert.equal(duplicate.items.length, 1);
  assert.equal(duplicate.record.id, evidence.id);
  assert.equal(duplicate.record.occurrences, 2);
  assert.equal(duplicate.record.completions, 1);
  assert.equal(duplicate.record.lastPracticed, 120);
  assert.equal(duplicate.record.time, 200);
  assert.equal(first.record.completions, 0);
  assert.equal(completeRubikMistake(duplicate.items, "missing", 210), null);
});

test("loading and recording reject invalid moves, stages and impossible cube states", () => {
  const impossible = [...solvedFaces(3)];
  [impossible[7], impossible[19]] = [impossible[19], impossible[7]];
  for (const record of [
    { ...evidence, id: "url/path" },
    { ...evidence, before: impossible.join("") },
    { ...evidence, before: applyMoves(before, "x", 3) },
    { ...evidence, reportedMove: evidence.intendedMove },
    { ...evidence, reportedMove: "M" },
    { ...evidence, stageId: "invented" }
  ]) {
    assert.equal(recordRubikMistake([], record), null);
    assert.equal(makeMistakeDrill(record), null);
    assert.deepEqual(readRubikMistakes([record]), []);
  }
});

test("the history keeps only the most recent bounded unique cases", () => {
  let seed = 181222;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const raw = Array.from({ length: RUBIK_MISTAKE_LIMIT + 7 }, (_, index) => ({
    ...evidence, time: index + 1, id: "mistake-" + index,
    before: applyMoves(solvedFaces(3), scramble(3, 15, random), 3)
  }));
  const loaded = readRubikMistakes(raw);
  assert.equal(loaded.length, RUBIK_MISTAKE_LIMIT);
  assert.equal(loaded[0].id, raw.at(-1).id);
  assert.equal(loaded.at(-1).time, 8);
});
