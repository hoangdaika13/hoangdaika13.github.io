import { FACE_ORDER, validateFacelets } from "./rubik-engine.mjs?v=6";

export const SCAN_ORDER = Object.freeze(["F", "R", "B", "L", "U", "D"]);
export const SCAN_FACES = Object.freeze({
  F: Object.freeze({ name: "xanh dương", top: "U", turn: "" }),
  R: Object.freeze({ name: "đỏ", top: "U", turn: "y" }),
  B: Object.freeze({ name: "xanh lá", top: "U", turn: "y2" }),
  L: Object.freeze({ name: "cam", top: "U", turn: "y'" }),
  U: Object.freeze({ name: "vàng", top: "B", turn: "x'" }),
  D: Object.freeze({ name: "trắng", top: "F", turn: "x" })
});

const reasons = {
  mixed: "Màu trên ô bị loang hoặc có vùng phản sáng",
  shadow: "Ô quá tối",
  hue: "Màu nằm gần ranh giới hai nhóm",
  pale: "Màu nhạt hoặc có phản sáng"
};

export function scanBounds(width, height) {
  const side = Math.min(width, height);
  return { x: (width - side) / 2, y: (height - side) / 2, side };
}

function hsv(r, g, b) {
  const high = Math.max(r, g, b);
  const low = Math.min(r, g, b);
  const range = high - low;
  let hue = 0;
  if (range) {
    if (high === r) hue = (g - b) / range;
    else if (high === g) hue = (b - r) / range + 2;
    else hue = (r - g) / range + 4;
  }
  return [(hue * 60 + 360) % 360, high ? range / high : 0, high / 255];
}

function colorGroup(hue, saturation) {
  if (saturation < .19) return "D";
  if (hue < 15 || hue >= 300) return "R";
  if (hue < 43) return "L";
  if (hue < 78) return "U";
  if (hue < 174) return "B";
  return "F";
}

function median(numbers) {
  numbers.sort((a, b) => a - b);
  return numbers[Math.floor(numbers.length / 2)];
}

const huePairs = [[15, "R", "L"], [43, "L", "U"], [78, "U", "B"], [174, "B", "F"], [300, "F", "R"]];
const hueGap = (first, second) => Math.min(Math.abs(first - second), 360 - Math.abs(first - second));
const hueDistance = (features, reference) => hueGap(features[0], reference[0]) / 180 + Math.abs(features[1] - reference[1]) * .3;

function readSticker(pixels, references) {
  const channels = [0, 1, 2].map((channel) => median(pixels.map((pixel) => pixel[channel])));
  const features = hsv(...channels);
  const [hue, saturation, value] = features;
  let code = colorGroup(hue, saturation);
  const disagreeing = pixels.filter((pixel) => colorGroup(...hsv(...pixel)) !== code).length / pixels.length;
  const border = huePairs.find(([boundary]) => hueGap(hue, boundary) < 6);
  const alternatives = border && code !== "D" ? border.slice(1) :
    saturation >= .13 && saturation < .28 ? ["D", colorGroup(hue, 1)] : [];
  if (border && alternatives.length === 2 && alternatives.every((option) => references?.[option])) {
    const [first, second] = alternatives.map((option) => hueDistance(features, references[option]));
    if (Math.abs(first - second) > .04) code = alternatives[first < second ? 0 : 1];
  }
  let reason = "";
  if (value < .33) reason = reasons.shadow;
  else if (disagreeing >= .2) reason = reasons.mixed;
  else if ((saturation >= .13 && saturation < .28) || (code === "D" && value < .5)) reason = reasons.pale;
  else if (code !== "D" && border) reason = reasons.hue;
  return { code, reason, alternatives, features };
}

