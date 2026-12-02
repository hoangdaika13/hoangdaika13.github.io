import { applyMoves, FACE_ORDER, parseMoves, solve3x3, solvedFaces } from "./rubik-engine.mjs?v=6";
import { describeMethodBlock } from "./rubik-method-lessons.mjs?v=1";
import { edgeOrientationMask, placedPieces, petrusBlock, petrusWide, zzLeft, zzLine } from "./rubik-block-solvers.mjs?v=1";

const f2lOrder = ["cross", "f2l-fr", "f2l-fl", "f2l-bl", "f2l-br"];
const cornerLast = ["oll-corners", "pll-corners", "pll-edges"];
export const solveNotationLimit = 2400;

const planOrder = {
  beginner: ["white-cross", "first-layer", "middle-layer", "yellow-cross", "yellow-face", "last-corners", "last-edges"],
  "two-look": [...f2lOrder, "oll-edges", ...cornerLast],
  cfop: [...f2lOrder, "oll", "pll", "auf"],
  zz: ["zz-line", "zz-left", "zz-right", ...cornerLast],
  petrus: ["petrus-block", "petrus-wide", "petrus-eo", "petrus-f2l", ...cornerLast],
  fast: ["fast-solution"]
};

export const solveMethodIds = Object.freeze(Object.keys(planOrder));

