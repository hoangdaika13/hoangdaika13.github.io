import { FACE_ORDER, validateFacelets } from "./rubik-engine.mjs?v=6";
import { solveByMethod, solveMethodIds, verifySolvePlan } from "./rubik-solve-method.mjs?v=1";

export function summarizeSolvePlan({ moves, stages }) {
  const byFace = Object.fromEntries(Array.from(FACE_ORDER, (face) => [face, 0]));
  let halfTurns = 0;
  for (const move of moves) {
    byFace[move[0]] += 1;
    if (move.endsWith("2")) halfTurns += 1;
  }
  return {
    turns: moves.length,
    quarterTurns: moves.length + halfTurns,
    halfTurns,
    quarterTurnMoves: moves.length - halfTurns,
    activeStages: stages.filter(({ start, end }) => end > start).length,
    totalStages: stages.length,
    byFace
  };
}

function knownPlan(facelets, method, plan) {
  if (plan?.method !== method) return undefined;
  try {
    return verifySolvePlan(method, facelets, plan);
  } catch {
    return undefined;
  }
}

export async function compareSolvePlans(facelets, {
  methods = solveMethodIds, cachedPlans = new Map(), signal, onUpdate, solve = solveByMethod
} = {}) {
  signal?.throwIfAborted();
  const input = validateFacelets(facelets);
  if (!input.ok || input.facelets !== facelets) {
    throw new Error(input.error || "Đặt khối theo hướng chuẩn trước khi so sánh lời giải.");
  }
  const selected = [...new Set(methods)];
  if (selected.some((method) => !solveMethodIds.includes(method))) {
    throw new Error("Không nhận ra phương pháp cần so sánh.");
  }
  const rows = new Map();
  function report(row) {
    signal?.throwIfAborted();
    rows.set(row.method, row);
    onUpdate?.(row);
  }

  for (const method of selected) report({ method, status: "queued" });
  // The two-phase solver warms up a larger search table. Finish the staged
  // methods first so those results can be used while the last search runs.
  const queue = selected.filter((method) => method !== "fast");
  if (selected.includes("fast")) queue.push("fast");

  for (const method of queue) {
    signal?.throwIfAborted();
    let plan = knownPlan(facelets, method, cachedPlans.get(method));
    if (!plan) {
      report({ method, status: "running" });
      try {
        signal?.throwIfAborted();
        plan = await solve(method, facelets, { signal });
      } catch (error) {
        report({ method, status: "error", error: error?.message || "Chưa tính được lời giải này." });
        continue;
      }
    }
    report({ method, status: "ready", plan, summary: summarizeSolvePlan(plan) });
  }
  signal?.throwIfAborted();
  return [...rows.values()];
}
