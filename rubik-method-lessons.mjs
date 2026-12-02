import { edgeOrientationMask } from "./rubik-block-solvers.mjs?v=1";

const standardHold = "Giữ trắng ở dưới, vàng ở trên và xanh dương hướng về bạn. Khi nhìn một mặt khác để đối chiếu, đưa khối về hướng này trước khi đọc nước tiếp theo.";

export const SOLVE_METHODS = Object.freeze({
  beginner: Object.freeze({
    label: "Cơ bản · Từng tầng",
    description: "Giải từng viên ở hai tầng đầu rồi định hướng và sắp xếp tầng vàng.",
    fit: "Phù hợp khi bạn mới học 3×3 và muốn kiểm tra từng nhóm viên.",
    hold: standardHold
  }),
  "two-look": Object.freeze({
    label: "CFOP 2-look · Tầng cuối tách bước",
    description: "Giải dấu cộng và bốn cặp F2L, rồi tách tầng cuối thành bốn lượt: hướng cạnh, hướng góc, vị trí góc và vị trí cạnh.",
    fit: "Phù hợp khi bạn đã biết F2L và muốn học các nhóm công thức tầng cuối lần lượt.",
    hold: standardHold
  }),
  cfop: Object.freeze({
    label: "CFOP · Ghép cặp",
    description: "Làm dấu cộng trắng, chèn bốn cặp góc–cạnh (F2L), định hướng tầng vàng (OLL) rồi hoán vị tầng cuối (PLL).",
    fit: "Phù hợp khi bạn đã biết đọc ký hiệu và muốn luyện cách giải theo các cặp.",
    hold: standardHold
  }),
  zz: Object.freeze({
    label: "ZZ · EOLine và hai khối bên",
    description: "Định hướng toàn bộ cạnh, đặt hai cạnh tạo đường trắng, sau đó xây hai khối bên bằng U, L và R.",
    fit: "Phù hợp khi bạn muốn học định hướng cạnh từ đầu. Phiên bản này hướng dẫn tầng cuối qua góc rồi cạnh.",
    hold: standardHold
  }),
  petrus: Object.freeze({
    label: "Petrus · Xây khối từ góc",
    description: "Dựng khối 2×2×2, mở rộng thành 2×2×3, chỉnh hướng cạnh rồi hoàn thành hai tầng đầu.",
    fit: "Theo biến thể dùng khối trắng–cam ở bên trái và định hướng góc trước khi hoán vị tầng cuối.",
    hold: standardHold
  }),
  fast: Object.freeze({
    label: "Giải nhanh · Hai pha",
    description: "Bộ giải tìm một chuỗi nước đưa trạng thái đã nhập về khối giải hoàn chỉnh.",
    fit: "Phù hợp khi bạn muốn giải ngay và theo dõi từng nước trên khối 3D.",
    hold: standardHold
  })
});

const whiteCross = {
  title: "Dấu cộng trắng",
  goal: "Đưa bốn viên cạnh có màu trắng về quanh tâm trắng ở đáy.",
  inspect: "Kiểm tra bốn ô cạnh trắng tạo dấu cộng. Màu còn lại trên từng viên cạnh phải khớp tâm của mặt bên tương ứng.",
  reason: "Mỗi viên cạnh nằm đúng hai tâm sẽ làm mốc để đặt các góc trắng.",
  caution: "Đối chiếu cả đáy lẫn các mặt bên. Một dấu cộng trắng nhìn từ đáy có thể vẫn lệch màu ở bên.",
  lessonId: "white-cross"
};

const slots = Object.freeze({
  fr: { position: "trước–phải", colors: "xanh dương và đỏ" },
  fl: { position: "trước–trái", colors: "xanh dương và cam" },
  bl: { position: "sau–trái", colors: "xanh lá và cam" },
  br: { position: "sau–phải", colors: "xanh lá và đỏ" }
});

