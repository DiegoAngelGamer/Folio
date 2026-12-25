import { FINISH_MAP } from '../data/finishes';
import type { CardDefinition, FinishId, XC3FrameTheme } from '../types/cards';
import { DIE_CUT_WINDOWS } from './card3dGeometry';

export const OVERLAY_W = 1024;
export const OVERLAY_H = 1430;
const MAX_OVERLAY_CACHE = 72;

interface PaletteSpec {
  bezelDark: string;
  bezelMid: string;
  bezelLight: string;
  trimPrimary: string;
  trimSecondary: string;
  etherGlow: string;
  etherCore: string;
  innerShadow: string;
  isAsymmetricOuroboros?: boolean;
  isMoebius?: boolean;
  isRedeemed?: boolean;
  isAgnus?: boolean;
}

const XC3_THEME_PALETTES: Record<XC3FrameTheme, PaletteSpec> = {
  'xc3-keves': {
    bezelDark: '#0B1220',
    bezelMid: '#24344D',
    bezelLight: '#94A3B8',
    trimPrimary: '#E2E8F0',
    trimSecondary: '#38BDF8',
    etherGlow: '#0EA5E9',
    etherCore: '#BAE6FD',
    innerShadow: 'rgba(6, 18, 36, 0.82)',
  },
  'xc3-agnus': {
    bezelDark: '#1C1613',
    bezelMid: '#4A3728',
    bezelLight: '#E7D3B0',
    trimPrimary: '#FEF3C7',
    trimSecondary: '#D97706',
    etherGlow: '#10B981',
    etherCore: '#FDE68A',
    innerShadow: 'rgba(28, 16, 10, 0.8)',
    isAgnus: true,
  },
  'xc3-ouroboros': {
    bezelDark: '#0F172A',
    bezelMid: '#334155',
    bezelLight: '#E2E8F0',
    trimPrimary: '#38BDF8',
    trimSecondary: '#F59E0B',
    etherGlow: '#10B981',
    etherCore: '#FDE68A',
    innerShadow: 'rgba(10, 14, 24, 0.84)',
    isAsymmetricOuroboros: true,
  },
  'xc3-consul': {
    bezelDark: '#09090B',
    bezelMid: '#27272A',
    bezelLight: '#A1A1AA',
    trimPrimary: '#D97706',
    trimSecondary: '#DC2626',
    etherGlow: '#9333EA',
    etherCore: '#FCA5A5',
    innerShadow: 'rgba(9, 4, 12, 0.88)',
    isMoebius: true,
  },
  'xc3-redeemed': {
    bezelDark: '#111827',
    bezelMid: '#374151',
    bezelLight: '#F1F5F9',
    trimPrimary: '#FBBF24',
    trimSecondary: '#EF4444',
    etherGlow: '#10B981',
    etherCore: '#FDE047',
    innerShadow: 'rgba(12, 16, 28, 0.82)',
    isRedeemed: true,
  },
};

const overlayCache = new Map<string, HTMLCanvasElement>();
const secretCache = new Map<string, HTMLCanvasElement>();
const backCache = new Map<string, HTMLCanvasElement>();

function getBoundedCache<K, V>(map: Map<K, V>, key: K): V | undefined {
  const val = map.get(key);
  if (val === undefined) return undefined;
  map.delete(key);
  map.set(key, val);
  return val;
}

function setBoundedCache<K, V>(map: Map<K, V>, key: K, val: V, limit: number) {
  if (map.has(key)) {
    map.delete(key);
  }
  map.set(key, val);
  if (map.size > limit) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
}

export function formatSerialLabel(serial: number): string {
  return `#${String(serial).padStart(4, '0')}`;
}

export function formatPulledDateLabel(pulledAt?: string): string {
  if (!pulledAt) return 'Archivo';
  try {
    return new Date(pulledAt).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return pulledAt.slice(0, 10);
  }
}

function createCanvas(w = OVERLAY_W, h = OVERLAY_H): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function traceAperturePath(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(20, 12);
  ctx.lineTo(96, 12);
  ctx.lineTo(106, 18);
  ctx.lineTo(146, 18);
  ctx.lineTo(156, 12);
  ctx.lineTo(232, 12);
  ctx.lineTo(240, 20);
  ctx.lineTo(240, 144);
  ctx.lineTo(235, 154);
  ctx.lineTo(235, 198);
  ctx.lineTo(240, 208);
  ctx.lineTo(240, 332);
  ctx.lineTo(232, 340);
  ctx.lineTo(156, 340);
  ctx.lineTo(146, 334);
  ctx.lineTo(106, 334);
  ctx.lineTo(96, 340);
  ctx.lineTo(20, 340);
  ctx.lineTo(12, 332);
  ctx.lineTo(12, 208);
  ctx.lineTo(17, 198);
  ctx.lineTo(17, 154);
  ctx.lineTo(12, 144);
  ctx.lineTo(12, 20);
  ctx.closePath();
}

