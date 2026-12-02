import { applyMoves, FACE_ORDER, inverseMoves, solvedFaces, validateFacelets } from "./rubik-engine.mjs?v=6";

const colors = { U: "vàng", R: "đỏ", F: "xanh dương", D: "trắng", L: "cam", B: "xanh lá" };
const holdings = { D: "dưới", U: "trên", R: "phải", F: "trước", L: "trái", B: "sau" };

// Sticker positions are row-major in the engine's outside view of each face.
export const pieces = Object.freeze({
  UR: [5, 10], UF: [7, 19], UL: [3, 37], UB: [1, 46],
  DR: [32, 16], DF: [28, 25], DL: [30, 43], DB: [34, 52],
  FR: [23, 12], FL: [21, 41], BL: [50, 39], BR: [48, 14],
  URF: [8, 9, 20], UFL: [6, 18, 38], ULB: [0, 36, 47], UBR: [2, 45, 11],
  DFR: [29, 26, 15], DLF: [27, 44, 24], DBL: [33, 53, 42], DRB: [35, 17, 51]
});
const pieceGroups = Object.entries(pieces);
const bottomEdges = ["DF", "DR", "DB", "DL"];
const bottomCorners = ["DFR", "DRB", "DBL", "DLF"];
const middleEdges = ["FR", "BR", "BL", "FL"];
const topEdges = ["UF", "UR", "UB", "UL"];
const topCorners = ["URF", "UBR", "ULB", "UFL"];
const topEdgePositions = new Set(topEdges.map((piece) => pieces[piece][0]));
const topCornerPositions = new Set(topCorners.map((piece) => pieces[piece][0]));
const solved = solvedFaces(3);
const markers = String.fromCharCode(...Array.from({ length: 54 }, (_, index) => index));
const compiledMoves = new Map();

const stagesInfo = [
  { id: "white-cross", title: "Dấu cộng trắng", goal: "Đặt bốn cạnh trắng quanh tâm trắng.", check: "Màu còn lại trên từng cạnh phải khớp với tâm mặt bên." },
  { id: "first-layer", title: "Tầng trắng", goal: "Lắp bốn góc trắng vào khe của chúng.", check: "Mặt trắng kín và hàng dưới của cả bốn mặt bên phải liền màu." },
  { id: "middle-layer", title: "Tầng giữa", goal: "Lắp bốn cạnh không có màu vàng vào tầng giữa.", check: "Hai hàng dưới của cả bốn mặt bên phải khớp với các tâm." },
  { id: "yellow-cross", title: "Dấu cộng vàng", goal: "Lật bốn cạnh trên để màu vàng cùng hướng lên.", check: "Thấy hình dấu cộng vàng quanh tâm. Kiểm tra hai tầng dưới vẫn đúng." },
  { id: "yellow-face", title: "Mặt vàng", goal: "Xoay bốn góc trên để tất cả ô trên cùng có màu vàng.", check: "Mặt trên vàng hoàn toàn và hai tầng dưới vẫn đúng." },
  { id: "last-corners", title: "Đặt góc tầng cuối", goal: "Đưa bốn góc vàng về đúng vị trí so với hai tâm kề.", check: "Hai ô góc ở đầu mỗi mặt bên đều khớp màu tâm." },
  { id: "last-edges", title: "Đặt cạnh tầng cuối", goal: "Hoán vị các cạnh còn lại để hoàn thành khối.", check: "Tất cả sáu mặt đều đồng nhất." }
];

export function movesOfFaces(faces) {
  return [...faces].flatMap((face) => [face, face + "'", face + "2"]);
}

function aroundTop(algorithms) {
  const sides = "FRBL";
  return [...new Set(algorithms.flatMap((algorithm) => [...sides].map((_, shift) =>
    algorithm.replace(/[FRBL]/gu, (face) => sides[(sides.indexOf(face) + shift) % 4]))))];
}

function turnsAndInverses(algorithms) {
  return [...new Set(algorithms.flatMap((algorithm) => [algorithm, inverseMoves(algorithm, 3)]))];
}