function pairedSlot({ position, colors }) {
  return {
    title: "F2L · Khe " + position,
    goal: "Chèn một cặp vào khe " + position + ". Góc có ba màu trắng, " + colors + ". Cạnh có hai màu " + colors + ".",
    inspect: "Mặt trắng của góc hướng xuống. Hai màu bên của góc và cạnh cùng thẳng hàng với hai tâm của khe.",
    reason: "Góc và cạnh dùng chung hai màu bên. Ghép chúng thành cặp để hoàn thành cùng một khe ở cả hai tầng.",
    caution: "Một khe có thể tạm mở trong khi xoay. Đối chiếu sau khi làm đủ nhóm nước và kiểm tra cả dấu cộng lẫn các khe đã chèn.",
    lessonId: "cfop-f2l"
  };
}

const phases = {
  "white-cross": whiteCross,
  "first-layer": {
    title: "Bốn góc trắng",
    goal: "Đặt bốn viên góc trắng vào đúng khe dưới và hướng trắng xuống.",
    inspect: "Mặt đáy trắng đủ chín ô. Hàng dưới của mỗi mặt bên đồng màu với tâm mặt đó.",
    reason: "Hai màu bên của mỗi góc xác định khe duy nhất có hai tâm tương ứng.",
    caution: "Khi chọn góc cần đặt, đọc cả ba màu. Kiểm tra lại dấu cộng sau khi xong nhóm nước.",
    lessonId: "white-corners"
  },
  "middle-layer": {
    title: "Bốn cạnh tầng giữa",
    goal: "Đặt bốn viên cạnh chỉ có hai màu bên vào bốn khe của tầng giữa.",
    inspect: "Cả hai hàng dưới ở mỗi mặt bên cùng màu với tâm. Mặt đáy vẫn trắng.",
    reason: "Hai màu trên một viên cạnh chỉ ra chính xác hai tâm kề nhau mà viên đó cần nối.",
    caution: "Chọn cạnh có cả hai màu trùng với tâm bên. Cạnh có vàng thuộc tầng trên.",
    lessonId: "middle-edges"
  },
  "yellow-cross": {
    title: "Dấu cộng vàng",
    goal: "Hướng bốn miếng dán vàng của các cạnh tầng trên lên trên.",
    inspect: "Chỉ đếm bốn ô cạnh quanh tâm vàng. Mẫu có thể là chấm, chữ L, đường thẳng hoặc dấu cộng.",
    reason: "Tách bước định hướng cạnh giúp bạn nhận ra mục tiêu hiện tại trước khi xử lý các góc.",
    caution: "Ở mốc này, màu ở hai bên của các cạnh vàng vẫn có thể lệch tâm.",
    lessonId: "yellow-cross"
  },
  "yellow-face": {
    title: "Hướng vàng của bốn góc",
    goal: "Xoay hướng bốn viên góc để toàn bộ mặt trên có màu vàng.",
    inspect: "Đếm đủ chín ô vàng trên đỉnh và kiểm tra hai tầng dưới sau khi hoàn thành nhóm nước.",
    reason: "Khi các miếng dán vàng đã hướng lên, bạn có thể xét riêng vị trí của các viên trong tầng cuối.",
    caution: "Trong lúc xoay, một số ô đã khớp có thể tạm lệch. Dùng trạng thái ở cuối nhóm nước để đối chiếu.",
    lessonId: "cfop-oll"
  },
  "last-corners": {
    title: "Đặt đúng bốn góc vàng",
    goal: "Đưa mỗi góc vàng tới giao điểm của ba tâm cùng màu.",
    inspect: "Giữ vàng hướng lên rồi xem hai màu bên của từng góc. Cả hai phải khớp tâm kề với ô góc đó.",
    reason: "Đặt xong các góc tạo ra dải màu chuẩn để nhận biết cạnh nào còn sai vị trí.",
    caution: "Một vài cạnh tầng trên có thể đổi chỗ trong bước này. Dùng hai màu bên của các góc để kiểm tra.",
    lessonId: "cfop-pll"
  },
  "last-edges": {
    title: "Đặt đúng bốn cạnh vàng",
    goal: "Sắp bốn cạnh vàng khớp với các tâm bên và hoàn thành khối.",
    inspect: "Kiểm tra ô cạnh ở giữa hàng trên của bốn mặt bên. Khi đúng, cả sáu mặt đều thống nhất màu.",
    reason: "Các góc đã ở đúng vị trí. Căn đúng các cạnh còn lại giúp hoàn thành cả tầng vàng.",
    caution: "Giữ nguyên hướng cầm và làm đủ nhóm nước. Đối chiếu toàn bộ sáu mặt sau nước cuối.",
    lessonId: "cfop-pll"
  },
  cross: { ...whiteCross, title: "Cross · Dấu cộng trắng", lessonId: "cfop-cross" },
  f2l: {
    title: "F2L · Bốn cặp góc–cạnh",
    goal: "Ghép và chèn lần lượt bốn cặp góc trắng với cạnh tầng giữa tương ứng.",
    inspect: "Đáy trắng hoàn chỉnh. Hai hàng dưới của bốn mặt bên cùng màu với các tâm.",
    reason: "Mỗi cặp đúng sẽ hoàn thành một khe của cả hai tầng đầu.",
    caution: "Kiểm tra cả góc lẫn cạnh của một khe để biết cặp đã vào đúng.",
    lessonId: "cfop-f2l"
  },
  ...Object.fromEntries(Object.entries(slots).map(([id, slot]) => ["f2l-" + id, pairedSlot(slot)])),
  oll: {
    title: "OLL · Hướng vàng lên trên",
    goal: "Định hướng cạnh và góc của tầng cuối để đủ chín ô vàng trên đỉnh.",
    inspect: "Nhìn cả mặt trên và các miếng dán vàng ở hàng trên của bốn mặt bên. Sau OLL, toàn bộ màu vàng hướng lên.",
    reason: "Sau khi định hướng, vị trí còn sai sẽ dễ thấy qua các dải màu trên bốn mặt bên.",
    caution: "Ở cuối OLL, dải màu bên có thể chưa khớp tâm. Đây là dấu hiệu cần chuyển sang PLL.",
    lessonId: "cfop-oll"
  },
  pll: {
    title: "PLL · Sắp lại tầng cuối",
    goal: "Đưa góc và cạnh tầng vàng về thứ tự đúng quanh mặt trên.",
    inspect: "Ba ô hàng trên của mỗi mặt bên tạo thành một dải cùng màu. Đối chiếu từng dải với tâm để biết có cần căn mặt U.",
    reason: "PLL sắp lại vị trí các viên trong tầng cuối để một lần căn mặt U có thể hoàn thành khối.",
    caution: "Giữ nguyên hướng cầm, nhất là khi nhóm nước bắt đầu bằng một lần xoay U.",
    lessonId: "cfop-pll"
  },
  auf: {
    title: "AUF · Căn mặt trên",
    goal: "Xoay riêng mặt U để khớp bốn dải màu của tầng trên với các tâm bên.",
    inspect: "Kiểm tra cạnh trên giữa của mỗi mặt bên, rồi đối chiếu cả sáu mặt. Mặt vàng vẫn hướng lên.",
    reason: "Các viên đã đúng thứ tự quanh đỉnh. Nước cuối chỉ căn cả tầng vào đúng vị trí so với tâm.",
    caution: "Xoay lớp trên trong khi giữ hai tầng dưới đứng yên.",
    lessonId: "cfop-pll"
  },
  "fast-solution": {
    title: "Giải nhanh theo từng nước",
    goal: "Làm theo chuỗi nước dành riêng cho trạng thái bạn đã nhập.",
    inspect: "Sau mỗi nước, đối chiếu lớp vừa xoay và những ô sát đường ghép với mô hình 3D.",
    reason: "Bộ giải tìm đường đi dựa trên toàn bộ trạng thái. Mốc hoàn thành là lúc cả sáu mặt thống nhất màu.",
    caution: "Nếu bị mất dấu, kiểm tra khối đang cầm rồi bắt đầu lại từ trạng thái đã xác nhận.",
    lessonId: "notation"
  }
};

