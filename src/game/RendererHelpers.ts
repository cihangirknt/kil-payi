import Phaser from 'phaser';
import type {
  BoxTheme,
  ItemConfig,
  ScissorSkin,
  StickerSkin,
  StringSkin,
  WrapEvaluation,
} from '../types/game';

export interface BoxPalette {
  lidTop: number;
  lidTopHighlight: number;
  lidFrontLip: number;
  lidRightLip: number;
  bodyFront: number;
  bodyShadow: number;
  innerCavity: number;
  innerWall: number;
  foldLine: number;
  guideColor: number;
  guideGlow: number;
  cornerAccent: number;
  grainColor: number;
  shadowAlpha: number;
  edgeStroke: number;
}

export const BOX_THEMES: Record<BoxTheme, BoxPalette> = {
  kraft: {
    lidTop: 0xd9a870,
    lidTopHighlight: 0xe8be8c,
    lidFrontLip: 0xb9854e,
    lidRightLip: 0xa6733f,
    bodyFront: 0x9b6837,
    bodyShadow: 0x764c24,
    innerCavity: 0x5c3c1e,
    innerWall: 0x875c32,
    foldLine: 0x9d6d3b,
    guideColor: 0xfff3dc,
    guideGlow: 0x5a3415,
    cornerAccent: 0xf1d2a7,
    grainColor: 0x8a5b2d,
    shadowAlpha: 0.36,
    edgeStroke: 0x6f4721,
  },
  sage_linen: {
    lidTop: 0x9db49c,
    lidTopHighlight: 0xb7cab5,
    lidFrontLip: 0x7d957d,
    lidRightLip: 0x6d846d,
    bodyFront: 0x647b64,
    bodyShadow: 0x4c604c,
    innerCavity: 0x3b4d3b,
    innerWall: 0x5d735d,
    foldLine: 0x6f856f,
    guideColor: 0xf8f3e6,
    guideGlow: 0x2f412f,
    cornerAccent: 0xd8e4d4,
    grainColor: 0x5f775f,
    shadowAlpha: 0.34,
    edgeStroke: 0x465846,
  },
  boutique_cream: {
    lidTop: 0xf3e8d2,
    lidTopHighlight: 0xfcf6ea,
    lidFrontLip: 0xdccbb0,
    lidRightLip: 0xc8b496,
    bodyFront: 0xc4ae8f,
    bodyShadow: 0x9d8667,
    innerCavity: 0x6f5d47,
    innerWall: 0xa99272,
    foldLine: 0xcdb99a,
    guideColor: 0xc9963f,
    guideGlow: 0x6c4c1b,
    cornerAccent: 0xffffff,
    grainColor: 0xc0aa89,
    shadowAlpha: 0.32,
    edgeStroke: 0x9e8868,
  },
  luxury_velvet: {
    lidTop: 0x4b2033,
    lidTopHighlight: 0x6a314a,
    lidFrontLip: 0x361423,
    lidRightLip: 0x2a0f1b,
    bodyFront: 0x280e1a,
    bodyShadow: 0x17070f,
    innerCavity: 0x14060d,
    innerWall: 0x3b1828,
    foldLine: 0x733a53,
    guideColor: 0xf0c975,
    guideGlow: 0x1d0811,
    cornerAccent: 0xe6be6a,
    grainColor: 0x80435f,
    shadowAlpha: 0.45,
    edgeStroke: 0xd8b15f,
  },
};

export function hexToNum(hex: string): number {
  const cleaned = hex.trim().replace(/^#/, '');
  const parsed = Number.parseInt(cleaned, 16);
  return Number.isNaN(parsed) ? 0xffffff : parsed;
}

export function adjustColor(color: number, factor: number): number {
  const r = Math.min(255, Math.max(0, Math.round(((color >> 16) & 0xff) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((color >> 8) & 0xff) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((color & 0xff) * factor)));
  return (r << 16) | (g << 8) | b;
}

function drawDashedLine(
  g: Phaser.GameObjects.Graphics,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  dashLen: number,
  gapLen: number,
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.5) return;
  const ux = dx / dist;
  const uy = dy / dist;
  let pos = 0;
  g.beginPath();
  while (pos < dist) {
    const end = Math.min(dist, pos + dashLen);
    g.moveTo(x1 + ux * pos, y1 + uy * pos);
    g.lineTo(x1 + ux * end, y1 + uy * end);
    pos += dashLen + gapLen;
  }
  g.strokePath();
}

function traceCubicPoints(
  p0x: number,
  p0y: number,
  p1x: number,
  p1y: number,
  p2x: number,
  p2y: number,
  p3x: number,
  p3y: number,
  steps = 18,
): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const x =
      inv * inv * inv * p0x +
      3 * inv * inv * t * p1x +
      3 * inv * t * t * p2x +
      t * t * t * p3x;
    const y =
      inv * inv * inv * p0y +
      3 * inv * inv * t * p1y +
      3 * inv * t * t * p2y +
      t * t * t * p3y;
    pts.push({ x, y });
  }
  return pts;
}

function strokePolyline(
  g: Phaser.GameObjects.Graphics,
  pts: Array<{ x: number; y: number }>,
): void {
  if (pts.length < 2) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    g.lineTo(pts[i].x, pts[i].y);
  }
  g.strokePath();
}

function drawWrapGuides(
  g: Phaser.GameObjects.Graphics,
  item: ItemConfig,
  pal: BoxPalette,
  lidOffsetY: number,
): void {
  const hw = item.boxW / 2;
  const hh = item.boxH / 2;
  const yCenter = lidOffsetY;
  const drawVert = item.wrapMode === 'single_vertical' || item.wrapMode === 'cross';
  const drawHoriz = item.wrapMode === 'single_horizontal' || item.wrapMode === 'cross';

  if (drawVert) {
    g.lineStyle(4, pal.guideGlow, 0.24);
    drawDashedLine(g, 0, yCenter - hh + 8, 0, yCenter + hh - 8, 10, 8);
    g.lineStyle(2.2, pal.guideColor, 0.85);
    drawDashedLine(g, 0, yCenter - hh + 8, 0, yCenter + hh - 8, 10, 8);
  }

  if (drawHoriz) {
    g.lineStyle(4, pal.guideGlow, 0.24);
    drawDashedLine(g, -hw + 8, yCenter, hw - 8, yCenter, 10, 8);
    g.lineStyle(2.2, pal.guideColor, 0.85);
    drawDashedLine(g, -hw + 8, yCenter, hw - 8, yCenter, 10, 8);
  }

  // Subtle target knot ring at center intersection
  g.lineStyle(1.8, pal.guideColor, 0.55);
  g.strokeCircle(0, yCenter, item.wrapMode === 'cross' ? 9 : 6);
  g.fillStyle(pal.guideColor, 0.22);
  g.fillCircle(0, yCenter, 3);
}

