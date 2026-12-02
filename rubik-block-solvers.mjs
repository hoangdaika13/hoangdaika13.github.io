import { applyMoves, inverseMoves, solvedFaces, validateFacelets } from "./rubik-engine.mjs?v=6";
import { movesOfFaces, pieces, projectedRoute, solveLayerLast } from "./rubik-beginner-solver.mjs?v=1";

const solved = solvedFaces(3);
const markers = String.fromCharCode(...Array.from({ length: 54 }, (_, index) => index));
const allTurns = movesOfFaces("URFDLB");
const edgeNames = Object.keys(pieces).filter((piece) => piece.length === 2);
const edgeGroups = edgeNames.map((piece) => pieces[piece]);
const edgeBySticker = new Map(edgeGroups.flatMap((group, edge) => group.map((sticker, side) => [sticker, { edge, side }])));
const primaryColor = new Map(edgeNames.map((name) => [[...name].sort().join(""), name[0]]));
const eoSize = 1 << edgeNames.length;

const viColor = { U: "vàng", R: "đỏ", F: "xanh dương", D: "trắng", L: "cam", B: "xanh lá" };
const stickers = (names) => names.flatMap((name) => pieces[name]);
export const zzLine = Object.freeze(["DF", "DB"]);
export const zzLeft = Object.freeze(["DL", "FL", "DLF", "BL", "DBL"]);
export const zzRight = Object.freeze(["DR", "FR", "DFR", "BR", "DRB"]);
export const petrusBlock = Object.freeze(["DLF", "DL", "DF", "FL"]);
export const petrusWide = Object.freeze([...petrusBlock, "DBL", "DB", "BL"]);

export function placedPieces(state, names) {
  return stickers(names).every((index) => state[index] === solved[index]);
}

function edgeState(facelets) {
  let mask = 0;
  const locations = new Map();
  for (const [index, [first, second]] of edgeGroups.entries()) {
    const name = [facelets[first], facelets[second]].sort().join("");
    if (facelets[first] !== primaryColor.get(name)) mask |= 1 << index;
    locations.set(name, index);
  }
  return { mask, locations };
}

export const edgeOrientationMask = (facelets) => edgeState(facelets).mask;

function edgeAction(turn) {
  const after = applyMoves(markers, turn, 3);
  let flip = 0;
  const destination = edgeGroups.map(([first]) => {
    const to = edgeBySticker.get(after.indexOf(markers[first]));
    if (to.side) flip |= 1 << to.edge;
    return to.edge;
  });
  const masks = new Uint16Array(eoSize);
  for (let mask = 1; mask < eoSize; mask++) {
    const lowest = mask & -mask;
    const edge = 31 - Math.clz32(lowest);
    masks[mask] = masks[mask ^ lowest] | (1 << destination[edge]);
  }
  for (let mask = 0; mask < eoSize; mask++) masks[mask] ^= flip;
  return { turn, masks, destination };
}

const edgeCount = edgeGroups.length;
const lineStatesPerMask = edgeCount ** 2;
const encodeLine = (mask, df, db) => mask * lineStatesPerMask + df * edgeCount + db;
const lineGoal = encodeLine(0, edgeNames.indexOf("DF"), edgeNames.indexOf("DB"));

function moveLine(state, action) {
  const mask = Math.floor(state / lineStatesPerMask);
  const positions = state % lineStatesPerMask;
  return encodeLine(action.masks[mask], action.destination[Math.floor(positions / edgeCount)], action.destination[positions % edgeCount]);
}

function shortestPaths(goal, actions, transition, size, signal) {
  const depths = new Int8Array(size).fill(-1);
  const queue = new Uint32Array(size);
  queue[0] = goal;
  depths[goal] = 0;
  for (let cursor = 0, length = 1; cursor < length; cursor++) {
    if (!(cursor % 4096)) signal?.throwIfAborted();
    const state = queue[cursor];
    for (const action of actions) {
      const next = transition(state, action);
      if (depths[next] !== -1) continue;
      queue[length++] = next;
      depths[next] = depths[state] + 1;
    }
  }
  return depths;
}

function followPaths(start, depths, actions, transition) {
  if (depths[start] < 0) throw new Error("Chưa tìm được cách hoàn thành mốc định hướng cạnh.");
  const route = [];
  let state = start;
  while (depths[state] > 0) {
    const action = actions.find((candidate) => depths[transition(state, candidate)] === depths[state] - 1);
    if (!action) throw new Error("Chưa tìm được nước tiếp theo cho mốc định hướng.");
    route.push(action.turn);
    state = transition(state, action);
  }
  return route;
}

let lineSearch;
function solveLine(state, signal) {
  const { mask, locations } = edgeState(state);
  const start = encodeLine(mask, locations.get("DF"), locations.get("BD"));
  if (start === lineGoal) return [];
  if (!lineSearch) {
    const actions = allTurns.map(edgeAction);
    const depths = shortestPaths(lineGoal, actions, moveLine, eoSize * lineStatesPerMask, signal);
    lineSearch = { actions, depths };
  }
  return followPaths(start, lineSearch.depths, lineSearch.actions, moveLine);
}

const inverse = (algorithm) => inverseMoves(algorithm, 3);

function topTriggers(faces) {
  const up = movesOfFaces("U");
  return [...up, ...[...faces].flatMap((face) => movesOfFaces(face).flatMap((side) =>
    up.map((turn) => [side, turn, inverse(side)].join(" "))))];
}