export function sampleScanGrid({ data, width, height }, references) {
  if (!data || width < 9 || height < 9 || data.length !== width * height * 4) return [];
  const { x, y, side } = scanBounds(width, height);
  return Array.from({ length: 9 }, (_, index) => {
    const centerX = x + ((index % 3) + .5) * side / 3;
    const centerY = y + (Math.floor(index / 3) + .5) * side / 3;
    const pixels = [];
    for (let dy = -3; dy <= 3; dy += 1) {
      for (let dx = -3; dx <= 3; dx += 1) {
        const px = Math.floor(centerX + dx * side / 65);
        const py = Math.floor(centerY + dy * side / 65);
        const offset = (py * width + px) * 4;
        pixels.push([data[offset], data[offset + 1], data[offset + 2]]);
      }
    }
    return readSticker(pixels, references);
  });
}

export function scanQualityHint(stickers) {
  if (stickers.filter(({ reason }) => reason === reasons.shadow).length >= 4) {
    return "Ảnh thiếu sáng. Đưa khối tới gần nguồn sáng đều rồi thử lại.";
  }
  if (stickers.filter(({ reason }) => [reasons.mixed, reasons.pale].includes(reason)).length >= 4) {
    return "Nhiều ô loang màu. Căn thẳng mặt khối vào lưới và đổi góc chiếu sáng để tránh phản chiếu.";
  }
  return "";
}

export function rotateScanFace(values, quarterTurns = 1) {
  let rotated = Array.from(values);
  const turns = ((quarterTurns % 4) + 4) % 4;
  for (let turn = 0; turn < turns; turn += 1) {
    rotated = [6, 3, 0, 7, 4, 1, 8, 5, 2].map((index) => rotated[index]);
  }
  return rotated;
}

function faceSetAtIssue(error) {
  const faces = error.match(/tại ([URFDLB]{2,3})\b/u)?.[1];
  return faces ? [...new Set(faces)] : [];
}

export function checkScanFacelets(input) {
  const cells = Array.from(input);
  const faces = [...FACE_ORDER];
  const incomplete = faces.filter((_, index) => (
    cells.slice(index * 9, (index + 1) * 9).filter((color) => faces.includes(color)).length !== 9
  ));
  if (incomplete.length) {
    return { ok: false, faces: incomplete, error: "Điền đủ chín ô trên những mặt được đánh dấu." };
  }
  const wrongCenters = faces.filter((face, index) => cells[index * 9 + 4] !== face);
  if (wrongCenters.length) {
    return { ok: false, faces: wrongCenters, error: "Kiểm tra màu tâm và hướng cầm của những mặt được đánh dấu." };
  }
  const incorrectCounts = faces.map((code) => ({ code, count: cells.filter((cell) => cell === code).length }))
    .filter(({ count }) => count !== 9);
  if (incorrectCounts.length) {
    const colors = incorrectCounts.map(({ code, count }) => SCAN_FACES[code].name + " " + count + " ô");
    const excess = new Set(incorrectCounts.filter(({ count }) => count > 9).map(({ code }) => code));
    return {
      ok: false,
      faces: faces.filter((_, index) => cells.slice(index * 9, (index + 1) * 9).some((cell) => excess.has(cell))),
      error: "Mỗi màu cần đúng chín ô. Kiểm tra lại các màu " + colors.join(", ") + "."
    };
  }
  const facelets = cells.join("");
  const validation = validateFacelets(facelets);
  if (validation.ok) return { ok: true, facelets };
  const rotations = [];
  for (const face of faces) {
    const offset = FACE_ORDER.indexOf(face) * 9;
    const original = cells.slice(offset, offset + 9);
    for (const turns of [1, 2, 3]) {
      const rotated = rotateScanFace(original, turns).join("");
      if (rotated === original.join("")) continue;
      if (validateFacelets(facelets.slice(0, offset) + rotated + facelets.slice(offset + 9)).ok) {
        rotations.push({ face, turns });
      }
    }
  }
  return {
    ok: false,
    faces: rotations.length ? [...new Set(rotations.map(({ face }) => face))] : faceSetAtIssue(validation.error),
    error: validation.error,
    rotations
  };
}
