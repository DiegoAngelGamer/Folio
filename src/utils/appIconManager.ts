import type { ActiveExpedition, ExpeditionBoardState } from './expeditionLogic';

export const BASE_APP_ICON_URL = '/assets/aistudio/Logo_Folio_vectorial__Logo__bdd4404b.png';
const APP_ICON_SIZE = 128;

let cachedBaseImagePromise: Promise<HTMLImageElement | null> | null = null;
let cachedBadgedDataUrl: string | null = null;
let desiredBadgeState = false;
let lastAppliedState: 'base' | 'badged' | null = null;

export function getExpeditionLifecycleKey(
  active: ActiveExpedition | null | undefined
): string | null {
  if (!active) return null;
  return `${active.missionId}:${active.startedAt}:${active.endsAt}`;
}

export function isExpeditionReadyToClaim(
  board: Pick<ExpeditionBoardState, 'activeExpedition'>,
  nowMs: number = Date.now()
): boolean {
  const active = board.activeExpedition;
  return Boolean(active && Number.isFinite(active.endsAt) && nowMs >= active.endsAt);
}

function loadBaseAppIconImage(): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  if (!cachedBaseImagePromise) {
    cachedBaseImagePromise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        cachedBaseImagePromise = null;
        resolve(null);
      };
      img.src = BASE_APP_ICON_URL;
    });
  }
  return cachedBaseImagePromise;
}

function drawFallbackFolioLogo(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  const stroke = Math.max(4, Math.round(size * 0.055));
  // Back yellow card
  const backX = size * 0.25;
  const backY = size * 0.19;
  const cardW = size * 0.39;
  const cardH = size * 0.56;
  ctx.fillStyle = '#FFE600';
  ctx.fillRect(backX, backY, cardW, cardH);
  ctx.lineWidth = stroke;
  ctx.strokeStyle = '#090A0D';
  ctx.strokeRect(backX, backY, cardW, cardH);

  // Front white card
  const frontX = size * 0.36;
  const frontY = size * 0.27;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(frontX, frontY, cardW, cardH);
  ctx.strokeRect(frontX, frontY, cardW, cardH);
}

/**
 * Renders the Folio app icon with a prominent yellow badge circle in the top-right corner
 * to alert the player across browser tabs when an expedition has finished.
 */
export function drawBadgedAppIconToCanvas(
  ctx: CanvasRenderingContext2D,
  baseImage: CanvasImageSource | null,
  size: number = APP_ICON_SIZE
): void {
  ctx.clearRect(0, 0, size, size);
  if (baseImage) {
    ctx.drawImage(baseImage, 0, 0, size, size);
  } else {
    drawFallbackFolioLogo(ctx, size);
  }

  // Prominent yellow circle in the top-right quadrant, sized to stay unmistakable at 16x16 tab scale
  const cx = size * 0.755;
  const cy = size * 0.245;
  const outerRadius = size * 0.22;

  // Clean outer white halo so the badge pops over any card border
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius + size * 0.025, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Crisp dark tactical border
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
  ctx.fillStyle = '#111316';
  ctx.fill();

  // Prominent vibrant yellow circle fill
  const innerRadius = outerRadius - Math.max(2, size * 0.036);
  ctx.beginPath();
  ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2);
  ctx.fillStyle = '#FFE600';
  ctx.fill();

  // Subtle top-left specular highlight for crisp legibility
  ctx.beginPath();
  ctx.arc(cx - innerRadius * 0.26, cy - innerRadius * 0.28, innerRadius * 0.24, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fill();
}

async function getBadgedAppIconDataUrl(): Promise<string> {
  if (cachedBadgedDataUrl) return cachedBadgedDataUrl;
  if (typeof document === 'undefined') return BASE_APP_ICON_URL;

  const baseImg = await loadBaseAppIconImage();
  const canvas = document.createElement('canvas');
  canvas.width = APP_ICON_SIZE;
  canvas.height = APP_ICON_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return BASE_APP_ICON_URL;

  drawBadgedAppIconToCanvas(ctx, baseImg, APP_ICON_SIZE);
  const dataUrl = canvas.toDataURL('image/png');
  // Only cache permanently if the real logo image loaded cleanly
  if (baseImg) {
    cachedBadgedDataUrl = dataUrl;
  }
  return dataUrl;
}

function applyFaviconHref(href: string): void {
  if (typeof document === 'undefined' || !document.head) return;
  const rels = ['icon', 'shortcut icon'] as const;
  for (const rel of rels) {
    let link = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = rel;
      document.head.appendChild(link);
    }
    link.type = 'image/png';
    if (link.getAttribute('href') !== href) {
      link.href = href;
    }
  }
}

export function setDocumentAppIcon(hasBadge: boolean): void {
  if (typeof document === 'undefined') return;
  desiredBadgeState = hasBadge;

  if (!hasBadge) {
    if (lastAppliedState === 'base') return;
    lastAppliedState = 'base';
    applyFaviconHref(BASE_APP_ICON_URL);
    return;
  }

  if (lastAppliedState === 'badged' && cachedBadgedDataUrl) return;
  if (cachedBadgedDataUrl) {
    lastAppliedState = 'badged';
    applyFaviconHref(cachedBadgedDataUrl);
    return;
  }

  void getBadgedAppIconDataUrl().then((url) => {
    if (!desiredBadgeState) return;
    lastAppliedState = 'badged';
    applyFaviconHref(url);
  });
}

export function resetAppIconCacheForTests(): void {
  cachedBaseImagePromise = null;
  cachedBadgedDataUrl = null;
  desiredBadgeState = false;
  lastAppliedState = null;
}