/**
 * Draws the lower gift box body, drop shadow, and open interior cavity centered at (0, 0).
 */
export function drawGiftBoxBase(
  g: Phaser.GameObjects.Graphics,
  item: ItemConfig,
  theme: BoxTheme,
): void {
  const pal = BOX_THEMES[theme];
  const w = item.boxW;
  const h = item.boxH;
  const d = item.boxD;
  const hw = w / 2;
  const hh = h / 2;
  const frontDepth = Math.max(14, Math.min(48, d * 0.62));

  // Soft warm ambient drop shadow on workbench
  g.fillStyle(0x160d07, pal.shadowAlpha * 0.55);
  g.fillRoundedRect(-hw + 14, -hh + 18, w + 8, h + frontDepth + 10, 14);
  g.fillStyle(0x160d07, pal.shadowAlpha * 0.72);
  g.fillRoundedRect(-hw + 8, -hh + 10, w + 2, h + frontDepth + 4, 10);

  // Side lower body (visible front wall depth)
  g.fillStyle(pal.bodyFront, 1);
  g.fillRoundedRect(-hw, hh - 4, w, frontDepth + 4, { tl: 0, tr: 0, bl: 7, br: 7 });

  // Vertical gradient illusion along front wall
  g.fillStyle(pal.bodyShadow, 0.38);
  g.fillRoundedRect(-hw, hh + frontDepth * 0.5, w, frontDepth * 0.5, {
    tl: 0,
    tr: 0,
    bl: 7,
    br: 7,
  });

  // Top-right depth bevel illusion
  g.fillStyle(pal.bodyShadow, 0.28);
  g.fillRect(hw - 10, hh - 4, 10, frontDepth + 2);

  // Outer lower box body outline
  g.lineStyle(1.6, pal.edgeStroke, 0.6);
  g.strokeRoundedRect(-hw, -hh, w, h + frontDepth, 7);

  // Interior dark cavity (revealed when lid opens)
  const pad = 7;
  g.fillStyle(pal.innerWall, 1);
  g.fillRoundedRect(-hw + pad, -hh + pad, w - pad * 2, h - pad * 2, 4);

  g.fillStyle(pal.innerCavity, 1);
  g.fillRoundedRect(-hw + pad + 5, -hh + pad + 8, w - (pad + 5) * 2, h - (pad + 6) * 2, 3);

  // Soft cream tissue paper peeking inside cavity
  g.fillStyle(0xf8f1e4, 0.14);
  g.beginPath();
  g.moveTo(-hw + pad + 8, -hh + pad + 14);
  g.lineTo(-hw + pad + 24, -hh + pad + 28);
  g.lineTo(0, -hh + pad + 18);
  g.lineTo(hw - pad - 18, -hh + pad + 29);
  g.lineTo(hw - pad - 8, -hh + pad + 12);
  g.lineTo(hw - pad - 8, hh - pad - 10);
  g.lineTo(-hw + pad + 8, hh - pad - 10);
  g.closePath();
  g.fillPath();

  // Inner box rim lip highlight
  g.lineStyle(1.4, pal.lidTopHighlight, 0.35);
  g.strokeRoundedRect(-hw + 3, -hh + 3, w - 6, h - 6, 5);
}

/**
 * Draws the overhanging 2.5D gift box lid centered at (0, 0), shifted smoothly upward when opened.
 */