function drawPolygon(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>) {
  ctx.beginPath();
  pts.forEach(([x, y], idx) => {
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function drawXenoblade3FrameOnCanvas(
  ctx: CanvasRenderingContext2D,
  theme: XC3FrameTheme,
  finishId: FinishId
) {
  const p = XC3_THEME_PALETTES[theme];
  const isFoilHighlight =
    finishId === 'metallic-foil' ||
    finishId === 'oro-macizo' ||
    finishId === 'navidena' ||
    finishId === 'fuegos-artificiales' ||
    finishId === 'tallado-madera' ||
    finishId === 'bajo-cero' ||
    finishId === 'nevada' ||
    finishId === 'starlight' ||
    finishId === 'refractor' ||
    finishId === 'etched' ||
    finishId === 'holo' ||
    finishId === 'cosmos-holo' ||
    finishId === 'terciopelo-vampirico';

  ctx.save();
  ctx.scale(OVERLAY_W / 252, OVERLAY_H / 352);

  // Gradients matching Xenoblade3Frame SVG coordinate space (252x352)
  const outerBezelGrad = ctx.createLinearGradient(0, 0, 252, 352);
  outerBezelGrad.addColorStop(0, p.isAsymmetricOuroboros ? '#38BDF8' : p.bezelLight);
  outerBezelGrad.addColorStop(0.28, p.bezelMid);
  outerBezelGrad.addColorStop(0.68, p.bezelDark);
  outerBezelGrad.addColorStop(1, p.isAsymmetricOuroboros ? '#F59E0B' : p.bezelMid);

  const innerChamferGrad = ctx.createLinearGradient(0, 352, 252, 0);
  innerChamferGrad.addColorStop(0, p.bezelDark);
  innerChamferGrad.addColorStop(0.5, p.bezelMid);
  innerChamferGrad.addColorStop(1, p.bezelLight);

  const goldTrimGrad = ctx.createLinearGradient(0, 0, 252, 352);
  goldTrimGrad.addColorStop(0, p.trimPrimary);
  goldTrimGrad.addColorStop(0.5, p.trimSecondary);
  goldTrimGrad.addColorStop(1, p.trimPrimary);

  const etherGrad = ctx.createLinearGradient(-92, 0, 92, 0);
  etherGrad.addColorStop(0, p.trimSecondary);
  etherGrad.addColorStop(0.5, p.etherCore);
  etherGrad.addColorStop(1, p.etherGlow);

  // Inner soft vignette inside aperture
  const vig = ctx.createRadialGradient(126, 176, 86, 126, 176, 212);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.75, 'rgba(0,0,0,0.08)');
  vig.addColorStop(1, p.innerShadow);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 252, 352);

  // 1. Masked outer bezel body using evenodd path (outer rect minus inner aperture)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 252, 352);
  ctx.moveTo(20, 12);
  ctx.lineTo(12, 20);
  ctx.lineTo(12, 144);
  ctx.lineTo(17, 154);
  ctx.lineTo(17, 198);
  ctx.lineTo(12, 208);
  ctx.lineTo(12, 332);
  ctx.lineTo(20, 340);
  ctx.lineTo(96, 340);
  ctx.lineTo(106, 334);
  ctx.lineTo(146, 334);
  ctx.lineTo(156, 340);
  ctx.lineTo(232, 340);
  ctx.lineTo(240, 332);
  ctx.lineTo(240, 208);
  ctx.lineTo(235, 198);
  ctx.lineTo(235, 154);
  ctx.lineTo(240, 144);
  ctx.lineTo(240, 20);
  ctx.lineTo(232, 12);
  ctx.lineTo(156, 12);
  ctx.lineTo(146, 18);
  ctx.lineTo(106, 18);
  ctx.lineTo(96, 12);
  ctx.closePath();
  ctx.clip('evenodd');

  ctx.fillStyle = outerBezelGrad;
  ctx.fillRect(0, 0, 252, 352);

  // Diagonal brushed alloy facets
  ctx.fillStyle = `rgba(255,255,255,${isFoilHighlight ? 0.16 : 0.09})`;
  drawPolygon(ctx, [
    [0, 0],
    [252, 0],
    [252, 38],
    [0, 88],
  ]);
  ctx.fill();

  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  drawPolygon(ctx, [
    [0, 352],
    [252, 352],
    [252, 292],
    [0, 328],
  ]);
  ctx.fill();

  // Side machined conduit ribbing
  [-1, 1].forEach((side) => {
    const xBase = side < 0 ? 5.5 : 246.5;
    const xTick = side < 0 ? 11.5 : 240.5;
    ctx.save();
    ctx.strokeStyle = goldTrimGrad;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(xBase, 38);
    ctx.lineTo(xBase, 314);
    ctx.stroke();

    ctx.strokeStyle = p.trimPrimary;
    ctx.globalAlpha = 0.58;
    ctx.lineWidth = 0.9;
    [64, 84, 104, 124, 228, 248, 268, 288].forEach((yPos) => {
      ctx.beginPath();
      ctx.moveTo(xBase, yPos);
      ctx.lineTo(xTick, yPos + (side < 0 ? 3 : -3));
      ctx.stroke();
    });
    ctx.restore();
  });

  ctx.restore();

  // 2. Stepped 3D relief bevel around aperture
  traceAperturePath(ctx);
  ctx.strokeStyle = 'rgba(0,0,0,0.72)';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  traceAperturePath(ctx);
  ctx.strokeStyle = innerChamferGrad;
  ctx.lineWidth = 2.1;
  ctx.stroke();

  traceAperturePath(ctx);
  ctx.save();
  ctx.globalAlpha = 0.95;
  ctx.strokeStyle = goldTrimGrad;
  ctx.lineWidth = 0.85;
  ctx.stroke();
  ctx.restore();

  // Secondary inner technical hairline bracket corners
  ctx.save();
  ctx.strokeStyle = p.etherCore;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 0.7;
  [
    [
      [19, 36],
      [19, 19],
      [36, 19],
    ],
    [
      [216, 19],
      [233, 19],
      [233, 36],
    ],
    [
      [19, 316],
      [19, 333],
      [36, 333],
    ],
    [
      [216, 333],
      [233, 333],
      [233, 316],
    ],
  ].forEach((pts) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.stroke();
  });
  ctx.restore();

  // 3. Sculpted Corner Armor Plates
  const corners = [
    { tx: 0, ty: 0, sx: 1, sy: 1 },
    { tx: 252, ty: 0, sx: -1, sy: 1 },
    { tx: 0, ty: 352, sx: 1, sy: -1 },
    { tx: 252, ty: 352, sx: -1, sy: -1 },
  ];
  corners.forEach((c, idx) => {
    ctx.save();
    ctx.translate(c.tx, c.ty);
    ctx.scale(c.sx, c.sy);

    drawPolygon(ctx, [
      [0, 0],
      [38, 0],
      [30, 8],
      [14, 8],
      [8, 14],
      [8, 30],
      [0, 38],
    ]);
    ctx.fillStyle = p.bezelDark;
    ctx.fill();
    ctx.strokeStyle = goldTrimGrad;
    ctx.lineWidth = 1.05;
    ctx.stroke();

    ctx.save();
    ctx.globalAlpha = 0.88;
    drawPolygon(ctx, [
      [3, 3],
      [22, 3],
      [3, 22],
    ]);
    ctx.fillStyle = goldTrimGrad;
    ctx.fill();
    ctx.restore();

    drawPolygon(ctx, [
      [6, 6],
      [15, 6],
      [6, 15],
    ]);
    ctx.fillStyle = p.bezelDark;
    ctx.fill();

    const jewelColor = p.isAsymmetricOuroboros
      ? idx % 2 === 0
        ? '#38BDF8'
        : '#F59E0B'
      : p.etherGlow;

    ctx.save();
    ctx.shadowColor = jewelColor;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(8.5, 8.5, 2.1, 0, Math.PI * 2);
    ctx.fillStyle = jewelColor;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = p.trimPrimary;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(14, 14);
    ctx.lineTo(22, 14);
    ctx.lineTo(26, 10);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  });

  // 4. Top Crown Emblem
  ctx.save();
  ctx.translate(126, 15);
  drawPolygon(ctx, [
    [-42, -2],
    [-20, -6],
    [-12, 0],
    [-24, 5],
  ]);
  ctx.fillStyle = p.bezelDark;
  ctx.fill();
  ctx.strokeStyle = goldTrimGrad;
  ctx.lineWidth = 0.9;
  ctx.stroke();

  drawPolygon(ctx, [
    [42, -2],
    [20, -6],
    [12, 0],
    [24, 5],
  ]);
  ctx.fillStyle = p.bezelDark;
  ctx.fill();
  ctx.strokeStyle = goldTrimGrad;
  ctx.lineWidth = 0.9;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-12, 0, 10.5, 0, Math.PI * 2);
  ctx.fillStyle = p.bezelDark;
  ctx.fill();
  ctx.strokeStyle = p.trimPrimary;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(12, 0, 10.5, 0, Math.PI * 2);
  ctx.fillStyle = p.bezelDark;
  ctx.fill();
  ctx.strokeStyle = p.trimSecondary;
  ctx.lineWidth = 1;
  ctx.stroke();

  if (p.isMoebius) {
    ctx.save();
    ctx.shadowColor = p.trimSecondary;
    ctx.shadowBlur = 6;
    ctx.strokeStyle = p.trimSecondary;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.bezierCurveTo(-16, -7, -4, -7, 0, 0);
    ctx.bezierCurveTo(4, 7, 16, 7, 16, 0);
    ctx.bezierCurveTo(16, -7, 4, -7, 0, 0);
    ctx.bezierCurveTo(-4, 7, -16, 7, -16, 0);
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(-6.5, 0, 7.2, 0, Math.PI * 2);
    ctx.strokeStyle = p.isAsymmetricOuroboros ? '#38BDF8' : p.trimPrimary;
    ctx.lineWidth = 1.7;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(6.5, 0, 7.2, 0, Math.PI * 2);
    ctx.strokeStyle = p.isAsymmetricOuroboros ? '#F59E0B' : p.trimSecondary;
    ctx.lineWidth = 1.7;
    ctx.stroke();
  }

  ctx.save();
  ctx.shadowColor = p.isRedeemed ? '#EF4444' : p.etherGlow;
  ctx.shadowBlur = 7;
  drawPolygon(
    ctx,
    p.isRedeemed
      ? [
          [0, -9],
          [6.5, 0],
          [0, 9],
          [-6.5, 0],
        ]
      : [
          [0, -7.5],
          [5.5, 0],
          [0, 7.5],
          [-5.5, 0],
        ]
  );
  ctx.fillStyle = p.isRedeemed ? '#EF4444' : p.etherGlow;
  ctx.fill();
  ctx.strokeStyle = p.etherCore;
  ctx.lineWidth = 1.05;
  ctx.stroke();
  ctx.restore();

  drawPolygon(ctx, [
    [0, -4],
    [2.8, 0],
    [0, 4],
    [-2.8, 0],
  ]);
  ctx.fillStyle = p.isRedeemed ? '#10B981' : 'rgba(255,255,255,0.92)';
  ctx.fill();
  ctx.restore();

  // 5. Side midpoint clamps
  [12, 240].forEach((xCenter, sideIdx) => {
    const dir = sideIdx === 0 ? 1 : -1;
    ctx.save();
    ctx.translate(xCenter, 176);
    drawPolygon(ctx, [
      [0, -26],
      [dir * 6, -18],
      [dir * 6, 18],
      [0, 26],
      [-dir * 5, 20],
      [-dir * 5, -20],
    ]);
    ctx.fillStyle = p.bezelDark;
    ctx.fill();
    ctx.strokeStyle = goldTrimGrad;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = p.bezelDark;
    ctx.fill();
    ctx.strokeStyle = sideIdx === 0 ? p.trimPrimary : p.trimSecondary;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.save();
    ctx.shadowColor = p.etherGlow;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 1.9, 0, Math.PI * 2);
    ctx.fillStyle = p.etherGlow;
    ctx.fill();
    ctx.restore();
    ctx.restore();
  });

  // 6. Bottom Anchor Medallion
  ctx.save();
  ctx.translate(126, 338);
  drawPolygon(ctx, [
    [-68, 2],
    [-28, -5],
    [-16, 0],
    [-32, 6],
  ]);
  ctx.fillStyle = p.bezelDark;
  ctx.fill();
  ctx.strokeStyle = goldTrimGrad;
  ctx.lineWidth = 0.9;
  ctx.stroke();

  drawPolygon(ctx, [
    [68, 2],
    [28, -5],
    [16, 0],
    [32, 6],
  ]);
  ctx.fillStyle = p.bezelDark;
  ctx.fill();
  ctx.strokeStyle = goldTrimGrad;
  ctx.lineWidth = 0.9;
  ctx.stroke();

  ctx.save();
  ctx.globalAlpha = 0.82;
  ctx.strokeStyle = etherGrad;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(-92, 0);
  ctx.lineTo(-24, 0);
  ctx.moveTo(24, 0);
  ctx.lineTo(92, 0);
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
  ctx.fillStyle = p.bezelDark;
  ctx.fill();
  ctx.strokeStyle = goldTrimGrad;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.save();
  ctx.shadowColor = p.etherGlow;
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
  ctx.strokeStyle = p.etherGlow;
  ctx.lineWidth = 1.15;
  ctx.setLineDash(p.isAgnus ? [6, 2.5] : [9, 2]);
  ctx.stroke();
  ctx.restore();

  drawPolygon(ctx, [
    [0, -4.5],
    [4.2, 0],
    [0, 4.5],
    [-4.2, 0],
  ]);
  ctx.fillStyle = p.etherCore;
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function traceOctagonalPortal(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  cx: number,
  cy: number
) {
  ctx.beginPath();
  ctx.moveTo(x0 + cx, y0);
  ctx.lineTo(x1 - cx, y0);
  ctx.lineTo(x1, y0 + cy);
  ctx.lineTo(x1, y1 - cy);
  ctx.lineTo(x1 - cx, y1);
  ctx.lineTo(x0 + cx, y1);
  ctx.lineTo(x0, y1 - cy);
  ctx.lineTo(x0, y0 + cy);
  ctx.closePath();
}

