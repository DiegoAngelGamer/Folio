import type { PackSpec } from '../types/cards';
import { loadCardImage } from './cardCanvasTexture';

const FRONT_CACHE = new Map<string, HTMLCanvasElement>();
const BACK_CACHE = new Map<string, HTMLCanvasElement>();
const REFRESH_LISTENERS = new Set<() => void>();

let balatroJimboImg: HTMLImageElement | null = null;
let balatroJimboRequested = false;

export function subscribePackTextureRefresh(listener: () => void): () => void {
  REFRESH_LISTENERS.add(listener);
  return () => {
    REFRESH_LISTENERS.delete(listener);
  };
}

function notifyPackTextureRefresh() {
  REFRESH_LISTENERS.forEach((fn) => fn());
}

function ensureBalatroJimboSprite(balatroPack?: PackSpec) {
  if (balatroJimboImg || balatroJimboRequested || typeof window === 'undefined') return;
  balatroJimboRequested = true;
  const onLoaded = (img: HTMLImageElement) => {
    balatroJimboImg = img;
    const cachedFront = FRONT_CACHE.get('balatro');
    if (cachedFront && balatroPack) {
      paintPackFrontCanvas(cachedFront, balatroPack);
      notifyPackTextureRefresh();
    }
  };
  loadCardImage(
    'https://balatrowiki.org/images/Joker.png',
    onLoaded,
    undefined,
    'hd'
  );
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): string {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

function drawDiamondSuit(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.quadraticCurveTo(cx + rx * 0.38, cy - ry * 0.35, cx + rx, cy);
  ctx.quadraticCurveTo(cx + rx * 0.38, cy + ry * 0.35, cx, cy + ry);
  ctx.quadraticCurveTo(cx - rx * 0.38, cy + ry * 0.35, cx - rx, cy);
  ctx.quadraticCurveTo(cx - rx * 0.38, cy - ry * 0.35, cx, cy - ry);
  ctx.closePath();
}

function paintBalatroFront(canvas: HTMLCanvasElement, pack: PackSpec) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.54;

  // Deep crimson-black Balatro casino felt gradient
  const bg = ctx.createRadialGradient(cx, cy - 30, 40, cx, cy, h * 0.72);
  bg.addColorStop(0, '#B91C1C');
  bg.addColorStop(0.36, '#7F1D1D');
  bg.addColorStop(0.72, '#3B0718');
  bg.addColorStop(1, '#14050B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle Balatro diagonal diamond checker felt texture
  ctx.save();
  ctx.globalAlpha = 0.085;
  ctx.fillStyle = '#FFE4E6';
  const step = 48;
  for (let y = 96; y < h - 92; y += step) {
    for (let x = 0; x < w; x += step) {
      if (((x / step + y / step) | 0) % 2 === 0) {
        drawDiamondSuit(ctx, x + step * 0.5, y + step * 0.5, 11, 14);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // Concentric radiant poker starbeams behind Jimbo
  ctx.save();
  ctx.translate(cx, cy - 36);
  for (let i = 0; i < 16; i++) {
    ctx.rotate((Math.PI * 2) / 16);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(250, 204, 21, 0.09)' : 'rgba(56, 189, 248, 0.05)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-26, -340);
    ctx.lineTo(26, -340);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Outer metallic gold + crimson double border below tear seam
  ctx.save();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 260, w - 72, h - 376);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(48, 272, w - 96, h - 400);
  ctx.restore();

  // Corner suit accents
  ctx.save();
  ctx.fillStyle = '#FACC15';
  ctx.font = '700 30px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('♦', 82, 314);
  ctx.fillText('♠', w - 82, 314);
  ctx.fillText('♥', 82, h - 144);
  ctx.fillText('♣', w - 82, h - 144);
  ctx.restore();

  // Central Joker Poker Card Frame showcasing Jimbo's face
  const cardW = 296;
  const cardH = 406;
  const cardX = cx - cardW / 2;
  const cardY = 304;

  ctx.save();
  // Drop shadow & cyan/red VHS split glow
  ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
  ctx.fillRect(cardX - 7, cardY + 6, cardW, cardH);
  ctx.fillStyle = 'rgba(239, 68, 68, 0.42)';
  ctx.fillRect(cardX + 7, cardY - 5, cardW, cardH);

  // Crisp ivory playing card body
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#111316';
  ctx.lineWidth = 5;
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  // Inner dark crimson Joker artwork mat
  const matX = cardX + 22;
  const matY = cardY + 26;
  const matW = cardW - 44;
  const matH = cardH - 52;
  const matGrad = ctx.createLinearGradient(matX, matY, matX + matW, matY + matH);
  matGrad.addColorStop(0, '#1E1B4B');
  matGrad.addColorStop(0.5, '#7F1D1D');
  matGrad.addColorStop(1, '#111827');
  ctx.fillStyle = matGrad;
  ctx.fillRect(matX, matY, matW, matH);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(matX, matY, matW, matH);

  // Draw Jimbo's face crisp (pixel-art nearest neighbor) inside the Joker frame
  if (balatroJimboImg) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(matX + 4, matY + 4, matW - 8, matH - 8);
    ctx.clip();
    const imgRatio = balatroJimboImg.width / Math.max(1, balatroJimboImg.height);
    const drawH = matH * 0.98;
    const drawW = drawH * imgRatio;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      balatroJimboImg,
      cx - drawW / 2,
      matY + (matH - drawH) / 2,
      drawW,
      drawH
    );
    ctx.restore();
  } else {
    // Immediate stylized fallback silhouette while sprite loads asynchronously
    ctx.fillStyle = '#FACC15';
    ctx.font = '700 84px "Archivo", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('J', cx, matY + matH * 0.58);
  }

  // Vertical JOKER edge stamps on the ivory card border
  ctx.fillStyle = '#DC2626';
  ctx.font = '700 18px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('JOKER', cardX + 10, cardY + 20);
  ctx.textAlign = 'right';
  ctx.fillText('+4 MULT', cardX + cardW - 10, cardY + cardH - 8);
  ctx.restore();

  // Top & Bottom serrated crimp foil bands
  const drawCrimpBand = (yStart: number, bandH: number) => {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(0, yStart, w, bandH);
    for (let x = 0; x < w; x += 10) {
      ctx.fillStyle = 'rgba(250,204,21,0.18)';
      ctx.fillRect(x, yStart, 4, bandH);
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(x + 4, yStart, 3, bandH);
    }
    ctx.restore();
  };
  drawCrimpBand(0, 96);
  drawCrimpBand(h - 92, 92);

  // Tear perforation zone (y = 230px -> matches UV y = 0.80)
  ctx.save();
  ctx.fillStyle = 'rgba(10,5,10,0.38)';
  ctx.fillRect(0, 96, w, 134);

  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.moveTo(0, 222);
  ctx.lineTo(22, 230);
  ctx.lineTo(0, 238);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, 222);
  ctx.lineTo(w - 22, 230);
  ctx.lineTo(w, 238);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(250,204,21,0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.moveTo(28, 230);
  ctx.lineTo(w - 28, 230);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#FEF08A';
  ctx.font = '600 21px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('«  RASGAR SOBRE DE JIMBO  »', cx, 174);
  ctx.restore();

  // Pack Typography below Joker card frame
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FDE047';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillText('FOLIO · EDICIÓN BALATRO · 150 JOKERS', cx, 766);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 56px "Archivo", sans-serif';
  ctx.fillText(pack.name, cx, 834);

  ctx.fillStyle = '#FCA5A5';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${pack.cardCount} comodines sellados · Ante 8`, cx, 882);

  ctx.fillStyle = '#FACC15';
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.fillText('GARANTÍA RARA+ · RAREZAS HOLO / NEGATIVE', cx, h - 142);
  ctx.restore();
}

function paintMatematicasFront(canvas: HTMLCanvasElement, pack: PackSpec) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.52;

  // Deep Prussian mathematical slate radial gradient
  const bg = ctx.createRadialGradient(cx, cy - 30, 36, cx, cy, h * 0.74);
  bg.addColorStop(0, '#163D61');
  bg.addColorStop(0.4, '#0F2942');
  bg.addColorStop(0.75, '#091A2C');
  bg.addColorStop(1, '#040B14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Blueprint drafting graph grid + coordinate axes
  ctx.save();
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 48; x < w; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 96);
    ctx.lineTo(x, h - 92);
    ctx.stroke();
  }
  for (let y = 120; y < h - 92; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.24)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, 250);
  ctx.lineTo(cx, h - 140);
  ctx.moveTo(56, cy - 42);
  ctx.lineTo(w - 56, cy - 42);
  ctx.stroke();
  ctx.restore();

  // Concentric astrolabe compass circles & golden ratio polygon
  ctx.save();
  const compassY = cy - 42;
  [184, 146, 108].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, compassY, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx === 1 ? 'rgba(245, 158, 11, 0.48)' : 'rgba(147, 197, 253, 0.28)';
    ctx.lineWidth = idx === 0 ? 2.4 : 1.5;
    if (idx === 1) ctx.setLineDash([8, 8]);
    else ctx.setLineDash([]);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Octagonal drafting diamond inside astrolabe
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const px = cx + Math.cos(a) * 146;
    const py = compassY + Math.sin(a) * 146;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.25)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Outer brass double frame below tear seam
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(36, 260, w - 72, h - 376);
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(48, 272, w - 96, h - 400);

  // Orbiting vector math glyphs rendered cleanly with canvas paths (no raster fonts!)
  // 1) Central golden Sigma + Integral emblem inside circle
  ctx.fillStyle = 'rgba(11, 28, 46, 0.88)';
  ctx.beginPath();
  ctx.arc(cx, compassY, 82, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Central pure vector Epsilon (ε) emblem
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#FEF3C7';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(cx + 34, compassY - 38);
  ctx.bezierCurveTo(cx + 22, compassY - 54, cx - 14, compassY - 56, cx - 32, compassY - 38);
  ctx.bezierCurveTo(cx - 50, compassY - 20, cx - 42, compassY - 2, cx - 18, compassY);
  ctx.bezierCurveTo(cx - 44, compassY + 4, cx - 52, compassY + 30, cx - 30, compassY + 44);
  ctx.bezierCurveTo(cx - 10, compassY + 56, cx + 26, compassY + 52, cx + 38, compassY + 34);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 22, compassY);
  ctx.lineTo(cx + 22, compassY);
  ctx.stroke();

  // Corner brass glyphs (∂, ∀, ∫, π) in vector ink
  ctx.font = '700 32px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FCD34D';
  ctx.fillText('∀', 86, 316);
  ctx.fillText('∂', w - 86, 316);
  ctx.fillText('∫', 86, h - 146);
  ctx.fillText('ℵ₀', w - 90, h - 146);
  ctx.restore();

  // Top & Bottom serrated crimp foil bands
  for (const [yStart, bandH] of [
    [0, 96],
    [h - 92, 92],
  ] as const) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, yStart, w, bandH);
    for (let x = 0; x < w; x += 10) {
      ctx.fillStyle = 'rgba(245,158,11,0.16)';
      ctx.fillRect(x, yStart, 4, bandH);
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(x + 4, yStart, 3, bandH);
    }
    ctx.restore();
  }

  // Tear perforation zone (y = 230px -> UV y = 0.80)
  ctx.save();
  ctx.fillStyle = 'rgba(6, 16, 27, 0.42)';
  ctx.fillRect(0, 96, w, 134);

  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.moveTo(0, 222);
  ctx.lineTo(22, 230);
  ctx.lineTo(0, 238);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, 222);
  ctx.lineTo(w - 22, 230);
  ctx.lineTo(w, 238);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(245,158,11,0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.moveTo(28, 230);
  ctx.lineTo(w - 28, 230);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#FEF3C7';
  ctx.font = '600 21px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('«  RASGAR SOBRE MATEMÁTICO  »', cx, 174);
  ctx.restore();

  // Pack Typography
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#93C5FD';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillText('FOLIO · COLECCIÓN BASE · MATEMÁTICAS', cx, cy + 168);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 50px "Archivo", sans-serif';
  ctx.fillText(pack.name, cx, cy + 232);

  ctx.fillStyle = '#FDE68A';
  ctx.font = '600 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${pack.cardCount} cartas · Símbolos Vectoriales y Maestros`, cx, cy + 280);

  ctx.fillStyle = '#F59E0B';
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.fillText('GARANTÍA RARA+ · PANTEÓN UNIVERSAL EN LENTICULAR', cx, h - 142);
  ctx.restore();
}

