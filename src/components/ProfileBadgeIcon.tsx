import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Anchor,
  Award,
  BookOpen,
  CalendarCheck,
  CircleDot,
  Code2,
  Coins,
  Compass,
  Crown,
  Eye,
  Film,
  Flame,
  FlaskConical,
  Gem,
  Globe,
  Heart,
  Infinity as InfinityIcon,
  Landmark,
  Layers,
  LayoutGrid,
  Library,
  Mountain,
  Music,
  PackageOpen,
  Palette,
  Radio,
  Scale,
  Shield,
  Sigma,
  Spade,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import type { BadgeIconKey, ProfileBadgeDef } from '../utils/badgeLogic';

export function renderBadgeGlyph(icon: BadgeIconKey, className = 'w-3.5 h-3.5') {
  switch (icon) {
    case 'code':
      return <Code2 className={className} aria-hidden="true" />;
    case 'film':
      return <Film className={className} aria-hidden="true" />;
    case 'flame':
      return <Flame className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'gem':
      return <Gem className={className} aria-hidden="true" />;
    case 'zap':
      return <Zap className={className} aria-hidden="true" />;
    case 'crown':
      return <Crown className={className} aria-hidden="true" />;
    case 'flask':
      return <FlaskConical className={className} aria-hidden="true" />;
    case 'star':
      return <Star className={className} fill="currentColor" aria-hidden="true" />;
    case 'coins':
      return <Coins className={className} aria-hidden="true" />;
    case 'book':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'package':
      return <PackageOpen className={className} aria-hidden="true" />;
    case 'library':
      return <Library className={className} aria-hidden="true" />;
    case 'compass':
      return <Compass className={className} aria-hidden="true" />;
    case 'award':
      return <Award className={className} aria-hidden="true" />;
    case 'trophy':
      return <Trophy className={className} aria-hidden="true" />;
    case 'layers':
      return <Layers className={className} aria-hidden="true" />;
    case 'globe':
      return <Globe className={className} aria-hidden="true" />;
    case 'landmark':
      return <Landmark className={className} aria-hidden="true" />;
    case 'shield':
      return <Shield className={className} aria-hidden="true" />;
    case 'heart':
      return <Heart className={className} fill="currentColor" aria-hidden="true" />;
    case 'scale':
      return <Scale className={className} aria-hidden="true" />;
    case 'music':
      return <Music className={className} aria-hidden="true" />;
    case 'anchor':
      return <Anchor className={className} aria-hidden="true" />;
    case 'radio':
      return <Radio className={className} aria-hidden="true" />;
    case 'circle-dot':
      return <CircleDot className={className} aria-hidden="true" />;
    case 'spade':
      return <Spade className={className} fill="currentColor" aria-hidden="true" />;
    case 'mountain':
      return <Mountain className={className} aria-hidden="true" />;
    case 'infinity':
      return <InfinityIcon className={className} aria-hidden="true" />;
    case 'eye':
      return <Eye className={className} aria-hidden="true" />;
    case 'palette':
      return <Palette className={className} aria-hidden="true" />;
    case 'layout-grid':
      return <LayoutGrid className={className} aria-hidden="true" />;
    case 'calendar':
      return <CalendarCheck className={className} aria-hidden="true" />;
    case 'sigma':
      return <Sigma className={className} aria-hidden="true" />;
    default:
      return <Award className={className} aria-hidden="true" />;
  }
}

interface ProfileBadgeIconProps {
  badge: ProfileBadgeDef;
  size?: 'xs' | 'sm' | 'md';
  locked?: boolean;
  showTooltip?: boolean;
}

export const ProfileBadgeIcon = memo(function ProfileBadgeIcon({
  badge,
  size = 'sm',
  locked = false,
  showTooltip = true,
}: ProfileBadgeIconProps) {
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{
    left: number;
    top: number;
    bottom: number;
    placeBelow: boolean;
  } | null>(null);

  const openTooltip = useCallback(() => {
    if (!showTooltip || !anchorRef.current) return;
    const rect = anchorRef.current.getBoundingClientRect();
    const halfWidth = 120;
    const clampedLeft = Math.min(
      window.innerWidth - halfWidth - 12,
      Math.max(halfWidth + 12, rect.left + rect.width / 2)
    );
    setTooltipPos({
      left: clampedLeft,
      top: rect.top,
      bottom: rect.bottom,
      placeBelow: rect.top < 84,
    });
  }, [showTooltip]);

  const closeTooltip = useCallback(() => {
    setTooltipPos(null);
  }, []);

  useEffect(() => {
    if (!tooltipPos) return;
    const dismiss = () => setTooltipPos(null);
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    return () => {
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
    };
  }, [tooltipPos]);

  const boxClass =
    size === 'xs'
      ? 'w-5 h-5 border'
      : size === 'sm'
      ? 'w-7 h-7 border-[1.5px]'
      : 'w-9 h-9 border-2';
  const glyphClass =
    size === 'xs' ? 'w-3 h-3' : size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <span
      ref={anchorRef}
      onMouseEnter={openTooltip}
      onMouseLeave={closeTooltip}
      onFocus={openTooltip}
      onBlur={closeTooltip}
      aria-label={`${badge.name} — ${badge.description}`}
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 select-none transition-transform duration-150 ${
        locked ? 'opacity-35 grayscale' : 'hover:scale-110'
      } ${boxClass}`}
      style={{
        background: badge.bg,
        color: badge.fg,
        borderColor: badge.border,
        boxShadow: !locked && badge.glow ? badge.glow : '0 2px 6px rgba(0,0,0,0.28)',
      }}
    >
      {renderBadgeGlyph(badge.icon, glyphClass)}

      {showTooltip &&
        tooltipPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            role="tooltip"
            style={{
              left: `${tooltipPos.left}px`,
              top: tooltipPos.placeBelow ? `${tooltipPos.bottom + 8}px` : `${tooltipPos.top - 8}px`,
              transform: tooltipPos.placeBelow ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
            }}
            className="pointer-events-none fixed z-[9999] max-w-[260px] px-2.5 py-1.5 chamfer-sm bg-[#0B0E14] border border-[#FFE600]/85 text-white shadow-[0_12px_32px_rgba(0,0,0,0.6)] text-left"
          >
            <span className="block font-display text-[11px] font-bold text-[#FFE600] leading-tight">
              {badge.name}
            </span>
            <span className="block text-[10px] text-[#CBD5E1] leading-snug mt-0.5">
              {badge.description}
            </span>
          </span>,
          document.body
        )}
    </span>
  );
});

export const ProfileBadgesRow = memo(function ProfileBadgesRow({
  badges,
  size = 'sm',
}: {
  badges: ProfileBadgeDef[];
  size?: 'xs' | 'sm' | 'md';
}) {
  if (badges.length === 0) return null;
  return (
    <span
      data-testid="profile-badges-row"
      className="inline-flex items-center gap-1 flex-wrap align-middle"
    >
      {badges.map((badge) => (
        <ProfileBadgeIcon key={badge.id} badge={badge} size={size} />
      ))}
    </span>
  );
});