function drawDieCutWindowsOnCanvas(ctx: CanvasRenderingContext2D, card: CardDefinition) {
  ctx.save();
  for (const w of DIE_CUT_WINDOWS) {
    const x0 = w.u0 * OVERLAY_W;
    const x1 = w.u1 * OVERLAY_W;
    const y0 = (1 - w.v1) * OVERLAY_H;
    const y1 = (1 - w.v0) * OVERLAY_H;
    const cx = w.cu * OVERLAY_W;
    const cy = w.cv * OVERLAY_H;

    // Outer recessed cardstock bevel shadow hugging the pierced aperture
    traceOctagonalPortal(ctx, x0 - 4, y0 - 4, x1 + 4, y1 + 4, cx + 2, cy + 2);
    ctx.strokeStyle = 'rgba(11, 11, 12, 0.78)';
    ctx.lineWidth = 7;
    ctx.stroke();

    // Fine metallic foil trim encircling the laser-cut portal (matches card accent / platinum)
    const foilGrad = ctx.createLinearGradient(x0, y0, x1, y1);
    foilGrad.addColorStop(0, '#F8FAFC');
    foilGrad.addColorStop(0.5, card.accentHex || '#94A3B8');
    foilGrad.addColorStop(1, '#CBD5E1');
    traceOctagonalPortal(ctx, x0 - 7, y0 - 7, x1 + 7, y1 + 7, cx + 3, cy + 3);
    ctx.strokeStyle = foilGrad;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Corner precision micro-rivet points
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    [
      [x0 - 11, y0 - 11],
      [x1 + 11, y0 - 11],
      [x0 - 11, y1 + 11],
      [x1 + 11, y1 + 11],
    ].forEach(([rx, ry]) => {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.restore();
}

function drawGuillocheRosette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  petals: number,
  strokeStyle: string
) {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const steps = 120;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const r = radius * (0.68 + 0.32 * Math.cos(petals * t));
    const x = cx + Math.cos(t) * r;
    const y = cy + Math.sin(t) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawCardFooterOnCanvas(
  ctx: CanvasRenderingContext2D,
  card: CardDefinition,
  finishId: FinishId,
  serial: number
) {
  const finish = FINISH_MAP[finishId];
  const isNavidena = finishId === 'navidena';
  const footerInsetX = isNavidena ? Math.round(OVERLAY_W * 0.044) : 0;
  const footerInsetBottom = isNavidena ? Math.round(OVERLAY_W * 0.044) : 0;
  const footerH = OVERLAY_H * 0.19 - footerInsetBottom;
  const footerTop = OVERLAY_H - footerInsetBottom - footerH;

  const grad = ctx.createLinearGradient(0, footerTop, 0, OVERLAY_H - footerInsetBottom);
  grad.addColorStop(0, 'rgba(11, 11, 12, 0)');
  grad.addColorStop(0.35, isNavidena ? 'rgba(11, 10, 14, 0.58)' : 'rgba(11, 11, 12, 0.62)');
  grad.addColorStop(1, isNavidena ? 'rgba(11, 10, 14, 0.88)' : 'rgba(11, 11, 12, 0.94)');
  ctx.fillStyle = grad;
  ctx.fillRect(footerInsetX, footerTop, OVERLAY_W - footerInsetX * 2, footerH);

  const padX = isNavidena ? OVERLAY_W * 0.064 : OVERLAY_W * 0.042;
  const bottomY = isNavidena ? OVERLAY_H * 0.942 : OVERLAY_H * 0.968;

  ctx.textBaseline = 'bottom';
  ctx.textAlign = 'right';
  ctx.font = '500 36px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
  const serialText = formatSerialLabel(serial);
  const serialW = ctx.measureText(serialText).width;
  ctx.fillText(serialText, OVERLAY_W - padX, bottomY - 2);

  const maxTitleW = OVERLAY_W - padX * 2 - serialW - 28;
  ctx.textAlign = 'left';

  const isFestivoEspecial = finishId === 'navidena' && card.customShaderTheme === 'festivo-especial';
  ctx.font = '500 36px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle =
    finishId === 'oro-macizo'
      ? '#F3CE68'
      : finishId === 'bajo-cero'
      ? '#BAE6FD'
      : finishId === 'nevada'
      ? '#FCE7F3'
      : isFestivoEspecial
      ? '#6EE7B7'
      : finishId === 'navidena'
      ? '#FDE68A'
      : finishId === 'fuegos-artificiales'
      ? '#FCD34D'
      : finishId === 'corazones'
      ? '#FBCFE8'
      : finishId === 'lazo-carmesi'
      ? '#FECDD3'
      : finishId === 'petalo-sakura'
      ? '#FCE7F3'
      : finishId === 'constelacion-duo'
      ? '#BAE6FD'
      : finishId === 'terciopelo-vampirico'
      ? '#FBCFE8'
      : 'rgba(255, 255, 255, 0.82)';
  ctx.fillText(isFestivoEspecial ? 'Festivo (Especial)' : finish.name, padX, bottomY - 58, maxTitleW);

  ctx.font = '700 50px "Archivo", sans-serif';
  if (finishId === 'oro-macizo') {
    const bullionGrad = ctx.createLinearGradient(padX, bottomY - 54, padX + maxTitleW * 0.82, bottomY);
    bullionGrad.addColorStop(0, '#FDE047');
    bullionGrad.addColorStop(0.32, '#EAB308');
    bullionGrad.addColorStop(0.68, '#B45309');
    bullionGrad.addColorStop(1, '#F5D061');
    ctx.fillStyle = bullionGrad;
  } else if (finishId === 'bajo-cero') {
    const iceGrad = ctx.createLinearGradient(padX, bottomY - 54, padX + maxTitleW * 0.82, bottomY);
    iceGrad.addColorStop(0, '#FFFFFF');
    iceGrad.addColorStop(0.42, '#BAE6FD');
    iceGrad.addColorStop(0.75, '#38BDF8');
    iceGrad.addColorStop(1, '#E0F2FE');
    ctx.fillStyle = iceGrad;
  } else if (finishId === 'nevada') {
    const snowGrad = ctx.createLinearGradient(padX, bottomY - 54, padX + maxTitleW * 0.82, bottomY);
    snowGrad.addColorStop(0, '#FFFFFF');
    snowGrad.addColorStop(0.45, '#FBCFE8');
    snowGrad.addColorStop(0.8, '#BAE6FD');
    snowGrad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = snowGrad;
  } else if (isFestivoEspecial) {
    const festivoGrad = ctx.createLinearGradient(padX, bottomY - 54, padX + maxTitleW * 0.85, bottomY);
    festivoGrad.addColorStop(0, '#FF4D6D');
    festivoGrad.addColorStop(0.35, '#DC2626');
    festivoGrad.addColorStop(0.55, '#F8FAFC');
    festivoGrad.addColorStop(0.78, '#10B981');
    festivoGrad.addColorStop(1, '#6EE7B7');
    ctx.fillStyle = festivoGrad;
  } else if (finishId === 'navidena') {
    const holidayGrad = ctx.createLinearGradient(padX, bottomY - 54, padX + maxTitleW * 0.85, bottomY);
    holidayGrad.addColorStop(0, '#FEF08A');
    holidayGrad.addColorStop(0.36, '#FB7185');
    holidayGrad.addColorStop(0.72, '#34D399');
    holidayGrad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = holidayGrad;
  } else if (finishId === 'fuegos-artificiales') {
    const fireworkGrad = ctx.createLinearGradient(padX, bottomY - 54, padX + maxTitleW * 0.85, bottomY);
    fireworkGrad.addColorStop(0, '#FDE047');
    fireworkGrad.addColorStop(0.36, '#FB7185');
    fireworkGrad.addColorStop(0.72, '#38BDF8');
    fireworkGrad.addColorStop(1, '#FEF08A');
    ctx.fillStyle = fireworkGrad;
  } else if (finishId === 'corazones') {
    const heartsGrad = ctx.createLinearGradient(padX, bottomY - 54, padX + maxTitleW * 0.85, bottomY);
    heartsGrad.addColorStop(0, '#FFF1F2');
    heartsGrad.addColorStop(0.4, '#FB7185');
    heartsGrad.addColorStop(0.75, '#FDE047');
    heartsGrad.addColorStop(1, '#F9A8D4');
    ctx.fillStyle = heartsGrad;
  } else if (finishId === 'lazo-carmesi') {
    const ribbonGrad = ctx.createLinearGradient(padX, bottomY - 54, padX + maxTitleW * 0.85, bottomY);
    ribbonGrad.addColorStop(0, '#FFE4E6');
    ribbonGrad.addColorStop(0.42, '#E11D48');
    ribbonGrad.addColorStop(0.76, '#FCD34D');
    ribbonGrad.addColorStop(1, '#FDA4AF');
    ctx.fillStyle = ribbonGrad;
  } else if (finishId === 'petalo-sakura') {
    const sakuraGrad = ctx.createLinearGradient(padX, bottomY - 54, padX + maxTitleW * 0.85, bottomY);
    sakuraGrad.addColorStop(0, '#FFFFFF');
    sakuraGrad.addColorStop(0.38, '#FBCFE8');
    sakuraGrad.addColorStop(0.72, '#F472B6');
    sakuraGrad.addColorStop(1, '#E9D5FF');
    ctx.fillStyle = sakuraGrad;
  } else if (finishId === 'constelacion-duo') {
    const starGrad = ctx.createLinearGradient(padX, bottomY - 54, padX + maxTitleW * 0.85, bottomY);
    starGrad.addColorStop(0, '#67E8F9');
    starGrad.addColorStop(0.42, '#FFFFFF');
    starGrad.addColorStop(0.74, '#FDE047');
    starGrad.addColorStop(1, '#F9A8D4');
    ctx.fillStyle = starGrad;
  } else if (finishId === 'terciopelo-vampirico') {
    const vampGrad = ctx.createLinearGradient(padX, bottomY - 54, padX + maxTitleW * 0.88, bottomY);
    vampGrad.addColorStop(0, '#FFF1F7');
    vampGrad.addColorStop(0.32, '#FF5CB2');
    vampGrad.addColorStop(0.68, '#F9A8D4');
    vampGrad.addColorStop(1, '#E5C390');
    ctx.fillStyle = vampGrad;
  } else if (finishId === 'metallic-foil') {
    const goldGrad = ctx.createLinearGradient(padX, bottomY - 54, padX + maxTitleW * 0.72, bottomY);
    goldGrad.addColorStop(0, '#FDE68A');
    goldGrad.addColorStop(0.45, '#F59E0B');
    goldGrad.addColorStop(0.75, '#FEF3C7');
    goldGrad.addColorStop(1, '#B45309');
    ctx.fillStyle = goldGrad;
  } else if (finishId === 'lenticular') {
    if (card.customShaderTheme === 'imperial-gold') {
      const imperialGrad = ctx.createLinearGradient(padX, bottomY - 54, padX + maxTitleW * 0.85, bottomY);
      imperialGrad.addColorStop(0, '#FFF8E7');
      imperialGrad.addColorStop(0.38, '#E6C27A');
      imperialGrad.addColorStop(0.72, '#B88A3B');
      imperialGrad.addColorStop(1, '#F5E4B7');
      ctx.fillStyle = imperialGrad;
    } else {
      const prismGrad = ctx.createLinearGradient(padX, bottomY - 54, padX + maxTitleW * 0.85, bottomY);
      prismGrad.addColorStop(0, '#67E8F9');
      prismGrad.addColorStop(0.32, '#F8FAFC');
      prismGrad.addColorStop(0.65, '#FDE047');
      prismGrad.addColorStop(1, '#F472B6');
      ctx.fillStyle = prismGrad;
    }
  } else {
    ctx.fillStyle = '#FFFFFF';
  }
  ctx.fillText(card.title, padX, bottomY, maxTitleW);
}

/**
 * Generates or retrieves a HiDPI (1024x1430) transparent foreground overlay canvas
 * containing the sculpted Xenoblade 3 bezel, die-cut acetate window rims,
 * and museum collection footer so 3D WebGL rotation keeps 100% vector-grade text clarity.
 */
export function getCardOverlayCanvas(
  card: CardDefinition,
  finishId: FinishId,
  serial: number,
  options: { uvLightActive?: boolean; lightsOffActive?: boolean } = {}
): HTMLCanvasElement {
  const dark = Boolean(options.lightsOffActive);
  const key = `${card.id}|${finishId}|${serial}|${dark ? 'dark' : 'lit'}`;
  const cached = getBoundedCache(overlayCache, key);
  if (cached) return cached;

  const canvas = createCanvas();
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.clearRect(0, 0, OVERLAY_W, OVERLAY_H);

  // Subtle metallic perimeter hairline for standard cards (matches DOM border-color framing)
  const finish = FINISH_MAP[finishId];
  const borderColor =
    finishId === 'oro-macizo'
      ? '#FFD700'
      : finishId === 'metallic-foil'
      ? '#D97706'
      : finishId === 'starlight'
      ? '#EAB308'
      : finishId === 'terciopelo-vampirico'
      ? '#FF4FA3'
      : finishId === 'glow-in-dark' && dark
      ? '#10B981'
      : finish.edgeColor;

  const isBalatro = card.series === 'Balatro';

  if (!card.frameTheme && finishId !== 'die-cut' && !isBalatro) {
    ctx.save();
    if (finishId === 'oro-macizo') {
      const goldRimGrad = ctx.createLinearGradient(0, 0, OVERLAY_W, OVERLAY_H);
      goldRimGrad.addColorStop(0, '#F5D061');
      goldRimGrad.addColorStop(0.3, '#D49B1A');
      goldRimGrad.addColorStop(0.68, '#925B08');
      goldRimGrad.addColorStop(1, '#EAB308');
      ctx.strokeStyle = goldRimGrad;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, OVERLAY_W - 10, OVERLAY_H - 10);

      ctx.strokeStyle = 'rgba(234, 179, 8, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(15, 15, OVERLAY_W - 30, OVERLAY_H - 30);
    } else if (finishId === 'bajo-cero') {
      const cryoGrad = ctx.createLinearGradient(0, 0, OVERLAY_W, OVERLAY_H);
      cryoGrad.addColorStop(0, '#E0F2FE');
      cryoGrad.addColorStop(0.38, '#7DD3FC');
      cryoGrad.addColorStop(0.72, '#0284C7');
      cryoGrad.addColorStop(1, '#BAE6FD');
      ctx.strokeStyle = cryoGrad;
      ctx.lineWidth = 12;
      ctx.strokeRect(6, 6, OVERLAY_W - 12, OVERLAY_H - 12);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(18, 18, OVERLAY_W - 36, OVERLAY_H - 36);
    } else if (finishId === 'nevada') {
      const snowRimGrad = ctx.createLinearGradient(0, 0, OVERLAY_W, OVERLAY_H);
      snowRimGrad.addColorStop(0, '#FFFFFF');
      snowRimGrad.addColorStop(0.45, '#FBCFE8');
      snowRimGrad.addColorStop(1, '#BAE6FD');
      ctx.strokeStyle = snowRimGrad;
      ctx.lineWidth = 9;
      ctx.strokeRect(4.5, 4.5, OVERLAY_W - 9, OVERLAY_H - 9);
    } else if (finishId === 'navidena') {
      // Leave the 45px outer bevel clear so the WebGL shader's raised diagonal red & pearlescent-white spot-gloss shines uninterrupted
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, OVERLAY_W - 2, OVERLAY_H - 2);

      ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
      ctx.lineWidth = 2;
      ctx.strokeRect(45, 45, OVERLAY_W - 90, OVERLAY_H - 90);
    } else if (finishId === 'fuegos-artificiales') {
      const fwRim = ctx.createLinearGradient(0, 0, OVERLAY_W, OVERLAY_H);
      fwRim.addColorStop(0, '#FEF08A');
      fwRim.addColorStop(0.24, '#F59E0B');
      fwRim.addColorStop(0.48, '#FB7185');
      fwRim.addColorStop(0.74, '#38BDF8');
      fwRim.addColorStop(1, '#34D399');
      ctx.strokeStyle = fwRim;
      ctx.lineWidth = 9.5;
      ctx.strokeRect(4.75, 4.75, OVERLAY_W - 9.5, OVERLAY_H - 9.5);

      // Midnight lacquer recessed chamfer
      ctx.strokeStyle = 'rgba(10, 12, 32, 0.62)';
      ctx.lineWidth = 8;
      ctx.strokeRect(13.5, 13.5, OVERLAY_W - 27, OVERLAY_H - 27);

      // Crisp double champagne-gold hairlines
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(18, 18, OVERLAY_W - 36, OVERLAY_H - 36);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
      ctx.lineWidth = 1;
      ctx.strokeRect(24, 24, OVERLAY_W - 48, OVERLAY_H - 48);

      // Tiny 4-point corner starburst ticks
      const drawStar = (sx: number, sy: number, r: number) => {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.24, -r * 0.24);
        ctx.lineTo(r, 0);
        ctx.lineTo(r * 0.24, r * 0.24);
        ctx.lineTo(0, r);
        ctx.lineTo(-r * 0.24, r * 0.24);
        ctx.lineTo(-r, 0);
        ctx.lineTo(-r * 0.24, -r * 0.24);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      drawStar(21, 21, 8.5);
      drawStar(OVERLAY_W - 21, 21, 8.5);
      drawStar(21, OVERLAY_H - 21, 8.5);
      drawStar(OVERLAY_W - 21, OVERLAY_H - 21, 8.5);
    } else if (finishId === 'terciopelo-vampirico') {
      // Reserve full gothic rim aesthetics for the live 3D embossed rose-gold velvet filigree shader
      ctx.strokeStyle = 'rgba(18, 6, 22, 0.86)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, OVERLAY_W - 4, OVERLAY_H - 4);
    } else if (finishId === 'lenticular') {
      if (card.customShaderTheme === 'imperial-gold') {
        // Reserve full rim aesthetics for the live 3D embossed gold-foil shader
        ctx.strokeStyle = 'rgba(12, 10, 14, 0.78)';
        ctx.lineWidth = 4;
        ctx.strokeRect(2, 2, OVERLAY_W - 4, OVERLAY_H - 4);
      } else {
        const rimGrad = ctx.createLinearGradient(0, 0, OVERLAY_W, OVERLAY_H);
        rimGrad.addColorStop(0, '#67E8F9');
        rimGrad.addColorStop(0.34, '#E0E7FF');
        rimGrad.addColorStop(0.66, '#FDE047');
        rimGrad.addColorStop(1, '#EC4899');
        ctx.strokeStyle = rimGrad;
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, OVERLAY_W - 8, OVERLAY_H - 8);

        // Recessed inner acrylic chamber shadow bevel
        ctx.strokeStyle = 'rgba(4, 8, 18, 0.48)';
        ctx.lineWidth = 10;
        ctx.strokeRect(13, 13, OVERLAY_W - 26, OVERLAY_H - 26);

        // Precision optical lens alignment calibration ticks at corners
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 2;
        const m = 28;
        const t = 18;
        ctx.beginPath();
        ctx.moveTo(m, m + t); ctx.lineTo(m, m); ctx.lineTo(m + t, m);
        ctx.moveTo(OVERLAY_W - m - t, m); ctx.lineTo(OVERLAY_W - m, m); ctx.lineTo(OVERLAY_W - m, m + t);
        ctx.moveTo(m, OVERLAY_H - m - t); ctx.lineTo(m, OVERLAY_H - m); ctx.lineTo(m + t, OVERLAY_H - m);
        ctx.moveTo(OVERLAY_W - m - t, OVERLAY_H - m); ctx.lineTo(OVERLAY_W - m, OVERLAY_H - m); ctx.lineTo(OVERLAY_W - m, OVERLAY_H - m - t);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 7;
      ctx.strokeRect(3.5, 3.5, OVERLAY_W - 7, OVERLAY_H - 7);
    }
    ctx.restore();
  }

  if (card.frameTheme) {
    drawXenoblade3FrameOnCanvas(ctx, card.frameTheme, finishId);
  }

  if (finishId === 'die-cut' && !isBalatro) {
    drawDieCutWindowsOnCanvas(ctx, card);
  }

  if (!card.visualOnly) {
    drawCardFooterOnCanvas(ctx, card, finishId, serial);
  }

  setBoundedCache(overlayCache, key, canvas, MAX_OVERLAY_CACHE);
  return canvas;
}

/**
 * Generates a HiDPI (1024x1430) transparent 365nm fluorescent security ink layer
 * rendered without any opaque background box—featuring banknote-grade guilloché rosettes,
 * edge calibration ticks, and art-safe integrated microprint modulated dynamically by the UV beam.
 */
export function getUvSecretCanvas(card: CardDefinition): HTMLCanvasElement {
  const key = `uvsec:${card.id}|${card.hiddenUvRune ?? ''}`;
  const cached = getBoundedCache(secretCache, key);
  if (cached) return cached;

  const canvas = createCanvas();
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    setBoundedCache(secretCache, key, canvas, MAX_OVERLAY_CACHE);
    return canvas;
  }

  ctx.clearRect(0, 0, OVERLAY_W, OVERLAY_H);
  ctx.save();

  const margin = 46;
  // Fine outer micro-engraved UV frame hairline
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.58)';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(margin, margin, OVERLAY_W - margin * 2, OVERLAY_H - margin * 2);

  // Corner banknote-style guilloché rosettes in phosphor violet & cyan
  const rosOffset = 94;
  drawGuillocheRosette(ctx, rosOffset, rosOffset, 42, 6, 'rgba(103, 232, 249, 0.72)');
  drawGuillocheRosette(ctx, OVERLAY_W - rosOffset, rosOffset, 42, 6, 'rgba(103, 232, 249, 0.72)');
  drawGuillocheRosette(ctx, rosOffset, OVERLAY_H - rosOffset, 42, 6, 'rgba(196, 181, 253, 0.65)');
  drawGuillocheRosette(ctx, OVERLAY_W - rosOffset, OVERLAY_H - rosOffset, 42, 6, 'rgba(196, 181, 253, 0.65)');

  // Side calibration registration ticks (completely clear of central portrait)
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 14; i++) {
    const y = 220 + i * 68;
    const tickLen = i % 2 === 0 ? 18 : 10;
    ctx.beginPath();
    ctx.moveTo(margin, y);
    ctx.lineTo(margin + tickLen, y);
    ctx.moveTo(OVERLAY_W - margin, y);
    ctx.lineTo(OVERLAY_W - margin - tickLen, y);
    ctx.stroke();
  }

  // Subtle vertical side micro-markings
  ctx.save();
  ctx.font = '500 20px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(103, 232, 249, 0.75)';
  ctx.shadowColor = 'rgba(34, 211, 238, 0.85)';
  ctx.shadowBlur = 10;
  ctx.translate(margin + 26, OVERLAY_H * 0.5);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`365NM · ${card.setNumber} · FLUOR-INK`, 0, 0);
  ctx.restore();

  // Integrated transparent security rune inscription tucked neatly into upper border crest
  if (card.hiddenUvRune) {
    const bandY = 74;
    ctx.shadowColor = 'rgba(139, 92, 246, 0.92)';
    ctx.shadowBlur = 14;
    ctx.font = '600 26px "IBM Plex Mono", monospace';
    ctx.fillStyle = 'rgba(233, 213, 255, 0.96)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(card.hiddenUvRune, OVERLAY_W * 0.5, bandY, OVERLAY_W - 290);

    // Delicate flanking security hairlines instead of a solid box
    const textW = Math.min(OVERLAY_W - 290, ctx.measureText(card.hiddenUvRune).width);
    const leftEnd = OVERLAY_W * 0.5 - textW * 0.5 - 18;
    const rightStart = OVERLAY_W * 0.5 + textW * 0.5 + 18;
    ctx.shadowBlur = 6;
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.70)';
    ctx.lineWidth = 2;
    if (leftEnd > 148) {
      ctx.beginPath();
      ctx.moveTo(148, bandY);
      ctx.lineTo(leftEnd, bandY);
      ctx.stroke();
    }
    if (rightStart < OVERLAY_W - 148) {
      ctx.beginPath();
      ctx.moveTo(rightStart, bandY);
      ctx.lineTo(OVERLAY_W - 148, bandY);
      ctx.stroke();
    }
  }

  ctx.restore();
  setBoundedCache(secretCache, key, canvas, MAX_OVERLAY_CACHE);
  return canvas;
}