export function drawGiftBoxLid(
  g: Phaser.GameObjects.Graphics,
  item: ItemConfig,
  theme: BoxTheme,
  lidOpenProgress: number,
): void {
  const pal = BOX_THEMES[theme];
  const open = Math.max(0, Math.min(1, lidOpenProgress));
  const overhang = 5;
  const w = item.boxW + overhang * 2;
  const h = item.boxH + overhang * 2;
  const hw = w / 2;
  const hh = h / 2;
  const lipH = Math.max(10, Math.min(19, item.boxD * 0.34));

  // Lid lifts upward & slightly recedes to show cavity cleanly
  const offsetY = -open * (item.boxH * 0.56 + 26);
  const lidAlpha = 1 - open * 0.24;

  // Cast shadow of lifted lid onto box base
  if (open > 0.02) {
    g.fillStyle(0x160b05, 0.32 * open);
    g.fillRoundedRect(-hw + 8, -hh + offsetY + 26, w, h + lipH * 0.5, 8);
  } else {
    // Contact shadow of closed lid overhang onto box wall
    g.fillStyle(0x160b05, 0.28);
    g.fillRect(-hw + 3, hh + lipH - 2, w - 6, 6);
  }

  // Lid front lip
  g.fillStyle(pal.lidFrontLip, lidAlpha);
  g.fillRoundedRect(-hw, hh + offsetY - 4, w, lipH + 4, {
    tl: 0,
    tr: 0,
    bl: 6,
    br: 6,
  });

  // Subtle right side shadow on lip
  g.fillStyle(pal.lidRightLip, lidAlpha * 0.45);
  g.fillRoundedRect(hw - 12, hh + offsetY - 4, 12, lipH + 4, {
    tl: 0,
    tr: 0,
    bl: 0,
    br: 6,
  });

  // Lid top face
  g.fillStyle(pal.lidTop, lidAlpha);
  g.fillRoundedRect(-hw, -hh + offsetY, w, h, 7);

  // Subtle warm top-left specular wash
  g.fillStyle(pal.lidTopHighlight, lidAlpha * 0.42);
  g.fillRoundedRect(-hw + 3, -hh + offsetY + 3, w * 0.58, h * 0.48, 5);

  // Tactile material surface details
  if (theme === 'kraft') {
    g.lineStyle(1, pal.grainColor, 0.14 * lidAlpha);
    const step = 18;
    for (let x = -hw + 14; x < hw - 10; x += step) {
      g.beginPath();
      g.moveTo(x, -hh + offsetY + 8);
      g.lineTo(x + 3, hh + offsetY - 8);
      g.strokePath();
    }
    // Delicate folded corner creases
    g.lineStyle(1.1, pal.foldLine, 0.28 * lidAlpha);
    g.beginPath();
    g.moveTo(-hw + 2, -hh + offsetY + 2);
    g.lineTo(-hw + 18, -hh + offsetY + 18);
    g.moveTo(hw - 2, -hh + offsetY + 2);
    g.lineTo(hw - 18, -hh + offsetY + 18);
    g.strokePath();
  } else if (theme === 'sage_linen') {
    g.lineStyle(1, pal.grainColor, 0.11 * lidAlpha);
    for (let x = -hw + 10; x < hw - 8; x += 12) {
      g.beginPath();
      g.moveTo(x, -hh + offsetY + 5);
      g.lineTo(x, hh + offsetY - 5);
      g.strokePath();
    }
    for (let y = -hh + offsetY + 10; y < hh + offsetY - 8; y += 12) {
      g.beginPath();
      g.moveTo(-hw + 5, y);
      g.lineTo(hw - 5, y);
      g.strokePath();
    }
  } else if (theme === 'boutique_cream') {
    // Crisp recessed boutique frame line
    g.lineStyle(1.3, pal.cornerAccent, 0.7 * lidAlpha);
    g.strokeRoundedRect(-hw + 9, -hh + offsetY + 9, w - 18, h - 18, 4);
    g.lineStyle(1, pal.grainColor, 0.25 * lidAlpha);
    g.strokeRoundedRect(-hw + 12, -hh + offsetY + 12, w - 24, h - 24, 3);
  } else if (theme === 'luxury_velvet') {
    // Subtle plush diagonal velvet sheen
    g.fillStyle(pal.lidTopHighlight, 0.16 * lidAlpha);
    g.beginPath();
    g.moveTo(-hw + 8, hh + offsetY - 12);
    g.lineTo(hw * 0.15, -hh + offsetY + 6);
    g.lineTo(hw * 0.55, -hh + offsetY + 6);
    g.lineTo(-hw * 0.25, hh + offsetY - 12);
    g.closePath();
    g.fillPath();

    // Fine gold inlaid border
    g.lineStyle(1.6, pal.cornerAccent, 0.78 * lidAlpha);
    g.strokeRoundedRect(-hw + 9, -hh + offsetY + 9, w - 18, h - 18, 4);
  }

  // Soft beveled rim highlights
  g.lineStyle(1.5, pal.lidTopHighlight, 0.55 * lidAlpha);
  g.beginPath();
  g.moveTo(-hw + 6, hh + offsetY - 2);
  g.lineTo(-hw + 6, -hh + offsetY + 6);
  g.lineTo(hw - 6, -hh + offsetY + 6);
  g.strokePath();

  // Outer crisp lid edge
  g.lineStyle(1.6, pal.edgeStroke, (theme === 'luxury_velvet' ? 0.8 : 0.6) * lidAlpha);
  g.strokeRoundedRect(-hw, -hh + offsetY, w, h + lipH, 7);

  // Subtle corner highlight ticks
  g.fillStyle(pal.cornerAccent, 0.45 * lidAlpha);
  g.fillCircle(-hw + 7, -hh + offsetY + 7, 1.8);
  g.fillCircle(hw - 7, -hh + offsetY + 7, 1.8);

  // Tasteful dashed wrap guide line indicating wrapMode
  if (open < 0.35) {
    drawWrapGuides(g, item, pal, offsetY);
  }
}

/**
 * Draws the full tactile 2.5D top-down gift box sized strictly to item.boxW x item.boxH x item.boxD.
 */
export function drawGiftBox(
  g: Phaser.GameObjects.Graphics,
  item: ItemConfig,
  theme: BoxTheme,
  lidOpenProgress: number,
): void {
  drawGiftBoxBase(g, item, theme);
  drawGiftBoxLid(g, item, theme, lidOpenProgress);
}

/**
 * Draws a taut or slightly swaying patterned string/ribbon horizontally from (x0, y) to (x0 + length, y).
 */
