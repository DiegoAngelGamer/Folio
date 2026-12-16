import { useEffect, useId, useState } from 'react';
import { getPlayingCardImageUrl } from '../data/balatroPlayingCards';
import {
  formatRankLabel,
  getCardEnhancement,
  getSuitSymbol,
  type PlayingCard,
} from '../utils/daglatroEngine';
import { computeBurnHoleRadius, JIMBO_BURN_HOLES } from '../utils/jimboLogic';
import { ResilientImage } from './ResilientImage';

export interface DestroyedCardSnapshot {
  key: string;
  card: PlayingCard;
  rect?: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
}

interface CardBurnCrumpleOverlayProps {
  items: DestroyedCardSnapshot[];
  onDone: () => void;
}

const BURN_DURATION_MS = 680;
const SHATTER_DURATION_MS = 560;

const GLASS_SHARDS: ReadonlyArray<{
  clip: string;
  dx: number;
  dy: number;
  rot: number;
}> = [
  { clip: 'polygon(0 0, 56% 0, 38% 48%, 0 36%)', dx: -46, dy: -52, rot: -38 },
  { clip: 'polygon(56% 0, 100% 0, 100% 44%, 44% 38%)', dx: 48, dy: -46, rot: 42 },
  { clip: 'polygon(0 36%, 48% 44%, 34% 100%, 0 100%)', dx: -54, dy: 34, rot: -52 },
  { clip: 'polygon(48% 38%, 100% 44%, 100% 100%, 54% 100%)', dx: 52, dy: 44, rot: 48 },
  { clip: 'polygon(34% 24%, 68% 30%, 56% 74%, 26% 64%)', dx: 6, dy: 62, rot: 26 },
];