const allTurns = movesOfFaces(FACE_ORDER);
const topTurns = movesOfFaces("U");
const cornerInsertion = [...topTurns, ...aroundTop(["R U R'", "R U' R'", "R' U R", "R' U' R"])];
const middleInsertion = [...topTurns, ...turnsAndInverses(aroundTop(["U R U' R' U' F' U F", "U' L' U L U F U' F'"]))];
const yellowCrossTurns = [...topTurns, ...turnsAndInverses(aroundTop(["F R U R' U' F'"]))];
const yellowCornerTurns = [...topTurns, ...turnsAndInverses(aroundTop(["R U R' U R U2 R'"]))];
const placeCornerTurns = [...topTurns, ...aroundTop(["R U R' U' R' F R2 U' R' U' R U R' F'"])];
const placeEdgeTurns = turnsAndInverses(aroundTop(["R U' R U R U R U' R' U' R2"]));

function rejectCancelled(signal) {
  if (signal?.aborted) throw new DOMException("Đã hủy tính lời giải.", "AbortError");
}

function validate(state) {
  const result = validateFacelets(state);
  if (!result.ok) throw new Error(result.error);
  const givenCenters = [...FACE_ORDER].map((_, index) => result.original[index * 9 + 4]).join("");
  if (givenCenters !== FACE_ORDER) throw new Error("Hãy đưa khối về hướng trắng dưới, vàng trên và xanh dương trước.");
  return result.original;
}

function compile(algorithm) {
  if (compiledMoves.has(algorithm)) return compiledMoves.get(algorithm);
  const permutation = applyMoves(markers, algorithm, 3);
  const forward = new Uint8Array(54);
  const backward = new Uint8Array(54);
  for (let to = 0; to < permutation.length; to++) {
    const from = permutation.charCodeAt(to);
    forward[from] = to;
    backward[to] = from;
  }
  const compiled = { algorithm, forward, backward };
  compiledMoves.set(algorithm, compiled);
  return compiled;
}

function locatePiece(state, name) {
  const group = pieceGroups.find(([, indices]) => indices.length === name.length && [...name].every((color) =>
    indices.some((index) => state[index] === color)));
  if (!group) throw new Error("Không tìm thấy viên " + name + " trên khối.");
  const [position, indices] = group;
  return { position, sticker: indices.find((index) => state[index] === name[0]) };
}

function stepProjection(key, permutation) {
  return String.fromCharCode(...Array.from(key, (entry) => permutation[entry.charCodeAt(0)]));
}

function unwind(path, node) {
  const algorithms = [];
  let entry = path.get(node);
  while (entry) {
    algorithms.push(entry.algorithm);
    node = entry.previous;
    entry = path.get(node);
  }
  return algorithms;
}

function searchExact(start, goal, turns, signal) {
  const paths = [new Map([[start, null]]), new Map([[goal, null]])];
  const frontiers = [[start], [goal]];
  const directions = ["forward", "backward"];
  while (frontiers.every((queue) => queue.length)) {
    rejectCancelled(signal);
    const side = frontiers[0].length <= frontiers[1].length ? 0 : 1;
    const nextFrontier = [];
    for (const previous of frontiers[side]) {
      for (const turn of turns) {
        const next = stepProjection(previous, turn[directions[side]]);
        if (paths[side].has(next)) continue;
        paths[side].set(next, { previous, algorithm: turn.algorithm });
        if (paths[1 - side].has(next)) return [...unwind(paths[0], next).reverse(), ...unwind(paths[1], next)];
        nextFrontier.push(next);
      }
    }
    frontiers[side] = nextFrontier;
  }
  return null;
}

function searchCondition(start, atGoal, turns, signal) {
  const visited = new Map([[start, null]]);
  const queue = [start];
  for (let index = 0; index < queue.length; index++) {
    if (!(index % 128)) rejectCancelled(signal);
    const previous = queue[index];
    for (const turn of turns) {
      const next = stepProjection(previous, turn.forward);
      if (visited.has(next)) continue;
      visited.set(next, { previous, algorithm: turn.algorithm });
      if (atGoal(next)) return unwind(visited, next).reverse();
      queue.push(next);
    }
  }
  return null;
}