const movePattern = /^[URFDLB](?:'|2)?$/;
const allowedPhase2 = /^(?:[UD](?:'|2)?|[RLFB]2)$/;
const cleanText = (value, limit) => typeof value === "string" ? value.trim().slice(0, limit) : "";
const keys = (stage) => ({ start: stage.start, end: stage.end });
const rangeFits = (range, start, end) => Number.isInteger(range?.start) && Number.isInteger(range.end) &&
  range.start >= start && range.end >= range.start && range.end <= end;

export function normalizeSolveStages(method, stages, movesLength) {
  const order = planOrder[method];
  if (!order || !Array.isArray(stages) || !stages.length || stages.length > order.length) return [];
  const ids = new Set();
  const normalized = [];
  let cursor = 0;
  for (const stage of stages) {
    if (!order.includes(stage?.id) || ids.has(stage.id) || !rangeFits(stage, cursor, movesLength) || stage.start !== cursor) return [];
    const clean = { id: stage.id, ...keys(stage) };
    ids.add(stage.id);
    cursor = stage.end;
    for (const name of ["title", "goal", "check"]) {
      const value = cleanText(stage[name], 220);
      if (value) clean[name] = value;
    }
    if (/^[a-z0-9-]{1,60}$/.test(stage.caseId || "")) clean.caseId = stage.caseId;
    if (["FR", "FL", "BL", "BR"].includes(stage.slot)) clean.slot = stage.slot;
    if (Number.isInteger(stage.phaseTwo) && stage.phaseTwo >= 0 && stage.phaseTwo <= movesLength) clean.phaseTwo = stage.phaseTwo;
    if (Array.isArray(stage.steps)) {
      clean.steps = stage.steps.filter((step) => rangeFits(step, stage.start, stage.end) && step.end > step.start)
        .slice(0, 70).map((step) => ({ ...keys(step), title: cleanText(step.title, 120), detail: cleanText(step.detail, 420) }));
    }
    if ((method === "cfop" || method === "two-look") && Array.isArray(stage.blocks)) {
      clean.steps = stage.blocks.filter((step) => rangeFits(step, stage.start, stage.end) && step.end > step.start)
        .slice(0, 40).flatMap((step) => {
          const instruction = describeMethodBlock(method, stage, step);
          return instruction ? [{ ...keys(step), ...instruction }] : [];
        });
    }
    normalized.push(clean);
  }
  return cursor === movesLength ? normalized : [];
}

export function fastSolveStages(moves) {
  let phaseTwo = moves.length;
  while (phaseTwo > 0 && allowedPhase2.test(moves[phaseTwo - 1])) phaseTwo -= 1;
  return [{ id: "fast-solution", start: 0, end: moves.length, phaseTwo }];
}

const sideFaces = [..."FRBL"];
const faceIs = (state, face, indices) => {
  const offset = FACE_ORDER.indexOf(face) * 9;
  return indices.every((i) => state[offset + i] === face);
};
const faceIndices = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const crossIndices = [1, 3, 5, 7];
const crossIs = (state) => faceIs(state, "D", crossIndices) && sideFaces.every((face) => faceIs(state, face, [7]));
const firstLayerIs = (state) => faceIs(state, "D", faceIndices) && sideFaces.every((face) => faceIs(state, face, [6, 7, 8]));
const middleLayerIs = (state) => firstLayerIs(state) && sideFaces.every((face) => faceIs(state, face, [3, 5]));
const orientedTopIs = (state) => middleLayerIs(state) && faceIs(state, "U", faceIndices);
const cornerPlacementIs = (state) => orientedTopIs(state) && sideFaces.every((face) => faceIs(state, face, [0, 2]));
const slotEnds = {
  FR: ["F", [5, 8], "R", [3, 6], 2],
  FL: ["F", [3, 6], "L", [5, 8], 0],
  BL: ["B", [5, 8], "L", [3, 6], 6],
  BR: ["B", [3, 6], "R", [5, 8], 8]
};

function slotIs(state, slot) {
  const [a, aIndices, b, bIndices, bottom] = slotEnds[slot];
  return faceIs(state, a, aIndices) && faceIs(state, b, bIndices) && faceIs(state, "D", [bottom]);
}

export function verifySolvePlan(method, initial, raw) {
  if (!solveMethodIds.includes(method) || typeof raw?.algorithm !== "string" || raw.algorithm.length > solveNotationLimit) {
    throw new Error("Phương pháp này chưa trả về lời giải hợp lệ.");
  }
  const moves = parseMoves(raw.algorithm, 3);
  if (moves.some((move) => !movePattern.test(move))) throw new Error("Lời giải có ký hiệu nằm ngoài hướng cầm chuẩn.");
  const algorithm = moves.join(" ");
  if (applyMoves(initial, moves, 3) !== solvedFaces(3)) throw new Error("Lời giải chưa đưa khối về đúng trạng thái hoàn thành.");

  const stages = normalizeSolveStages(method, raw.stages, moves.length);
  const expectedIds = planOrder[method];
  if (stages.length !== expectedIds.length || !expectedIds.every((id) => stages.some((stage) => stage.id === id))) {
    throw new Error("Thiếu bước kiểm chứng cho phương pháp đã chọn.");
  }
  if (method === "fast") return { method, algorithm, moves, stages: fastSolveStages(moves) };

  let state = initial;
  const completedSlots = [];
  const stageKind = (id) => id.startsWith("f2l-") ? "f2l" : id;
  const expectedOrder = expectedIds.map(stageKind);
  for (const [index, stage] of stages.entries()) {
    const kind = stageKind(stage.id);
    if (kind !== expectedOrder[index]) throw new Error("Thứ tự các chặng giải chưa đúng.");
    state = applyMoves(state, moves.slice(stage.start, stage.end), 3);
    if (kind === "f2l") completedSlots.push(stage.id.slice(4).toUpperCase());
    const clean = {
      cross: () => crossIs(state),
      "white-cross": () => crossIs(state),
      "first-layer": () => firstLayerIs(state),
      "middle-layer": () => middleLayerIs(state),
      "yellow-cross": () => middleLayerIs(state) && faceIs(state, "U", crossIndices),
      "yellow-face": () => orientedTopIs(state),
      "last-corners": () => cornerPlacementIs(state),
      "last-edges": () => state === solvedFaces(3),
      f2l: () => crossIs(state) && completedSlots.every((slot) => slotIs(state, slot)),
      oll: () => orientedTopIs(state),
      "oll-edges": () => middleLayerIs(state) && faceIs(state, "U", crossIndices),
      "oll-corners": () => orientedTopIs(state),
      "pll-corners": () => cornerPlacementIs(state),
      "pll-edges": () => state === solvedFaces(3),
      "zz-line": () => placedPieces(state, zzLine) && edgeOrientationMask(state) === 0,
      "zz-left": () => placedPieces(state, [...zzLine, ...zzLeft]) && edgeOrientationMask(state) === 0,
      "zz-right": () => middleLayerIs(state) && edgeOrientationMask(state) === 0,
      "petrus-block": () => placedPieces(state, petrusBlock),
      "petrus-wide": () => placedPieces(state, petrusWide),
      "petrus-eo": () => placedPieces(state, petrusWide) && edgeOrientationMask(state) === 0,
      "petrus-f2l": () => middleLayerIs(state) && edgeOrientationMask(state) === 0,
      pll: () => [[], ["U"], ["U2"], ["U'"]].some((suffix) => applyMoves(state, suffix, 3) === solvedFaces(3)),
      auf: () => state === solvedFaces(3)
    }[kind]();
    if (!clean) throw new Error("Bộ mô phỏng chưa xác nhận mục tiêu ở chặng " + stage.id + ".");
  }
  return { method, algorithm, moves, stages };
}

export async function solveByMethod(method, facelets, { signal } = {}) {
  if (method === "fast") {
    const algorithm = await solve3x3(facelets, { signal });
    return verifySolvePlan(method, facelets, { algorithm, stages: fastSolveStages(parseMoves(algorithm, 3)) });
  }
  if (!solveMethodIds.includes(method)) throw new Error("Phương pháp giải này chưa được hỗ trợ.");
  const abortError = () => new DOMException("Đã hủy tính lời giải.", "AbortError");
  if (signal?.aborted) throw abortError();
  if (typeof Worker !== "function") throw new Error("Trình duyệt chưa hỗ trợ bộ giải nền.");
  const result = await new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./rubik-method-worker.mjs?v=1", import.meta.url), { type: "module" });
    function finish(error, result) {
      clearTimeout(deadline);
      signal?.removeEventListener("abort", cancel);
      worker.terminate();
      if (error) reject(error);
      else resolve(result);
    }
    const cancel = () => finish(abortError());
    const deadline = setTimeout(() => finish(new Error("Tính lời giải quá lâu. Hãy thử lại hoặc chọn Giải nhanh.")), 40000);
    signal?.addEventListener("abort", cancel, { once: true });
    worker.onmessage = ({ data }) => data?.error ? finish(new Error(data.error)) : finish(null, data);
    worker.onerror = (event) => {
      event.preventDefault();
      finish(new Error("Chưa tải được bộ giải cho phương pháp này. Hãy thử lại."));
    };
    worker.postMessage({ method, facelets });
  });
  return verifySolvePlan(method, facelets, result);
}
