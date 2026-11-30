import test from "node:test";
import assert from "node:assert/strict";
import { applyMoves, FACE_ORDER, solvedFaces } from "../rubik-engine.mjs";
import { loadProgress, saveSolveDraft, saveSolveSession } from "../rubik-progress.mjs";

const initial = applyMoves(solvedFaces(), "R U F2");
const solution = "F2 U' R'";
const account = { id: "example" };

function memoryStorage() {
  const data = new Map();
  return { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) };
}

test("Rubik scan drafts retain partial colors, accepted faces and uncertainty without photo data", () => {
  const storage = memoryStorage();
  const progress = loadProgress(account, storage);
  const facelets = Array.from({ length: 54 }, (_, index) => index % 9 === 4 || index >= 18 && index < 27 ? initial[index] : "");
  const uncertain = facelets.map((_, index) => index === 19);
  const draft = { facelets, accepted: ["F", "U", "F"], current: "R", uncertain, preview: "data:image/png;base64,photo" };
  const expected = { version: 1, facelets: [...facelets], accepted: ["F"], current: "R", uncertain: [...uncertain] };
  assert.deepEqual(saveSolveDraft(progress.value, draft), expected);
  facelets[19] = "";
  uncertain[19] = false;
  assert.equal(progress.save(), true);
  assert.deepEqual(loadProgress(account, storage).value.solveDraft, expected);
  assert.equal(loadProgress(null, storage).value.solveDraft, null);
  assert.doesNotMatch(storage.getItem(progress.key), /data:image/);
  assert.equal(saveSolveDraft(progress.value, null), null);
  progress.save();
  assert.equal(loadProgress(account, storage).value.solveDraft, null);
});

test("Rubik playback restores the selected state, checkpoint, mode and viewing angle", () => {
  const storage = memoryStorage();
  const progress = loadProgress(account, storage);
  const input = { facelets: initial, algorithm: solution, index: 1, angle: [-22, 391], mode: "faces",
    checkpoint: { index: 2, faces: ["F", "U", "F", "invalid"], pixels: "private" }, staleState: solvedFaces() };
  const expected = { version: 1, facelets: initial, algorithm: solution, index: 1, angle: [-22, 31], mode: "faces",
    checkpoint: { index: 2, faces: ["U", "F"] } };
  assert.deepEqual(saveSolveSession(progress.value, input), expected);
  assert.equal(progress.save(), true);

  const restored = loadProgress(account, storage).value.solveSession;
  assert.deepEqual(restored, expected);
  assert.equal(applyMoves(restored.facelets, restored.algorithm.split(" ").slice(0, restored.index)), applyMoves(initial, "F2"));
  assert.equal(applyMoves(restored.facelets, restored.algorithm.split(" ").slice(0, restored.checkpoint.index)), applyMoves(initial, "F2 U'"));
  assert.equal(loadProgress({ id: "other-account" }, storage).value.solveSession, null);
  assert.equal(saveSolveSession(progress.value, null), null);
  assert.equal(progress.value.solveSession, null);
});

test("legacy progress and invalid new extensions can load independently", () => {
  const storage = memoryStorage();
  const { key } = loadProgress(null, storage);
  const legacyRecord = { id: "record-1", puzzle: "3x3x3", ms: 31000, time: 1000, scramble: "F2 U R", penalty: "ok" };
  const legacyDrill = { id: "drill-1", time: 2000, facelets: initial, algorithm: solution };
  const previous = { version: 1, records: [legacyRecord], solveDrills: [legacyDrill], lessons: { notation: 500 } };
  storage.setItem(key, JSON.stringify(previous));
  const state = loadProgress(null, storage).value;
  assert.equal(state.solveDraft, null);
  assert.equal(state.solveSession, null);
  assert.deepEqual(state.solveDrills, [legacyDrill]);
  const impossible = [...solvedFaces()];
  [impossible[5], impossible[10]] = [impossible[10], impossible[5]];
  storage.setItem(key, JSON.stringify({ ...previous, solveDraft: { version: 2, facelets: [...initial], accepted: [...FACE_ORDER], current: "F" },
    solveSession: { version: 1, facelets: impossible.join(""), algorithm: "", index: 0 } }));
  assert.equal(loadProgress(null, storage).value.solveDraft, null);
  assert.equal(loadProgress(null, storage).value.solveSession, null);
  assert.deepEqual(loadProgress(null, storage).value.records, [legacyRecord]);
  assert.equal(loadProgress(null, storage).value.lessons.notation, 500);

  assert.equal(saveSolveSession(state, { facelets: initial, algorithm: "R", index: 0 }), null);
  assert.equal(saveSolveSession(state, { facelets: initial, algorithm: solution, index: 4 }), null);
  assert.equal(saveSolveDraft(state, { facelets: new Array(54), accepted: [], current: "F" }), null);
  assert.deepEqual(saveSolveSession(state, { facelets: solvedFaces(), algorithm: "", index: 0, checkpoint: { index: 4, faces: ["F"] } }),
    { version: 1, facelets: solvedFaces(), algorithm: "", index: 0, mode: "step" });
});
