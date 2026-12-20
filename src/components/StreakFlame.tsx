import { resolveStreakFlameTier } from '../utils/friendshipHubLogic';

interface StreakFlameProps {
  days: number;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 'w-6 h-6', icon: 'w-4 h-4' },
  md: { box: 'w-9 h-9', icon: 'w-6 h-6' },
  lg: { box: 'w-14 h-14', icon: 'w-10 h-10' },
};

export function StreakFlame({
  days,
  size = 'md',
  showLabel = false,
  className = '',
}: StreakFlameProps) {
  const safeDays = Math.max(0, Math.floor(days));
  const { current } = resolveStreakFlameTier(safeDays);
  const dims = SIZE_MAP[size];
  const gradId = `sf-grad-${current.id}-${size}`;
  const isHighTier = safeDays >= 60;
  const isMythic = safeDays >= 180;

  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span
        className={`relative inline-flex items-center justify-center rounded-full shrink-0 ${dims.box} ${current.auraClass}`}
        style={{
          background:
            safeDays > 0
              ? `radial-gradient(circle, ${current.glowRgba} 0%, rgba(15,23,42,0.12) 72%)`
              : 'rgba(148,163,184,0.14)',
        }}
        title={`${current.name} · ${safeDays} día${safeDays === 1 ? '' : 's'} de racha`}
      >
        {isMythic && (
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full animate-ping opacity-25"
            style={{ backgroundColor: current.primaryColor }}
          />
        )}
        <svg
          viewBox="0 0 24 24"
          className={`${dims.icon} ${current.animClass} relative z-10`}
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor={current.primaryColor} />
              <stop offset="62%" stopColor={current.secondaryColor} />
              <stop offset="100%" stopColor={isHighTier ? '#FFFFFF' : current.secondaryColor} />
            </linearGradient>
          </defs>
          {/* Outer flame silhouette */}
          <path
            d="M12.3 2.1c.4 3.4-2.1 4.9-2.8 7.1-.3.9-.1 1.9.5 2.6-.9-.3-1.6-1-1.9-1.9-.9 1.3-1.5 2.9-1.5 4.5 0 3.3 2.5 5.9 5.7 5.9s5.7-2.6 5.7-5.9c0-2.6-1.4-4.7-2.5-6.1-.4 1.3-1.1 2-1.8 2.4.7-2.4.4-5.7-1.4-8.6Z"
            fill={`url(#${gradId})`}
          />
          {/* Inner core */}
          {safeDays > 0 && (
            <path
              d="M12.2 12.2c.6 1.5-.3 2.5-.6 3.6-.1.5.1 1 .4 1.3-.5-.1-.9-.5-1.1-1-.3.6-.4 1.2-.4 1.7 0 1.2.9 2.1 2 2.1s2-.9 2-2.1c0-1.9-1.1-3.8-2.3-5.6Z"
              fill={safeDays >= 180 ? '#FFFFFF' : '#FEF9C3'}
              fillOpacity={0.92}
            />
          )}
          {/* Crown spark for 100+ day streaks */}
          {safeDays >= 100 && (
            <>
              <circle cx="6.2" cy="7.5" r="0.9" fill={current.secondaryColor} opacity="0.9" />
              <circle cx="17.8" cy="6.2" r="1.05" fill="#FEF08A" opacity="0.95" />
            </>
          )}
        </svg>
      </span>
      {showLabel && (
        <span className="leading-tight min-w-0">
          <span className={`block font-mono-num text-xs font-bold ${current.textColorClass}`}>
            {safeDays}d · {current.shortTag}
          </span>
        </span>
      )}
    </span>
  );
}
