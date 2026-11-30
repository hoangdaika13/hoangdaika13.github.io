import test from "node:test";
import assert from "node:assert/strict";
import { stickerDragTurn } from "../rubik-gesture.mjs";
import { applyMoves, mirrorBounds, solvedFaces } from "../rubik-engine.mjs";

const front = (size, point, pitch = 0, yaw = 0) => ({
  size, point, surface: [point[0] - (size - 1) / 2, point[1] - (size - 1) / 2, size / 2],
  normal: [0, 0, 1], pitch, yaw, unit: 45
});

test("a horizontal drag on the front top row follows the direction of U", () => {
  const sticker = front(3, [1, 2, 2], -29, -33);
  const right = stickerDragTurn(sticker, 58, 0);
  const left = stickerDragTurn(sticker, -58, 0);
  assert.equal(right.move, "U'");
  assert.equal(left.move, "U");
  assert.ok(right.x > .9 && left.x < -.9);
  assert.equal(stickerDragTurn(sticker, 3, 1), null);
  assert.equal(stickerDragTurn(front(3, [1, 1, 2]), 40, 40), null);
});

test("drag identifies physical inner layers on both even and odd cubes", () => {
  const even = stickerDragTurn(front(8, [3, 3, 7]), 50, 0);
  const odd = stickerDragTurn(front(9, [4, 4, 8]), -50, 0);
  assert.equal(even.move, "4D");
  assert.equal(odd.move, "E'");
  const eight = solvedFaces(8);
  assert.notEqual(applyMoves(eight, even.move, 8), eight);
  assert.equal(applyMoves(eight, even.move, 8), applyMoves(eight, "5U'", 8));
  assert.equal(stickerDragTurn(front(2, [1, 1, 1]), 0, 50).move, "R'");
});

test("the top face uses the projected layer axes at a tilted camera", () => {
  const sticker = {
    size: 3, point: [1, 2, 1], surface: [0, 1.5, 0],
    normal: [0, 1, 0], pitch: -58, yaw: 0, unit: 44
  };
  assert.equal(stickerDragTurn(sticker, 52, 0).move, "S");
  assert.equal(stickerDragTurn(sticker, 0, 52).move, "M");
});

test("a reshaped Mirror sticker still picks its cubie's actual layer", () => {
  const point = [2, 2, 2];
  const pieces = mirrorBounds(applyMoves(solvedFaces(), "R U' F2"));
  const { low, high } = pieces.find((piece) => piece.point.every((position, axis) => position === point[axis]));
  const sticker = {
    size: 3, point, surface: [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, high[2]],
    normal: [0, 0, 1], pitch: 0, yaw: 0, unit: 45
  };
  assert.equal(stickerDragTurn(sticker, 55, 0).move, "U'");
  assert.equal(stickerDragTurn(sticker, 0, 55).move, "R'");
});
