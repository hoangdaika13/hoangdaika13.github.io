const modes = ["priority", "all"];
const limits = [3, 5, 10];
const grades = ["correct", "skipped"];
const maxSize = limits.at(-1);
const validTime = (value) => Number.isSafeInteger(value) && value > 0 && value <= 8.64e15;

export function isMistakeDue(record) {
  return !record.lastPracticed || record.lastPracticed < record.time;
}

export function orderMistakes(records) {
  return [...records].sort((a, b) =>
    Number(isMistakeDue(b)) - Number(isMistakeDue(a)) || b.occurrences - a.occurrences || b.time - a.time);
}

export function currentMistakeId(session) {
  return session?.ids.find((id) => !Object.hasOwn(session.results, id));
}

export function readMistakeSession(raw, mistakes) {
  if (!Array.isArray(raw?.ids) || raw.ids.length > maxSize || !raw.results ||
      typeof raw.results !== "object" || Array.isArray(raw.results) ||
      !modes.includes(raw.mode) || !validTime(raw.startedAt)) return null;

  const available = new Set(mistakes.map(({ id }) => id));
  const ids = [...new Set(raw.ids.filter((id) => available.has(id)))];
  if (!ids.length) return null;

  const results = {};
  for (const id of ids) {
    if (!Object.hasOwn(raw.results, id) || !grades.includes(raw.results[id])) break;
    results[id] = raw.results[id];
  }
  return { ids, results, mode: raw.mode, startedAt: raw.startedAt };
}

export function createMistakeSession(mistakes, { limit = 5, mode = "priority", now = Date.now() } = {}) {
  if (!modes.includes(mode) || !validTime(now)) return null;
  const ordered = orderMistakes(mode === "priority" ? mistakes.filter(isMistakeDue) : mistakes);
  const ids = ordered.slice(0, limits.includes(limit) ? limit : 5).map(({ id }) => id);
  return ids.length ? { ids, results: {}, mode, startedAt: now } : null;
}

export function gradeMistakeSession(session, id, result) {
  if (!grades.includes(result) || typeof id !== "string" || currentMistakeId(session) !== id) return null;
  return { ...session, results: { ...session.results, [id]: result } };
}