/**
 * Generates or retrieves a HiDPI (1024x1430) transparent thermochromic filigree & inscription layer
 * rendered without any opaque box—featuring micro-engraved perimeter hairlines, corner liquid-crystal
 * rosettes, calibration ticks, and an integrated upper-crest inscription modulated spatially by heat.
 */
export function getThermalSecretCanvas(card: CardDefinition): HTMLCanvasElement {
  const key = `thermalsec:${card.id}|${card.thermalSecret ?? ''}`;
  const cached = getBoundedCache(secretCache, key);
  if (cached) return cached;

  const canvas = createCanvas();
  const ctx = canvas.getContext('2d');
  if (!ctx || card.visualOnly || !card.thermalSecret) {
    setBoundedCache(secretCache, key, canvas, MAX_OVERLAY_CACHE);
    return canvas;
  }

  ctx.clearRect(0, 0, OVERLAY_W, OVERLAY_H);
  ctx.save();

  const margin = 46;
  // Fine outer micro-engraved warm amber hairline (sits cleanly inside card perimeter)
  ctx.strokeStyle = 'rgba(251, 146, 60, 0.56)';
  ctx.lineWidth = 2.0;
  ctx.strokeRect(margin, margin, OVERLAY_W - margin * 2, OVERLAY_H - margin * 2);

  // Corner liquid-crystal thermal rosettes (amber upper corners, warm rose-copper lower corners)
  const rosOffset = 94;
  drawGuillocheRosette(ctx, rosOffset, rosOffset, 40, 8, 'rgba(253, 186, 116, 0.72)');
  drawGuillocheRosette(ctx, OVERLAY_W - rosOffset, rosOffset, 40, 8, 'rgba(253, 186, 116, 0.72)');
  drawGuillocheRosette(ctx, rosOffset, OVERLAY_H - rosOffset, 38, 8, 'rgba(251, 113, 133, 0.58)');
  drawGuillocheRosette(
    ctx,
    OVERLAY_W - rosOffset,
    OVERLAY_H - rosOffset,
    38,
    8,
    'rgba(251, 113, 133, 0.58)'
  );

  // Side thermal degree calibration ticks (above footer area, completely clear of portraits)
  ctx.strokeStyle = 'rgba(253, 186, 116, 0.56)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 13; i++) {
    const y = 204 + i * 66;
    const tickLen = i % 2 === 0 ? 18 : 10;
    ctx.beginPath();
    ctx.moveTo(margin, y);
    ctx.lineTo(margin + tickLen, y);
    ctx.moveTo(OVERLAY_W - margin, y);
    ctx.lineTo(OVERLAY_W - margin - tickLen, y);
    ctx.stroke();
  }

  // Vertical side micro-markings with crisp dark outline for contrast over any art
  ctx.save();
  ctx.font = '500 20px "IBM Plex Mono", monospace';
  ctx.translate(margin + 26, OVERLAY_H * 0.46);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const sideLabel = `34°C · ${card.setNumber} · LEUCO-TLC`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(20, 8, 3, 0.72)';
  ctx.strokeText(sideLabel, 0, 0);
  ctx.shadowColor = 'rgba(249, 115, 22, 0.85)';
  ctx.shadowBlur = 9;
  ctx.fillStyle = 'rgba(254, 215, 170, 0.88)';
  ctx.fillText(sideLabel, 0, 0);
  ctx.restore();

  // Seamless upper-crest inscription tucked cleanly below framed emblems and above portrait faces
  const bandY = card.frameTheme ? 124 : 74;
  const maxTextW = OVERLAY_W - 296;
  ctx.font = '600 26px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Subtle dark engraved halo ensures sharp legibility on light skies without any opaque box
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = 'rgba(20, 8, 3, 0.78)';
  ctx.strokeText(card.thermalSecret, OVERLAY_W * 0.5, bandY, maxTextW);

  const inkGrad = ctx.createLinearGradient(
    OVERLAY_W * 0.22,
    bandY - 12,
    OVERLAY_W * 0.78,
    bandY + 12
  );
  inkGrad.addColorStop(0, '#FEF3C7');
  inkGrad.addColorStop(0.5, '#FDBA74');
  inkGrad.addColorStop(1, '#FEF3C7');

  ctx.save();
  ctx.shadowColor = 'rgba(234, 88, 12, 0.88)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = inkGrad;
  ctx.fillText(card.thermalSecret, OVERLAY_W * 0.5, bandY, maxTextW);
  ctx.restore();

  // Delicate flanking thermal hairlines & pinpoint terminal pips
  const textW = Math.min(maxTextW, ctx.measureText(card.thermalSecret).width);
  const leftEnd = OVERLAY_W * 0.5 - textW * 0.5 - 20;
  const rightStart = OVERLAY_W * 0.5 + textW * 0.5 + 20;
  const leftAnchor = 148;
  const rightAnchor = OVERLAY_W - 148;

  ctx.strokeStyle = 'rgba(253, 186, 116, 0.74)';
  ctx.fillStyle = 'rgba(254, 243, 199, 0.85)';
  ctx.lineWidth = 2;
  if (leftEnd > leftAnchor + 14) {
    ctx.beginPath();
    ctx.moveTo(leftAnchor, bandY);
    ctx.lineTo(leftEnd, bandY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(leftEnd, bandY, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (rightStart < rightAnchor - 14) {
    ctx.beginPath();
    ctx.moveTo(rightStart, bandY);
    ctx.lineTo(rightAnchor, bandY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rightStart, bandY, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  setBoundedCache(secretCache, key, canvas, MAX_OVERLAY_CACHE);
  return canvas;
}

/**
 * Generates or retrieves a HiDPI (1024x1430) collector card back texture
 * faithfully reproducing the engraved reverse face.
 */
export function getCardBackCanvas(
  card: CardDefinition,
  finishId: FinishId,
  serial: number,
  pulledAt?: string
): HTMLCanvasElement {
  const dateLabel = formatPulledDateLabel(pulledAt);
  const key = `${card.id}|${finishId}|${serial}|${dateLabel}`;
  const cached = getBoundedCache(backCache, key);
  if (cached) return cached;

  const canvas = createCanvas();
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const finish = FINISH_MAP[finishId];

  if (card.series === 'Balatro') {
    // Shape-adaptive Balatro reverse cardstock (no solid black fill or full-rectangle border):
    // Uniform slate-crimson diamond pattern fills every silhouette fragment (halves, burns, cutouts) cleanly.
    const bgGrad = ctx.createRadialGradient(
      OVERLAY_W * 0.5,
      OVERLAY_H * 0.45,
      OVERLAY_W * 0.08,
      OVERLAY_W * 0.5,
      OVERLAY_H * 0.5,
      OVERLAY_H * 0.7
    );
    bgGrad.addColorStop(0, '#233046');
    bgGrad.addColorStop(0.65, '#192233');
    bgGrad.addColorStop(1, '#131926');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, OVERLAY_W, OVERLAY_H);

    // Subtle Balatro diagonal lattice & suited diamond pips across the entire cardstock
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.085)';
    ctx.lineWidth = 2;
    const step = 64;
    for (let d = -OVERLAY_H; d < OVERLAY_W + OVERLAY_H; d += step) {
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d + OVERLAY_H, OVERLAY_H);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(d, OVERLAY_H);
      ctx.lineTo(d + OVERLAY_H, 0);
      ctx.stroke();
    }
    for (let y = step * 0.5; y < OVERLAY_H; y += step) {
      for (let x = step * 0.5; x < OVERLAY_W; x += step) {
        const isEven = (Math.floor(x / step) + Math.floor(y / step)) % 2 === 0;
        drawPolygon(ctx, [
          [x, y - 9],
          [x + 8, y],
          [x, y + 9],
          [x - 8, y],
        ]);
        ctx.fillStyle = isEven ? 'rgba(254, 77, 64, 0.18)' : 'rgba(56, 189, 248, 0.16)';
        ctx.fill();
      }
    }
    // Delicate centered seal medallion (clipped naturally to active Joker silhouette by WebGL alpha mask)
    ctx.strokeStyle = 'rgba(255, 230, 0, 0.28)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(OVERLAY_W * 0.5, OVERLAY_H * 0.5, 195, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.2)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.arc(OVERLAY_W * 0.5, OVERLAY_H * 0.5, 140, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    setBoundedCache(backCache, key, canvas, MAX_OVERLAY_CACHE);
    return canvas;
  }

  // Deep obsidian cardstock base
  ctx.fillStyle = '#111113';
  ctx.fillRect(0, 0, OVERLAY_W, OVERLAY_H);

  // Subtle diagonal micro-engraving bands
  const sheen = ctx.createLinearGradient(0, 0, OVERLAY_W, OVERLAY_H);
  sheen.addColorStop(0, 'rgba(255,255,255,0.03)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(1, 'rgba(255,255,255,0.04)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, OVERLAY_W, OVERLAY_H);

  // Outer perimeter line
  ctx.strokeStyle = '#27272A';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, OVERLAY_W - 6, OVERLAY_H - 6);

  // Inner engraved margin box (matches p-4 + border border-white/15)
  const inset = 62;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 4;
  ctx.strokeRect(inset, inset, OVERLAY_W - inset * 2, OVERLAY_H - inset * 2);

  if (card.visualOnly) {
    // Visual Ouroboros emblem matching viewBox 0 0 180 240
    ctx.save();
    const scaleX = (OVERLAY_W - inset * 2) / 180;
    const scaleY = (OVERLAY_H - inset * 2) / 240;
    ctx.translate(inset, inset);
    ctx.scale(scaleX, scaleY);

    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(10, 10, 160, 220);

    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = card.accentHex;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(90, 120, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(244, 244, 245, 0.28)';
    ctx.lineWidth = 0.9;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(90, 120, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(76, 120, 22, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(104, 120, 22, 0, Math.PI * 2);
    ctx.stroke();

    drawPolygon(ctx, [
      [90, 94],
      [106, 120],
      [90, 146],
      [74, 120],
    ]);
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = card.accentHex;
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(244, 244, 245, 0.6)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(90, 120, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.85)';
    ctx.fill();

    ctx.restore();
  } else {
    // Center geometric filigree circles + diamond (opacity 0.20)
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.strokeStyle = '#F4F4F5';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(OVERLAY_W * 0.5, OVERLAY_H * 0.5, 250, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([12, 12]);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(OVERLAY_W * 0.5, OVERLAY_H * 0.5, 160, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawPolygon(ctx, [
      [OVERLAY_W * 0.5, OVERLAY_H * 0.5 - 290],
      [OVERLAY_W * 0.5 + 195, OVERLAY_H * 0.5],
      [OVERLAY_W * 0.5, OVERLAY_H * 0.5 + 290],
      [OVERLAY_W * 0.5 - 195, OVERLAY_H * 0.5],
    ]);
    ctx.stroke();
    ctx.restore();

    const textPad = inset + 48;
    // Top bar
    ctx.font = '500 38px "IBM Plex Mono", monospace';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('FOLIO ARCHIVO', textPad, inset + 44);
    ctx.textAlign = 'right';
    ctx.fillText(card.setNumber, OVERLAY_W - textPad, inset + 44);

    // Center title & finish
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 62px "Archivo", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(card.title, OVERLAY_W * 0.5, OVERLAY_H * 0.5 - 24, OVERLAY_W - textPad * 2);

    ctx.font = '500 40px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillText(finish.name, OVERLAY_W * 0.5, OVERLAY_H * 0.5 + 48, OVERLAY_W - textPad * 2);

    // Bottom divider + serial / date
    const divY = OVERLAY_H - inset - 118;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(textPad, divY);
    ctx.lineTo(OVERLAY_W - textPad, divY);
    ctx.stroke();

    ctx.font = '500 38px "IBM Plex Mono", monospace';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.70)';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(formatSerialLabel(serial), textPad, divY + 28);
    ctx.textAlign = 'right';
    ctx.fillText(dateLabel, OVERLAY_W - textPad, divY + 28);
  }

  setBoundedCache(backCache, key, canvas, MAX_OVERLAY_CACHE);
  return canvas;
}

let cachedSantaHatCanvas: HTMLCanvasElement | null = null;

/**
 * HiDPI (512x320) transparent Santa hat texture crowning the top bevel of Navideña cards.
 */
export function getSantaHatCanvas(): HTMLCanvasElement {
  if (cachedSantaHatCanvas) return cachedSantaHatCanvas;

  const W = 512;
  const H = 320;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    cachedSantaHatCanvas = canvas;
    return canvas;
  }

  ctx.clearRect(0, 0, W, H);

  // Subtle contact shadow cast onto top bezel directly beneath the fur cuff
  ctx.save();
  const shadowGrad = ctx.createLinearGradient(0, 232, 0, 286);
  shadowGrad.addColorStop(0, 'rgba(10, 6, 8, 0.42)');
  shadowGrad.addColorStop(1, 'rgba(10, 6, 8, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(246, 258, 172, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Drooping plush red velvet hat crown
  ctx.save();
  const hatGrad = ctx.createLinearGradient(110, 225, 395, 38);
  hatGrad.addColorStop(0, '#991B1B');
  hatGrad.addColorStop(0.38, '#DC2626');
  hatGrad.addColorStop(0.72, '#B91C1C');
  hatGrad.addColorStop(1, '#7F1D1D');

  ctx.beginPath();
  ctx.moveTo(92, 222);
  ctx.bezierCurveTo(108, 118, 176, 36, 272, 32);
  ctx.bezierCurveTo(348, 28, 398, 72, 424, 146);
  ctx.bezierCurveTo(400, 152, 372, 134, 344, 114);
  ctx.bezierCurveTo(324, 148, 348, 194, 392, 222);
  ctx.closePath();
  ctx.fillStyle = hatGrad;
  ctx.fill();

  // Velvet specular highlight ridge & fold shading
  const highlightGrad = ctx.createRadialGradient(220, 92, 12, 235, 112, 138);
  highlightGrad.addColorStop(0, 'rgba(254, 202, 202, 0.42)');
  highlightGrad.addColorStop(0.55, 'rgba(239, 68, 68, 0.14)');
  highlightGrad.addColorStop(1, 'rgba(127, 29, 29, 0)');
  ctx.fillStyle = highlightGrad;
  ctx.fill();

  // Crisp velvet contour shadow along bottom droop crease
  ctx.strokeStyle = 'rgba(69, 10, 10, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(344, 114);
  ctx.quadraticCurveTo(312, 138, 274, 134);
  ctx.stroke();

  // Warm champagne-gold piping cord above the white fur cuff
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(92, 218);
  ctx.quadraticCurveTo(242, 198, 392, 218);
  ctx.stroke();
  ctx.restore();

  // Fluffy snow-white pom-pom dangling at tip
  ctx.save();
  const pomX = 434;
  const pomY = 156;
  const pomShadow = ctx.createRadialGradient(pomX - 8, pomY - 10, 6, pomX, pomY, 34);
  pomShadow.addColorStop(0, '#FFFFFF');
  pomShadow.addColorStop(0.68, '#F1F5F9');
  pomShadow.addColorStop(1, '#CBD5E1');
  ctx.fillStyle = pomShadow;
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const px = pomX + Math.cos(ang) * 14;
    const py = pomY + Math.sin(ang) * 14;
    ctx.beginPath();
    ctx.arc(px, py, 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(pomX, pomY, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Lush scalloped white fur trim cuff seated over top card bevel
  ctx.save();
  const cuffGrad = ctx.createLinearGradient(0, 202, 0, 266);
  cuffGrad.addColorStop(0, '#FFFFFF');
  cuffGrad.addColorStop(0.62, '#F8FAFC');
  cuffGrad.addColorStop(1, '#CBD5E1');
  ctx.fillStyle = cuffGrad;

  const puffs = 12;
  const startX = 86;
  const endX = 400;
  for (let i = 0; i <= puffs; i++) {
    const t = i / puffs;
    const px = startX + (endX - startX) * t;
    const archY = 234 - Math.sin(t * Math.PI) * 12;
    const r = i === 0 || i === puffs ? 22 : 24 + (i % 2) * 3;
    ctx.beginPath();
    ctx.arc(px, archY, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp subtle fur highlight puffs along top crest
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 1; i < puffs; i++) {
    const t = i / puffs;
    const px = startX + (endX - startX) * t;
    const archY = 223 - Math.sin(t * Math.PI) * 12;
    ctx.beginPath();
    ctx.arc(px, archY, 15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  cachedSantaHatCanvas = canvas;
  return canvas;
}

let cachedImperialFiligreeCanvas: HTMLCanvasElement | null = null;

/**
 * Generates a 1024x1430 linear multi-channel data map for Eishin Flash LP's
 * bespoke Baroque + Art Deco gold-foil stamping and velvet matte bezel:
 *   R = Gold-foil mask (0..1)
 *   G = Velvet matte obsidian frame mask (0..1)
 *   B = Embossed micro-bevel height field (0..1)
 *   A = Always 255 to avoid premultiplication loss
 */
export function getImperialFiligreeCanvas(): HTMLCanvasElement {
  if (cachedImperialFiligreeCanvas) return cachedImperialFiligreeCanvas;
  const W = OVERLAY_W;
  const H = OVERLAY_H;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = 'rgb(0, 0, 0)';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // G channel: Velvet matte border band + subtle concave corner spandrels
  ctx.save();
  ctx.fillStyle = 'rgb(0, 255, 0)';
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  // Cut out central portrait window cleanly (with graceful Art Deco chamfered corners)
  const wi = 52;
  const wn = 44;
  ctx.moveTo(wi + wn, wi);
  ctx.lineTo(W - wi - wn, wi);
  ctx.lineTo(W - wi, wi + wn);
  ctx.lineTo(W - wi, H - wi - wn);
  ctx.lineTo(W - wi - wn, H - wi);
  ctx.lineTo(wi + wn, H - wi);
  ctx.lineTo(wi, H - wi - wn);
  ctx.lineTo(wi, wi + wn);
  ctx.closePath();
  ctx.fill('evenodd');

  // Subtle corner matte gussets tucked strictly behind the corner filigree scrolls
  const drawMatteCornerGusset = () => {
    ctx.beginPath();
    ctx.moveTo(wi, wi);
    ctx.lineTo(wi + 148, wi);
    ctx.quadraticCurveTo(wi + 66, wi + 66, wi, wi + 148);
    ctx.closePath();
    ctx.fill();
  };
  for (const [sx, sy] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ] as const) {
    ctx.save();
    ctx.translate(sx === 1 ? 0 : W, sy === 1 ? 0 : H);
    ctx.scale(sx, sy);
    ctx.fillStyle = 'rgb(0, 215, 0)';
    drawMatteCornerGusset();
    ctx.restore();
  }
  ctx.restore();

  // Dedicated offscreen canvas for R (gold foil mask) + B (embossed height) so channels stay isolated
  const foilCanvas = document.createElement('canvas');
  foilCanvas.width = W;
  foilCanvas.height = H;
  const fctx = foilCanvas.getContext('2d');
  if (fctx) {
    fctx.lineCap = 'round';
    fctx.lineJoin = 'round';

    const drawStagedPath = (
      drawFn: (c: CanvasRenderingContext2D) => void,
      width: number,
      intensity = 1
    ) => {
      // Soft wide bevel slope -> blue channel only
      fctx.strokeStyle = `rgba(0, 0, ${Math.round(115 * intensity)}, 0.55)`;
      fctx.lineWidth = width + 7.5;
      drawFn(fctx);
      fctx.stroke();

      // Mid shoulder
      fctx.strokeStyle = `rgba(205, 0, ${Math.round(190 * intensity)}, 0.85)`;
      fctx.lineWidth = width + 2.8;
      drawFn(fctx);
      fctx.stroke();

      // Sharp stamped crest
      fctx.strokeStyle = `rgb(255, 0, ${Math.round(255 * intensity)})`;
      fctx.lineWidth = Math.max(1.1, width);
      drawFn(fctx);
      fctx.stroke();
    };

    const drawSolidGold = (drawFn: (c: CanvasRenderingContext2D) => void, intensity = 1) => {
      fctx.fillStyle = `rgb(${Math.round(255 * intensity)}, 0, ${Math.round(240 * intensity)})`;
      drawFn(fctx);
      fctx.fill();
    };

    const traceRect = (c: CanvasRenderingContext2D, inset: number, notch: number) => {
      const x0 = inset;
      const y0 = inset;
      const x1 = W - inset;
      const y1 = H - inset;
      c.beginPath();
      c.moveTo(x0 + notch, y0);
      c.lineTo(x1 - notch, y0);
      c.lineTo(x1, y0 + notch);
      c.lineTo(x1, y1 - notch);
      c.lineTo(x1 - notch, y1);
      c.lineTo(x0 + notch, y1);
      c.lineTo(x0, y1 - notch);
      c.lineTo(x0, y0 + notch);
      c.closePath();
    };

    // 1. Outer crisp gold lip + double Art Deco framing rails
    drawStagedPath((c) => traceRect(c, 10, 14), 4.6, 1.0);
    drawStagedPath((c) => traceRect(c, 22, 22), 1.8, 0.92);
    drawStagedPath((c) => traceRect(c, 48, 40), 2.8, 1.0);
    drawStagedPath((c) => traceRect(c, 58, 46), 1.25, 0.88);

    // 2. Delicate repeating guilloche bead/diamond rail inside velvet matte channel (inset 35px)
    const rail = 35;
    for (let x = 156; x <= W - 156; x += 36) {
      for (const y of [rail, H - rail]) {
        const isMajor = Math.round((x - 156) / 36) % 2 === 0;
        const rx = isMajor ? 8.5 : 4.2;
        const ry = isMajor ? 4.2 : 2.6;
        drawSolidGold((c) => {
          c.beginPath();
          c.moveTo(x, y - ry);
          c.lineTo(x + rx, y);
          c.lineTo(x, y + ry);
          c.lineTo(x - rx, y);
          c.closePath();
        }, isMajor ? 0.95 : 0.72);
      }
    }
    for (let y = 178; y <= H - 178; y += 38) {
      if (Math.abs(y - H / 2) < 92) continue; // Keep space clean for side watch clasps
      for (const x of [rail, W - rail]) {
        const isMajor = Math.round((y - 178) / 38) % 2 === 0;
        const rx = isMajor ? 4.2 : 2.6;
        const ry = isMajor ? 8.5 : 4.2;
        drawSolidGold((c) => {
          c.beginPath();
          c.moveTo(x, y - ry);
          c.lineTo(x + rx, y);
          c.lineTo(x, y + ry);
          c.lineTo(x - rx, y);
          c.closePath();
        }, isMajor ? 0.95 : 0.72);
      }
    }

    // 3. Baroque Acanthus C-Scrolls + Stepped Art Deco Corner Medallions (all 4 corners)
    const drawCornerFiligree = () => {
      // Sweeping diagonal outer Baroque volute brace
      drawStagedPath((c) => {
        c.beginPath();
        c.moveTo(56, 178);
        c.bezierCurveTo(60, 126, 98, 98, 124, 92);
        c.bezierCurveTo(98, 98, 126, 60, 178, 56);
      }, 2.4, 1.0);

      // Symmetrical twin Baroque S-scroll acanthus arms hugging the top & left rails
      drawStagedPath((c) => {
        c.beginPath();
        c.moveTo(106, 58);
        c.bezierCurveTo(148, 58, 178, 86, 204, 62);
        c.bezierCurveTo(216, 50, 202, 34, 188, 44);
      }, 1.9, 0.96);
      drawStagedPath((c) => {
        c.beginPath();
        c.moveTo(58, 106);
        c.bezierCurveTo(58, 148, 86, 178, 62, 204);
        c.bezierCurveTo(50, 216, 34, 202, 44, 188);
      }, 1.9, 0.96);

      // Secondary inner delicate curl flourishes (kept strictly inside corner triangle!)
      drawStagedPath((c) => {
        c.beginPath();
        c.moveTo(64, 140);
        c.bezierCurveTo(92, 136, 118, 114, 112, 92);
        c.bezierCurveTo(108, 76, 86, 78, 86, 92);
      }, 1.5, 0.9);
      drawStagedPath((c) => {
        c.beginPath();
        c.moveTo(140, 64);
        c.bezierCurveTo(136, 92, 114, 118, 92, 112);
        c.bezierCurveTo(76, 108, 78, 86, 92, 86);
      }, 1.5, 0.9);

      // Tiny teardrop acanthus leaves radiating along the diagonal
      drawSolidGold((c) => {
        c.beginPath();
        c.moveTo(98, 98);
        c.quadraticCurveTo(126, 84, 138, 102);
        c.quadraticCurveTo(118, 114, 98, 98);
        c.closePath();
      }, 0.88);
      drawSolidGold((c) => {
        c.beginPath();
        c.moveTo(98, 98);
        c.quadraticCurveTo(84, 126, 102, 138);
        c.quadraticCurveTo(114, 118, 98, 98);
        c.closePath();
      }, 0.88);

      // Art Deco corner diamond rosette bezel (housing emerald cabochon placed by shader)
      drawStagedPath((c) => {
        c.beginPath();
        c.moveTo(46, 20);
        c.lineTo(72, 46);
        c.lineTo(46, 72);
        c.lineTo(20, 46);
        c.closePath();
      }, 2.4, 1.0);
      drawStagedPath((c) => {
        c.beginPath();
        c.arc(46, 46, 12.5, 0, Math.PI * 2);
      }, 1.7, 0.98);
      // Four cardinal pinpoint star rays on corner rosette
      for (const [rx, ry] of [
        [46, 12],
        [46, 80],
        [12, 46],
        [80, 46],
      ] as const) {
        drawSolidGold((c) => {
          c.beginPath();
          c.arc(rx, ry, 2.7, 0, Math.PI * 2);
        }, 0.95);
      }

      // Stepped Deco inner elbow bracket
      drawStagedPath((c) => {
        c.beginPath();
        c.moveTo(18, 114);
        c.lineTo(36, 114);
        c.lineTo(36, 94);
        c.lineTo(58, 94);
        c.lineTo(94, 58);
        c.lineTo(94, 36);
        c.lineTo(114, 36);
        c.lineTo(114, 18);
      }, 1.4, 0.9);
    };

    for (const [sx, sy] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ] as const) {
      fctx.save();
      fctx.translate(sx === 1 ? 0 : W, sy === 1 ? 0 : H);
      fctx.scale(sx, sy);
      drawCornerFiligree();
      fctx.restore();
    }

    // 4. Top-Center Imperial Crown / Palmette Crest & Bottom Mirror Finial (strictly inside rim!)
    const drawEdgeCrest = (isTop: boolean) => {
      fctx.save();
      fctx.translate(W / 2, isTop ? 0 : H);
      fctx.scale(1, isTop ? 1 : -1);

      // Winged Art Deco chevron bars flanking center
      for (const side of [-1, 1] as const) {
        fctx.save();
        fctx.scale(side, 1);
        drawStagedPath((c) => {
          c.beginPath();
          c.moveTo(30, 32);
          c.lineTo(126, 32);
          c.lineTo(148, 22);
        }, 1.9, 0.98);
        drawStagedPath((c) => {
          c.beginPath();
          c.moveTo(26, 48);
          c.bezierCurveTo(64, 48, 86, 66, 128, 48);
        }, 1.8, 0.95);
        // Subtle curling acanthus wing tip
        drawStagedPath((c) => {
          c.beginPath();
          c.moveTo(128, 48);
          c.bezierCurveTo(146, 42, 152, 58, 138, 62);
        }, 1.4, 0.88);
        // Sunburst precision Deco rays behind top crest
        if (isTop) {
          for (let i = 1; i <= 3; i++) {
            const dx = i * 16;
            const dy = i * 4.5;
            drawStagedPath((c) => {
              c.beginPath();
              c.moveTo(12 + dx * 0.4, 24);
              c.lineTo(24 + dx, 12 + dy * 0.4);
            }, 1.05, 0.82);
          }
        }
        fctx.restore();
      }

      // Central faceted imperial lozenge bezel
      drawStagedPath((c) => {
        c.beginPath();
        c.moveTo(0, 12);
        c.lineTo(26, 35);
        c.lineTo(0, 58);
        c.lineTo(-26, 35);
        c.closePath();
      }, 2.4, 1.0);
      drawSolidGold((c) => {
        c.beginPath();
        c.moveTo(0, 62);
        c.lineTo(6, 70);
        c.lineTo(0, 78);
        c.lineTo(-6, 70);
        c.closePath();
      }, 0.92);
      fctx.restore();
    };
    drawEdgeCrest(true);
    drawEdgeCrest(false);

    // 5. Left & Right Mid-Height Horological Watch Clasps (strictly hugging outer frame!)
    for (const side of [-1, 1] as const) {
      fctx.save();
      fctx.translate(side === -1 ? 0 : W, H / 2);
      fctx.scale(side === -1 ? 1 : -1, 1);

      drawStagedPath((c) => {
        c.beginPath();
        c.moveTo(20, -68);
        c.lineTo(35, -42);
        c.lineTo(20, 0);
        c.lineTo(35, 42);
        c.lineTo(20, 68);
      }, 1.9, 0.95);
      drawStagedPath((c) => {
        c.beginPath();
        c.moveTo(18, 0);
        c.lineTo(38, -22);
        c.lineTo(58, 0);
        c.lineTo(38, 22);
        c.closePath();
      }, 2.2, 1.0);
      drawSolidGold((c) => {
        c.beginPath();
        c.arc(38, 0, 5, 0, Math.PI * 2);
      }, 0.95);
      fctx.restore();
    }

    // Merge G (velvet matte) with R+B (gold mask + height relief) into cached canvas
    const gData = ctx.getImageData(0, 0, W, H);
    const fData = fctx.getImageData(0, 0, W, H);
    const out = gData.data;
    const src = fData.data;
    for (let i = 0; i < out.length; i += 4) {
      out[i] = src[i];       // R: gold foil mask
      // out[i + 1] stays G: velvet matte obsidian mask
      out[i + 2] = src[i + 2]; // B: embossed micro-bevel height
      out[i + 3] = 255;        // A: opaque to prevent premultiplication loss
    }
    ctx.putImageData(gData, 0, 0);
  }

  cachedImperialFiligreeCanvas = canvas;
  return canvas;
}

let cachedVampiricFiligreeCanvas: HTMLCanvasElement | null = null;

/**
 * Generates a cached 1024×1430 RGB mask for the exclusive Terciopelo Vampírico finish:
 *  - R channel: Metallic rose-gold & champagne gothic filigree foil mask
 *  - G channel: Deep obsidian-plum crushed velvet matte channel
 *  - B channel: Smooth 3D embossed bevel heightfield for live tangent-space specular glints
 * Features Victorian pointed-arch double borders, scalloped lace beading, 4 corner bat/rose clasps,
 * a top-center heart crown crest, bottom mirror heart finial, and side diamond-heart clasps.
 */
export function getVampiricFiligreeCanvas(): HTMLCanvasElement {
  if (cachedVampiricFiligreeCanvas) return cachedVampiricFiligreeCanvas;

  const W = OVERLAY_W;
  const H = OVERLAY_H;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Base: pure black (no foil, no velvet channel, zero height)
  ctx.fillStyle = 'rgb(0, 0, 0)';
  ctx.fillRect(0, 0, W, H);

  // G channel: plush velvet matte outer channel hugging the frame (leaving center art clean)
  ctx.save();
  ctx.fillStyle = 'rgb(0, 255, 0)';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgb(0, 0, 0)';
  ctx.beginPath();
  const padX = 56;
  const padY = 58;
  const archTop = 26;
  ctx.moveTo(padX + archTop, padY);
  ctx.quadraticCurveTo(W / 2, padY - 16, W - padX - archTop, padY);
  ctx.quadraticCurveTo(W - padX, padY, W - padX, padY + archTop);
  ctx.lineTo(W - padX, H - padY - archTop);
  ctx.quadraticCurveTo(W - padX, H - padY, W - padX - archTop, H - padY);
  ctx.quadraticCurveTo(W / 2, H - padY + 12, padX + archTop, H - padY);
  ctx.quadraticCurveTo(padX, H - padY, padX, H - padY - archTop);
  ctx.lineTo(padX, padY + archTop);
  ctx.quadraticCurveTo(padX, padY, padX + archTop, padY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Separate offscreen layer for R (rose-gold foil) and B (bevel height)
  const foilCanvas = document.createElement('canvas');
  foilCanvas.width = W;
  foilCanvas.height = H;
  const fctx = foilCanvas.getContext('2d');
  if (fctx) {
    fctx.fillStyle = 'rgb(0, 0, 0)';
    fctx.fillRect(0, 0, W, H);
    fctx.lineCap = 'round';
    fctx.lineJoin = 'round';

    const drawStagedPath = (
      drawFn: (c: CanvasRenderingContext2D) => void,
      width: number,
      intensity = 1
    ) => {
      fctx.strokeStyle = `rgba(0, 0, ${Math.round(125 * intensity)}, 0.58)`;
      fctx.lineWidth = width + 7.5;
      drawFn(fctx);
      fctx.stroke();

      fctx.strokeStyle = `rgba(210, 0, ${Math.round(196 * intensity)}, 0.86)`;
      fctx.lineWidth = width + 2.8;
      drawFn(fctx);
      fctx.stroke();

      fctx.strokeStyle = `rgb(255, 0, ${Math.round(255 * intensity)})`;
      fctx.lineWidth = Math.max(1.2, width);
      drawFn(fctx);
      fctx.stroke();
    };

    const drawSolidFoil = (drawFn: (c: CanvasRenderingContext2D) => void, intensity = 1) => {
      fctx.fillStyle = `rgb(${Math.round(255 * intensity)}, 0, ${Math.round(244 * intensity)})`;
      drawFn(fctx);
      fctx.fill();
    };

    const traceGothicFrame = (c: CanvasRenderingContext2D, inset: number, arch: number) => {
      const x0 = inset;
      const y0 = inset;
      const x1 = W - inset;
      const y1 = H - inset;
      c.beginPath();
      c.moveTo(x0 + arch, y0);
      c.lineTo(x1 - arch, y0);
      c.quadraticCurveTo(x1 - arch * 0.25, y0 + arch * 0.25, x1, y0 + arch);
      c.lineTo(x1, y1 - arch);
      c.quadraticCurveTo(x1 - arch * 0.25, y1 - arch * 0.25, x1 - arch, y1);
      c.lineTo(x0 + arch, y1);
      c.quadraticCurveTo(x0 + arch * 0.25, y1 - arch * 0.25, x0, y1 - arch);
      c.lineTo(x0, y0 + arch);
      c.quadraticCurveTo(x0 + arch * 0.25, y0 + arch * 0.25, x0 + arch, y0);
      c.closePath();
    };

    // 1. Double Victorian rose-gold rails flanking the plush velvet channel
    drawStagedPath((c) => traceGothicFrame(c, 10, 26), 4.8, 1.0);
    drawStagedPath((c) => traceGothicFrame(c, 22, 32), 1.9, 0.92);
    drawStagedPath((c) => traceGothicFrame(c, 48, 42), 2.8, 1.0);
    drawStagedPath((c) => traceGothicFrame(c, 58, 46), 1.25, 0.88);

    // 2. Scalloped Victorian lace beading & tiny heart studs inside the velvet channel
    const drawMiniHeart = (c: CanvasRenderingContext2D, cx: number, cy: number, s: number) => {
      c.beginPath();
      c.moveTo(cx, cy + s * 0.9);
      c.bezierCurveTo(cx - s * 1.4, cy - s * 0.1, cx - s * 0.9, cy - s * 1.2, cx, cy - s * 0.35);
      c.bezierCurveTo(cx + s * 0.9, cy - s * 1.2, cx + s * 1.4, cy - s * 0.1, cx, cy + s * 0.9);
      c.closePath();
    };

    for (let x = 152; x <= W - 152; x += 40) {
      const idx = Math.round((x - 152) / 40);
      for (const y of [35, H - 35]) {
        if (Math.abs(x - W / 2) < 92) continue;
        if (idx % 2 === 0) {
          drawSolidFoil((c) => drawMiniHeart(c, x, y, 5.2), 0.92);
        } else {
          drawSolidFoil((c) => {
            c.beginPath();
            c.arc(x, y, 3.0, 0, Math.PI * 2);
          }, 0.78);
        }
      }
    }
    for (let y = 176; y <= H - 176; y += 42) {
      if (Math.abs(y - H / 2) < 96) continue;
      const idx = Math.round((y - 176) / 42);
      for (const x of [35, W - 35]) {
        if (idx % 2 === 0) {
          drawSolidFoil((c) => {
            c.beginPath();
            c.moveTo(x, y - 6.8);
            c.lineTo(x + 4.4, y);
            c.lineTo(x, y + 6.8);
            c.lineTo(x - 4.4, y);
            c.closePath();
          }, 0.9);
        } else {
          drawSolidFoil((c) => {
            c.beginPath();
            c.arc(x, y, 2.8, 0, Math.PI * 2);
          }, 0.74);
        }
      }
    }

    // 3. Four ornate Gothic corner bat-wing & rose filigree clasps
    const drawCornerClasp = (sx: number, sy: number) => {
      fctx.save();
      fctx.translate(sx === 1 ? 0 : W, sy === 1 ? 0 : H);
      fctx.scale(sx, sy);

      // Sweeping gothic curve scroll hugging the corner
      drawStagedPath((c) => {
        c.beginPath();
        c.moveTo(16, 134);
        c.bezierCurveTo(18, 74, 48, 36, 134, 16);
      }, 3.2, 1.0);
      drawStagedPath((c) => {
        c.beginPath();
        c.moveTo(28, 108);
        c.bezierCurveTo(42, 66, 66, 42, 108, 28);
      }, 1.9, 0.9);

      // Stylized scalloped bat-wing flourishes
      drawStagedPath((c) => {
        c.beginPath();
        c.moveTo(52, 52);
        c.quadraticCurveTo(96, 56, 118, 38);
        c.quadraticCurveTo(88, 78, 66, 72);
        c.quadraticCurveTo(78, 88, 38, 118);
        c.quadraticCurveTo(56, 96, 52, 52);
        c.closePath();
      }, 1.7, 0.88);

      // Corner heart jewel bezel
      drawSolidFoil((c) => drawMiniHeart(c, 38, 38, 12.5), 1.0);
      drawStagedPath((c) => {
        c.beginPath();
        c.arc(38, 38, 21, 0, Math.PI * 2);
      }, 1.5, 0.86);

      fctx.restore();
    };
    drawCornerClasp(1, 1);
    drawCornerClasp(-1, 1);
    drawCornerClasp(1, -1);
    drawCornerClasp(-1, -1);

    // 4. Top-Center Heart Crown & Bottom-Center Mirror Finial with Bat Wings
    const drawEdgeCrest = (isTop: boolean) => {
      fctx.save();
      fctx.translate(W / 2, isTop ? 0 : H);
      fctx.scale(1, isTop ? 1 : -1);

      // Outstretched tiny sculpted bat wings flanking the crown heart
      for (const s of [-1, 1] as const) {
        fctx.save();
        fctx.scale(s, 1);
        drawStagedPath((c) => {
          c.beginPath();
          c.moveTo(22, 34);
          c.bezierCurveTo(44, 14, 72, 14, 88, 32);
          c.quadraticCurveTo(68, 32, 60, 44);
          c.quadraticCurveTo(46, 36, 34, 48);
          c.quadraticCurveTo(28, 40, 22, 34);
          c.closePath();
        }, 2.0, 0.96);
        fctx.restore();
      }

      // Crowned central heart
      drawStagedPath((c) => drawMiniHeart(c, 0, 38, 22), 2.5, 1.0);
      drawSolidFoil((c) => drawMiniHeart(c, 0, 38, 12), 0.98);
      if (isTop) {
        // Tiny gothic triad crown atop the heart
        drawSolidFoil((c) => {
          c.beginPath();
          c.moveTo(-14, 18);
          c.lineTo(-9, 8);
          c.lineTo(-3, 15);
          c.lineTo(0, 5);
          c.lineTo(3, 15);
          c.lineTo(9, 8);
          c.lineTo(14, 18);
          c.closePath();
        }, 1.0);
      }
      fctx.restore();
    };
    drawEdgeCrest(true);
    drawEdgeCrest(false);

    // 5. Left & Right Mid-Height Gothic Heart Clasps
    for (const side of [-1, 1] as const) {
      fctx.save();
      fctx.translate(side === -1 ? 0 : W, H / 2);
      fctx.scale(side === -1 ? 1 : -1, 1);

      drawStagedPath((c) => {
        c.beginPath();
        c.moveTo(18, -74);
        c.quadraticCurveTo(44, -44, 24, 0);
        c.quadraticCurveTo(44, 44, 18, 74);
      }, 2.1, 0.95);
      drawStagedPath((c) => {
        c.beginPath();
        c.moveTo(16, 0);
        c.lineTo(38, -22);
        c.lineTo(58, 0);
        c.lineTo(38, 22);
        c.closePath();
      }, 2.2, 1.0);
      drawSolidFoil((c) => drawMiniHeart(c, 38, 0, 7.2), 0.98);
      fctx.restore();
    }

    // Merge G (obsidian-plum velvet matte) with R+B (rose-gold foil + bevel height)
    const gData = ctx.getImageData(0, 0, W, H);
    const fData = fctx.getImageData(0, 0, W, H);
    const out = gData.data;
    const src = fData.data;
    for (let i = 0; i < out.length; i += 4) {
      out[i] = src[i];       // R: rose-gold foil mask
      // out[i + 1] stays G: velvet matte channel
      out[i + 2] = src[i + 2]; // B: embossed micro-bevel height
      out[i + 3] = 255;
    }
    ctx.putImageData(gData, 0, 0);
  }

  cachedVampiricFiligreeCanvas = canvas;
  return canvas;
}
