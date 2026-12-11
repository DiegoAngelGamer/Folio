import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';

/**
 * Chamfered double-layer architectural frame:
 * Outer 1px clipped border shell + inner clipped surface so bevel diagonals render crisp 1px edges.
 */
interface ChamferPanelProps {
  children: ReactNode;
  variant?: 'light' | 'slate' | 'dark' | 'hazard';
  cut?: 'sm' | 'md' | 'lg';
  staggerIndex?: number;
  showMarks?: boolean;
  className?: string;
  innerClassName?: string;
  'data-testid'?: string;
}

const CUT_CLASS: Record<NonNullable<ChamferPanelProps['cut']>, string> = {
  sm: 'chamfer-sm',
  md: 'chamfer-md',
  lg: 'chamfer-lg',
};

const OUTER_BG: Record<NonNullable<ChamferPanelProps['variant']>, string> = {
  light: 'bg-[#C4CBD3]',
  slate: 'bg-[#BDC5CE]',
  dark: 'bg-[#3B414D]',
  hazard: 'bg-[#111316]',
};

const INNER_BG: Record<NonNullable<ChamferPanelProps['variant']>, string> = {
  light: 'bg-[#FFFFFF] text-[#111316]',
  slate: 'bg-[#F4F6F8] text-[#111316]',
  dark: 'bg-[#1A1D23] text-[#F8FAFC]',
  hazard: 'bg-[#FFE600] text-[#111316]',
};

export function ChamferPanel({
  children,
  variant = 'light',
  cut = 'md',
  staggerIndex,
  showMarks = false,
  className = '',
  innerClassName = '',
  'data-testid': testId,
}: ChamferPanelProps) {
  const cutCls = CUT_CLASS[cut];
  const staggerStyle: CSSProperties | undefined =
    typeof staggerIndex === 'number'
      ? ({ '--stagger-i': staggerIndex } as CSSProperties)
      : undefined;

  return (
    <div
      data-testid={testId}
      style={staggerStyle}
      className={`p-[1px] ${cutCls} ${OUTER_BG[variant]} ${
        typeof staggerIndex === 'number' ? 'animate-tactical-enter' : ''
      } ${className}`}
    >
      <div className={`relative w-full h-full ${cutCls} ${INNER_BG[variant]} ${innerClassName}`}>
        {showMarks && <RegistrationMarks tone={variant === 'dark' ? 'light' : 'dark'} />}
        {children}
      </div>
    </div>
  );
}

/**
 * Corner registration ticks & micro crosshairs inspired by tactical schematics.
 */
export function RegistrationMarks({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const stroke = tone === 'dark' ? 'border-[#111316]/35' : 'border-[#FFE600]/55';
  const cross = tone === 'dark' ? 'text-[#111316]/35' : 'text-[#FFE600]/65';
  return (
    <div aria-hidden="true" className="pointer-events-none select-none">
      <span className={`absolute top-1.5 left-1.5 w-2 h-2 border-t border-l ${stroke}`} />
      <span className={`absolute bottom-1.5 right-1.5 w-2 h-2 border-b border-r ${stroke}`} />
      <span className={`absolute top-1.5 right-3.5 font-mono-num text-[9px] leading-none ${cross}`}>
        +
      </span>
    </div>
  );
}

/**
 * Geometric progression diamond pips (◆ / ◇) used across tactical HUD headers.
 */
export function DiamondPips({
  filled,
  total,
  tone = 'dark',
}: {
  filled: number;
  total: number;
  tone?: 'dark' | 'light';
}) {
  const count = Math.max(1, Math.min(8, total));
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => {
        const isOn = i < filled;
        return (
          <span
            key={i}
            className={`w-1.5 h-1.5 rotate-45 inline-block transition-colors ${
              isOn
                ? tone === 'light'
                  ? 'bg-[#FFE600]'
                  : 'bg-[#111316]'
                : tone === 'light'
                ? 'border border-[#9AA3AF]/50'
                : 'border border-[#9AA3AF]'
            }`}
          />
        );
      })}
    </span>
  );
}