export function drawPatternedString(
  g: Phaser.GameObjects.Graphics,
  x0: number,
  y: number,
  length: number,
  skin: StringSkin,
  swayOffset = 0,
): void {
  if (length <= 1) return;

  const primary = hexToNum(skin.primaryColor);
  const secondary = hexToNum(skin.secondaryColor);
  const thickness = Math.max(3.5, Math.min(10, skin.thickness));
  const segCount = Math.max(10, Math.min(72, Math.ceil(length / 12)));

  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= segCount; i++) {
    const t = i / segCount;
    const x = x0 + length * t;
    // Slight realistic tension arch strongest near center
    const wave = Math.sin(t * Math.PI) * swayOffset + Math.sin(t * Math.PI * 5) * swayOffset * 0.14;
    pts.push({ x, y: y + wave });
  }

  // Contact shadow resting slightly below string
  g.lineStyle(thickness + 2.5, 0x160c06, 0.28);
  strokePolyline(
    g,
    pts.map((p) => ({ x: p.x, y: p.y + 4.5 })),
  );

  // Dark backing edge for tactile roundness
  g.lineStyle(thickness + 1.8, adjustColor(primary, 0.56), 0.92);
  strokePolyline(g, pts);

  // Base string body
  g.lineStyle(thickness, primary, 1);
  strokePolyline(g, pts);

  // Pattern overlays
  if (skin.pattern === 'twisted') {
    const step = 11;
    g.lineStyle(Math.max(1.8, thickness * 0.36), secondary, 0.85);
    g.beginPath();
    for (let x = x0 + 4; x < x0 + length - 4; x += step) {
      const t = (x - x0) / Math.max(1, length);
      const wy = y + Math.sin(t * Math.PI) * swayOffset;
      g.moveTo(x - 2.5, wy - thickness * 0.38);
      g.lineTo(x + 3.5, wy + thickness * 0.38);
    }
    g.strokePath();
    // Subtle top fiber highlight
    g.lineStyle(1.1, adjustColor(primary, 1.24), 0.45);
    strokePolyline(
      g,
      pts.map((p) => ({ x: p.x, y: p.y - thickness * 0.22 })),
    );
  } else if (skin.pattern === 'striped') {
    const step = 14;
    g.lineStyle(Math.max(2.2, thickness * 0.48), secondary, 0.96);
    g.beginPath();
    for (let x = x0 + 5; x < x0 + length - 5; x += step) {
      const t = (x - x0) / Math.max(1, length);
      const wy = y + Math.sin(t * Math.PI) * swayOffset;
      g.moveTo(x - 3, wy - thickness * 0.42);
      g.lineTo(x + 3.5, wy + thickness * 0.42);
    }
    g.strokePath();
  } else if (skin.pattern === 'metallic') {
    // Rich shimmering specular ribbon center
    g.lineStyle(Math.max(1.6, thickness * 0.44), secondary, 0.9);
    strokePolyline(
      g,
      pts.map((p) => ({ x: p.x, y: p.y - thickness * 0.14 })),
    );
    g.lineStyle(1.4, 0xffffff, 0.65);
    g.beginPath();
    for (let x = x0 + 18; x < x0 + length - 12; x += 44) {
      const t = (x - x0) / Math.max(1, length);
      const wy = y + Math.sin(t * Math.PI) * swayOffset - thickness * 0.18;
      g.moveTo(x, wy);
      g.lineTo(x + 14, wy);
    }
    g.strokePath();
  } else if (skin.pattern === 'velvet') {
    // Darker plush edges + soft luminous middle gleam
    g.lineStyle(Math.max(2, thickness * 0.45), secondary, 0.65);
    strokePolyline(g, pts);
    g.lineStyle(Math.max(1.2, thickness * 0.25), adjustColor(primary, 1.38), 0.55);
    strokePolyline(
      g,
      pts.map((p) => ({ x: p.x, y: p.y - thickness * 0.16 })),
    );
  } else if (skin.pattern === 'royal') {
    // Royal deep satin with gold stitched borders
    const edgeOff = Math.max(1.8, thickness * 0.36);
    g.lineStyle(1.3, secondary, 0.95);
    for (let x = x0 + 4; x < x0 + length - 6; x += 10) {
      const t = (x - x0) / Math.max(1, length);
      const wy = y + Math.sin(t * Math.PI) * swayOffset;
      g.beginPath();
      g.moveTo(x, wy - edgeOff);
      g.lineTo(Math.min(x0 + length - 2, x + 5), wy - edgeOff);
      g.moveTo(x, wy + edgeOff);
      g.lineTo(Math.min(x0 + length - 2, x + 5), wy + edgeOff);
      g.strokePath();
    }
  }

  // Frayed tiny fiber whiskers on the cut right tip
  const end = pts[pts.length - 1];
  g.lineStyle(1.3, primary, 0.9);
  g.beginPath();
  g.moveTo(end.x, end.y);
  g.lineTo(end.x + 5, end.y - 2.5);
  g.moveTo(end.x, end.y);
  g.lineTo(end.x + 6, end.y + 0.5);
  g.moveTo(end.x, end.y);
  g.lineTo(end.x + 4.5, end.y + 3);
  g.strokePath();
}

/**
 * Draws a top-down wooden bobbin spool wrapped in the equipped StringSkin so rotation reads clearly.
 */
export function drawSpoolGraphic(
  g: Phaser.GameObjects.Graphics,
  radius: number,
  skin: StringSkin,
): void {
  g.clear();
  const primary = hexToNum(skin.primaryColor);
  const secondary = hexToNum(skin.secondaryColor);

  // Soft cast shadow under spool
  g.fillStyle(0x140b05, 0.42);
  g.fillCircle(5, 7, radius + 3);

  // Outer turned-wood rim
  g.fillStyle(0x6b4528, 1);
  g.fillCircle(0, 0, radius);
  g.fillStyle(0x8d5f3a, 1);
  g.fillCircle(0, 0, radius - 3);

  // Wood notch marks around flange so spinning pops clearly!
  g.lineStyle(1.5, 0x4b2e19, 0.55);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(Math.cos(a) * (radius - 6), Math.sin(a) * (radius - 6));
    g.lineTo(Math.cos(a) * (radius - 1), Math.sin(a) * (radius - 1));
    g.strokePath();
  }

  // Wrapped string coils
  const coilRadius = radius - 7;
  g.fillStyle(primary, 1);
  g.fillCircle(0, 0, coilRadius);

  // Concentric coils + radial twist stripes so rotation reads super crisply
  g.lineStyle(2.2, adjustColor(primary, 0.72), 0.7);
  for (let r = coilRadius - 3; r > 15; r -= 5.2) {
    g.strokeCircle(0, 0, r);
  }

  g.lineStyle(2.4, secondary, 0.88);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r0 = 16;
    const r1 = coilRadius - 1;
    g.beginPath();
    g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    g.lineTo(Math.cos(a + 0.34) * r1, Math.sin(a + 0.34) * r1);
    g.strokePath();
  }

  // Top wood cap flange with inner spindle hole
  g.fillStyle(0xb98a5b, 1);
  g.fillCircle(0, 0, 16);
  g.lineStyle(1.8, 0x6b4528, 0.9);
  g.strokeCircle(0, 0, 16);

  // Tiny brass pin dot on cap (visual rotation marker!)
  g.fillStyle(0xe8c468, 1);
  g.fillCircle(10, 0, 2.6);
  g.lineStyle(0.9, 0x7c5a18, 0.9);
  g.strokeCircle(10, 0, 2.6);

  // Center hollow spindle bore
  g.fillStyle(0x2a1a0f, 1);
  g.fillCircle(0, 0, 6.5);
  g.lineStyle(1.4, 0xd8b17b, 0.55);
  g.strokeCircle(0, 0, 7.2);

  // Specular highlight arc
  g.lineStyle(2, 0xffffff, 0.22);
  g.beginPath();
  g.arc(0, 0, radius - 2, -Math.PI * 0.85, -Math.PI * 0.28);
  g.strokePath();
}

export function drawTwineSpool(
  container: Phaser.GameObjects.Container,
  skin: StringSkin,
): Phaser.GameObjects.Graphics {
  const existing = container.getByName('spool_gfx');
  let g: Phaser.GameObjects.Graphics;
  if (existing instanceof Phaser.GameObjects.Graphics) {
    g = existing;
  } else {
    g = container.scene.add.graphics();
    g.setName('spool_gfx');
    container.add(g);
  }
  drawSpoolGraphic(g, 42, skin);
  return g;
}

/**
 * Draws articulated two-blade tailor scissors centered at the pivot screw (0, 0).
 * Blades point upward (-Y) cleanly across a horizontal string line at y = 0.
 */