function paintVtubersFront(canvas: HTMLCanvasElement, pack: PackSpec) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.52;

  // Deep cyber-idol violet/indigo radial backdrop
  const bg = ctx.createRadialGradient(cx, cy - 42, 32, cx, cy, h * 0.74);
  bg.addColorStop(0, '#581C87');
  bg.addColorStop(0.36, '#3B0764');
  bg.addColorStop(0.72, '#170B33');
  bg.addColorStop(1, '#090612');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Diagonal stage spotlight beams (magenta & cyan)
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const beamA = ctx.createLinearGradient(0, 180, cx + 180, cy + 200);
  beamA.addColorStop(0, 'rgba(236, 72, 153, 0.24)');
  beamA.addColorStop(1, 'rgba(236, 72, 153, 0)');
  ctx.fillStyle = beamA;
  ctx.beginPath();
  ctx.moveTo(0, 220);
  ctx.lineTo(140, 220);
  ctx.lineTo(w, h - 100);
  ctx.lineTo(cx - 120, h - 100);
  ctx.closePath();
  ctx.fill();

  const beamB = ctx.createLinearGradient(w, 180, cx - 180, cy + 200);
  beamB.addColorStop(0, 'rgba(34, 211, 238, 0.22)');
  beamB.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = beamB;
  ctx.beginPath();
  ctx.moveTo(w, 220);
  ctx.lineTo(w - 140, 220);
  ctx.lineTo(cx + 120, h - 100);
  ctx.lineTo(0, h - 100);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Subtle synthwave perspective grid on lower backdrop
  ctx.save();
  ctx.strokeStyle = 'rgba(236, 72, 153, 0.14)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 8; i++) {
    const gy = cy + 88 + i * i * 7.2;
    if (gy > h - 96) break;
    ctx.beginPath();
    ctx.moveTo(36, gy);
    ctx.lineTo(w - 36, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Outer dual neon border (magenta + cyan inner)
  ctx.save();
  ctx.strokeStyle = '#EC4899';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(36, 260, w - 72, h - 376);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(48, 272, w - 96, h - 400);
  ctx.restore();

  // Concentric broadcast rings & central microphone/idol emblem
  const emblemY = cy - 52;
  ctx.save();
  [184, 144, 108].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, emblemY, r, 0, Math.PI * 2);
    ctx.strokeStyle =
      idx === 0
        ? 'rgba(56, 189, 248, 0.42)'
        : idx === 1
        ? 'rgba(236, 72, 153, 0.56)'
        : 'rgba(244, 244, 245, 0.28)';
    ctx.lineWidth = idx === 1 ? 2.4 : 1.5;
    ctx.setLineDash(idx === 1 ? [10, 8] : []);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Audio equalizer arcs flanking the emblem
  for (let side of [-1, 1]) {
    const heights = [26, 48, 72, 42, 22];
    heights.forEach((bh, idx) => {
      const bx = cx + side * (116 + idx * 18);
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(56, 189, 248, 0.72)' : 'rgba(236, 72, 153, 0.72)';
      ctx.fillRect(bx - 4, emblemY - bh / 2, 8, bh);
    });
  }

  // Central neon medallion
  ctx.fillStyle = 'rgba(15, 7, 30, 0.9)';
  ctx.beginPath();
  ctx.arc(cx, emblemY, 82, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Stylized vector microphone glyph inside medallion
  ctx.fillStyle = '#FDF2F8';
  ctx.strokeStyle = '#EC4899';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(cx - 22, emblemY - 46, 44, 62, 22);
  ctx.fill();
  ctx.stroke();

  // Mic stand arc & base
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, emblemY - 4, 36, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, emblemY + 32);
  ctx.lineTo(cx, emblemY + 50);
  ctx.moveTo(cx - 22, emblemY + 50);
  ctx.lineTo(cx + 22, emblemY + 50);
  ctx.stroke();

  // Decorative four-point idol sparkles
  const stars = [
    [cx - 178, emblemY - 118, 22, 6, '#38BDF8'],
    [cx + 186, emblemY - 98, 26, 7, '#EC4899'],
    [cx - 144, emblemY + 124, 16, 4, '#FDE047'],
    [cx + 158, emblemY + 114, 18, 5, '#67E8F9'],
  ] as const;
  for (const [sx, sy, outR, inR, color] of stars) {
    ctx.fillStyle = color;
    drawFourPointStar(ctx, sx, sy, outR, inR);
    ctx.fill();
  }

  // LIVE pill badge above typography
  ctx.fillStyle = '#E11D48';
  ctx.beginPath();
  ctx.roundRect(cx - 56, cy + 92, 112, 30, 15);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 16px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('● ON AIR', cx, cy + 113);
  ctx.restore();

  // Top & Bottom serrated crimp foil bands
  for (const [yStart, bandH] of [
    [0, 96],
    [h - 92, 92],
  ] as const) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, yStart, w, bandH);
    for (let x = 0; x < w; x += 10) {
      ctx.fillStyle = x % 20 === 0 ? 'rgba(236,72,153,0.22)' : 'rgba(56,189,248,0.18)';
      ctx.fillRect(x, yStart, 4, bandH);
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(x + 4, yStart, 3, bandH);
    }
    ctx.restore();
  }

  // Tear perforation zone (y = 230px -> UV y = 0.80)
  ctx.save();
  ctx.fillStyle = 'rgba(12, 6, 28, 0.48)';
  ctx.fillRect(0, 96, w, 134);

  ctx.fillStyle = '#EC4899';
  ctx.beginPath();
  ctx.moveTo(0, 222);
  ctx.lineTo(22, 230);
  ctx.lineTo(0, 238);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, 222);
  ctx.lineTo(w - 22, 230);
  ctx.lineTo(w, 238);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(56,189,248,0.88)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.moveTo(28, 230);
  ctx.lineTo(w - 28, 230);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#E0F2FE';
  ctx.font = '600 21px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('«  RASGAR SOBRE VTUBERS  »', cx, 174);
  ctx.restore();

  // Pack Typography
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#67E8F9';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillText('FOLIO · COLECCIÓN BASE · VTUBERS', cx, cy + 168);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 54px "Archivo", sans-serif';
  ctx.fillText(pack.name, cx, cy + 234);

  ctx.fillStyle = '#FBCFE8';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${pack.cardCount} cartas · Neuroverso, Iconos & Hololive`, cx, cy + 282);

  ctx.fillStyle = '#EC4899';
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.fillText('EXCLUSIVO · 22 TALENTOS EN EDICIÓN RARA+', cx, h - 142);
  ctx.restore();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function paintNavidenoFront(canvas: HTMLCanvasElement, pack: PackSpec) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.5;
  const isPokeBalatro = pack.id === 'navideno-poke-balatro';

  // Deep alpine evergreen (standard event) vs Crimson-Ruby Velvet & Sapphire (PKM & Balatro event)
  const bg = ctx.createRadialGradient(cx, cy - 20, 44, cx, cy, h * 0.76);
  if (isPokeBalatro) {
    bg.addColorStop(0, '#991B1B');
    bg.addColorStop(0.38, '#5E0D1B');
    bg.addColorStop(0.72, '#1E1B4B');
    bg.addColorStop(1, '#070913');
  } else {
    bg.addColorStop(0, '#0F5132');
    bg.addColorStop(0.38, '#0B3B2E');
    bg.addColorStop(0.72, '#0A1E2F');
    bg.addColorStop(1, '#040B13');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Architectural diagonal frost guilloche rays
  ctx.save();
  ctx.translate(cx, cy - 44);
  for (let i = 0; i < 16; i++) {
    ctx.rotate((Math.PI * 2) / 16);
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(250, 204, 21, 0.08)' : 'rgba(125, 211, 252, 0.065)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-22, -350);
    ctx.lineTo(22, -350);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Scattered snowfall dust specks inside wrapper foil
  ctx.save();
  for (let i = 0; i < 84; i++) {
    const sx = ((i * 197 + 41) % (w - 40)) + 20;
    const sy = ((i * 263 + 118) % (h - 240)) + 110;
    const sr = i % 5 === 0 ? 3.2 : i % 3 === 0 ? 2.1 : 1.3;
    ctx.fillStyle =
      i % 6 === 0
        ? 'rgba(253, 230, 138, 0.65)'
        : 'rgba(224, 242, 254, 0.55)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Outer champagne-gold & frosted-ice double frame below tear seam
  ctx.save();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(36, 260, w - 72, h - 376);
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.52)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(48, 272, w - 96, h - 400);

  // Ruby crimson festive corner fillets
  ctx.fillStyle = 'rgba(190, 18, 60, 0.85)';
  ctx.fillRect(36, 260, 28, 6);
  ctx.fillRect(36, 260, 6, 28);
  ctx.fillRect(w - 64, 260, 28, 6);
  ctx.fillRect(w - 42, 260, 6, 28);
  ctx.fillRect(36, h - 122, 28, 6);
  ctx.fillRect(36, h - 144, 6, 28);
  ctx.fillRect(w - 64, h - 122, 28, 6);
  ctx.fillRect(w - 42, h - 144, 6, 28);
  ctx.restore();

  // Central Geometric Endfield Snowflake & Star of Bethlehem Crest
  const crestY = cy - 44;
  ctx.save();
  // Soft emerald-gold halo behind crest
  const halo = ctx.createRadialGradient(cx, crestY, 16, cx, crestY, 210);
  halo.addColorStop(0, 'rgba(253, 224, 71, 0.28)');
  halo.addColorStop(0.55, 'rgba(125, 211, 252, 0.14)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, crestY, 210, 0, Math.PI * 2);
  ctx.fill();

  // Chamfered architectural diamond ring
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, crestY - 168);
  ctx.lineTo(cx + 148, crestY);
  ctx.lineTo(cx, crestY + 168);
  ctx.lineTo(cx - 148, crestY);
  ctx.closePath();
  ctx.stroke();

  // Hexagonal snowflake geometry arms
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let a = 0; a < 6; a++) {
    const ang = (a * Math.PI) / 3;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    ctx.beginPath();
    ctx.moveTo(cx + dx * 28, crestY + dy * 28);
    ctx.lineTo(cx + dx * 124, crestY + dy * 124);
    ctx.stroke();

    // Crystalline V-branches
    const px = -dy;
    const py = dx;
    const bx = cx + dx * 82;
    const by = crestY + dy * 82;
    ctx.beginPath();
    ctx.moveTo(bx + px * 24 - dx * 14, by + py * 24 - dy * 14);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx - px * 24 - dx * 14, by - py * 24 - dy * 14);
    ctx.stroke();
  }

  // Ruby & Gold central star medallion
  ctx.fillStyle = '#881337';
  ctx.beginPath();
  ctx.arc(cx, crestY, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#FEF08A';
  drawFourPointStar(ctx, cx, crestY, 44, 12);
  ctx.fill();
  ctx.save();
  ctx.translate(cx, crestY);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#FACC15';
  drawFourPointStar(ctx, 0, 0, 30, 8);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // Top & Bottom serrated crimp foil bands with crimson-gold sheen
  for (const [yStart, bandH] of [
    [0, 96],
    [h - 92, 92],
  ] as const) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.fillRect(0, yStart, w, bandH);
    for (let x = 0; x < w; x += 10) {
      ctx.fillStyle = x % 20 === 0 ? 'rgba(250,204,21,0.22)' : 'rgba(125,211,252,0.16)';
      ctx.fillRect(x, yStart, 4, bandH);
      ctx.fillStyle = 'rgba(0,0,0,0.36)';
      ctx.fillRect(x + 4, yStart, 3, bandH);
    }
    ctx.restore();
  }

  // Tear perforation zone (y = 230px)
  ctx.save();
  ctx.fillStyle = 'rgba(5, 22, 18, 0.48)';
  ctx.fillRect(0, 96, w, 134);

  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.moveTo(0, 222);
  ctx.lineTo(22, 230);
  ctx.lineTo(0, 238);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, 222);
  ctx.lineTo(w - 22, 230);
  ctx.lineTo(w, 238);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.moveTo(28, 230);
  ctx.lineTo(w - 28, 230);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#FEF9C3';
  ctx.font = '600 21px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    isPokeBalatro ? '«  RASGAR · PKM & BALATRO  »' : '«  RASGAR SOBRE NAVIDEÑO  »',
    cx,
    174
  );
  ctx.restore();

  // Pack Typography
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = isPokeBalatro ? '#FDE047' : '#7DD3FC';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillText(
    isPokeBalatro ? 'EVENTO ESPECIAL · PKM & BALATRO' : 'EVENTO ESPECIAL · 18 DIC – 6 ENE',
    cx,
    cy + 178
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = isPokeBalatro ? '700 42px "Archivo", sans-serif' : '700 54px "Archivo", sans-serif';
  ctx.fillText(pack.name, cx, cy + 242);

  ctx.fillStyle = '#FDE68A';
  ctx.font = '600 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    isPokeBalatro
      ? `${pack.cardCount} cartas · Pokémon & Jokers Invierno`
      : `${pack.cardCount} cartas · Ediciones de Invierno`,
    cx,
    cy + 290
  );

  ctx.fillStyle = '#FDE047';
  ctx.font = '600 16px "IBM Plex Mono", monospace';
  ctx.fillText('MADERA · BAJO CERO · NEVADA · NAVIDEÑA', cx, h - 142);
  ctx.restore();
}

function paintPackFrontCanvas(canvas: HTMLCanvasElement, pack: PackSpec) {
  if (pack.id === 'balatro') {
    paintBalatroFront(canvas, pack);
    ensureBalatroJimboSprite(pack);
    return;
  }
  if (pack.id === 'matematicas') {
    paintMatematicasFront(canvas, pack);
    return;
  }
  if (pack.id === 'vtubers') {
    paintVtubersFront(canvas, pack);
    return;
  }
  if (pack.id === 'navideno' || pack.id === 'navideno-poke-balatro') {
    paintNavidenoFront(canvas, pack);
    return;
  }

  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  const baseRgb = hexToRgb(pack.foilColor);
  const darkRgb: [number, number, number] = [10, 11, 14];
  const silverHex =
    pack.id === 'aegis'
      ? '#FDE68A'
      : pack.id === 'ddlc'
      ? '#FFE4E6'
      : pack.id === 'ace-attorney'
      ? '#DBEAFE'
      : pack.id === 'hsr'
      ? '#E0E7FF'
      : pack.id === 'ado'
      ? '#93C5FD'
      : pack.id === 'umamusume'
      ? '#BBF7D0'
      : pack.id === 'warframe'
      ? '#CCFBF1'
      : pack.id === 'fate-ubw'
      ? '#FEF3C7'
      : pack.id === 'jigokuraku'
      ? '#D1FAE5'
      : pack.id === 'pokemon'
      ? '#FEF08A'
      : pack.id === 'collector'
      ? '#BAE6FD'
      : '#E4E4E7';
  const accentLine =
    pack.id === 'aegis'
      ? '#F59E0B'
      : pack.id === 'ddlc'
      ? '#FB7185'
      : pack.id === 'ace-attorney'
      ? '#FACC15'
      : pack.id === 'hsr'
      ? '#F59E0B'
      : pack.id === 'ado'
      ? '#3B82F6'
      : pack.id === 'umamusume'
      ? '#FBBF24'
      : pack.id === 'warframe'
      ? '#FACC15'
      : pack.id === 'fate-ubw'
      ? '#F59E0B'
      : pack.id === 'jigokuraku'
      ? '#F97316'
      : pack.id === 'pokemon'
      ? '#FACC15'
      : pack.id === 'collector'
      ? '#38BDF8'
      : '#A1A1AA';

  // Rich metallic foil linear base gradient
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, mixRgb(baseRgb, darkRgb, 0.25));
  bg.addColorStop(0.32, mixRgb(baseRgb, [255, 255, 255], 0.08));
  bg.addColorStop(0.62, mixRgb(baseRgb, darkRgb, 0.14));
  bg.addColorStop(1, mixRgb(baseRgb, darkRgb, 0.42));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical brushed-foil lines
  ctx.save();
  ctx.globalAlpha = 0.06;
  for (let x = 0; x < w; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? '#FFFFFF' : '#000000';
    ctx.fillRect(x, 0, 1.5, h);
  }
  ctx.restore();

  // Architectural geometric guilloche grid in center
  ctx.save();
  ctx.strokeStyle = silverHex;
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 1.5;
  const cx = w / 2;
  const cy = h * 0.56;
  for (let r = 80; r <= 270; r += 38) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.28);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r * 1.28);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();

  // Inner metallic bezel frame (below tear seam y = 230)
  ctx.save();
  ctx.strokeStyle = accentLine;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 268, w - 84, h - 384);
  ctx.globalAlpha = 0.22;
  ctx.strokeRect(54, 280, w - 108, h - 408);
  ctx.restore();

  // Center foil emblem crest
  ctx.save();
  ctx.strokeStyle = silverHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 138);
  ctx.lineTo(cx + 96, cy - 28);
  ctx.lineTo(cx, cy + 82);
  ctx.lineTo(cx - 96, cy - 28);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = accentLine;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(cx, cy - 28, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Top & Bottom serrated crimp foil bands
  const drawCrimpBand = (yStart: number, bandH: number) => {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(0, yStart, w, bandH);
    for (let x = 0; x < w; x += 10) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x, yStart, 4, bandH);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(x + 4, yStart, 3, bandH);
    }
    ctx.restore();
  };
  drawCrimpBand(0, 96);
  drawCrimpBand(h - 92, 92);

  // Tear perforation zone (y = 230px -> matches UV y = 0.80)
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 96, w, 134);

  // Micro perforation notches on left & right edges
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(0, 222);
  ctx.lineTo(22, 230);
  ctx.lineTo(0, 238);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, 222);
  ctx.lineTo(w - 22, 230);
  ctx.lineTo(w, 238);
  ctx.closePath();
  ctx.fill();

  // Dashed cut line
  ctx.strokeStyle = 'rgba(255,255,255,0.68)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.moveTo(28, 230);
  ctx.lineTo(w - 28, 230);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '600 21px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('«  RASGAR POR LA LÍNEA SUPERIOR  »', cx, 174);
  ctx.restore();

  // Pack Typography
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillText(
    pack.id === 'ddlc'
      ? 'FOLIO · SERIE DDLC'
      : pack.id === 'ace-attorney'
      ? 'FOLIO · SERIE ACE ATTORNEY'
      : pack.id === 'hsr'
      ? 'FOLIO · HONKAI: STAR RAIL'
      : pack.id === 'ado'
      ? 'FOLIO · SERIE ADO'
      : pack.id === 'umamusume'
      ? 'FOLIO · SERIE UMAMUSUME'
      : pack.id === 'warframe'
      ? 'FOLIO · SERIE WARFRAME'
      : pack.id === 'fate-ubw'
      ? 'FOLIO · FATE: UBW'
      : pack.id === 'jigokuraku'
      ? 'FOLIO · JIGOKURAKU'
      : pack.id === 'pokemon'
      ? 'FOLIO · SERIE POKÉMON'
      : 'FOLIO · ARCHIVO SERIE 01',
    cx,
    cy + 148
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 54px "Archivo", sans-serif';
  ctx.fillText(pack.name, cx, cy + 216);

  ctx.fillStyle = silverHex;
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${pack.cardCount} cartas selladas`, cx, cy + 266);

  // Bottom foil spec strip
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillText(
    pack.guaranteedMinOrder >= 13
      ? 'GARANTÍA ULTRA RARA+'
      : pack.guaranteedMinOrder >= 9
      ? 'GARANTÍA RARA (REVERSE HOLO+)'
      : '21 ACABADOS DE COLECCIÓN',
    cx,
    h - 142
  );
  ctx.restore();
}

