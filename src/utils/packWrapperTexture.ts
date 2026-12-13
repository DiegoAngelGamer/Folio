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
    () => {
      loadCardImage(
        'https://static.wikia.nocookie.net/balatrogame/images/e/ef/Joker.png',
        onLoaded,
        undefined,
        'hd'
      );
    },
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

function paintPackFrontCanvas(canvas: HTMLCanvasElement, pack: PackSpec) {
  if (pack.id === 'balatro') {
    paintBalatroFront(canvas, pack);
    ensureBalatroJimboSprite(pack);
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
  ctx.strokeStyle = pack.id === 'balatro' ? 'rgba(250,204,21,0.42)' : 'rgba(255,255,255,0.18)';
  ctx.lineWidth = pack.id === 'balatro' ? 3 : 2;
  ctx.strokeRect(52, 136, w - 104, h - 272);

  ctx.fillStyle = pack.id === 'balatro' ? '#FDE047' : 'rgba(255,255,255,0.72)';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillText(pack.id === 'balatro' ? 'BLIND · JIMBO ARCHIVE' : 'REVERSO DE SOBRE', 84, 198);
  ctx.textAlign = 'right';
  ctx.fillText(pack.id === 'balatro' ? 'ANTE 8 · 150' : 'LOTE 2026', w - 84, 198);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 32px "Archivo", sans-serif';
  ctx.fillText(
    pack.id === 'balatro' ? 'Baraja de 150 Comodines Balatro' : 'Distribución física de acabados',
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
  ctx.fillStyle = pack.id === 'balatro' ? 'rgba(250,204,21,0.82)' : 'rgba(255,255,255,0.78)';
  barWidths.forEach((bw, idx) => {
    if (idx % 2 === 0) ctx.fillRect(bx, barY, bw * 2.2, 64);
    bx += bw * 3.1;
  });

  ctx.fillStyle = pack.id === 'balatro' ? '#FEF08A' : 'rgba(255,255,255,0.62)';
  ctx.font = '500 20px "IBM Plex Mono", monospace';
  ctx.fillText(`NIVEL MÍNIMO GARANTIZADO · ${pack.guaranteedMinOrder}/21`, 84, h - 180);
  ctx.restore();

  BACK_CACHE.set(pack.id, canvas);
  return canvas;
}