export function drawScissorsGraphic(
  g: Phaser.GameObjects.Graphics,
  skin: ScissorSkin,
  openAngleRad: number,
): void {
  g.clear();
  const blade = hexToNum(skin.bladeColor);
  const bladeHi = hexToNum(skin.bladeHighlight);
  const handle = hexToNum(skin.handleColor);
  const handleAcc = hexToNum(skin.handleAccent);
  const pivot = hexToNum(skin.pivotColor);

  const half = Math.max(0.03, Math.min(0.65, openAngleRad));

  const drawSingleHalf = (side: -1 | 1): void => {
    const rot = side * half;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const pt = (x: number, y: number): { x: number; y: number } => ({
      x: x * cos - y * sin,
      y: x * sin + y * cos,
    });

    // Blade shadow
    const bs = [
      pt(-3 * side + 3, 6 + 4),
      pt(-1.5 * side + 3, -52 + 4),
      pt(4.5 * side + 3, -34 + 4),
      pt(5.5 * side + 3, 6 + 4),
    ];
    g.fillStyle(0x160c06, 0.24);
    g.beginPath();
    g.moveTo(bs[0].x, bs[0].y);
    bs.slice(1).forEach((p) => g.lineTo(p.x, p.y));
    g.closePath();
    g.fillPath();

    // Main steel blade extending above pivot (crosses horizontal string cleanly!)
    const bPts = [
      pt(-3.5 * side, 8),
      pt(-1.5 * side, -54),
      pt(5.5 * side, -32),
      pt(6.5 * side, 8),
    ];
    g.fillStyle(side === -1 ? blade : adjustColor(blade, 0.9), 1);
    g.beginPath();
    g.moveTo(bPts[0].x, bPts[0].y);
    bPts.slice(1).forEach((p) => g.lineTo(p.x, p.y));
    g.closePath();
    g.fillPath();

    g.lineStyle(1.2, adjustColor(blade, 0.55), 0.8);
    g.strokePath();

    // Beveled cutting highlight ridge
    const h0 = pt(0.2 * side, -4);
    const h1 = pt(-0.8 * side, -48);
    g.lineStyle(1.8, bladeHi, 0.9);
    g.beginPath();
    g.moveTo(h0.x, h0.y);
    g.lineTo(h1.x, h1.y);
    g.strokePath();

    // Shank connecting pivot to handle loop
    const s0 = pt(0, 6);
    const s1 = pt(side * 10, 32);
    g.lineStyle(7.5, adjustColor(handle, 0.65), 1);
    g.beginPath();
    g.moveTo(s0.x, s0.y);
    g.lineTo(s1.x, s1.y);
    g.strokePath();
    g.lineStyle(5, handle, 1);
    g.beginPath();
    g.moveTo(s0.x, s0.y);
    g.lineTo(s1.x, s1.y);
    g.strokePath();

    // Ergonomic finger loop ring
    const loopCenter = pt(side * 15, side === -1 ? 45 : 49);
    const loopRx = 11;
    const loopRy = side === -1 ? 13 : 15;
    // Shadow
    g.lineStyle(7, 0x160c06, 0.24);
    g.strokeEllipse(loopCenter.x + 2.5, loopCenter.y + 4, loopRx * 2, loopRy * 2);
    // Outer handle ring
    g.lineStyle(7.2, adjustColor(handle, 0.7), 1);
    g.strokeEllipse(loopCenter.x, loopCenter.y, loopRx * 2, loopRy * 2);
    g.lineStyle(4.8, handle, 1);
    g.strokeEllipse(loopCenter.x, loopCenter.y, loopRx * 2, loopRy * 2);
    // Metallic accent rim
    g.lineStyle(1.8, handleAcc, 0.9);
    g.strokeEllipse(loopCenter.x - 1, loopCenter.y - 1, loopRx * 2 - 2, loopRy * 2 - 2);
  };

  drawSingleHalf(-1);
  drawSingleHalf(1);

  // Brass pivot screw with slot
  g.fillStyle(0x160c06, 0.3);
  g.fillCircle(1, 2, 6.4);
  g.fillStyle(pivot, 1);
  g.fillCircle(0, 0, 6);
  g.lineStyle(1.4, adjustColor(pivot, 0.62), 0.95);
  g.strokeCircle(0, 0, 6);
  g.lineStyle(1.5, adjustColor(pivot, 0.45), 0.9);
  g.beginPath();
  g.moveTo(-3.6, -1.6);
  g.lineTo(3.6, 1.6);
  g.strokePath();
  g.fillStyle(0xffffff, 0.55);
  g.fillCircle(-1.8, -1.8, 1.6);
}

export function drawScissors(
  container: Phaser.GameObjects.Container,
  skin: ScissorSkin,
  openAngleRad: number,
): Phaser.GameObjects.Graphics {
  const existing = container.getByName('scissors_gfx');
  let g: Phaser.GameObjects.Graphics;
  if (existing instanceof Phaser.GameObjects.Graphics) {
    g = existing;
  } else {
    g = container.scene.add.graphics();
    g.setName('scissors_gfx');
    container.add(g);
  }
  drawScissorsGraphic(g, skin, openAngleRad);
  return g;
}

