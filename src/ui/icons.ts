/**
 * Small vector icons drawn with Phaser graphics (no image files).
 * Every icon is centred on (cx, cy) and sized by one number, so callers keep
 * their sizes in theme.ts. Proportions below are the icons' own shape.
 */
import type Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;

/** Mouse icon width as a fraction of its height. */
export const MOUSE_ASPECT = 0.66;

/** Keyboard: rounded body, two rows of keys and a space bar. `w` is the width. */
export function drawKeyboard(g: G, cx: number, cy: number, w: number, color: number, lineWidth: number): void {
  const h = w * 0.62;
  const left = cx - w / 2;
  const top = cy - h / 2;
  g.lineStyle(lineWidth, color, 1).strokeRoundedRect(left, top, w, h, w * 0.12);
  const key = w * 0.11;
  const cols = 4;
  const gapX = (w - lineWidth * 2 - cols * key) / (cols + 1);
  g.fillStyle(color, 1);
  for (let row = 0; row < 2; row++) {
    const y = top + h * (0.22 + row * 0.24);
    for (let c = 0; c < cols; c++) g.fillRect(left + lineWidth + gapX + c * (key + gapX), y, key, key);
  }
  g.fillRect(cx - w * 0.25, top + h * 0.72, w * 0.5, key * 0.8);
}

/** Mouse: rounded body with a button split. `h` is the height. */
export function drawMouse(g: G, cx: number, cy: number, h: number, color: number, lineWidth: number): void {
  const w = h * MOUSE_ASPECT;
  const splitY = cy - h * 0.1;
  g.lineStyle(lineWidth, color, 1).strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, w / 2 - 1);
  g.lineBetween(cx, cy - h / 2, cx, splitY);
  g.lineBetween(cx - w / 2 + lineWidth / 2, splitY, cx + w / 2 - lineWidth / 2, splitY);
  // Left button filled: "hold the left button".
  g.fillStyle(color, 0.55).fillRect(cx - w / 2 + lineWidth * 1.5, cy - h / 2 + h * 0.14, w / 2 - lineWidth * 2, splitY - (cy - h / 2) - h * 0.17);
}

/** Magnifying glass (the hint). `size` is the bounding box. */
export function drawMagnifier(g: G, cx: number, cy: number, size: number, color: number, lineWidth: number): void {
  const r = size * 0.3;
  const ox = cx - size * 0.12;
  const oy = cy - size * 0.12;
  g.lineStyle(lineWidth, color, 1).strokeCircle(ox, oy, r);
  const d = r / Math.SQRT2;
  g.lineStyle(lineWidth * 1.4, color, 1).lineBetween(ox + d, oy + d, cx + size / 2, cy + size / 2);
}

/** Check mark (success). `size` is the bounding box. */
export function drawTick(g: G, cx: number, cy: number, size: number, color: number, lineWidth: number): void {
  const p = (x: number, y: number) => ({ x: cx + x * size, y: cy + y * size });
  g.lineStyle(lineWidth, color, 1).strokePoints([p(-0.42, 0.02), p(-0.12, 0.32), p(0.44, -0.3)], false);
  // Round off the joints so a thick tick doesn't look chipped.
  g.fillStyle(color, 1);
  for (const pt of [p(-0.42, 0.02), p(-0.12, 0.32), p(0.44, -0.3)]) g.fillCircle(pt.x, pt.y, lineWidth / 2);
}

/** Cross (a miss). `size` is the bounding box. */
export function drawCross(g: G, cx: number, cy: number, size: number, color: number, lineWidth: number): void {
  const h = size / 2;
  g.lineStyle(lineWidth, color, 1);
  g.lineBetween(cx - h, cy - h, cx + h, cy + h);
  g.lineBetween(cx - h, cy + h, cx + h, cy - h);
}
