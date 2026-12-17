/**
 * Ellipse helpers. Strike circles are drawn as ellipses because cells are not
 * quite square, so the ring matches the hit test (which counts in cells).
 */
import type Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;

const TOP = -Math.PI / 2;

/** Stroke part of an ellipse from `from` to `to` radians (0 = 12 o'clock, clockwise). */
export function strokeEllipseArc(g: G, cx: number, cy: number, rx: number, ry: number, from: number, to: number, segments: number): void {
  const steps = Math.max(2, Math.ceil(segments * Math.abs(to - from) / (Math.PI * 2)));
  g.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = TOP + from + ((to - from) * i) / steps;
    const x = cx + rx * Math.cos(a);
    const y = cy + ry * Math.sin(a);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.strokePath();
}

/** A dashed ellipse: `dashes` dashes, each covering `duty` (0..1) of its slot. */
export function strokeDashedEllipse(g: G, cx: number, cy: number, rx: number, ry: number, dashes: number, duty: number): void {
  const slot = (Math.PI * 2) / dashes;
  for (let i = 0; i < dashes; i++) strokeEllipseArc(g, cx, cy, rx, ry, i * slot, i * slot + slot * duty, 4);
}
