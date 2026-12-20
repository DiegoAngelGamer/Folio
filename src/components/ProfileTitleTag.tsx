import { Sparkles } from 'lucide-react';
import { PROFILE_TITLE_MAP, type ProfileTitleDef } from '../utils/profileCosmetics';

interface ProfileTitleTagProps {
  titleId?: string | null;
  title?: ProfileTitleDef | null;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

export function ProfileTitleTag({
  titleId,
  title: explicitTitle,
  size = 'sm',
  className = '',
}: ProfileTitleTagProps) {
  const def = explicitTitle ?? (titleId ? PROFILE_TITLE_MAP[titleId] : null);
  if (!def) return null;

  const isFancy =
    def.rarity === 'epico' ||
    def.rarity === 'legendario' ||
    def.rarity === 'mitico' ||
    def.rarity === 'especial';

  const sizeClasses =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[9.5px] gap-1'
      : size === 'md'
      ? 'px-3 py-1 text-xs gap-1.5'
      : 'px-2 py-0.5 text-[10.5px] gap-1';

  return (
    <span
      data-testid={`profile-title-${def.id}`}
      title={`${def.label} · ${def.description}`}
      style={{
        background: def.bg,
        borderColor: def.border,
        boxShadow: def.glow,
      }}
      className={`inline-flex items-center chamfer-sm border font-display font-bold tracking-wide select-none whitespace-nowrap ${sizeClasses} ${className}`}
    >
      {isFancy && (
        <Sparkles
          className={size === 'xs' ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'}
          style={{ color: def.textColor }}
          aria-hidden="true"
        />
      )}
      <span
        style={
          def.gradient
            ? {
                backgroundImage: def.gradient,
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }
            : { color: def.textColor }
        }
      >
        {def.label}
      </span>
    </span>
  );
}
