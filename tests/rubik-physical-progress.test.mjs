import test from "node:test";
import assert from "node:assert/strict";
import { applyMoves, solvedFaces } from "../rubik-engine.mjs";
import { loadProgress, mergeRecords, saveSolveDrill } from "../rubik-progress.mjs";

const originalSolve = {
  id: "local-3", puzzle: "3x3x3", ms: 17550, time: 1680000000000, scramble: "R U F2", penalty: "+2"
};

test("CFOP splits migrate alongside classic Rubik records and retain partial marks", () => {
  const timed = { ...originalSolve, id: "timed", method: "cfop", splitSource: "manual", splits: [2260, 8800, 13110, 17550] };
  const partial = { ...timed, id: "partial", splits: [2120] };
  const malformed = { ...timed, id: "invalid", splits: [2000, 8000, 1200, 17550] };
  const wrongFinish = { ...timed, id: "early", splits: [2000, 8000, 12300, 17300] };
  const wrongPuzzle = { ...timed, id: "other", puzzle: "4x4x4" };
  const merged = mergeRecords([], [originalSolve, timed, partial, malformed, wrongFinish, wrongPuzzle]);
  assert.deepEqual(merged[0], originalSolve);
  assert.deepEqual(merged[1], timed);
  assert.deepEqual(merged[2], partial);
  assert.deepEqual(merged.slice(3), [
    { ...originalSolve, id: "invalid" }, { ...originalSolve, id: "early" },
    { ...originalSolve, id: "other", puzzle: "4x4x4" }
  ]);
  assert.notEqual(merged[1].splits, timed.splits);
});

test("Physical-cube practice retains the exact starting state and angle within its account", () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) };
  const guest = loadProgress(null, storage);
  const facelets = applyMoves(solvedFaces(3), "R U F2", 3);
  const candidate = {
    id: "solve-segment-1", time: 1680000000000, facelets, algorithm: "F2 U' R'",
    camera: { pitch: 20, yaw: 386 }, photo: "data:image/png;base64,fixture"
  };
  const expected = {
    id: candidate.id, time: candidate.time, facelets, algorithm: candidate.algorithm, camera: { pitch: 20, yaw: 26 }
  };
  assert.equal(saveSolveDrill(guest.value, { ...candidate, facelets: facelets.replace("D", "R") }), null);
  assert.deepEqual(saveSolveDrill(guest.value, candidate), expected);
  saveSolveDrill(guest.value, { ...candidate, time: candidate.time + 1 });
  assert.equal(guest.save(), true);
  const saved = loadProgress(null, storage).value.solveDrills;
  assert.deepEqual(saved, [{ ...expected, time: candidate.time + 1 }]);
  assert.equal(applyMoves(saved[0].facelets, saved[0].algorithm, 3), solvedFaces(3));
  assert.deepEqual(loadProgress({ id: "another-user" }, storage).value.solveDrills, []);
  assert.equal(data.get("hh.rubik.v1.guest").includes("data:image"), false);
});
