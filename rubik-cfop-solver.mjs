import { CASES } from "./rubik-cases.mjs?v=6";
import { applyMoves, inverseMoves, parseMoves, solvedFaces, validateFacelets } from "./rubik-engine.mjs?v=6";
import { solveLayerLast, solveWhiteCross } from "./rubik-beginner-solver.mjs?v=1";

const solved = solvedFaces(3);
const sideFaces = ["F", "R", "B", "L"];
const uTurns = ["", "U", "U2", "U'"];
const corners = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]
];
const edges = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
  [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]
];
const slots = [
  { id: "FR", corner: corners[4], edge: edges[8] },
  { id: "FL", corner: corners[5], edge: edges[9] },
  { id: "BL", corner: corners[6], edge: edges[10] },
  { id: "BR", corner: corners[7], edge: edges[11] }
].map((slot) => ({ ...slot, indices: [...slot.corner, ...slot.edge] }));
const marker = Array.from({ length: solved.length }, (_, index) => String.fromCharCode(65 + index)).join("");
const cross = edges.slice(4, 8).flat();
const lower = [...cross, ...slots.flatMap(({ indices }) => indices)];
const outerTurn = /^[URFDLB](?:2|')?$/u;

let pairActions;
let lastLayer;

function fixed(state, indices) {
  return indices.every((index) => state[index] === solved[index]);
}

function stickerPosition(facelets, groups, target) {
  const targetColors = target.map((index) => solved[index]);
  const group = groups.find((indices) => targetColors.every((color) => indices.some((index) => facelets[index] === color)));
  return group?.find((index) => facelets[index] === targetColors[0]);
}

function pairKey(facelets, slot) {
  const corner = stickerPosition(facelets, corners, slot.corner);
  const edge = stickerPosition(facelets, edges, slot.edge);
  if (corner === undefined || edge === undefined) throw new Error("Chưa nhận diện được cặp góc và cạnh F2L.");
  return corner * 54 + edge;
}

function getPairActions() {
  if (pairActions) return pairActions;
  // U turns and insertion/extraction triggers return the white cross to place.
  // A trigger may open an unsolved slot, but must preserve slots already paired.
  const triggers = sideFaces.flatMap((face) => [face, face + "'"].flatMap((turn) =>
    uTurns.slice(1).map((up) => [turn, up, inverseMoves(turn, 3)])
  ));
  pairActions = [...uTurns.slice(1).map((turn) => [turn]), ...triggers].map((moves) => {
    const pattern = applyMoves(solved, moves, 3);
    const order = applyMoves(marker, moves, 3);
    return {
      moves, keepsCross: fixed(pattern, cross),
      preserves: slots.map(({ indices }) => fixed(pattern, indices)),
      destination: [...marker].map((sticker) => order.indexOf(sticker))
    };
  }).filter(({ keepsCross }) => keepsCross);
  return pairActions;
}

function shortestPair(facelets, slotIndex) {
  const slot = slots[slotIndex];
  const start = pairKey(facelets, slot);
  const goal = slot.corner[0] * 54 + slot.edge[0];
  if (start === goal) return [];
  const alreadyPaired = slots.map(({ indices }) => fixed(facelets, indices));
  const actions = getPairActions().filter(({ preserves }) =>
    alreadyPaired.every((paired, index) => !paired || preserves[index])
  );

  // The two tracked cubies have 24 × 24 possible sticker placements. All
  // allowed macros have costs 1 or 3, so queues per cost bound the search.
  const size = solved.length ** 2;
  const seenAt = new Uint16Array(size).fill(65535);
  const previous = new Int16Array(size);
  const usedAction = new Uint8Array(size);
  const queues = [[start]];
  seenAt[start] = 0;
  for (let cost = 0; cost < queues.length; cost++) {
    for (const position of queues[cost] || []) {
      if (seenAt[position] !== cost) continue;
      if (position === goal) {
        const chunks = [];
        for (let cursor = goal; cursor !== start; cursor = previous[cursor]) {
          chunks.push(actions[usedAction[cursor]].moves);
        }
        return chunks.reverse();
      }
      for (const [index, { moves, destination }] of actions.entries()) {
        const next = destination[Math.floor(position / 54)] * 54 + destination[position % 54];
        const nextCost = cost + moves.length;
        if (seenAt[next] <= nextCost) continue;
        seenAt[next] = nextCost;
        previous[next] = position;
        usedAction[next] = index;
        (queues[nextCost] ??= []).push(next);
      }
    }
  }
  throw new Error("Chưa đưa được cặp " + slot.id + " vào khe F2L.");
}

function pairBlocks(facelets, slot, chunks, start) {
  const inTopCorner = corners.slice(0, 4).flat();
  const inTopEdge = edges.slice(0, 4).flat();
  let position = pairKey(facelets, slot);
  return chunks.map((chunk) => {
    facelets = applyMoves(facelets, chunk, 3);
    const next = pairKey(facelets, slot);
    const extracted = !inTopCorner.includes(Math.floor(position / 54)) && inTopCorner.includes(Math.floor(next / 54)) ||
      !inTopEdge.includes(position % 54) && inTopEdge.includes(next % 54);
    const kind = fixed(facelets, slot.indices) ? "insert" : chunk.length === 1 ? "align" : extracted ? "extract" : "prepare";
    position = next;
    const block = { kind, start, end: start + chunk.length };
    start = block.end;
    return block;
  });
}

function orientationKey(state) {
  // The positions of the yellow stickers encode piece orientation regardless
  // of how top corners and edges are permuted.
  return state.replace(/[^U]/gu, ".");
}

function keepShortest(table, key, entry) {
  const current = table.get(key);
  if (!current || entry.moves.length < current.moves.length) table.set(key, entry);
}

function curatedAlgorithms(item) {
  // Some catalogue entries use a whole-cube rotation or a slice. The
  // verified outer-turn setup also has a canonical inverse for that same case.
  return [item.algorithm, ...item.variants.map(({ algorithm }) => algorithm), inverseMoves(item.setup, 3)]
    .map((algorithm) => parseMoves(algorithm, 3))
    .filter((moves) => moves.every((move) => outerTurn.test(move)));
}

function getLastLayer() {
  if (lastLayer) return lastLayer;
  const oll = new Map([[orientationKey(solved), { moves: [] }]]);
  const pll = new Map();
  const aligned = new Map(uTurns.map((turn) => [applyMoves(solved, turn, 3), parseMoves(inverseMoves(turn, 3), 3)]));
  for (const [state, auf] of aligned) pll.set(state, { moves: [], auf });
  for (const item of CASES) {
    if (item.group !== "oll" && item.group !== "pll") continue;
    const algorithms = curatedAlgorithms(item);
    for (const base of item.group === "oll" ? [""] : uTurns) {
      const pattern = applyMoves(solved, [base, item.setup].join(" "), 3);
      if (!fixed(pattern, lower)) continue;
      for (const before of uTurns) {
        const state = applyMoves(pattern, before, 3);
        const align = parseMoves(inverseMoves(before, 3), 3);
        for (const algorithm of algorithms) {
          const next = applyMoves(pattern, algorithm, 3);
          if (!fixed(next, lower) || next.slice(0, 9) !== "UUUUUUUUU") continue;
          const moves = [...align, ...algorithm];
          if (item.group === "oll") keepShortest(oll, orientationKey(state), { moves, caseId: item.id });
          else if (aligned.has(next)) keepShortest(pll, state, { moves, caseId: item.id, auf: aligned.get(next) });
        }
      }
    }
  }
  lastLayer = { oll, pll };
  return lastLayer;
}

export function solveCfop(facelets, { signal, twoLook = false } = {}) {
  signal?.throwIfAborted();
  const validated = validateFacelets(facelets);
  if (!validated.ok || validated.facelets !== facelets) {
    throw new Error(validated.error || "Hãy đặt khối ở hướng trắng dưới, vàng trên, xanh dương trước.");
  }

  const moves = [];
  const stages = [];
  let state = facelets;

  function finishPhase(id, section, metadata = {}) {
    const start = moves.length;
    state = applyMoves(state, section, 3);
    moves.push(...section);
    stages.push({ id, start, end: moves.length, ...metadata });
    signal?.throwIfAborted();
  }

  finishPhase("cross", solveWhiteCross(state, { signal }));
  for (const [index, slot] of slots.entries()) {
    const chunks = shortestPair(state, index);
    finishPhase("f2l-" + slot.id.toLowerCase(), chunks.flat(), { slot: slot.id, blocks: pairBlocks(state, slot, chunks, moves.length) });
  }
  if (!fixed(state, lower)) throw new Error("Hai tầng đầu chưa đạt trạng thái F2L.");

  if (twoLook) {
    const last = solveLayerLast(state, { signal });
    const stepIds = ["oll-edges", "oll-corners", "pll-corners", "pll-edges"];
    last.stages.forEach(({ start, end, steps }, i) => {
      const offset = moves.length - start;
      finishPhase(stepIds[i], last.moves.slice(start, end), {
        steps: steps.map((step) => ({ ...step, start: step.start + offset, end: step.end + offset }))
      });
    });
    return { moves, stages };
  }

  const { oll, pll } = getLastLayer();
  const orientation = oll.get(orientationKey(state));
  if (!orientation) throw new Error("Chưa tìm được ca OLL phù hợp.");
  finishPhase("oll", orientation.moves, orientation.caseId ? { caseId: orientation.caseId } : {});
  if (!fixed(state, lower) || state.slice(0, 9) !== "UUUUUUUUU") {
    throw new Error("Chặng OLL chưa định hướng đủ các ô vàng.");
  }

  const permutation = pll.get(state);
  if (!permutation) throw new Error("Chưa tìm được ca PLL phù hợp.");
  finishPhase("pll", permutation.moves, permutation.caseId ? { caseId: permutation.caseId } : {});
  finishPhase("auf", permutation.auf);
  if (state !== solved) throw new Error("Lời giải CFOP chưa hoàn thành khối theo hướng chuẩn.");
  return { moves, stages };
}
