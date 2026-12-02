import test from "node:test";
import assert from "node:assert/strict";
import { applyMoves, solvedFaces } from "../rubik-engine.mjs";
import { solveCfop } from "../rubik-cfop-solver.mjs";
import { makeMethodStageDrill, methodDrillInfo, SOLVE_DRILL_NOTATION_LIMIT } from "../rubik-method-drill.mjs";
import { verifySolvePlan } from "../rubik-solve-method.mjs";
import { loadProgress, saveSolveDrill } from "../rubik-progress.mjs";

test("method practice replays exactly from the selected stage's initial state", () => {
  const initial = applyMoves(solvedFaces(3), "R U F2 L D' B R2", 3);
  const raw = solveCfop(initial);
  const plan = verifySolvePlan("cfop", initial, { ...raw, algorithm: raw.moves.join(" ") });
  const stage = plan.stages.find((entry) => entry.start > 0 && entry.end > entry.start);
  assert.ok(stage);
  const drill = makeMethodStageDrill(initial, plan, stage.id, [-20, 125]);
  assert.equal(drill.facelets, applyMoves(initial, raw.moves.slice(0, stage.start), 3));
  assert.equal(drill.algorithm, raw.moves.slice(stage.start, stage.end).join(" "));
  assert.equal(drill.target, applyMoves(initial, raw.moves.slice(0, stage.end), 3));
  assert.equal(applyMoves(drill.facelets, drill.algorithm, 3), drill.target);
  assert.equal(drill.first, stage.start + 1);
  assert.equal(drill.last, stage.end);
  assert.deepEqual(drill.camera, { pitch: -20, yaw: 125 });
  assert.equal(methodDrillInfo(drill).title, drill.title);
});

test("completed, unknown, malformed and overlong stages do not create drills", () => {
  const initial = solvedFaces(3);
  const stage = { id: "fast-solution", start: 0, end: 0 };
  const plan = { method: "fast", moves: [], stages: [stage] };
  assert.equal(makeMethodStageDrill(initial, plan, stage.id), null);
  assert.equal(makeMethodStageDrill(initial, plan, "missing"), null);
  assert.equal(makeMethodStageDrill(initial, { ...plan, moves: ["R", "R'"], stages: [{ ...stage, end: 2 }] }, stage.id), null);
  assert.equal(makeMethodStageDrill(initial, { ...plan, moves: ["q"], stages: [{ ...stage, end: 1 }] }, stage.id), null);
  const moves = Array.from({ length: SOLVE_DRILL_NOTATION_LIMIT }, () => "R2");
  assert.equal(makeMethodStageDrill(initial, { ...plan, moves, stages: [{ ...stage, end: moves.length }] }, stage.id), null);
  assert.equal(makeMethodStageDrill(initial, { ...plan, moves: ["R"], stages: [{ ...stage, start: -1, end: 1 }] }, stage.id), null);
});

test("drill labels are derived only from a recognized method and stage pair", () => {
  assert.equal(methodDrillInfo({ method: "beginner", stageId: "zz-line" }), null);
  assert.equal(methodDrillInfo({ method: "__proto__", stageId: "white-cross" }), null);
  const info = methodDrillInfo({ method: "zz", stageId: "zz-line", title: "Injected title" });
  assert.match(info.title, /EOLine/);
  assert.ok(info.goal && info.inspect);
});

test("stage practice persists alongside legacy loop drills in the same profile", () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key) || null, setItem: (key, value) => data.set(key, value) };
  const guest = loadProgress(null, storage);
  const cube = applyMoves(solvedFaces(3), "R");
  const legacy = { id: "loop", time: 100, facelets: cube, algorithm: "R'" };
  const valid = { ...legacy, id: "phase", time: 101, method: "zz", stageId: "zz-line" };
  assert.deepEqual(saveSolveDrill(guest.value, legacy), legacy);
  assert.deepEqual(saveSolveDrill(guest.value, valid), valid);
  assert.equal(saveSolveDrill(guest.value, { ...legacy, algorithm: "?" }), null);
  assert.equal(guest.save(), true);
  assert.deepEqual(loadProgress(null, storage).value.solveDrills, [valid, legacy]);
  assert.deepEqual(loadProgress({ id: "separate" }, storage).value.solveDrills, []);
});