export function CardBurnCrumpleOverlay({ items, onDone }: CardBurnCrumpleOverlayProps) {
  const uid = useId().replace(/:/g, '');
  const [progress, setProgress] = useState(0);

  const hasOnlyGlass =
    items.length > 0 && items.every((it) => getCardEnhancement(it.card) === 'glass');
  const durationMs = hasOnlyGlass ? SHATTER_DURATION_MS : BURN_DURATION_MS;

  useEffect(() => {
    if (items.length === 0) {
      setProgress(0);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const t = window.setTimeout(onDone, 120);
      return () => window.clearTimeout(t);
    }

    setProgress(0);
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const raw = Math.min(1, (now - start) / durationMs);
      setProgress(raw);
      if (raw < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        onDone();
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [items, durationMs, onDone]);

  if (items.length === 0) return null;

  return (
    <div
      data-testid="daglatro-card-destroy-overlay"
      aria-hidden="true"
      className="fixed inset-0 z-[75] pointer-events-none overflow-hidden"
    >
      {items.map((item, idx) => {
        const isGlass = getCardEnhancement(item.card) === 'glass';
        const isStone = getCardEnhancement(item.card) === 'stone';
        const cardImgUrl = getPlayingCardImageUrl(item.card.suit, item.card.rank);
        const label = isStone
          ? 'STONE'
          : `${formatRankLabel(item.card.rank)}${getSuitSymbol(item.card.suit)}`;

        const maskId = `card-burn-mask-${uid}-${idx}`;
        const clipId = `card-burn-clip-${uid}-${idx}`;
        const burnAmount = Math.pow(progress, 1.25);

        const fallbackLeft =
          typeof window !== 'undefined'
            ? window.innerWidth / 2 + (idx - (items.length - 1) / 2) * 92 - 42
            : 280 + idx * 92;
        const fallbackTop =
          typeof window !== 'undefined' ? window.innerHeight * 0.52 : 340;

        const left = item.rect ? item.rect.left : fallbackLeft;
        const top = item.rect ? item.rect.top : fallbackTop;
        const width = item.rect ? item.rect.width : 84;
        const height = item.rect ? item.rect.height : Math.round(width * (190 / 142));

        if (isGlass) {
          const shatterT = Math.min(1, progress * 1.08);
          return (
            <div
              key={item.key}
              style={{
                position: 'fixed',
                left: `${left}px`,
                top: `${top}px`,
                width: `${width}px`,
                height: `${height}px`,
              }}
              className="select-none"
            >
              {/* Initial cyan glass flash */}
              <div
                className="absolute -inset-2 rounded-lg"
                style={{
                  background:
                    'radial-gradient(circle, rgba(224,242,254,0.95) 0%, rgba(56,189,248,0.6) 45%, transparent 75%)',
                  opacity: Math.max(0, 1 - progress * 2.1),
                  transform: `scale(${0.9 + progress * 0.55})`,
                }}
              />
              {GLASS_SHARDS.map((shard, sIdx) => (
                <div
                  key={sIdx}
                  className="absolute inset-0 overflow-hidden rounded-[6px] drop-shadow-[0_4px_10px_rgba(125,211,252,0.55)]"
                  style={{
                    clipPath: shard.clip,
                    transform: `translate3d(${shard.dx * shatterT}px, ${
                      shard.dy * shatterT + shatterT * shatterT * 42
                    }px, 0) rotate(${shard.rot * shatterT}deg) scale(${1 - shatterT * 0.25})`,
                    opacity: Math.max(0, 1 - Math.pow(shatterT, 1.6)),
                  }}
                >
                  <ResilientImage
                    src={cardImgUrl}
                    alt={label}
                    draggable={false}
                    style={{ imageRendering: 'pixelated' }}
                    className="w-full h-full object-fill block"
                  />
                  <div className="absolute inset-0 bg-gradient-to-tr from-[#E0F2FE]/55 via-white/35 to-[#7DD3FC]/50" />
                </div>
              ))}
            </div>
          );
        }

        const showBurnEmbers = burnAmount > 0.015 && burnAmount < 0.985;
        const wobbleX = Math.sin(progress * 28 + idx) * (1 - progress) * 2.5;
        const floatY = -progress * 18;

        return (
          <div
            key={item.key}
            style={{
              position: 'fixed',
              left: `${left}px`,
              top: `${top}px`,
              width: `${width}px`,
              height: `${height}px`,
              transform: `translate3d(${wobbleX}px, ${floatY}px, 0) scale(${1 + progress * 0.04})`,
            }}
            className="select-none"
          >
            <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
              <defs>
                <mask id={maskId} maskContentUnits="objectBoundingBox">
                  <rect x="0" y="0" width="1" height="1" fill="white" />
                  {JIMBO_BURN_HOLES.map((hole, hIdx) => {
                    const r = computeBurnHoleRadius(hole, burnAmount);
                    return r > 0 ? (
                      <circle key={hIdx} cx={hole.cx} cy={hole.cy} r={r} fill="black" />
                    ) : null;
                  })}
                </mask>
                <clipPath id={clipId} clipPathUnits="objectBoundingBox">
                  <rect x="0" y="0" width="1" height="1" rx="0.06" ry="0.045" />
                </clipPath>
              </defs>
            </svg>

            {/* Warm ember aura behind card as it burns */}
            <div
              className="absolute -inset-3 rounded-lg blur-md"
              style={{
                background:
                  'radial-gradient(circle, rgba(251,146,60,0.65) 0%, rgba(220,38,38,0.35) 55%, transparent 78%)',
                opacity: Math.sin(Math.min(1, progress) * Math.PI),
              }}
            />

            <div
              className="w-full h-full rounded-[6px] overflow-hidden"
              style={{
                maskImage: `url(#${maskId})`,
                WebkitMaskImage: `url(#${maskId})`,
                maskSize: '100% 100%',
                WebkitMaskSize: '100% 100%',
                maskRepeat: 'no-repeat',
                WebkitMaskRepeat: 'no-repeat',
                filter: `brightness(${1 - burnAmount * 0.35}) contrast(${1 + burnAmount * 0.2})`,
              }}
            >
              {isStone ? (
                <div className="w-full h-full bg-gradient-to-br from-[#64748B] via-[#475569] to-[#334155] border-2 border-[#CBD5E1]/75 text-white flex flex-col items-center justify-center p-1">
                  <span className="font-display text-xs font-bold tracking-widest">STONE</span>
                </div>
              ) : (
                <ResilientImage
                  src={cardImgUrl}
                  alt={label}
                  draggable={false}
                  style={{ imageRendering: 'pixelated' }}
                  className="w-full h-full object-fill block"
                />
              )}
            </div>

            {showBurnEmbers && (
              <svg
                viewBox="0 0 1 1"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="absolute inset-0 w-full h-full pointer-events-none"
                style={{ clipPath: `url(#${clipId})` }}
              >
                {JIMBO_BURN_HOLES.map((hole, hIdx) => {
                  const r = computeBurnHoleRadius(hole, burnAmount);
                  if (r <= 0.005 || r >= 0.45) return null;
                  return (
                    <g key={hIdx}>
                      <circle
                        cx={hole.cx}
                        cy={hole.cy}
                        r={r + 0.015}
                        fill="none"
                        stroke="#1A0B05"
                        strokeWidth="0.024"
                        strokeOpacity="0.92"
                      />
                      <circle
                        cx={hole.cx}
                        cy={hole.cy}
                        r={r + 0.005}
                        fill="none"
                        stroke={hole.ringColor}
                        strokeWidth="0.018"
                        strokeOpacity="0.96"
                      />
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        );
      })}
    </div>
  );
}
