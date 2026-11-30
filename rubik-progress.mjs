const SLUG = /^[a-z0-9][a-z0-9-]{0,59}$/i;
const STATUSES = ["learning", "known"];
const DAY = 86_400_000;
export const REVIEW_SESSION_SIZE = 5;
export const REVIEW_SESSION_COUNTS = Object.freeze([3, REVIEW_SESSION_SIZE, 10, 15]);
export const REVIEW_QUEUE_NAMES = Object.freeze({
  due: "Đến hạn", misses: "Hay nhầm", skips: "Bỏ qua gần đây", favorite: "Yêu thích"
});
const REVIEW_RESULTS = new Set(["correct", "incorrect", "skipped"]);
const REVIEW_REASONS = new Set([...Object.keys(REVIEW_QUEUE_NAMES), "new", "retry"]);
const PRACTICE_HISTORY_LIMIT = 2000;
const SOLVE_DRILL_LIMIT = 100;
const DRILL_FACES = "URFDLB";
const REVIEW_LAUNCH = /^[1-9a-z][0-9a-z]{0,9}$/;
const validKey = (id) => typeof id === "string" && SLUG.test(id) && !Object.hasOwn(Object.prototype, id);
const validIndexedKey = (key) => {
  const parts = /^(.*)--(exercise|0|[1-9]\d{0,2})$/.exec(key);
  return Boolean(parts && validKey(parts[1]));
};
const validHint = (level) => Number.isInteger(level) && level >= 0 && level <= 3;
const validTime = (time) => Number.isFinite(time) && time > 0 && time <= 8.64e15;
const empty = () => ({
  version: 1, last: {}, lessons: {}, lessonSteps: {}, lessonHints: {}, reviews: {}, sessions: {}, loops: {},
  history: [], records: [], solveDrills: [], labels: false, twoD: false
});

export function reviewSessionCount(count) {
  const number = Number(count);
  return REVIEW_SESSION_COUNTS.includes(number) ? number : REVIEW_SESSION_SIZE;
}

export function isReviewDue(review, now = Date.now()) {
  return Boolean(review && Number.isFinite(review.due) && review.due <= now &&
    (review.due > 0 || review.wrong > 0 || review.scheduled === true));
}

const validLaunch = (token) => typeof token === "string" && REVIEW_LAUNCH.test(token);

export function isNewReviewLaunch(session, token) {
  return validLaunch(token) && (!validLaunch(session?.launch) || parseInt(token, 36) > parseInt(session.launch, 36));
}

function validSession(session) {
  return Boolean(session && Array.isArray(session.ids) && session.ids.length <= (session.count ?? REVIEW_SESSION_SIZE) &&
    (session.count === undefined || REVIEW_SESSION_COUNTS.includes(session.count)) &&
    (session.kind === undefined || Object.hasOwn(REVIEW_QUEUE_NAMES, session.kind)) &&
    (session.reasons === undefined || Array.isArray(session.reasons) && session.reasons.length === session.ids.length &&
      session.reasons.every((reason) => REVIEW_REASONS.has(reason))) &&
    (session.ids.length > 0 || validLaunch(session.launch)) &&
    session.ids.every(validKey) && new Set(session.ids).size === session.ids.length &&
    Number.isInteger(session.index) && session.index >= 0 && session.index <= session.ids.length &&
    Array.isArray(session.results) && session.results.length === session.index &&
    session.results.every((result) => REVIEW_RESULTS.has(result)) && (session.group === "" || validKey(session.group)));
}

export function recordSessionResult(session, caseId, result) {
  if (!validKey(caseId) || !REVIEW_RESULTS.has(result) || !validSession(session) || session.ids[session.index] !== caseId) return false;
  session.results.push(result);
  session.index++;
  return true;
}

function validPractice(row) {
  return Boolean(row && validKey(row.puzzle) && validKey(row.id) && REVIEW_RESULTS.has(row.result) &&
    validTime(row.time) && validHint(row.hint));
}

export function recordPractice(state, puzzle, id, result, hint = 0, time = Date.now()) {
  const entry = { puzzle, id, result, time, hint };
  if (!validPractice(entry)) return false;
  const history = state.history ??= [];
  history.push(entry);
  if (history.length > PRACTICE_HISTORY_LIMIT) history.splice(0, history.length - PRACTICE_HISTORY_LIMIT);
  return true;
}