// A designated sticker locates and orients its edge or corner. The reverse
// search can therefore ignore unrelated pieces and still find an exact route.
export function projectedRoute(state, targets, algorithms, signal, { fixed = [], orientation } = {}) {
  const start = String.fromCharCode(...targets.map((name) => locatePiece(state, name).sticker));
  const goal = String.fromCharCode(...targets.map((name) => pieces[name][0]));
  const atGoal = orientation
    ? (key) => [...key].every((entry) => orientation.has(entry.charCodeAt(0)))
    : (key) => key === goal;
  if (atGoal(start)) return [];
  const turns = algorithms.map(compile).filter(({ forward }) => fixed.every((index) => forward[index] === index));
  const path = orientation ? searchCondition(start, atGoal, turns, signal) : searchExact(start, goal, turns, signal);
  if (!path) throw new Error("Chưa tìm được bước tiếp theo cho " + targets.join(", ") + ".");
  return path;
}

function createPlan(state, signal) {
  const moves = [];
  const stages = [];
  function add(title, detail, algorithms) {
    const movesForStep = algorithms.flatMap((algorithm) => algorithm.split(" "));
    if (!movesForStep.length) return;
    const stage = stages.at(-1);
    stage.steps.push({ title, detail, start: moves.length, end: moves.length + movesForStep.length });
    moves.push(...movesForStep);
    state = applyMoves(state, movesForStep, 3);
  }
  return {
    get state() { return state; },
    moves,
    stages,
    stage(index, execute) {
      rejectCancelled(signal);
      const stage = { ...stagesInfo[index], start: moves.length, end: moves.length, steps: [] };
      stages.push(stage);
      execute(add);
      stage.end = moves.length;
    }
  };
}

const locationName = (slot) => [...slot].map((face) => holdings[face]).join("–");

function pieceInstruction(state, name, layer) {
  const { position, sticker } = locatePiece(state, name);
  const labels = [...name].map((face) => colors[face]);
  const piece = layer === "first" ? "góc" : "cạnh";
  const stamp = "Ở đầu nhóm nước, miếng " + labels[0] + " hướng về mặt " + holdings[FACE_ORDER[Math.floor(sticker / 9)]] + ". ";
  const action = name === position ? "Xoay đúng hướng ngay trong khe này" :
    "Đưa viên từ khe " + locationName(position) + " vào khe " + locationName(name);
  const preserve = layer === "middle" ? "Kiểm tra tầng trắng và các cạnh giữa đã ghép." :
    layer === "first" ? "Kiểm tra dấu cộng và các góc trắng đã lắp." :
      "Kiểm tra các cạnh trắng đã ghép.";
  return {
    title: "Đặt " + piece + " " + labels.join("–"),
    detail: stamp + action + ". Sau nhóm nước, đối chiếu từng màu với tâm kề. " + preserve
  };
}

function addWhiteCross(plan, signal) {
  plan.stage(0, (add) => {
    for (const [index, piece] of bottomEdges.entries()) {
      const { title, detail } = pieceInstruction(plan.state, piece, "cross");
      const path = projectedRoute(plan.state, bottomEdges.slice(0, index + 1), allTurns, signal);
      add(title, detail, path);
    }
  });
}

export function solveWhiteCross(facelets, { signal } = {}) {
  const plan = createPlan(validate(facelets), signal);
  addWhiteCross(plan, signal);
  return plan.moves;
}

const stickerIndices = (names) => names.flatMap((name) => pieces[name]);

function placePieces(plan, targets, algorithms, protectedPieces, layer, signal, add) {
  const fixed = stickerIndices(protectedPieces);
  for (const piece of targets) {
    const { title, detail } = pieceInstruction(plan.state, piece, layer);
    const path = projectedRoute(plan.state, [piece], algorithms, signal, { fixed });
    add(title, detail, path);
    fixed.push(...pieces[piece]);
  }
}

