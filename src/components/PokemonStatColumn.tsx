import { Heart, Shield, Sword, Zap } from 'lucide-react';

interface PokemonStatColumnProps {
  hp: number;
  maxHp?: number;
  atk: number;
  def: number;
  spd: number;
  tone?: 'light' | 'dark';
  compact?: boolean;
  className?: string;
}

/**
 * Vertical tactical stat column replacing flat monochrome horizontal stat rows:
 * - Green Heart + green PS value
 * - Red Sword + red ATQ value
 * - Cyan/Blue Shield + blue DEF value
 * - Amber/Yellow Zap + amber VEL value
 */
export function PokemonStatColumn({
  hp,
  maxHp,
  atk,
  def,
  spd,
  tone = 'light',
  compact = false,
  className = '',
}: PokemonStatColumnProps) {
  const isDark = tone === 'dark';
  const rowBg = isDark
    ? 'bg-white/[0.045] border-white/12'
    : 'bg-[#F4F6F9] dark:bg-[#11151D] border-[#DCE2EA] dark:border-[#2B3342]';
  const labelCls = isDark
    ? 'text-[#CBD2D9]'
    : 'text-[#525866] dark:text-[#94A3B8]';

  const padCls = compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs';
  const iconCls = compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0';

  const hpDisplay = typeof maxHp === 'number' && maxHp !== hp ? `${hp}/${maxHp}` : `${hp}`;

  return (
    <div className={`flex flex-col gap-1 font-mono-num ${className}`}>
      {/* Vida (PS) - Green Heart + Green Number */}
      <div className={`flex items-center justify-between gap-2 border ${rowBg} ${padCls}`}>
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <Heart
            className={`${iconCls} text-[#16A34A] dark:text-[#4ADE80] fill-[#16A34A]/20 dark:fill-[#4ADE80]/20`}
            aria-hidden="true"
          />
          <span className={`font-semibold tracking-wide ${labelCls}`}>PS</span>
        </span>
        <span className="font-bold text-[#15803D] dark:text-[#4ADE80] tabular-nums">
          {hpDisplay}
        </span>
      </div>

      {/* Ataque (ATQ) - Red Sword + Red Number */}
      <div className={`flex items-center justify-between gap-2 border ${rowBg} ${padCls}`}>
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <Sword
            className={`${iconCls} text-[#DC2626] dark:text-[#F87171]`}
            aria-hidden="true"
          />
          <span className={`font-semibold tracking-wide ${labelCls}`}>ATQ</span>
        </span>
        <span className="font-bold text-[#DC2626] dark:text-[#F87171] tabular-nums">
          {atk}
        </span>
      </div>

      {/* Defensa (DEF) - Blue Shield + Blue Number */}
      <div className={`flex items-center justify-between gap-2 border ${rowBg} ${padCls}`}>
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <Shield
            className={`${iconCls} text-[#0284C7] dark:text-[#38BDF8] fill-[#0284C7]/15 dark:fill-[#38BDF8]/15`}
            aria-hidden="true"
          />
          <span className={`font-semibold tracking-wide ${labelCls}`}>DEF</span>
        </span>
        <span className="font-bold text-[#0369A1] dark:text-[#38BDF8] tabular-nums">
          {def}
        </span>
      </div>

      {/* Velocidad (VEL) - Amber/Yellow Zap + Amber/Yellow Number */}
      <div className={`flex items-center justify-between gap-2 border ${rowBg} ${padCls}`}>
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <Zap
            className={`${iconCls} text-[#D97706] dark:text-[#FFE600] fill-[#D97706]/20 dark:fill-[#FFE600]/20`}
            aria-hidden="true"
          />
          <span className={`font-semibold tracking-wide ${labelCls}`}>VEL</span>
        </span>
        <span className="font-bold text-[#B45309] dark:text-[#FFE600] tabular-nums">
          {spd}
        </span>
      </div>
    </div>
  );
}

export type PokeballOrbState = 'active' | 'alive' | 'ko' | 'loaner' | 'empty';

export function PokeballOrb({
  state,
  title,
  size = 'md',
}: {
  state: PokeballOrbState;
  title?: string;
  size?: 'sm' | 'md';
}) {
  const dim = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  const topColor =
    state === 'ko'
      ? '#475569'
      : state === 'loaner'
      ? '#D97706'
      : state === 'empty'
      ? '#1E293B'
      : '#DC2626';
  const bottomColor = state === 'ko' ? '#1E293B' : state === 'empty' ? '#0F172A' : '#F8FAFC';
  const ringOpacity = state === 'ko' || state === 'empty' ? 0.45 : 1;

  return (
    <span
      title={title}
      className={`inline-flex items-center justify-center shrink-0 transition-transform ${
        state === 'active' ? 'scale-110 drop-shadow-[0_0_6px_rgba(255,230,0,0.65)]' : ''
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        className={dim}
        aria-hidden="true"
        style={{ opacity: ringOpacity }}
      >
        <path
          d="M 2 12 A 10 10 0 0 1 22 12 Z"
          fill={topColor}
          stroke="#111316"
          strokeWidth="1.6"
        />
        <path
          d="M 2 12 A 10 10 0 0 0 22 12 Z"
          fill={bottomColor}
          stroke="#111316"
          strokeWidth="1.6"
        />
        <line x1="2" y1="12" x2="22" y2="12" stroke="#111316" strokeWidth="2.2" />
        <circle
          cx="12"
          cy="12"
          r="3.2"
          fill={state === 'active' ? '#FFE600' : state === 'ko' ? '#64748B' : '#FFFFFF'}
          stroke="#111316"
          strokeWidth="1.8"
        />
      </svg>
    </span>
  );
}
