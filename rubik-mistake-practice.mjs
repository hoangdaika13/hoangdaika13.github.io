import { applyMoves, validateFacelets } from "./rubik-engine.mjs?v=6";
import { methodDrillInfo } from "./rubik-method-drill.mjs?v=1";

export const RUBIK_MISTAKE_LIMIT = 60;

const validId = (value) => typeof value === "string" && /^[a-z0-9-]{1,80}$/i.test(value);
const validTime = (value) => Number.isSafeInteger(value) && value > 0 && value <= 8.64e15;
const isFaceTurn = (value) => typeof value === "string" && /^[URFDLB](?:'|2)?$/u.test(value);
const count = (value, fallback) => Number.isSafeInteger(value) && value >= fallback ? value : fallback;
const increment = (value) => Math.min(Number.MAX_SAFE_INTEGER, value + 1);

function readEntry(input) {
  if (!input || !validId(input.id) || !validTime(input.time) || !["manual", "camera"].includes(input.source) ||
      !isFaceTurn(input.intendedMove) || !isFaceTurn(input.reportedMove) || input.intendedMove === input.reportedMove ||
      typeof input.before !== "string" || !/^[URFDLB]{54}$/.test(input.before) || !methodDrillInfo(input)) return null;
  const { id, before, intendedMove, reportedMove, method, stageId, time, source } = input;
  const validation = validateFacelets(before);
  if (!validation.ok || before !== validation.facelets) return null;
  if (applyMoves(before, intendedMove, 3) === applyMoves(before, reportedMove, 3)) return null;

  const clean = { id, before, intendedMove, reportedMove, method, stageId, time, source,
    occurrences: count(input.occurrences, 1), completions: count(input.completions, 0) };
  if (validTime(input.lastPracticed)) clean.lastPracticed = input.lastPracticed;
  return clean;
}

function caseKey({ before, intendedMove, reportedMove, method, stageId }) {
  return [before, intendedMove, reportedMove, method, stageId].join("|");
}

export function readRubikMistakes(raw) {
  if (!Array.isArray(raw)) return [];
  const entries = raw.slice(0, RUBIK_MISTAKE_LIMIT * 4).map(readEntry).filter(Boolean).sort((a, b) => b.time - a.time);
  const cases = new Set();
  const ids = new Set();
  const clean = [];
  for (const entry of entries) {
    const key = caseKey(entry);
    if (cases.has(key) || ids.has(entry.id)) continue;
    cases.add(key);
    ids.add(entry.id);
    clean.push(entry);
    if (clean.length === RUBIK_MISTAKE_LIMIT) break;
  }
  return clean;
}

export function recordRubikMistake(items, evidence) {
  const entry = readEntry(evidence);
  if (!entry || entry.source === "camera" && evidence.confirmedFacelets !== applyMoves(entry.before, entry.reportedMove, 3)) return null;

  const history = readRubikMistakes(items);
  const key = caseKey(entry);
  const previous = history.find((item) => caseKey(item) === key);
  if (history.some((item) => item.id === entry.id && item !== previous)) return null;
  if (previous?.id === entry.id && previous.time === entry.time) return { items: history, record: previous };

  const latest = previous && previous.time > entry.time ? previous : entry;
  const record = {
    ...latest, id: previous?.id || entry.id, occurrences: increment(previous?.occurrences || 0),
    completions: previous?.completions || 0
  };
  delete record.lastPracticed;
  if (previous?.lastPracticed) record.lastPracticed = previous.lastPracticed;
  const updated = [record, ...history.filter((item) => item !== previous)].sort((a, b) => b.time - a.time).slice(0, RUBIK_MISTAKE_LIMIT);
  return updated.includes(record) ? { items: updated, record } : null;
}

export function completeRubikMistake(items, id, time) {
  if (!validId(id) || !validTime(time)) return null;
  const history = readRubikMistakes(items);
  const previous = history.find((item) => item.id === id);
  if (!previous || time < previous.time) return null;
  if (previous.lastPracticed && time <= previous.lastPracticed) return { items: history, record: previous };

  const record = { ...previous, completions: increment(previous.completions), lastPracticed: time };
  return { items: history.map((item) => item === previous ? record : item), record };
}

export function makeMistakeDrill(input) {
  const record = readEntry(input);
  if (!record) return null;
  const { before: facelets, intendedMove: algorithm, reportedMove, method, stageId } = record;
  const lesson = methodDrillInfo(record);
  return {
    facelets, algorithm, reportedMove, method, stageId,
    target: applyMoves(facelets, algorithm, 3), wrongState: applyMoves(facelets, reportedMove, 3),
    title: "Ôn nước " + algorithm, stageTitle: lesson.title, methodLabel: lesson.methodLabel,
    goal: "Thực hiện nước theo hướng dẫn rồi đối chiếu lớp vừa xoay với trạng thái đích."
  };
}