function drawRibbonBand(
  g: Phaser.GameObjects.Graphics,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  skin: StringSkin,
  width: number,
): void {
  const primary = hexToNum(skin.primaryColor);
  const secondary = hexToNum(skin.secondaryColor);

  // Soft contact shadow directly under ribbon band
  g.lineStyle(width + 3, 0x160b05, 0.24);
  g.beginPath();
  g.moveTo(x1 + 1.5, y1 + 2.5);
  g.lineTo(x2 + 1.5, y2 + 2.5);
  g.strokePath();

  // Outer darker ribbon edge
  g.lineStyle(width + 1.8, adjustColor(primary, 0.62), 0.96);
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.strokePath();

  // Main fill band
  g.lineStyle(width, primary, 1);
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.strokePath();

  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 4) return;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  if (skin.pattern === 'twisted' || skin.pattern === 'striped') {
    const step = skin.pattern === 'twisted' ? 12 : 16;
    g.lineStyle(Math.max(2, width * 0.34), secondary, skin.pattern === 'striped' ? 0.92 : 0.72);
    g.beginPath();
    for (let d = 6; d < len - 6; d += step) {
      const cx = x1 + ux * d;
      const cy = y1 + uy * d;
      g.moveTo(cx - nx * (width * 0.42) - ux * 3, cy - ny * (width * 0.42) - uy * 3);
      g.lineTo(cx + nx * (width * 0.42) + ux * 3, cy + ny * (width * 0.42) + uy * 3);
    }
    g.strokePath();
  } else if (skin.pattern === 'metallic') {
    g.lineStyle(Math.max(2, width * 0.36), secondary, 0.9);
    g.beginPath();
    g.moveTo(x1 - nx * width * 0.14, y1 - ny * width * 0.14);
    g.lineTo(x2 - nx * width * 0.14, y2 - ny * width * 0.14);
    g.strokePath();
    g.lineStyle(1.4, 0xffffff, 0.55);
    g.beginPath();
    g.moveTo(x1 + ux * len * 0.12, y1 + uy * len * 0.12);
    g.lineTo(x1 + ux * len * 0.42, y1 + uy * len * 0.42);
    g.strokePath();
  } else if (skin.pattern === 'velvet') {
    g.lineStyle(Math.max(2.2, width * 0.45), secondary, 0.5);
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.strokePath();
    g.lineStyle(1.5, adjustColor(primary, 1.42), 0.52);
    g.beginPath();
    g.moveTo(x1 - nx * width * 0.15, y1 - ny * width * 0.15);
    g.lineTo(x2 - nx * width * 0.15, y2 - ny * width * 0.15);
    g.strokePath();
  } else if (skin.pattern === 'royal') {
    const edgeOff = width * 0.34;
    g.lineStyle(1.4, secondary, 0.95);
    g.beginPath();
    for (let d = 5; d < len - 6; d += 10) {
      const a = d;
      const b = Math.min(len - 3, d + 5);
      g.moveTo(x1 + ux * a + nx * edgeOff, y1 + uy * a + ny * edgeOff);
      g.lineTo(x1 + ux * b + nx * edgeOff, y1 + uy * b + ny * edgeOff);
      g.moveTo(x1 + ux * a - nx * edgeOff, y1 + uy * a - ny * edgeOff);
      g.lineTo(x1 + ux * b - nx * edgeOff, y1 + uy * b - ny * edgeOff);
    }
    g.strokePath();
  }
}

function drawDoubleLoopBow(
  g: Phaser.GameObjects.Graphics,
  skin: StringSkin,
  scale: number,
  floppy: boolean,
  excessFactor: number,
): void {
  const primary = hexToNum(skin.primaryColor);
  const secondary = hexToNum(skin.secondaryColor);
  const darkEdge = adjustColor(primary, 0.55);
  const highlight = adjustColor(primary, 1.32);

  const loopSpan = 34 * scale;
  const loopHeight = (floppy ? 22 : 16) * scale;
  const droop = floppy ? 14 * scale : 0;

  // Bow shadow on lid
  g.fillStyle(0x160a04, 0.28);
  g.fillEllipse(4, 7 + droop * 0.25, loopSpan * 2.1, loopHeight * 1.45);

  const drawTail = (
    p0x: number,
    p0y: number,
    p1x: number,
    p1y: number,
    p2x: number,
    p2y: number,
    p3x: number,
    p3y: number,
    tailWidth: number,
  ): void => {
    const pts = traceCubicPoints(p0x, p0y, p1x, p1y, p2x, p2y, p3x, p3y, 20);
    // Shadow
    g.lineStyle(tailWidth + 2, 0x160a04, 0.22);
    strokePolyline(
      g,
      pts.map((p) => ({ x: p.x + 2, y: p.y + 4 })),
    );
    // Edge
    g.lineStyle(tailWidth + 1.8, darkEdge, 0.96);
    strokePolyline(g, pts);
    // Body
    g.lineStyle(tailWidth, primary, 1);
    strokePolyline(g, pts);
    // Accent stitch / highlight
    g.lineStyle(Math.max(1.4, tailWidth * 0.28), secondary, 0.72);
    strokePolyline(g, pts);
  };

  // Swallowtail neat bow tails
  drawTail(
    -4 * scale,
    3 * scale,
    -18 * scale,
    18 * scale,
    -24 * scale,
    30 * scale,
    -32 * scale,
    40 * scale,
    9.5 * Math.min(1.2, scale),
  );
  drawTail(
    4 * scale,
    3 * scale,
    18 * scale,
    18 * scale,
    24 * scale,
    28 * scale,
    32 * scale,
    38 * scale,
    9.5 * Math.min(1.2, scale),
  );

  // If over-cut: exaggerated loose excess tail curling across box & dangling onto table!
  if (excessFactor > 0.05) {
    const curlLen = 82 + Math.min(130, excessFactor * 145);
    drawTail(
      8,
      6,
      58 + excessFactor * 26,
      26,
      -18,
      66 + curlLen * 0.35,
      64 + excessFactor * 44,
      88 + curlLen * 0.72,
      8.5,
    );
    // Extra messy second curl when huge excess
    if (excessFactor > 0.55) {
      drawTail(
        -6,
        8,
        -66,
        36,
        -38,
        92,
        -88,
        126 + (excessFactor - 0.55) * 70,
        7.8,
      );
    }
  }

  // Left & right ribbon loops
  const drawLoop = (side: -1 | 1): void => {
    const outerX = side * loopSpan;
    const outerPts = traceCubicPoints(
      0,
      0,
      side * loopSpan * 0.45,
      -loopHeight * 1.45,
      outerX * 1.18,
      -loopHeight * 0.8 + droop * 0.4,
      outerX,
      droop * 0.7,
      16,
    );
    const returnPts = traceCubicPoints(
      outerX,
      droop * 0.7,
      outerX * 1.12,
      loopHeight * 1.15 + droop * 0.6,
      side * loopSpan * 0.42,
      loopHeight * 0.9 + droop * 0.25,
      0,
      2,
      16,
    );
    const full = outerPts.concat(returnPts);

    g.fillStyle(primary, 1);
    g.beginPath();
    g.moveTo(full[0].x, full[0].y);
    for (let i = 1; i < full.length; i++) g.lineTo(full[i].x, full[i].y);
    g.closePath();
    g.fillPath();

    g.lineStyle(2, darkEdge, 0.92);
    g.strokePath();

    // Inner fold dark cavity
    g.fillStyle(adjustColor(primary, 0.64), 0.78);
    g.fillEllipse(side * loopSpan * 0.62, droop * 0.28 + 1, loopSpan * 0.38, loopHeight * 0.46);

    // Satin gleam highlight along top curve
    g.lineStyle(2.4, skin.pattern === 'metallic' ? secondary : highlight, 0.68);
    strokePolyline(g, outerPts.slice(3, outerPts.length - 2));
  };

  drawLoop(-1);
  drawLoop(1);

  // Center tight knot cushion
  g.fillStyle(adjustColor(primary, 0.78), 1);
  g.fillRoundedRect(-11 * scale, -10 * scale, 22 * scale, 20 * scale, 7 * scale);
  g.lineStyle(1.8, darkEdge, 0.95);
  g.strokeRoundedRect(-11 * scale, -10 * scale, 22 * scale, 20 * scale, 7 * scale);
  g.fillStyle(highlight, 0.38);
  g.fillRoundedRect(-7 * scale, -7 * scale, 14 * scale, 7 * scale, 4 * scale);
}

