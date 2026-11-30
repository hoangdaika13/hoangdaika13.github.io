import test from "node:test";
import assert from "node:assert/strict";
import { applyMoves, FACE_ORDER, solvedFaces } from "../rubik-engine.mjs";
import { whiteBottomState } from "../rubik-player.mjs";
import { checkScanFacelets, rotateScanFace, sampleScanGrid, scanBounds, scanQualityHint, SCAN_FACES, SCAN_ORDER } from "../rubik-scan-colors.mjs";

const photos = {
  F: [14, 91, 232],
  R: [231, 25, 28],
  B: [24, 180, 64],
  L: [243, 118, 14],
  U: [244, 222, 18],
  D: [241, 242, 235]
};

function makeImage(codes, paint = (color) => color, width = 288, height = 288) {
  const data = new Uint8ClampedArray(width * height * 4);
  const crop = scanBounds(width, height);
  for (let sy = 0; sy < height; sy += 1) {
    for (let sx = 0; sx < width; sx += 1) {
      const column = Math.floor((sx - crop.x) * 3 / crop.side);
      const row = Math.floor((sy - crop.y) * 3 / crop.side);
      const index = row * 3 + column;
      const color = row >= 0 && row < 3 && column >= 0 && column < 3
        ? paint(photos[codes[index]], index, sx, sy) : [16, 17, 20];
      data.set([...color, 255], (sy * width + sx) * 4);
    }
  }
  return { data, width, height };
}

test("camera west rotations and top-edge instructions use the 3×3 solver face order", () => {
  const canonical = solvedFaces(3);
  const physical = whiteBottomState(canonical);
  assert.deepEqual(SCAN_ORDER, ["F", "R", "B", "L", "U", "D"]);
  for (const face of SCAN_ORDER) {
    const orientation = SCAN_FACES[face];
    const rotated = applyMoves(canonical, orientation.turn, 3);
    const displayed = applyMoves(physical, orientation.turn, 3);
    assert.equal(rotated[22], face, face + " points toward camera");
    assert.equal(rotated[4], orientation.top, face + " has the correct top edge");
    assert.equal(displayed[22], physical[FACE_ORDER.indexOf(face) * 9 + 4]);
  }
});

test("a centered rectangular photo reads all nine stickers under neutral, warm and dim light", () => {
  const expected = "FRBLUDRFL";
  const tones = [
    (rgb) => rgb,
    (rgb) => rgb.map((value, channel) => value * [.95, .9, .85][channel] + 4),
    (rgb) => rgb.map((value) => value * .62 + 3)
  ];
  for (const paint of tones) {
    const result = sampleScanGrid(makeImage(expected, paint, 336, 240));
    assert.equal(result.map(({ code }) => code).join(""), expected);
    assert.ok(result.every(({ reason }) => !reason));
  }
});

test("the color reader flags shadows, reflective patches and near-hue ties while keeping editable guesses", () => {
  const codes = "RRRFFUUDB";
  const paint = (rgb, index, x, y) => {
    if (index === 0) return rgb.map((v) => v * .23);
    if (index === 1) return (x + y) % 5 < 2 ? [254, 254, 254] : rgb;
    if (index === 2) return [240, 64, 6];
    return rgb;
  };
  const result = sampleScanGrid(makeImage(codes, paint));
  assert.match(result[0].reason, /tối/);
  assert.match(result[1].reason, /phản sáng/);
  assert.match(result[2].reason, /ranh giới/);
  assert.deepEqual(result[2].alternatives, ["R", "L"]);
  assert.match(scanQualityHint(Array(9).fill(result[0])), /thiếu sáng/);
  assert.equal(scanQualityHint(result), "");
  assert.ok(result.every(({ code }) => FACE_ORDER.includes(code)));
  assert.ok(result.slice(3).every(({ reason }) => !reason));
  assert.deepEqual(sampleScanGrid({ data: [], width: 2, height: 2 }), []);
});

test("constructing all six facelets from photo samples preserves the exact scrambled cube", () => {
  const canonical = applyMoves(solvedFaces(), "U2 L D' B2 F' R U' R2 F D2 L U2 F2");
  const scans = Object.fromEntries(SCAN_ORDER.map((face) => {
    const start = FACE_ORDER.indexOf(face) * 9;
    const samples = sampleScanGrid(makeImage(canonical.slice(start, start + 9)));
    return [face, samples.map(({ code }) => code).join("")];
  }));
  const input = [...FACE_ORDER].map((face) => scans[face]).join("");
  assert.deepEqual(checkScanFacelets(input), { ok: true, facelets: canonical });
});

test("scan review points out incomplete stickers, center errors, color counts and impossible pieces", () => {
  const solved = [...solvedFaces()];
  const update = (index, value) => Object.assign([...solved], { [index]: value });
  assert.deepEqual(checkScanFacelets(update(26, "")).faces, ["F"]);
  assert.match(checkScanFacelets(update(22, "R")).error, /màu tâm/);
  const counts = checkScanFacelets(update(0, "R"));
  assert.equal(counts.ok, false);
  assert.match(counts.error, /vàng 8 ô, đỏ 10 ô/);
  const impossible = [...solved];
  [impossible[5], impossible[10]] = [impossible[10], impossible[5]];
  assert.match(checkScanFacelets(impossible).error, /cạnh bị lật/);
});

test("a misoriented photographed face can be identified, then corrected explicitly", () => {
  const canonical = applyMoves(solvedFaces(), "F R U' F2 D B2 R' L2 F D2 U");
  const f = canonical.slice(18, 27);
  const bad = canonical.slice(0, 18) + rotateScanFace(f).join("") + canonical.slice(27);
  const validation = checkScanFacelets(bad);
  assert.equal(validation.ok, false);
  assert.ok(validation.rotations.some(({ face, turns }) => face === "F" && turns === 3));
  assert.equal(rotateScanFace(rotateScanFace(f), -1).join(""), f);
  assert.deepEqual(checkScanFacelets(canonical), { ok: true, facelets: canonical });
});