Object.assign(phases, {
  "oll-edges": { ...phases["yellow-cross"], title: "OLL lượt 1 · Tạo dấu cộng vàng", lessonId: "cfop-oll" },
  "oll-corners": { ...phases["yellow-face"], title: "Định hướng góc vàng", lessonId: "cfop-oll" },
  "pll-corners": { ...phases["last-corners"], title: "Hoán vị góc vàng", lessonId: "cfop-pll" },
  "pll-edges": { ...phases["last-edges"], title: "Hoán vị cạnh vàng", lessonId: "cfop-pll" },
  "zz-line": {
    title: "EOLine · Định hướng cạnh và dựng đường trắng",
    goal: "Định hướng 12 cạnh rồi đặt cạnh trắng–xanh dương và trắng–xanh lá ở hai vị trí đối diện trên đáy.",
    inspect: "Quan sát hai cạnh trắng tạo đường từ trước ra sau. Màu bên của chúng khớp với hai tâm xanh.",
    reason: "Khi đường trắng đúng và các cạnh đã định hướng, có thể ghép các khối hai bên bằng U, L và R.",
    caution: "Dấu hiệu định hướng phụ thuộc mặt đang xét. Dùng bảng kiểm tra vị trí cạnh trên mô hình để đối chiếu.",
    lessonId: "zz"
  },
  "zz-left": {
    title: "ZZ · Xây khối bên trái",
    goal: "Ghép cạnh trắng–cam và hai cặp góc–cạnh ở hai bên tâm cam.",
    inspect: "Kiểm tra hai khe trái, cạnh đáy dưới tâm cam và hai cạnh tạo đường trắng.",
    reason: "Khối trái ghép xong cho phép phần còn lại của hai tầng đầu chỉ cần U và R.",
    caution: "Giữ nguyên hướng cầm. Kiểm tra khối sau khi chạy đủ nhóm nước.",
    lessonId: "zz"
  },
  "zz-right": {
    title: "ZZ · Xây khối bên phải",
    goal: "Ghép cạnh trắng–đỏ và hai cặp góc–cạnh bên tâm đỏ để hoàn thành hai tầng dưới.",
    inspect: "Đối chiếu hai hàng dưới ở cả bốn mặt bên. Bốn cạnh tầng trên đã có vàng hướng lên.",
    reason: "U và R duy trì hướng cạnh đã thiết lập từ EOLine.",
    caution: "Đọc đúng R và R′ từ phía tâm đỏ.",
    lessonId: "zz"
  },
  "petrus-block": {
    title: "Petrus · Khối 2×2×2",
    goal: "Lắp góc trắng–cam–xanh dương và ba cạnh chạm góc đó.",
    inspect: "Nhìn đáy, mặt trái và mặt trước. Mỗi mặt có một nhóm 2×2 khớp tâm ở góc dưới–trước–trái.",
    reason: "Khối góc nhỏ là điểm tựa để nối thêm các viên về phía sau.",
    caution: "So cả ba mặt của góc để chắc chắn các viên nằm đúng chỗ."
  },
  "petrus-wide": {
    title: "Petrus · Mở rộng 2×2×3",
    goal: "Nối thêm một góc và hai cạnh về phía mặt xanh lá.",
    inspect: "Kiểm tra hai khe dọc mặt cam và các cạnh trắng ở đáy. Khối dài chạy từ mặt xanh dương đến mặt xanh lá.",
    reason: "Khối này chừa mặt U và R cho phần ghép còn lại.",
    caution: "So lại khối đầu sau mỗi nhóm nước."
  },
  "petrus-eo": {
    title: "Petrus · Định hướng cạnh",
    goal: "Điều chỉnh hướng các cạnh còn lại và khôi phục vị trí của khối 2×2×3.",
    inspect: "Dùng số cạnh đúng hướng và kiểm tra đủ hai góc cùng năm cạnh của khối đã xây.",
    reason: "Khi toàn bộ cạnh đúng hướng, có thể hoàn thành hai tầng dưới bằng U và R.",
    caution: "Một nhóm xoay có thể mở khối tạm thời. Đối chiếu lại khi kết thúc nhóm."
  },
  "petrus-f2l": {
    title: "Petrus · Hoàn thành hai tầng đầu",
    goal: "Đặt cạnh trắng–đỏ và hai cặp còn lại ở bên phải bằng U và R.",
    inspect: "Mặt trắng đồng nhất và hai hàng dưới của các mặt bên khớp tâm.",
    reason: "Bốn cạnh vàng đã hướng lên, nên tầng cuối có thể bắt đầu ở bước định hướng góc.",
    caution: "Giữ khối trái làm mốc để phân biệt mặt phải."
  }
});

