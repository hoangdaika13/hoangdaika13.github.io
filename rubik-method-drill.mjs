import { applyMoves, validateFacelets } from "./rubik-engine.mjs?v=6";
import { methodPhase, SOLVE_METHODS } from "./rubik-method-lessons.mjs?v=1";
import { solutionSegment } from "./rubik-solve-guide.mjs?v=1";

export const SOLVE_DRILL_NOTATION_LIMIT = 600;
const faceTurn = /^[URFDLB](?:'|2)?$/u;

export function methodDrillInfo(drill) {
  if (typeof drill?.method !== "string" || typeof drill.stageId !== "string" ||
      !Object.hasOwn(SOLVE_METHODS, drill.method)) return null;
  const lesson = methodPhase(drill.method, drill.stageId);
  if (!lesson) return null;
  const { title, goal, inspect } = lesson;
  return { method: drill.method, stageId: drill.stageId, methodLabel: SOLVE_METHODS[drill.method].label, title, goal, inspect };
}

export function makeMethodStageDrill(facelets, plan, stageId, angle) {
  const info = methodDrillInfo({ method: plan?.method, stageId });
  if (!info || !Array.isArray(plan.stages) || !Array.isArray(plan.moves)) return null;
  const stage = plan.stages.find((entry) => entry?.id === stageId);
  if (!stage || !Number.isInteger(stage.start) || !Number.isInteger(stage.end) ||
      stage.start < 0 || stage.end <= stage.start || stage.end > plan.moves.length ||
      !plan.moves.slice(0, stage.end).every((move) => typeof move === "string" && faceTurn.test(move))) return null;

  const validity = validateFacelets(facelets);
  if (!validity.ok || validity.facelets !== facelets) return null;

  const first = stage.start + 1;
  const last = stage.end;
  const camera = Array.isArray(angle) && angle.length === 2 && angle.every(Number.isFinite) && Math.abs(angle[0]) <= 90 ? angle : undefined;
  const segment = solutionSegment(facelets, plan.moves, first, last, camera);
  if (!segment || segment.algorithm.length > SOLVE_DRILL_NOTATION_LIMIT) return null;
  const target = applyMoves(segment.facelets, segment.algorithm, 3);
  if (target === segment.facelets) return null;
  return { ...segment, ...info, target, first, last };
}
