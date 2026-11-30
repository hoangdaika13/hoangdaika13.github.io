import * as engine from "./rubik-engine.mjs?v=6";
import { CFOP_STAGES, verifiedCfopStages } from "./rubik-timing.mjs?v=1";

const centersOf = (state) => [...engine.FACE_ORDER].map((_, index) => state[index * 9 + 4]).join("");

export function orientSolverState(facelets) {
  // Rotate the physical state, keeping sticker identities, instead of renaming its colors.
  const attempts = [facelets];
  const seen = new Set([centersOf(facelets)]);
  for (const state of attempts) {
    if (centersOf(state) === engine.FACE_ORDER) return state;
    for (const axis of ["x", "y", "z"]) {
      const next = engine.applyMoves(state, axis, 3);
      const centers = centersOf(next);
      if (!seen.has(centers)) {
        attempts.push(next);
        seen.add(centers);
      }
    }
  }
  return null;
}

export function solutionCheckpoints(initial, moves) {
  if (!moves.length) return [];
  const checkpoints = [];
  const seen = new Set();
  let state = initial;
  for (let index = 0; index < moves.length; index++) {
    const reached = verifiedCfopStages(state);
    for (const { id, label } of CFOP_STAGES) {
      if (reached.includes(id) && !seen.has(id)) {
        seen.add(id);
        checkpoints.push({ index, label });
      }
    }
    state = engine.applyMoves(state, moves[index], 3);
  }
  if (engine.isSolved(state, 3)) checkpoints.push({ index: moves.length, label: "Giải xong" });
  return checkpoints;
}

export function solutionSegment(facelets, moves, first, last, angle) {
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || first > last || last > moves.length) return null;
  const segment = {
    facelets: engine.applyMoves(facelets, moves.slice(0, first - 1), 3),
    algorithm: moves.slice(first - 1, last).join(" ")
  };
  if (angle) segment.camera = { pitch: angle[0], yaw: angle[1] };
  return segment;
}
