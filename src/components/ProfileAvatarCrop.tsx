import { memo, useEffect, useRef, useState } from 'react';
import { CARD_MAP } from '../data/catalog';
import type { OwnedCardInstance, ProfileAvatarConfig } from '../types/cards';
import { CollectibleCard } from './CollectibleCard';

interface ProfileAvatarCropProps {
  avatar: ProfileAvatarConfig | null | undefined;
  card: OwnedCardInstance | null;
  username: string;
  sizeClass?: string;
  shape?: 'chamfer' | 'circle';
  compact?: boolean;
  className?: string;
}

// Reference virtual canvas size so pan/zoom/tilt/perspective match 100% identically
// between the large Avatar Studio editor, the Profile hero, and the tiny header icon.
const STAGE_PX = 200;

export const ProfileAvatarCrop = memo(function ProfileAvatarCrop({
  avatar,
  card,
  username,
  sizeClass = 'w-28 h-28',
  shape = 'chamfer',
  compact = false,
  className = '',
}: ProfileAvatarCropProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [stageScale, setStageScale] = useState<number>(compact ? 0.14 : 0.6);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const side = Math.min(rect.width, rect.height);
      if (side > 0) {
        setStageScale(side / STAGE_PX);
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const initials =
    username
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || 'FL';

  const def = card ? CARD_MAP[card.cardId] : undefined;
  const shapeClass = shape === 'circle' ? 'rounded-full' : 'chamfer-md';

  if (!card || !avatar || !def) {
    return (
      <div
        className={`relative overflow-hidden ${sizeClass} ${shapeClass} bg-[#111316] text-[#FFE600] border-2 border-[#FFE600]/80 flex items-center justify-center select-none shrink-0 ${className}`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-20 tactical-hatch pointer-events-none"
        />
        <span
          className={`relative z-10 font-display font-bold tracking-wider ${
            compact ? 'text-[10px]' : 'text-2xl sm:text-3xl'
          }`}
        >
          {initials}
        </span>
      </div>
    );
  }

  const zoom = avatar.zoom || 1.35;
  const panX = avatar.panX || 0;
  const panY = avatar.panY || 0;
  const tiltX = avatar.tiltX || 0;
  const tiltY = avatar.tiltY || 0;
  const rotateZ = avatar.rotateZ || 0;

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden ${sizeClass} ${shapeClass} bg-[#0D1017] border-2 border-[#111316] dark:border-[#FFE600]/80 shrink-0 select-none ${className}`}
    >
      {/* Scaled exact 200x200 virtual stage so framing matches Avatar Studio pixel-for-pixel */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 flex items-center justify-center overflow-hidden"
        style={{
          width: `${STAGE_PX}px`,
          height: `${STAGE_PX}px`,
          perspective: '520px',
          transform: `translate(-50%, -50%) scale(${stageScale})`,
          transformOrigin: 'center center',
        }}
      >
        <div
          className="w-full h-full flex items-center justify-center"
          style={{
            transform: `translate3d(${panX}%, ${panY}%, 0) scale(${zoom}) rotateZ(${rotateZ}deg)`,
            transformOrigin: 'center center',
          }}
        >
          <div className="w-[82%] max-w-[164px]">
            <CollectibleCard
              card={def}
              finishId={card.finishId}
              serial={card.serial}
              interactiveTilt={false}
              externalTilt={{ x: tiltX, y: tiltY }}
              fluidSize
              size="sm"
            />
          </div>
        </div>
      </div>

      {/* Subtle Endfield frame rim sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/15"
      />
    </div>
  );
});