/**
 * Pure geometric tactical bar replacing redundant text strips:
 * yellow anchor block, precision hatch strip, architectural ruler ticks, and diamond pips.
 */
export function TacticalOrnamentStrip({
  tone = 'dark',
  pips = 4,
  totalPips = 5,
  className = '',
}: {
  tone?: 'dark' | 'light';
  pips?: number;
  totalPips?: number;
  className?: string;
}) {
  const isLight = tone === 'light';
  return (
    <div aria-hidden="true" className={`flex items-center gap-3 ${className}`}>
      <span
        className={`w-2.5 h-2.5 shrink-0 ${
          isLight ? 'bg-[#FFE600]' : 'bg-[#FFE600] border border-[#111316]'
        }`}
      />
      <span
        className={`w-5 h-[2px] shrink-0 ${isLight ? 'bg-white/45' : 'bg-[#111316]'}`}
      />
      <div className="flex-1 h-2 tactical-hatch" />
      <div
        className={`hidden sm:block w-24 h-2.5 shrink-0 ${
          isLight ? 'tactical-ruler-light' : 'tactical-ruler'
        }`}
      />
      <span
        className={`font-mono-num text-[10px] leading-none select-none ${
          isLight ? 'text-[#FFE600]/75' : 'text-[#111316]/45'
        }`}
      >
        +
      </span>
      <DiamondPips filled={pips} total={totalPips} tone={tone} />
    </div>
  );
}

/**
 * Section banner strip pairing pure tactical graphic registration ornament,
 * crisp display title, and optional right-hand interactive action slot.
 */
export function TacticalSectionHeader({
  title,
  rightSlot,
}: {
  code?: string;
  title: string;
  description?: string;
  rightSlot?: ReactNode;
}) {
  return (
    <div className="border-b border-[#CBD2D9] pb-4 space-y-2.5 animate-tactical-enter">
      <TacticalOrnamentStrip tone="dark" pips={3} totalPips={5} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#111316]">
          {title}
        </h2>
        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
    </div>
  );
}

interface TacticalButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'hazard' | 'outline' | 'danger';
  size?: 'sm' | 'md';
}

export function TacticalButton({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}: TacticalButtonProps) {
  const sizeCls = size === 'sm' ? 'px-3.5 py-1.5 text-xs' : 'px-5 py-2.5 text-xs sm:text-sm';

  if (variant === 'outline') {
    return (
      <button
        {...rest}
        className={`group p-[1px] chamfer-btn bg-[#B4BDC7] hover:bg-[#111316] disabled:bg-[#D5DCE3] inline-flex cursor-pointer disabled:cursor-not-allowed transition-colors ${className}`}
      >
        <span
          className={`chamfer-btn tactical-sweep w-full h-full bg-white text-[#111316] group-hover:bg-[#111316] group-hover:text-white group-disabled:bg-[#F3F5F7] group-disabled:text-[#7C8491] font-medium tracking-tight inline-flex items-center justify-center gap-2 whitespace-nowrap ${sizeCls}`}
        >
          {children}
        </span>
      </button>
    );
  }

  const variantCls =
    variant === 'primary'
      ? 'bg-[#111316] text-white hover:bg-[#FFE600] hover:text-[#111316] disabled:bg-[#DCE1E7] disabled:text-[#7C8491]'
      : variant === 'hazard'
      ? 'bg-[#FFE600] text-[#111316] hover:bg-[#111316] hover:text-[#FFE600] disabled:bg-[#DCE1E7] disabled:text-[#7C8491]'
      : 'bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:bg-[#DCE1E7] disabled:text-[#7C8491]';

  return (
    <button
      {...rest}
      className={`chamfer-btn tactical-sweep font-medium tracking-tight inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed ${sizeCls} ${variantCls} ${className}`}
    >
      {children}
    </button>
  );
}
