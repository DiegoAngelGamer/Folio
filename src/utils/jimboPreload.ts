import { JIMBO_FALLBACK_SPRITE_URL, JIMBO_SPRITE_URL } from './jimboLogic';
import { soundEngine } from './soundEngine';

const preloadedImageUrls = new Set<string>();
let fontsPreloadRequested = false;

function preloadImageWithDecode(url: string) {
  if (!url || typeof Image === 'undefined' || preloadedImageUrls.has(url)) return;
  preloadedImageUrls.add(url);
  try {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        void img.decode().catch(() => {});
      }
    };
    img.onerror = () => {
      preloadedImageUrls.delete(url);
    };
    img.src = url;
  } catch {
    // Ignore image preload errors in non-browser contexts
  }
}

export function preloadJimboGraphics() {
  if (typeof window === 'undefined') return;
  preloadImageWithDecode(JIMBO_SPRITE_URL);
  preloadImageWithDecode(JIMBO_FALLBACK_SPRITE_URL);

  if (!fontsPreloadRequested && typeof document !== 'undefined' && 'fonts' in document && document.fonts) {
    fontsPreloadRequested = true;
    try {
      void document.fonts.load('400 1em "BalatroPixel"');
      void document.fonts.load('700 1em "BalatroPixel"');
    } catch {
      // Ignore font preload errors
    }
  }
}

export function preloadJimboAssets() {
  soundEngine.preloadJimboSounds();
  preloadJimboGraphics();
}