/**
 * Draws the wrapped ribbon loop(s) snugly around the box lid according to item.wrapMode
 * and outcome evaluation (gap on short fail, curling dangling tail on over-cut, crisp bow on accurate).
 */
export function drawWrappedRibbonAndBow(
  g: Phaser.GameObjects.Graphics,
  item: ItemConfig,
  stringSkin: StringSkin,
  evaluation: WrapEvaluation | null,
  progress: number,
): void {
  g.clear();
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0.01) return;

  const overhang = 5;
  const w = item.boxW + overhang * 2;
  const h = item.boxH + overhang * 2;
  const hw = w / 2;
  const hh = h / 2;
  const lipH = Math.max(10, Math.min(19, item.boxD * 0.34));
  const frontDepth = Math.max(14, Math.min(48, item.boxD * 0.62));
  const ribbonW = Math.max(10, Math.min(16, stringSkin.thickness * 1.9));

  const isUnderFail = Boolean(evaluation && evaluation.isUnderCut && !evaluation.passed);
  const isOverCut = Boolean(evaluation && evaluation.isOverCut && !evaluation.isKilPayi);
  const isPassed = Boolean(evaluation && evaluation.passed);

  const drawVert = item.wrapMode === 'single_vertical' || item.wrapMode === 'cross';
  const drawHoriz = item.wrapMode === 'single_horizontal' || item.wrapMode === 'cross';

  // Split animation: 0..0.68 wraps straps, 0.68..1 ties bow
  const strapP = Math.min(1, p / 0.68);
  const bowP = Math.max(0, (p - 0.68) / 0.32);

  if (isUnderFail) {
    // Ribbon visibly falls short, leaving an awkward gap on top of the box!
    const shortRatio = Math.max(0.28, Math.min(0.76, (evaluation?.accuracy ?? 55) / 100));
    const maxReach = strapP * (0.5 - (1 - shortRatio) * 0.42);

    if (drawVert) {
      const topEnd = -hh + h * maxReach;
      const botEnd = hh - h * maxReach * 0.92;
      drawRibbonBand(g, 0, -hh, 0, topEnd, stringSkin, ribbonW);
      drawRibbonBand(g, 0, hh + frontDepth + lipH - 2, 0, botEnd, stringSkin, ribbonW);

      // Frayed snapping end ticks at the gap
      const primary = hexToNum(stringSkin.primaryColor);
      g.lineStyle(2.2, primary, 0.95);
      g.beginPath();
      g.moveTo(-4, topEnd);
      g.lineTo(-9, topEnd + 8);
      g.moveTo(4, topEnd);
      g.lineTo(8, topEnd + 9);
      g.moveTo(-4, botEnd);
      g.lineTo(-8, botEnd - 8);
      g.moveTo(4, botEnd);
      g.lineTo(9, botEnd - 9);
      g.strokePath();

      // Subtle dashed red gap indicator
      if (bowP > 0.1) {
        g.lineStyle(2.4, 0xd84040, Math.min(0.85, bowP));
        drawDashedLine(g, 0, topEnd + 11, 0, botEnd - 11, 5, 5);
      }
    }

    if (drawHoriz) {
      const leftEnd = -hw + w * maxReach;
      const rightEnd = hw - w * maxReach * 0.92;
      drawRibbonBand(g, -hw, 0, leftEnd, 0, stringSkin, ribbonW);
      drawRibbonBand(g, hw, 0, rightEnd, 0, stringSkin, ribbonW);

      if (!drawVert && bowP > 0.1) {
        g.lineStyle(2.4, 0xd84040, Math.min(0.85, bowP));
        drawDashedLine(g, leftEnd + 10, 0, rightEnd - 10, 0, 5, 5);
      }
    }
    return;
  }

  // Normal / Over-cut full snug straps
  if (drawVert) {
    const startY = -hh;
    const totalY = h + frontDepth + lipH - 2;
    drawRibbonBand(g, 0, startY, 0, startY + totalY * strapP, stringSkin, ribbonW);
  }
  if (drawHoriz) {
    const startX = -hw;
    const totalX = w;
    drawRibbonBand(g, startX, 0, startX + totalX * strapP, 0, stringSkin, ribbonW);
  }

  if (bowP > 0.01) {
    const excessRatio = evaluation
      ? Math.max(0, evaluation.errorRatio)
      : 0;
    const bouncyScale =
      bowP < 0.7
        ? (bowP / 0.7) * 1.15
        : 1.15 - ((bowP - 0.7) / 0.3) * 0.15;

    if (isOverCut) {
      const floppyScale = bouncyScale * (1.12 + Math.min(0.35, excessRatio * 0.7));
      drawDoubleLoopBow(g, stringSkin, floppyScale, true, Math.max(0.2, excessRatio * 1.6));
    } else if (isPassed || !evaluation) {
      drawDoubleLoopBow(g, stringSkin, bouncyScale, false, 0);
    }
  }
}

/**
 * Draws the equipped StickerSkin wax seal / foil star / tag / crown centered at (0, 0).
 */
