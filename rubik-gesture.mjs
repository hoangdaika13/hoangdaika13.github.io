const radians = Math.PI / 180;
const positiveFaces = "RUF";
const negativeFaces = "LDB";
const middleLayers = "MES";
const perspective = 760;

function project([x, y, z], sinPitch, cosPitch, sinYaw, cosYaw) {
  const side = x * cosYaw + z * sinYaw;
  const depth = z * cosYaw - x * sinYaw;
  const height = -y * cosPitch - depth * sinPitch;
  const scale = perspective / (perspective - (-y * sinPitch + depth * cosPitch));
  return [side * scale, height * scale];
}

function layerNotation(axis, layer, size, direction) {
  const nearPositive = layer >= (size - 1) / 2;
  const depth = (nearPositive ? size - 1 - layer : layer) + 1;
  const middle = size % 2 === 1 && layer === (size - 1) / 2;
  const face = middle ? middleLayers[axis] : (nearPositive ? positiveFaces : negativeFaces)[axis];
  const sign = middle ? (axis === 2 ? 1 : -1) : (nearPositive ? 1 : -1);
  return (middle || depth === 1 ? "" : depth) + face + (sign === direction ? "'" : "");
}

// The renderer uses rotateX(pitch) rotateY(yaw) on CSS coordinates.
// Work out the screen tangent of a quarter turn around each legal layer
// axis at the selected sticker, including foreshortening and perspective.
export function stickerDragTurn({ point, surface, normal, size, pitch, yaw, unit }, dx, dy) {
  const length = Math.hypot(dx, dy);
  const threshold = Math.max(8, Math.min(15, unit * .3));
  if (length < threshold || !unit) return null;

  const sinPitch = Math.sin(pitch * radians);
  const cosPitch = Math.cos(pitch * radians);
  const sinYaw = Math.sin(yaw * radians);
  const cosYaw = Math.cos(yaw * radians);
  const location = surface.map((value) => value * unit);
  const origin = project(location, sinPitch, cosPitch, sinYaw, cosYaw);
  const candidates = [];

  for (let axis = 0; axis < 3; axis++) {
    if (normal[axis]) continue;
    const a = (axis + 1) % 3;
    const b = (axis + 2) % 3;
    const offset = location.slice();
    offset[a] -= location[b] * .04;
    offset[b] += location[a] * .04;
    const after = project(offset, sinPitch, cosPitch, sinYaw, cosYaw);
    const tx = after[0] - origin[0], ty = after[1] - origin[1];
    const tangentLength = Math.hypot(tx, ty);
    if (tangentLength < unit * .012) continue;
    const x = tx / tangentLength, y = ty / tangentLength;
    const alignment = (dx * x + dy * y) / length;
    const direction = alignment < 0 ? -1 : 1;
    candidates.push({
      alignment: Math.abs(alignment), move: layerNotation(axis, point[axis], size, direction),
      x: x * direction, y: y * direction
    });
  }

  candidates.sort((a, b) => b.alignment - a.alignment);
  const [best, alternative] = candidates;
  if (!best || best.alignment < .72 || (alternative && best.alignment - alternative.alignment < .07)) return null;
  return best;
}