const cfopPairs = ["cross", ...Object.keys(slots).map((slot) => "f2l-" + slot)];
const lastCornerFirst = ["oll-corners", "pll-corners", "pll-edges"];
const stageIds = {
  beginner: ["white-cross", "first-layer", "middle-layer", "yellow-cross", "yellow-face", "last-corners", "last-edges"],
  cfop: [...cfopPairs, "f2l", "oll", "pll", "auf"],
  "two-look": [...cfopPairs, "oll-edges", ...lastCornerFirst],
  zz: ["zz-line", "zz-left", "zz-right", ...lastCornerFirst],
  petrus: ["petrus-block", "petrus-wide", "petrus-eo", "petrus-f2l", ...lastCornerFirst],
  fast: ["fast-solution"]
};

export function methodPhase(method, stage) {
  const id = typeof stage === "string" ? stage : stage?.id;
  if (!Object.hasOwn(stageIds, method) || !stageIds[method].includes(id)) return null;
  return phases[id];
}

const physicalFaces = {
  U: ["trên", "vàng"], R: ["phải", "đỏ"], F: ["trước", "xanh dương"],
  D: ["dưới", "trắng"], L: ["trái", "cam"], B: ["sau", "xanh lá"]
};

export function describeMethodMove(move) {
  const match = /^([URFDLB])(['2]?)$/.exec(move);
  if (!match) return "";
  const [, face, suffix] = match;
  const [direction, color] = physicalFaces[face];
  const layer = "Xoay lớp ngoài của mặt " + direction + " có tâm " + color;
  return suffix === "2" ? layer + " 180°, tức nửa vòng." :
    layer + " 90° " + (suffix === "'" ? "ngược" : "thuận") + " chiều kim đồng hồ khi nhìn thẳng vào tâm " + color + ".";
}

const FACE_ORDER = "URFDLB";

const crossEdges = [
  ["Cạnh trắng – xanh dương", ["D1", "F7"]],
  ["Cạnh trắng – đỏ", ["D5", "R7"]],
  ["Cạnh trắng – xanh lá", ["D7", "B7"]],
  ["Cạnh trắng – cam", ["D3", "L7"]]
];

const bottomCorners = [
  ["Góc trắng – xanh dương – đỏ", ["D2", "F8", "R6"]],
  ["Góc trắng – xanh dương – cam", ["D0", "F6", "L8"]],
  ["Góc trắng – xanh lá – cam", ["D6", "B8", "L6"]],
  ["Góc trắng – xanh lá – đỏ", ["D8", "B6", "R8"]]
];

const middleEdges = [
  ["Cạnh xanh dương – đỏ", ["F5", "R3"]],
  ["Cạnh xanh dương – cam", ["F3", "L5"]],
  ["Cạnh xanh lá – cam", ["B5", "L3"]],
  ["Cạnh xanh lá – đỏ", ["B3", "R5"]]
];

const topEdges = [
  ["Cạnh vàng – xanh dương", ["U7", "F1"]],
  ["Cạnh vàng – đỏ", ["U5", "R1"]],
  ["Cạnh vàng – xanh lá", ["U1", "B1"]],
  ["Cạnh vàng – cam", ["U3", "L1"]]
];

const topCorners = [
  ["Góc vàng – xanh dương – đỏ", ["U8", "F2", "R0"]],
  ["Góc vàng – xanh dương – cam", ["U6", "F0", "L2"]],
  ["Góc vàng – xanh lá – cam", ["U0", "B2", "L0"]],
  ["Góc vàng – xanh lá – đỏ", ["U2", "B0", "R2"]]
];

function topStickers(pieces, type) {
  return pieces.map(([, [sticker]], index) => [
    type + [" trước", " phải", " sau", " trái"][index], [sticker]
  ]);
}

const yellowEdges = topStickers(topEdges, "Ô cạnh trên");
const yellowCorners = topCorners.map(([, [sticker]], index) => [
  "Ô góc trên–" + Object.values(slots)[index].position, [sticker]
]);
const completeFace = (face) => Array.from({ length: 9 }, (_, index) => face + index);
const wideBlockCheck = [crossEdges[0], crossEdges[2], crossEdges[3], bottomCorners[1], bottomCorners[2], middleEdges[1], middleEdges[2]];
const lowerCheck = [...crossEdges, ...bottomCorners, ...middleEdges];
const checkByStage = {
  "white-cross": crossEdges,
  "first-layer": bottomCorners,
  "middle-layer": middleEdges,
  "yellow-cross": yellowEdges,
  "yellow-face": [...yellowEdges, ...yellowCorners],
  "last-corners": topCorners,
  "last-edges": topEdges,
  cross: crossEdges,
  f2l: Object.values(slots).map(({ position }, index) => [
    "Khe " + position, [...bottomCorners[index][1], ...middleEdges[index][1]]
  ]),
  ...Object.fromEntries(Object.keys(slots).map((slot, index) => ["f2l-" + slot, [bottomCorners[index], middleEdges[index]]])),
  oll: [...yellowEdges, ...yellowCorners],
  "oll-edges": yellowEdges,
  "oll-corners": yellowCorners,
  "pll-corners": topCorners,
  "pll-edges": topEdges,
  "zz-line": [crossEdges[0], crossEdges[2]],
  "zz-left": wideBlockCheck,
  "zz-right": lowerCheck,
  "petrus-block": [crossEdges[0], crossEdges[3], bottomCorners[1], middleEdges[1]],
  "petrus-wide": wideBlockCheck,
  "petrus-eo": wideBlockCheck,
  "petrus-f2l": lowerCheck,
  auf: [..."FRBL"].map((face) => ["Hàng trên · " + physicalFaces[face][1], [face + "0", face + "1", face + "2"]]),
  "fast-solution": [...FACE_ORDER].map((face) => ["Mặt " + physicalFaces[face][1], completeFace(face)])
};

export function describePhaseProgress(method, stage, facelets) {
  const id = typeof stage === "string" ? stage : stage?.id;
  if (!methodPhase(method, id) || typeof facelets !== "string" || !/^[URFDLB]{54}$/.test(facelets) ||
      ![...FACE_ORDER].every((face, index) => facelets[index * 9 + 4] === face)) return null;

  const readSticker = ([face, index]) => facelets[FACE_ORDER.indexOf(face) * 9 + Number(index)];
  const items = id === "pll" ? [..."FRBL"].map((face) => {
    const strip = [face + "0", face + "1", face + "2"].map(readSticker);
    return {
      label: "Dải màu · mặt " + physicalFaces[face][0],
      checked: strip.every((color) => color === strip[0])
    };
  }) : checkByStage[id].map(([label, stickers]) => ({
    label, checked: stickers.every((sticker) => readSticker(sticker) === sticker[0])
  }));
  if (id === "zz-line" || id === "petrus-eo") {
    const orientation = edgeOrientationMask(facelets);
    const unordered = orientation.toString(2).split("1").length - 1;
    items.unshift({ label: (12 - unordered) + "/12 cạnh đúng hướng", checked: orientation === 0 });
  }
  return { done: items.filter(({ checked }) => checked).length, total: items.length, items };
}

const f2lBlocks = {
  align: {
    title: "Căn lớp trên",
    detail: "Chỉ xoay mặt U để đưa các viên về đúng vị trí thao tác. Giữ nguyên hướng cầm và nhìn lại hai màu của cạnh."
  },
  extract: {
    title: "Đưa viên lên lớp trên",
    detail: "Dùng nhóm nước để lấy viên cần ghép ra khỏi khe dưới. Kết thúc nhóm rồi tìm lại viên theo hai hoặc ba màu của nó."
  },
  prepare: {
    title: "Chuẩn bị cặp",
    detail: "Đi theo nhóm nước để đưa góc và cạnh về thế có thể chèn. Các viên vừa chuyển có thể chưa nằm cạnh nhau cho đến hết nhóm."
  },
  insert: {
    title: "Chèn cặp vào khe",
    detail: "Hoàn thành nhóm nước, rồi đối chiếu màu trắng ở đáy và hai màu bên của cả góc lẫn cạnh trong khe đã nêu."
  }
};

export function describeMethodBlock(method, stage, block) {
  const phase = methodPhase(method, stage);
  if (!phase || !block) return null;
  if (block.title && block.detail) return { title: block.title, detail: block.detail };
  if ((method === "cfop" || method === "two-look") && typeof block.kind === "string" && Object.hasOwn(f2lBlocks, block.kind)) return f2lBlocks[block.kind];
  return { title: phase.title, detail: phase.inspect };
}
