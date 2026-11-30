import { FACE_ORDER, applyMoves, parseMoves, solvedFaces, validateFacelets } from "./rubik-engine.mjs?v=6";

const FACES = [...FACE_ORDER];
const CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const FACE_TURNS = FACES.flatMap((face) => [face, face + "'", face + "2"]);
const CUBE_TURNS = ["x", "y", "z"].flatMap((axis) => [axis, axis + "'", axis + "2"]);

export function faceStickers(facelets, face) {
  const offset = FACES.indexOf(face) * 9;
  return offset >= 0 ? Array.from((facelets || "").slice(offset, offset + 9)) : [];
}

function inverse(move) {
  if (!move || move.endsWith("2")) return move;
  return move.endsWith("'") ? move.slice(0, -1) : move + "'";
}

export function standardHoldTurns(front, top) {
  if (!FACES.includes(front) || !FACES.includes(top)) return null;
  const start = solvedFaces(3);
  const orientations = [{ facelets: start, moves: [] }];
  const seen = new Set([start]);
  for (const current of orientations) {
    const { facelets, moves } = current;
    if (faceStickers(facelets, "F")[4] === front && faceStickers(facelets, "U")[4] === top) {
      return current;
    }
    for (const turn of CUBE_TURNS) {
      const rotated = applyMoves(facelets, turn, 3);
      if (seen.has(rotated)) continue;
      seen.add(rotated);
      orientations.push({ facelets: rotated, moves: [inverse(turn), ...moves] });
    }
  }
  return null;
}

function mistakeKind(instructed, taken) {
  if (taken === instructed) return "expected";
  if (!taken) return "skipped";
  if (taken[0] !== instructed[0]) return "wrong-face";
  if (taken === inverse(instructed)) return "opposite";
  return "half-turn";
}

export function createTurnComparison(before, notation) {
  const validity = validateFacelets(before);
  if (!validity.ok || validity.facelets !== before) {
    throw new Error("Hãy kiểm tra trạng thái và đưa khối về hướng cầm chuẩn.");
  }
  const [move, extra] = parseMoves(notation, 3);
  if (extra || !FACE_TURNS.includes(move)) {
    throw new Error("Chọn một nước xoay mặt để đối chiếu.");
  }
  const expected = applyMoves(before, move, 3);
  const candidates = ["", ...FACE_TURNS].map((taken) => ({
    move: taken,
    undo: inverse(taken),
    kind: mistakeKind(move, taken),
    facelets: applyMoves(before, taken, 3)
  }));
  const initialFace = nextFaceFor({ before, expected }, candidates, {}, { requireChanged: true });
  return { before, move, expected, initialFace, candidates };
}

function nextFaceFor(model, candidates, samples, { requireChanged = false, exclude = "" } = {}) {
  const patterns = candidates.length ? candidates.map(({ facelets }) => facelets) : [model.expected];
  const proposals = FACES.map((face) => {
    const missing = CELLS.filter((index) => !samples[face]?.[index]);
    const before = faceStickers(model.before, face);
    const after = faceStickers(model.expected, face);
    const changed = missing.filter((index) => before[index] !== after[index]).length;
    const signatures = new Map();
    let separatedPairs = 0;
    for (const [seen, facelets] of patterns.entries()) {
      const cells = faceStickers(facelets, face);
      const signature = missing.map((index) => cells[index]).join("");
      const count = signatures.get(signature) || 0;
      separatedPairs += seen - count;
      signatures.set(signature, count + 1);
    }
    return { face, missing, changed, separatedPairs };
  }).filter(({ face, missing, changed }) => face !== exclude && missing.some((index) => index !== 4) &&
    (!requireChanged || changed));
  proposals.sort((a, b) => b.separatedPairs - a.separatedPairs || b.changed - a.changed || b.missing.length - a.missing.length);
  return proposals[0]?.face || null;
}

export function compareTurnFace(model, observations = {}, face = model.initialFace) {
  const samples = Object.fromEntries(FACES.map((side) => {
    const read = observations[side];
    return [side, CELLS.map((index) => FACES.includes(read?.[index]) ? read[index] : "")];
  }));
  const expected = faceStickers(model.expected, face);
  const observed = samples[face] || [];
  const mismatches = CELLS.filter((index) => observed[index] && observed[index] !== expected[index]);
  const unresolved = CELLS.filter((index) => !observed[index]);
  const observedCount = Object.values(samples).flat().filter(Boolean).length;
  const coverageFaces = FACES.filter((side) => samples[side].every(Boolean));
  const plausible = model.candidates.filter(({ facelets }) => FACES.every((side) => {
    const candidateFace = faceStickers(facelets, side);
    return samples[side].every((value, index) => !value || candidateFace[index] === value);
  }));
  const expectedFits = plausible.some(({ kind }) => kind === "expected");

  // Two independently useful faces are required before presenting a single-turn explanation.
  // Stickers shared by all hypotheses provide no evidence about the performed turn.
  const usefulFaces = FACES.filter((side) => {
    const outcomeFaces = model.candidates.map(({ facelets }) => faceStickers(facelets, side));
    return samples[side].filter(Boolean).length >= 6 && CELLS.some((index) => samples[side][index] &&
      outcomeFaces.some((cells) => cells[index] !== outcomeFaces[0][index]));
  });
  const candidate = plausible.length === 1 && !expectedFits && (usefulFaces.length >= 2 || coverageFaces.length === 6)
    ? plausible[0] : null;
  const completeFacelets = coverageFaces.length === 6 ? FACES.flatMap((side) => samples[side]).join("") : null;
  let status;
  if (!observedCount) status = "unread";
  else if (completeFacelets === model.expected) status = "all-matched";
  else if (candidate) status = "likely-mistake";
  else if (plausible.length > 1 || plausible.length === 1 && !expectedFits) status = "ambiguous";
  else status = expectedFits ? "partial-match" : "mismatch";
  const nextFace = status === "unread" ? model.initialFace : completeFacelets || candidate ? null :
    nextFaceFor(model, plausible, samples, { exclude: unresolved.length === 0 ? face : "" });
  return {
    expected, observed, mismatches, unresolved, status, nextFace, candidate,
    plausibleCount: plausible.length, observedCount, coverageFaces, completeFacelets, expectedFits
  };
}
