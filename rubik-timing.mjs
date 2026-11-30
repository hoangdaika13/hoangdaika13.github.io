export const CFOP_STAGES = [
  { id: "cross", label: "Dấu cộng", path: "/rubik/hoc/cfop-cross", action: "Luyện dấu cộng" },
  { id: "f2l", label: "F2L", path: "/rubik/cong-thuc?puzzle=3x3x3&group=f2l", action: "Luyện cặp F2L" },
  { id: "oll", label: "OLL", path: "/rubik/luyen-tap?puzzle=3x3x3&group=oll&mode=recognize", action: "Luyện nhận diện OLL" },
  { id: "pll", label: "PLL", path: "/rubik/cong-thuc?puzzle=3x3x3&group=pll", action: "Luyện hoán vị PLL" }
];

export function completeSplitMarks(marks, total) {
  return marks.length === CFOP_STAGES.length - 1 ? [...marks, total] : [...marks];
}

function manualCfop(record, puzzle) {
  return record.puzzle === puzzle && record.method === "cfop" && record.splitSource === "manual";
}

export function splitDurations(record) {
  if (!record || !manualCfop(record, "3x3x3") || record.penalty === "DNF" ||
    !Array.isArray(record.splits) || record.splits.length !== CFOP_STAGES.length || record.splits.at(-1) !== record.ms) return null;
  const times = record.splits.map((mark, i) => mark - (record.splits[i - 1] ?? 0));
  return times.every((time) => Number.isFinite(time) && time >= 0) ? times : null;
}

export function recentCfopComparison(records, reference) {
  if (!splitDurations(reference)) return { count: 0, averages: [] };
  const recent = records.filter((row) => row.id !== reference.id && row.time <= reference.time && manualCfop(row, reference.puzzle))
    .sort((a, b) => b.time - a.time).map(splitDurations).filter(Boolean).slice(0, 5);
  const count = recent.length;
  return { count, averages: count ? CFOP_STAGES.map((_, i) => recent.reduce((sum, times) => sum + times[i], 0) / count) : [] };
}

export function cfopWeeklySolves(records, puzzle, now = Date.now()) {
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const boundaries = Array.from({ length: 5 }, (_, i) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + (i - 3) * 7);
    return day;
  });
  return boundaries.slice(0, -1).map((day, i) => ({
    start: +day,
    count: records.filter((row) => manualCfop(row, puzzle) && row.time >= +day && row.time < +boundaries[i + 1] && row.time <= now).length
  }));
}

export function verifiedCfopStages(facelets) {
  // Internal facelets are stored in the default hold, with the bottom center at D.
  const faces = "URFDLB";
  if (typeof facelets !== "string" || !/^[URFDLB]{54}$/.test(facelets)) return [];
  const values = Object.fromEntries([...faces].map((face, i) => [face, facelets.slice(i * 9, (i + 1) * 9)]));
  if (![...faces].every((face) => values[face][4] === face)) return [];
  const sides = "FRBL";
  const cross = [1, 3, 5, 7].every((i) => values.D[i] === "D") && [...sides].every((face) => values[face][7] === face);
  if (!cross) return [];
  const reached = ["cross"];
  if (values.D !== "DDDDDDDDD" || ![...sides].every((face) => values[face].slice(3) === face.repeat(6))) return reached;
  reached.push("f2l");
  if (values.U !== "UUUUUUUUU") return reached;
  reached.push("oll");
  if ([...sides].every((face) => values[face] === face.repeat(9))) reached.push("pll");
  return reached;
}