/**
 * Generates a crisp 768x1152 procedural foil artwork canvas for the 3D booster pack front.
 * UV coordinate y=0.80 from bottom corresponds to y=230px from top (tear perforation line).
 */
export function renderPackFrontCanvas(pack: PackSpec): HTMLCanvasElement {
  const cached = FRONT_CACHE.get(pack.id);
  if (cached) {
    if (pack.id === 'balatro') ensureBalatroJimboSprite(pack);
    return cached;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1152;
  paintPackFrontCanvas(canvas, pack);
  FRONT_CACHE.set(pack.id, canvas);
  return canvas;
}

/**
 * Generates crisp metallic back wrapper artwork with spine fin seam and rarity ledger.
 */
export function renderPackBackCanvas(pack: PackSpec): HTMLCanvasElement {
  const cached = BACK_CACHE.get(pack.id);
  if (cached) return cached;

  const w = 768;
  const h = 1152;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const baseRgb = hexToRgb(pack.foilColor);
  const darkRgb: [number, number, number] = [14, 15, 19];

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, mixRgb(baseRgb, darkRgb, 0.58));
  bg.addColorStop(0.5, mixRgb(baseRgb, darkRgb, 0.78));
  bg.addColorStop(1, mixRgb(baseRgb, darkRgb, 0.55));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Top & Bottom crimp bands
  for (const yStart of [0, h - 92]) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(0, yStart, w, 92);
    for (let x = 0; x < w; x += 10) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x, yStart, 4, 92);
    }
  }

  // Central vertical heat-seal spine fin shadow
  const spineGrad = ctx.createLinearGradient(w / 2 - 46, 0, w / 2 + 46, 0);
  spineGrad.addColorStop(0, 'rgba(0,0,0,0)');
  spineGrad.addColorStop(0.45, 'rgba(0,0,0,0.55)');
  spineGrad.addColorStop(0.5, 'rgba(255,255,255,0.16)');
  spineGrad.addColorStop(0.55, 'rgba(0,0,0,0.55)');
  spineGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spineGrad;
  ctx.fillRect(w / 2 - 46, 92, 92, h - 184);

  ctx.save();
  const isNavPack = pack.id === 'navideno' || pack.id === 'navideno-poke-balatro';
  ctx.strokeStyle =
    pack.id === 'balatro'
      ? 'rgba(250,204,21,0.42)'
      : pack.id === 'matematicas'
      ? 'rgba(245,158,11,0.42)'
      : pack.id === 'vtubers'
      ? 'rgba(236,72,153,0.48)'
      : isNavPack
      ? 'rgba(250,204,21,0.48)'
      : 'rgba(255,255,255,0.18)';
  ctx.lineWidth =
    pack.id === 'balatro' || pack.id === 'matematicas' || pack.id === 'vtubers' || isNavPack ? 3 : 2;
  ctx.strokeRect(52, 136, w - 104, h - 272);

  ctx.fillStyle =
    pack.id === 'balatro'
      ? '#FDE047'
      : pack.id === 'matematicas'
      ? '#FCD34D'
      : pack.id === 'vtubers'
      ? '#67E8F9'
      : isNavPack
      ? '#FDE68A'
      : 'rgba(255,255,255,0.72)';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillText(
    pack.id === 'balatro'
      ? 'BLIND · JIMBO ARCHIVE'
      : pack.id === 'matematicas'
      ? 'ARCHIVO · Q.E.D. 60'
      : pack.id === 'vtubers'
      ? 'ON AIR · ARCHIVO VTB 21'
      : isNavPack
      ? 'EVENTO · 18 DIC – 6 ENE'
      : 'REVERSO DE SOBRE',
    84,
    198
  );
  ctx.textAlign = 'right';
  ctx.fillText(
    pack.id === 'balatro'
      ? 'ANTE 8 · 150'
      : pack.id === 'matematicas'
      ? 'ANÁLISIS · 2026'
      : pack.id === 'vtubers'
      ? 'LIVE · 2026'
      : pack.id === 'jigokuraku'
      ? 'KOTAKU · 21'
      : pack.id === 'navideno-poke-balatro'
      ? 'PKM & BALATRO'
      : pack.id === 'navideno'
      ? 'EDICIÓN INVIERNO'
      : 'LOTE 2026',
    w - 84,
    198
  );

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 32px "Archivo", sans-serif';
  ctx.fillText(
    pack.id === 'balatro'
      ? 'Baraja de 150 Comodines Balatro'
      : pack.id === 'matematicas'
      ? 'Archivo Base Vectorial y Maestros'
      : pack.id === 'vtubers'
      ? 'Archivo Exclusivo VTubers (22)'
      : pack.id === 'navideno-poke-balatro'
      ? 'Edición Navideña · PKM & Balatro'
      : pack.id === 'navideno'
      ? 'Edición Navideña · Archivo Sin PKM/Jokers'
      : 'Distribución física de acabados',
    84,
    300
  );

  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = '400 24px "Plus Jakarta Sans", sans-serif';
  const lines =
    pack.id === 'balatro'
      ? [
          'Contenido sellado con 5 comodines',
          'oficiales de Balatro de LocalThunk.',
          'Incluye ediciones Foil, Holo,',
          'Polychrome y rarísimos Negative.',
          'No apto para expediciones del estudio.',
        ]
      : pack.id === 'matematicas'
      ? [
          '5 cartas exclusivas de la serie Matemáticas:',
          '38 símbolos base vectorizados sin pérdida',
          'de resolución al hacer zoom (ε, ∀, ∃, ∂, ∞)',
          'y 22 figuras clave de Álgebra, Cálculo, EDO,',
          'Topología y el Panteón Universal lenticular.',
        ]
      : pack.id === 'vtubers'
      ? [
          '5 cartas 100% exclusivas del Sobre VTubers',
          '(también disponibles en el Sobre Navideño).',
          'Incluye Neuroverso, Ironmouse, Kizuna AI,',
          'Chibidoki, Mina Aoyama, Hololive JP',
          'y Hololive Myth con arte de Safebooru.',
        ]
      : pack.id === 'navideno-poke-balatro'
      ? [
          '5 cartas exclusivas de Pokémon TCG y',
          'los 150 Comodines de Balatro en ediciones:',
          'Tallado en madera, Bajo cero, Nevada,',
          'Cracked Ice, Fuegos artificiales y Navideña.',
          'Exclusivo del Evento de Invierno.',
        ]
      : pack.id === 'navideno'
      ? [
          '5 cartas de todas las series del catálogo',
          '(excluyendo Pokémon y Balatro).',
          'Acabados exclusivos del evento:',
          'Tallado en madera, Bajo cero, Nevada,',
          'Cracked Ice, Fuegos y Navideña.',
        ]
      : [
          'Contenido sellado de 5 cartas numeradas',
          'sobre cartulina laminada de alta densidad.',
          'Incluye acabados táctiles, holográficos,',
          'ultravioletas, termocrómicos, troquelados,',
          'Ghost Rare 3D y óptica lenticular.',
        ];
  lines.forEach((line, i) => {
    ctx.fillText(line, 84, 366 + i * 40);
  });

  // Architectural calibration barcode
  const barY = h - 290;
  let bx = 84;
  const barWidths = [6, 2, 10, 4, 3, 12, 2, 6, 8, 3, 4, 10, 2, 6, 4, 8, 3, 12, 2, 6, 4, 8];
  ctx.fillStyle =
    pack.id === 'balatro' || isNavPack
      ? 'rgba(250,204,21,0.82)'
      : 'rgba(255,255,255,0.78)';
  barWidths.forEach((bw, idx) => {
    if (idx % 2 === 0) ctx.fillRect(bx, barY, bw * 2.2, 64);
    bx += bw * 3.1;
  });

  ctx.fillStyle =
    pack.id === 'balatro'
      ? '#FEF08A'
      : isNavPack
      ? '#7DD3FC'
      : 'rgba(255,255,255,0.62)';
  ctx.font = '500 20px "IBM Plex Mono", monospace';
  ctx.fillText(
    isNavPack
      ? 'EVENTO NAVIDEÑO · MADERA / FUEGOS+'
      : `NIVEL MÍNIMO GARANTIZADO · ${pack.guaranteedMinOrder}/21`,
    84,
    h - 180
  );
  ctx.restore();

  BACK_CACHE.set(pack.id, canvas);
  return canvas;
}