function phasePlan(facelets, signal) {
  const validity = validateFacelets(facelets);
  if (!validity.ok || validity.facelets !== facelets) {
    throw new Error(validity.error || "Giữ trắng dưới, vàng trên, xanh dương trước.");
  }
  let state = facelets;
  const stages = [];
  const moves = [];

  function group(title, detail, sequences) {
    const turnList = sequences.flatMap((sequence) => sequence.split(" "));
    if (!turnList.length) return;
    const last = stages.at(-1);
    last.steps.push({ title, detail, start: moves.length, end: moves.length + turnList.length });
    state = applyMoves(state, turnList, 3);
    moves.push(...turnList);
  }

  return {
    get state() { return state; },
    moves, stages, group,
    phase(id, perform) {
      signal?.throwIfAborted();
      const stage = { id, start: moves.length, end: moves.length, steps: [] };
      stages.push(stage);
      perform();
      stage.end = moves.length;
    },
    piece(names, turns, keep, title) {
      const details = names.map((piece) => [...piece].map((color) => viColor[color]).join("–"));
      group(title, "Tìm " + details.join(" và ") + ". Sau nhóm nước, đối chiếu từng màu với các tâm cạnh khe.",
        projectedRoute(state, names, turns, signal, { fixed: stickers(keep) }));
    },
    lastLayer() {
      const answer = solveLayerLast(state, { signal });
      if (answer.stages[0].end) throw new Error("Dấu cộng vàng chưa đúng sau định hướng cạnh.");
      for (const phase of answer.stages.filter((stage) => stage.id !== "yellow-cross")) {
        const id = { "yellow-face": "oll-corners", "last-corners": "pll-corners", "last-edges": "pll-edges" }[phase.id];
        this.phase(id, () => {
          for (const step of phase.steps) group(step.title, step.detail, answer.moves.slice(step.start, step.end));
        });
      }
      if (state !== solved) throw new Error("Lời giải chưa hoàn thành sáu mặt.");
      return { moves, stages };
    }
  };
}

function makeSide(plan, names, protectedPieces, face) {
  const [cross, edgeA, cornerA, edgeB, cornerB] = names;
  plan.piece([cross], movesOfFaces("U" + face), protectedPieces, "Đặt cạnh trắng của khối bên");
  plan.piece([edgeA, cornerA], topTriggers(face), [...protectedPieces, cross], "Ghép cặp ở khe thứ nhất");
  plan.piece([edgeB, cornerB], topTriggers(face), [...protectedPieces, cross, edgeA, cornerA], "Ghép cặp ở khe thứ hai");
}

export function solveZz(facelets, { signal } = {}) {
  const plan = phasePlan(facelets, signal);
  plan.phase("zz-line", () => {
    plan.group("Định hướng cạnh và đặt đường trắng", "Theo dõi hai cạnh trắng–xanh dương và trắng–xanh lá. Hai cạnh sẽ nằm đối diện nhau quanh tâm trắng, theo trục trước–sau.", solveLine(plan.state, signal));
  });
  plan.phase("zz-left", () => makeSide(plan, zzLeft, zzLine, "LR"));
  plan.phase("zz-right", () => makeSide(plan, zzRight, [...zzLine, ...zzLeft], "R"));
  return plan.lastLayer();
}

let blockActions;
function blockMacros() {
  if (blockActions) return blockActions;
  const sequences = new Set(allTurns);
  for (const first of allTurns) {
    for (const second of allTurns) {
      if (first[0] === second[0]) continue;
      sequences.add([first, second, inverse(first)].join(" "));
      sequences.add([first, second, inverse(first), inverse(second)].join(" "));
      for (const third of allTurns) {
        if (third[0] !== second[0]) sequences.add([first, second, third, inverse(second), inverse(first)].join(" "));
      }
    }
  }
  blockActions = [...sequences];
  return blockActions;
}

function makeBlock(plan, names, preserved) {
  const keep = [...preserved];
  for (const name of names) {
    plan.piece([name], blockMacros(), keep, name.length === 2 ? "Lắp cạnh vào khối" : "Lắp góc vào khối");
    keep.push(name);
  }
}

let blockSearch;
function orientBlockEdges(state, signal) {
  const start = edgeOrientationMask(state);
  if (!start) return [];
  const change = (mask, action) => action.masks[mask];
  if (!blockSearch) {
    const keep = stickers(petrusWide);
    const actions = blockMacros().filter((turn) => {
      const after = applyMoves(markers, turn, 3);
      return keep.every((index) => after[index] === markers[index]);
    }).map(edgeAction);
    blockSearch = { actions, depths: shortestPaths(0, actions, change, eoSize, signal) };
  }
  return followPaths(start, blockSearch.depths, blockSearch.actions, change);
}

export function solvePetrus(facelets, { signal } = {}) {
  const plan = phasePlan(facelets, signal);
  plan.phase("petrus-block", () => makeBlock(plan, ["DL", "DF", "FL", "DLF"], []));
  plan.phase("petrus-wide", () => makeBlock(plan, ["DB", "BL", "DBL"], petrusBlock));
  plan.phase("petrus-eo", () => plan.group("Chỉnh hướng các cạnh", "So hướng các cạnh chưa ghép. Khối 2×2×3 trở lại vị trí sau khi thực hiện nhóm nước.",
    orientBlockEdges(plan.state, signal)));
  plan.phase("petrus-f2l", () => makeSide(plan, zzRight, petrusWide, "R"));
  return plan.lastLayer();
}
