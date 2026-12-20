import { Crown, Hexagon, Sparkles, Star, Waves } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import {
  getThemeDefaultBannerCardId,
  resolveProfileTheme,
  type BannerElementId,
} from '../utils/profileCosmetics';
import { ResilientImage } from './ResilientImage';

interface ProfileHeroBannerBackdropProps {
  themeId?: string | null;
  bannerCardId?: string | null;
  bannerCardOffsetY?: number | null;
  bannerCardFlipX?: boolean;
  bannerElement?: BannerElementId | null;
}

/**
 * Renders the right-side hero backdrop inside the profile dossier card.
 * - Default theme (`folio-tactical`) with no override keeps the classic yellow diamond.
 * - Any equipped theme displays a smooth gradient fading into either the selected
 *   catalog card art (or the theme's signature card) or a decorative theme element
 *   for non-series themes.
 */
export function ProfileHeroBannerBackdrop({
  themeId,
  bannerCardId,
  bannerCardOffsetY,
  bannerCardFlipX = false,
  bannerElement,
}: ProfileHeroBannerBackdropProps) {
  const theme = resolveProfileTheme(themeId);
  const isDefaultTheme = theme.id === 'folio-tactical';
  const defaultSeriesCardId = getThemeDefaultBannerCardId(theme.id);

  // Explicit card choice overrides everything; otherwise series themes default to their signature card.
  const effectiveCardId =
    bannerCardId !== undefined && bannerCardId !== null
      ? bannerCardId
      : bannerElement && bannerElement !== 'auto'
      ? null
      : defaultSeriesCardId;

  const effectiveCard = effectiveCardId ? CARD_MAP[effectiveCardId] ?? null : null;

  // Determine if we should show the classic yellow diamond (default theme with no custom card/element).
  const isClassicDefault =
    isDefaultTheme &&
    !effectiveCard &&
    (!bannerElement || bannerElement === 'auto' || bannerElement === 'diamond');

  if (isClassicDefault) {
    return (
      <>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rotate-45 bg-[#FFE600]/8 border border-[#FFE600]/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1 tactical-hatch opacity-45"
        />
      </>
    );
  }

  // Case 1: Card artwork smoothly blended via horizontal + radial gradient
  if (effectiveCard) {
    const rawPos = effectiveCard.imagePosition ?? '50% 24%';
    const posParts = rawPos.trim().split(/\s+/);
    const posX = posParts[0] || '50%';
    const posY =
      typeof bannerCardOffsetY === 'number' && Number.isFinite(bannerCardOffsetY)
        ? `${Math.min(100, Math.max(0, Math.round(bannerCardOffsetY)))}%`
        : posParts[1] || '24%';
    const pos = `${posX} ${posY}`;
    return (
      <>
        {/* Right-side art layer with alpha mask so the card's left edge is mathematically invisible */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-full sm:w-[72%] overflow-hidden"
          style={{
            WebkitMaskImage:
              'linear-gradient(90deg, transparent 0%, rgba(0,0,0,0.08) 10%, rgba(0,0,0,0.38) 28%, rgba(0,0,0,0.78) 48%, #000000 66%)',
            maskImage:
              'linear-gradient(90deg, transparent 0%, rgba(0,0,0,0.08) 10%, rgba(0,0,0,0.38) 28%, rgba(0,0,0,0.78) 48%, #000000 66%)',
          }}
        >
          {effectiveCard.imageUrl ? (
            <ResilientImage
              src={effectiveCard.imageUrl}
              alt=""
              quality="preview"
              style={{
                objectPosition: pos,
                transform: bannerCardFlipX ? 'scaleX(-1) scale(1.03)' : 'scale(1.03)',
              }}
              className="w-full h-full object-cover opacity-82 sm:opacity-92"
            />
          ) : (
            <div
              className="w-full h-full flex items-center justify-end pr-10 sm:pr-14"
              style={{
                background: `radial-gradient(circle at 75% 45%, ${effectiveCard.accentHex}88 0%, ${effectiveCard.paperHex}55 48%, #0E121A 100%)`,
              }}
            >
              <span
                className="font-display text-5xl sm:text-7xl font-black tracking-tight opacity-30 select-none text-white"
                style={{ textShadow: `0 0 36px ${effectiveCard.accentHex}` }}
              >
                {effectiveCard.setNumber}
              </span>
            </div>
          )}
        </div>

        {/* Smooth multi-stop gradient transitioning seamlessly from dark identity panel into the card art */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `linear-gradient(90deg, #10141D 0%, #10141D 28%, rgba(16,20,29,0.92) 40%, rgba(16,20,29,0.7) 54%, rgba(16,20,29,0.4) 70%, ${theme.accentHex}16 86%, rgba(16,20,29,0.22) 100%)`,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(10,14,21,0.35) 0%, transparent 32%, transparent 72%, rgba(10,14,21,0.55) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1"
          style={{ background: theme.accentBarCss, opacity: 0.9 }}
        />
      </>
    );
  }

  // Case 2: Non-series theme gradient + chosen decorative element (or theme accent glow)
  const resolvedElement: BannerElementId =
    bannerElement && bannerElement !== 'auto' ? bannerElement : 'sparkles';

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 86% 42%, ${theme.accentHex}44 0%, ${theme.borderHex}26 38%, rgba(16,20,29,0) 72%), linear-gradient(95deg, #10141D 0%, #10141D 38%, ${theme.borderHex}38 100%)`,
        }}
      />

      {resolvedElement === 'diamond' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rotate-45"
          style={{
            backgroundColor: `${theme.accentHex}1C`,
            border: `1px solid ${theme.accentHex}55`,
          }}
        />
      )}

      {resolvedElement === 'sparkles' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 flex items-center gap-3 opacity-35"
          style={{ color: theme.accentHex }}
        >
          <Sparkles className="w-28 h-28 sm:w-36 sm:h-36 stroke-[1.2]" />
        </div>
      )}

      {resolvedElement === 'crown' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 -rotate-12 opacity-30"
          style={{ color: theme.accentHex }}
        >
          <Crown className="w-28 h-28 sm:w-36 sm:h-36 stroke-[1.2]" />
        </div>
      )}

      {resolvedElement === 'stars' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 flex items-center gap-1 opacity-35"
          style={{ color: theme.accentHex }}
        >
          <Star className="w-10 h-10 -mt-12 fill-current opacity-60" />
          <Star className="w-28 h-28 sm:w-32 sm:h-32 stroke-[1.3] fill-current opacity-75" />
          <Star className="w-7 h-7 mt-14 fill-current opacity-50" />
        </div>
      )}

      {resolvedElement === 'waves' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-4 bottom-2 opacity-35"
          style={{ color: theme.accentHex }}
        >
          <Waves className="w-40 h-28 sm:w-52 sm:h-32 stroke-[1.3]" />
        </div>
      )}

      {resolvedElement === 'hex' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 top-1/2 -translate-y-1/2 opacity-30 flex items-center"
          style={{ color: theme.accentHex }}
        >
          <Hexagon className="w-36 h-36 sm:w-44 sm:h-44 stroke-[1.1] rotate-12" />
        </div>
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1"
        style={{ background: theme.accentBarCss, opacity: 0.9 }}
      />
    </>
  );
}