function lastLayerDetail(state, stage, macro, description) {
  if (/^U[2']?$/u.test(macro)) {
    return {
      title: "Căn tầng vàng",
      detail: "Xoay tầng trên để chuẩn bị đúng vị trí cho nhóm nước tiếp theo. Hai tầng dưới giữ nguyên."
    };
  }
  if (stage === 3) {
    const facingUp = [...topEdgePositions].filter((index) => state[index] === "U");
    const opposite = facingUp.length === 2 && facingUp[0] + facingUp[1] === 8;
    const pattern = facingUp.length === 0 ? "Chỉ có tâm vàng" : opposite ? "Hai cạnh vàng đối diện" : "Hai cạnh vàng kề nhau";
    return { ...description, detail: "Mẫu đầu nhóm nước: " + pattern.toLowerCase() + " hướng lên. " + description.detail };
  }
  if (stage === 4) {
    const yellow = [...topCornerPositions].filter((index) => state[index] === "U").length;
    return { ...description, detail: "Ở đầu nhóm nước, " + yellow + "/4 góc vàng hướng lên. " + description.detail };
  }
  return description;
}

function addLastLayer(plan, { stage, pieces: targets, algorithms, orientation, title, detail }, signal) {
  plan.stage(stage, (add) => {
    const path = projectedRoute(plan.state, targets, algorithms, signal, { orientation });
    for (const macro of path) {
      const instruction = lastLayerDetail(plan.state, stage, macro, { title, detail });
      add(instruction.title, instruction.detail, [macro]);
    }
  });
}

function finishBeginnerLastLayer(plan, signal) {
  const lastLayer = [
    { stage: 3, pieces: topEdges, algorithms: yellowCrossTurns, orientation: topEdgePositions, title: "Lật cạnh vàng",
      detail: "Giữ vàng ở trên. Thực hiện nhóm sáu nước để đổi hướng các cạnh. Sau nhóm nước, quan sát hình vàng quanh tâm." },
    { stage: 4, pieces: topCorners, algorithms: yellowCornerTurns, orientation: topCornerPositions, title: "Xoay hướng góc vàng",
      detail: "Dùng nhóm nước xoay góc Sune hoặc chiều ngược của nó. Các cạnh tạo dấu cộng vẫn vàng hướng lên khi kết thúc nhóm nước." },
    { stage: 5, pieces: topCorners, algorithms: placeCornerTurns, title: "Đổi vị trí hai góc vàng",
      detail: "Dùng nhóm hoán vị chữ T để đổi vị trí hai góc. Một cặp cạnh cũng đổi chỗ và sẽ được chỉnh ở bước cuối." },
    { stage: 6, pieces: topEdges, algorithms: placeEdgeTurns, title: "Chuyển vòng các cạnh vàng",
      detail: "Dùng hoán vị chữ U để chuyển vòng ba cạnh vàng. Kiểm tra cạnh nào đã khớp tâm trước khi xem nhóm nước tiếp theo." }
  ];
  for (const stage of lastLayer) addLastLayer(plan, stage, signal);
  if (plan.state !== solved) throw new Error("Lời giải tầng cuối chưa khớp với khối đã nhập.");
  return { algorithm: plan.moves.join(" "), moves: plan.moves, stages: plan.stages };
}

export function solveLayerLast(facelets, { signal } = {}) {
  const state = validate(facelets);
  if (stickerIndices([...bottomEdges, ...bottomCorners, ...middleEdges]).some((index) => state[index] !== solved[index])) {
    throw new Error("Hãy hoàn thành hai tầng dưới trước khi giải tầng cuối.");
  }
  return finishBeginnerLastLayer(createPlan(state, signal), signal);
}

export function solveBeginner3x3(facelets, { signal } = {}) {
  const plan = createPlan(validate(facelets), signal);
  addWhiteCross(plan, signal);
  plan.stage(1, (add) => placePieces(plan, bottomCorners, cornerInsertion, bottomEdges, "first", signal, add));
  plan.stage(2, (add) => placePieces(plan, middleEdges, middleInsertion, [...bottomEdges, ...bottomCorners], "middle", signal, add));
  return finishBeginnerLastLayer(plan, signal);
}