export function drawStickerStamp(
  g: Phaser.GameObjects.Graphics,
  skin: StickerSkin,
): void {
  g.clear();
  if (skin.shape === 'none') return;

  const primary = hexToNum(skin.primaryColor);
  const secondary = hexToNum(skin.secondaryColor);
  const darkRim = adjustColor(primary, 0.56);
  const lightRim = adjustColor(primary, 1.32);

  if (skin.shape === 'wax_round') {
    // Organic wavy poured-wax seal silhouette
    g.fillStyle(0x140804, 0.34);
    g.fillCircle(2, 4, 24);

    const pts: Array<{ x: number; y: number }> = [];
    const count = 28;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const wobble = 22.5 + Math.sin(a * 5) * 1.8 + Math.cos(a * 3 + 0.7) * 1.4;
      pts.push({ x: Math.cos(a) * wobble, y: Math.sin(a) * wobble });
    }
    g.fillStyle(primary, 1);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.closePath();
    g.fillPath();
    g.lineStyle(2, darkRim, 0.78);
    g.strokePath();

    // Raised inner stamp ring
    g.lineStyle(2.4, secondary, 0.9);
    g.strokeCircle(0, 0, 14.5);
    g.fillStyle(adjustColor(primary, 0.84), 0.75);
    g.fillCircle(0, 0, 13);

    // Center diamond crest
    g.fillStyle(secondary, 0.96);
    g.beginPath();
    g.moveTo(0, -7);
    g.lineTo(6.5, 0);
    g.lineTo(0, 7);
    g.lineTo(-6.5, 0);
    g.closePath();
    g.fillPath();

    // Warm wax gloss highlight
    g.lineStyle(2.2, lightRim, 0.52);
    g.beginPath();
    g.arc(0, 0, 18.5, -Math.PI * 0.9, -Math.PI * 0.3);
    g.strokePath();
  } else if (skin.shape === 'star') {
    // Foil scalloped seal badge with crisp 5-point star inside
    g.fillStyle(0x140804, 0.3);
    g.fillCircle(2, 4, 23);

    const teeth = 24;
    g.fillStyle(primary, 1);
    g.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const r = i % 2 === 0 ? 24 : 20;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fillPath();
    g.lineStyle(1.8, darkRim, 0.72);
    g.strokePath();

    // Inner bright disc
    g.fillStyle(secondary, 0.92);
    g.fillCircle(0, 0, 15.5);

    // Crisp 5-point star emblem
    g.fillStyle(primary, 1);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const r = i % 2 === 0 ? 11.5 : 5;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fillPath();

    g.fillStyle(0xffffff, 0.55);
    g.fillCircle(-6, -8, 3);
  } else if (skin.shape === 'kraft_tag') {
    // Mini notched handmade kraft gift tag tilted slightly
    const rot = -0.22;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const t = (x: number, y: number): { x: number; y: number } => ({
      x: x * cos - y * sin,
      y: x * sin + y * cos,
    });
    const tagPts = [t(-22, -11), t(10, -11), t(22, 0), t(10, 11), t(-22, 11)];

    g.fillStyle(0x140804, 0.3);
    g.beginPath();
    g.moveTo(tagPts[0].x + 2, tagPts[0].y + 4);
    tagPts.slice(1).forEach((p) => g.lineTo(p.x + 2, p.y + 4));
    g.closePath();
    g.fillPath();

    g.fillStyle(primary, 1);
    g.beginPath();
    g.moveTo(tagPts[0].x, tagPts[0].y);
    tagPts.slice(1).forEach((p) => g.lineTo(p.x, p.y));
    g.closePath();
    g.fillPath();
    g.lineStyle(1.8, secondary, 0.9);
    g.strokePath();

    // Hole + string knot
    const hole = t(13, 0);
    g.fillStyle(0x4a2f18, 1);
    g.fillCircle(hole.x, hole.y, 3.2);
    g.lineStyle(1.6, 0xfff0d4, 0.85);
    g.beginPath();
    g.moveTo(hole.x + 2, hole.y - 1);
    g.lineTo(hole.x + 12, hole.y - 7);
    g.strokePath();

    // Decorative hand-stamp lines
    const l1a = t(-16, -4);
    const l1b = t(4, -4);
    const l2a = t(-16, 3);
    const l2b = t(-1, 3);
    g.lineStyle(2, secondary, 0.85);
    g.beginPath();
    g.moveTo(l1a.x, l1a.y);
    g.lineTo(l1b.x, l1b.y);
    g.moveTo(l2a.x, l2a.y);
    g.lineTo(l2b.x, l2b.y);
    g.strokePath();
  } else if (skin.shape === 'heart_seal') {
    // Scalloped glossy wax heart seal
    g.fillStyle(0x140804, 0.34);
    g.fillCircle(2, 4, 22);

    g.fillStyle(primary, 1);
    g.fillCircle(0, 0, 21.5);
    g.lineStyle(2, darkRim, 0.78);
    g.strokeCircle(0, 0, 21.5);

    g.lineStyle(1.6, secondary, 0.85);
    g.strokeCircle(0, 0, 16.5);

    // Vector heart emblem
    const hPts = [
      { x: 0, y: 10 },
      { x: -11, y: -1 },
      { x: -10, y: -8 },
      { x: -4, y: -10 },
      { x: 0, y: -5 },
      { x: 4, y: -10 },
      { x: 10, y: -8 },
      { x: 11, y: -1 },
    ];
    g.fillStyle(secondary, 0.96);
    g.beginPath();
    g.moveTo(hPts[0].x, hPts[0].y);
    for (let i = 1; i < hPts.length; i++) g.lineTo(hPts[i].x, hPts[i].y);
    g.closePath();
    g.fillPath();

    g.fillStyle(0xffffff, 0.48);
    g.fillCircle(-6, -8, 2.5);
  } else if (skin.shape === 'crown') {
    // Royal master embossed gold crest
    g.fillStyle(0x140804, 0.38);
    g.fillCircle(2, 4, 25);

    g.fillStyle(primary, 1);
    g.fillCircle(0, 0, 24);
    g.lineStyle(2.6, secondary, 0.98);
    g.strokeCircle(0, 0, 24);
    g.lineStyle(1.4, darkRim, 0.85);
    g.strokeCircle(0, 0, 18.5);

    // Crisp crown silhouette
    const crown = [
      { x: -11, y: 8 },
      { x: -13, y: -5 },
      { x: -6, y: 1 },
      { x: 0, y: -9 },
      { x: 6, y: 1 },
      { x: 13, y: -5 },
      { x: 11, y: 8 },
    ];
    g.fillStyle(secondary, 1);
    g.beginPath();
    g.moveTo(crown[0].x, crown[0].y);
    crown.slice(1).forEach((p) => g.lineTo(p.x, p.y));
    g.closePath();
    g.fillPath();
    g.lineStyle(1.1, darkRim, 0.7);
    g.strokePath();

    // Jewel dot on crown band
    g.fillStyle(primary, 1);
    g.fillCircle(0, 4.5, 2.2);
    g.fillStyle(0xffffff, 0.65);
    g.fillCircle(-8, -11, 2.4);
  }
}