export function practiceWeeks(history, puzzle, { now = Date.now(), weeks = 6 } = {}) {
  const endingWeek = new Date(now);
  endingWeek.setHours(0, 0, 0, 0);
  endingWeek.setDate(endingWeek.getDate() - (endingWeek.getDay() + 6) % 7);
  const count = Number.isInteger(weeks) ? Math.min(26, Math.max(1, weeks)) : 6;
  const result = Array.from({ length: count }, (_, index) => {
    const start = new Date(endingWeek);
    start.setDate(start.getDate() - (count - 1 - index) * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return { start: +start, end: +end, count: 0, correct: 0, wrong: 0, skipped: 0 };
  });
  for (const entry of history || []) {
    if (entry.puzzle !== puzzle || entry.time > now) continue;
    const week = result.find(({ start, end }) => entry.time >= start && entry.time < end);
    if (!week) continue;
    if (entry.result === "skipped") week.skipped++;
    else if (entry.result === "correct" || entry.result === "incorrect") {
      week.count++;
      if (entry.result === "correct") week.correct++;
      else week.wrong++;
    }
  }
  return result;
}

function readLessonSteps(raw) {
  return Object.fromEntries(Object.entries(raw || {}).filter(([key, value]) => validKey(key) &&
    Number.isInteger(value?.index) && value.index >= -1 && value.index < 1000 && ["watch", "practice"].includes(value.mode))
    .map(([key, { index, mode }]) => [key, { index, mode }]));
}

function readLoops(raw) {
  return Object.fromEntries(Object.entries(raw || {}).filter(([key, range]) => validIndexedKey(key) && !key.endsWith("--exercise") &&
    Number.isInteger(range?.first) && Number.isInteger(range.last) && range.first >= 1 && range.first <= range.last &&
    range.last <= 1536 && typeof range.algorithm === "string" && range.algorithm.length > 0 && range.algorithm.length <= 600)
    .map(([key, { first, last, algorithm, updatedAt }]) => [key, {
      first, last, algorithm, ...(validTime(updatedAt) ? { updatedAt } : {})
    }]));
}

function readSolveDrill(drill) {
  if (!drill || !validKey(drill.id) || !validTime(drill.time) || typeof drill.facelets !== "string" ||
    !/^[URFDLB]{54}$/.test(drill.facelets) || typeof drill.algorithm !== "string" ||
    !drill.algorithm.trim() || drill.algorithm.length > 600) return null;
  const { id, time, facelets, algorithm, camera } = drill;
  if ([...DRILL_FACES].some((face, index) => facelets[index * 9 + 4] !== face ||
    [...facelets].filter((color) => color === face).length !== 9)) return null;
  const saved = { id, time, facelets, algorithm: algorithm.trim() };
  if (Number.isFinite(camera?.pitch) && Math.abs(camera.pitch) <= 90 && Number.isFinite(camera.yaw)) {
    saved.camera = { pitch: camera.pitch, yaw: ((camera.yaw % 360) + 540) % 360 - 180 };
  }
  return saved;
}

export function saveSolveDrill(state, drill) {
  const clean = readSolveDrill(drill);
  if (!clean) return null;
  state.solveDrills = [clean, ...(state.solveDrills || []).filter((item) => item.id !== clean.id)].slice(0, SOLVE_DRILL_LIMIT);
  return clean;
}

function readSolveDrills(drills) {
  if (!Array.isArray(drills)) return [];
  const sorted = drills.map(readSolveDrill).filter(Boolean).sort((a, b) => b.time - a.time);
  const byId = new Map();
  for (const drill of sorted) {
    if (!byId.has(drill.id)) byId.set(drill.id, drill);
    if (byId.size >= SOLVE_DRILL_LIMIT) break;
  }
  return [...byId.values()];
}

function splitFields(record) {
  const { method, splitSource, splits, ms, puzzle } = record;
  if (puzzle !== "3x3x3" || method !== "cfop" || !["manual", "model"].includes(splitSource) ||
    !Array.isArray(splits) || splits.length > 4 || !splits.every((mark, index) =>
      Number.isInteger(mark) && mark >= (index ? splits[index - 1] : 0) && mark <= ms) ||
    splits.length === 4 && splits[3] !== ms) return {};
  return { method, splitSource, splits: [...splits] };
}

export function validRecord(record) {
  return record && typeof record.id === "string" && SLUG.test(record.id) &&
    typeof record.puzzle === "string" && SLUG.test(record.puzzle) &&
    Number.isFinite(record.ms) && record.ms >= 0 && record.ms <= DAY &&
    Number.isFinite(record.time) && record.time > 0 && record.time <= 8.64e15 &&
    typeof record.scramble === "string" && record.scramble.length <= 600 &&
    ["ok", "+2", "DNF"].includes(record.penalty);
}

export function mergeRecords(current, imported) {
  const records = new Map(current.map((row) => [row.id, row]));
  for (const row of imported.filter(validRecord)) {
    if (!records.has(row.id)) {
      records.set(row.id, {
        id: row.id, puzzle: row.puzzle, ms: row.ms, time: row.time, scramble: row.scramble,
        penalty: row.penalty, ...splitFields(row)
      });
    }
  }
  return [...records.values()].sort((a, b) => b.time - a.time).slice(0, 2000);
}

export function loadProgress(user, storage) {
  const scope = user?.guest ? "guest" : String(user?.id || user?._id || user?.newAccountId || user?.email || "guest").toLowerCase();
  const key = "hh.rubik.v1." + encodeURIComponent(scope);
  const value = empty();
  let persistent = true;
  try {
    storage ??= globalThis.localStorage;
    const raw = JSON.parse(storage.getItem(key));
    if (raw?.version === 1) {
      value.records = mergeRecords([], Array.isArray(raw.records) ? raw.records : []);
      value.solveDrills = readSolveDrills(raw.solveDrills);
      for (const field of ["last", "lessons", "reviews"]) {
        const valid = Object.entries(raw[field] || {}).filter(([id]) => validKey(id));
        value[field] = Object.fromEntries(valid);
      }
      value.sessions = Object.fromEntries(Object.entries(raw.sessions || {})
        .filter(([id, session]) => validKey(id) && validSession(session))
        .map(([id, { ids, index, results, group, launch, kind, count, reasons }]) => {
          const session = { ids, index, results, group };
          if (validLaunch(launch)) session.launch = launch;
          if (kind !== undefined) session.kind = kind;
          if (count !== undefined) session.count = count;
          if (reasons !== undefined) session.reasons = reasons;
          return [id, session];
        }));
      value.lessonSteps = readLessonSteps(raw.lessonSteps);
      value.lessonHints = Object.fromEntries(Object.entries(raw.lessonHints || {})
        .filter(([key, hint]) => validIndexedKey(key) && validHint(hint) && hint > 0));
      value.loops = readLoops(raw.loops);
      value.history = (Array.isArray(raw.history) ? raw.history : []).filter(validPractice)
        .sort((a, b) => a.time - b.time).slice(-PRACTICE_HISTORY_LIMIT)
        .map(({ puzzle, id, result, time, hint }) => ({ puzzle, id, result, time, hint }));
      value.labels = raw.labels === true;
      value.twoD = raw.twoD === true;
    }
  } catch {
    persistent = false;
  }
  function save() {
    try {
      storage.setItem(key, JSON.stringify(value));
      persistent = true;
    } catch {
      persistent = false;
    }
    return persistent;
  }
  return { key, value, save, get persistent() { return persistent; } };
}

export function changeReview(state, id, change, now = Date.now()) {
  const entry = { correct: 0, wrong: 0, streak: 0, due: 0, ...(state.reviews[id] || {}) };
  if (typeof change.favorite === "boolean") entry.favorite = change.favorite;
  if ("status" in change) entry.status = STATUSES.includes(change.status) ? change.status : "";
  if (validHint(change.hint)) entry.lastHint = change.hint;
  if (change.skipped === true) entry.lastSkipped = now;
  if (typeof change.correct === "boolean") {
    entry.last = now;
    delete entry.scheduled;
    if (change.correct) {
      entry.correct++;
      entry.streak++;
      entry.due = now + DAY * Math.min(32, 2 ** (entry.streak - 1));
    } else {
      entry.wrong++;
      entry.lastWrong = now;
      entry.streak = 0;
      entry.due = now;
    }
  }
  if (change.schedule === true && !isReviewDue(entry, now)) {
    entry.due = now;
    entry.scheduled = true;
  }
  state.reviews[id] = entry;
  return entry;
}

export const solveScore = (item) => item.penalty === "DNF" ? Infinity : item.ms + (item.penalty === "+2" ? 2000 : 0);

export function averageOf(records, n) {
  if (records.length < n || n < 3) return null;
  const values = records.slice(0, n).map(solveScore).sort((a, b) => a - b);
  return values.slice(1, -1).reduce((sum, value) => sum + value, 0) / (n - 2);
}

export function formatTime(ms) {
  if (ms === Infinity) return "DNF";
  if (ms == null) return "—";
  const centis = Math.round(ms / 10);
  const seconds = (centis % 6000 / 100).toFixed(2).replace(".", ",");
  const mins = Math.floor(centis / 6000);
  return (mins ? mins + ":" + seconds.padStart(5, "0") : seconds) + " s";
}

export function inspectionPenalty(ms) {
  return ms >= 17000 ? "DNF" : ms >= 15000 ? "+2" : "ok";
}
