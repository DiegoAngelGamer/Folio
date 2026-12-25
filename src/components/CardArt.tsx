import { useEffect, useRef, useState } from 'react';
import type { CardDefinition, FinishId } from '../types/cards';
import {
  getLoadedCardImageSrc,
  isCardImageReady,
  loadCardImage,
  subscribeImageRetry,
} from '../utils/cardCanvasTexture';
import { ResilientImage } from './ResilientImage';
import {
  getMathSymbolVectorScene,
  isMathVectorMotif,
  type VectorColorToken,
} from '../utils/mathVectorSymbols';

interface CardArtProps {
  card: CardDefinition;
  finishId: FinishId;
  tiltY?: number;
  lightsOff?: boolean;
  onReadyChange?: (ready: boolean) => void;
}

export function CardArt({
  card,
  finishId,
  tiltY = 0,
  lightsOff = false,
  onReadyChange,
}: CardArtProps) {
  const onReadyChangeRef = useRef(onReadyChange);
  onReadyChangeRef.current = onReadyChange;

  const [resolvedSrc, setResolvedSrc] = useState<string | null>(() =>
    card.imageUrl ? getLoadedCardImageSrc(card.imageUrl) : null
  );
  const [imgLoaded, setImgLoaded] = useState(() => !card.imageUrl || isCardImageReady(card.imageUrl));
  const [corsFallback, setCorsFallback] = useState(false);
  const [retryEpoch, setRetryEpoch] = useState(0);

  useEffect(() => {
    return subscribeImageRetry(() => {
      setCorsFallback(false);
      setRetryEpoch((n) => n + 1);
    });
  }, []);

  const hasLenticularFallback =
    Boolean(card.lenticularPhaseUrls) &&
    (finishId === 'lenticular' || finishId === 'terciopelo-vampirico');
  const activeTiltPhase = hasLenticularFallback ? (tiltY < -10 ? -1 : tiltY > 10 ? 1 : 0) : 0;
  const activeImageUrl =
    activeTiltPhase < 0 && card.lenticularPhaseUrls?.left
      ? card.lenticularPhaseUrls.left
      : activeTiltPhase > 0 && card.lenticularPhaseUrls?.right
      ? card.lenticularPhaseUrls.right
      : card.imageUrl;
  const activeImagePos =
    activeTiltPhase < 0
      ? card.lenticularPhaseUrls?.leftPosition ?? card.imagePosition
      : activeTiltPhase > 0
      ? card.lenticularPhaseUrls?.rightPosition ?? card.imagePosition
      : card.imagePosition;
  const activeImageScale =
    activeTiltPhase < 0
      ? card.lenticularPhaseUrls?.leftScale ?? card.imageScale
      : activeTiltPhase > 0
      ? card.lenticularPhaseUrls?.rightScale ?? card.imageScale
      : card.imageScale;

  useEffect(() => {
    const url = activeImageUrl;
    if (!url) {
      setResolvedSrc(null);
      setImgLoaded(true);
      setCorsFallback(false);
      onReadyChangeRef.current?.(true);
      return;
    }

    const cachedSrc = getLoadedCardImageSrc(url);
    const readyNow = isCardImageReady(url);
    setResolvedSrc(cachedSrc);
    setImgLoaded(readyNow);
    setCorsFallback(false);
    if (readyNow) {
      onReadyChangeRef.current?.(true);
    }

    return loadCardImage(
      url,
      (img) => {
        setResolvedSrc(img.src);
        setImgLoaded(true);
        setCorsFallback(false);
        onReadyChangeRef.current?.(true);
      },
      () => {
        setCorsFallback(true);
      }
    );
  }, [card.id, activeImageUrl, retryEpoch]);

  const isSolidGold = finishId === 'oro-macizo';
  const isCryoBlock = finishId === 'bajo-cero';
  const isSnowfall = finishId === 'nevada';
  const isYuletide = finishId === 'navidena';
  const isFireworks = finishId === 'fuegos-artificiales';
  const isCarvedWood = finishId === 'tallado-madera';

  if (activeImageUrl) {
    const pos = activeImagePos ?? '50% 50%';
    const scale = activeImageScale && activeImageScale > 1 ? activeImageScale : undefined;
    const isShapeAdaptive = card.series === 'Balatro';
    const goldFilter = isSolidGold
      ? 'sepia(1) saturate(2.55) hue-rotate(2deg) brightness(0.84) contrast(1.24)'
      : isCarvedWood
      ? 'sepia(0.85) saturate(1.45) brightness(0.88) contrast(1.16)'
      : isCryoBlock
      ? 'hue-rotate(175deg) saturate(1.18) brightness(1.06) contrast(1.04)'
      : isSnowfall
      ? 'saturate(0.68) brightness(1.12) contrast(0.92)'
      : undefined;
    return (
      <div
        className={`relative w-full h-full overflow-hidden ${
          isShapeAdaptive ? 'bg-transparent' : 'bg-[#141416]'
        }`}
      >
        {resolvedSrc ? (
          <img
            key={`${card.id}-${resolvedSrc}`}
            src={resolvedSrc}
            alt={card.title}
            onLoad={() => {
              setImgLoaded(true);
              onReadyChange?.(true);
            }}
            className={`w-full h-full object-cover select-none pointer-events-none transition-opacity duration-200 ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              objectPosition: pos,
              transformOrigin: pos,
              transform: scale ? `scale(${scale})` : undefined,
              filter: goldFilter,
            }}
            draggable={false}
          />
        ) : corsFallback ? (
          <ResilientImage
            key={`${card.id}-fallback-${activeImageUrl}-${retryEpoch}`}
            src={activeImageUrl}
            alt={card.title}
            quality="preview"
            onLoadSuccess={() => {
              setImgLoaded(true);
              onReadyChange?.(true);
            }}
            className={`w-full h-full object-cover select-none pointer-events-none transition-opacity duration-200 ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              objectPosition: pos,
              transformOrigin: pos,
              transform: scale ? `scale(${scale})` : undefined,
              filter: goldFilter,
            }}
            draggable={false}
          />
        ) : null}
        {isSolidGold && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 mix-blend-multiply opacity-75"
              style={{
                background:
                  'linear-gradient(135deg, #D99B26 0%, #F2C94C 36%, #B87A14 70%, #E6B438 100%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 mix-blend-soft-light opacity-35"
              style={{
                background:
                  'repeating-linear-gradient(90deg, rgba(255,235,165,0.22) 0px, rgba(160,104,12,0.18) 2px, rgba(255,235,165,0.22) 4px)',
              }}
            />
          </>
        )}
        {isCryoBlock && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-65"
            style={{
              background:
                'linear-gradient(125deg, rgba(224,242,254,0.45) 0%, rgba(125,211,252,0.18) 38%, rgba(255,255,255,0.42) 52%, rgba(56,189,248,0.24) 76%, rgba(224,242,254,0.45) 100%)',
              boxShadow: 'inset 0 0 18px rgba(186,230,253,0.75)',
            }}
          />
        )}
        {isSnowfall && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-75"
            style={{
              backgroundImage:
                'radial-gradient(circle at 22% 18%, rgba(255,255,255,0.9) 0 2px, transparent 3px), radial-gradient(circle at 72% 28%, rgba(255,255,255,0.85) 0 2.5px, transparent 3.5px), radial-gradient(circle at 46% 52%, rgba(255,255,255,0.8) 0 2px, transparent 3px), radial-gradient(circle at 80% 72%, rgba(255,255,255,0.85) 0 2px, transparent 3px), linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(251,207,232,0.12) 55%, rgba(224,242,254,0.28) 100%)',
            }}
          />
        )}
        {isYuletide &&
          (card.customShaderTheme === 'festivo-especial' ? (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 mix-blend-screen opacity-45"
                style={{
                  background:
                    'linear-gradient(125deg, rgba(220,38,38,0.68) 0%, rgba(153,27,27,0.38) 28%, rgba(248,250,252,0.28) 50%, rgba(16,185,129,0.52) 74%, rgba(6,95,70,0.64) 100%)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 mix-blend-soft-light opacity-40"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, rgba(255,255,255,0.22) 0px, rgba(0,0,0,0.16) 2px, rgba(255,255,255,0.12) 4px)',
                }}
              />
            </>
          ) : (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-75"
              style={{
                background:
                  'radial-gradient(circle at 50% 52%, rgba(245,208,97,0.12), rgba(16,185,129,0.22) 64%, rgba(190,18,60,0.34) 100%)',
                boxShadow: 'inset 0 0 14px rgba(245,208,97,0.55)',
              }}
            />
          ))}
        {isFireworks && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-95"
            style={{
              backgroundImage:
                'radial-gradient(circle at 50% 28%, rgba(254,240,138,0.85) 0 2%, rgba(245,158,11,0.52) 6%, rgba(251,113,133,0.18) 14%, transparent 28%), radial-gradient(circle at 24% 38%, rgba(254,205,211,0.78) 0 2%, rgba(244,63,94,0.48) 6%, transparent 24%), radial-gradient(circle at 77% 41%, rgba(186,230,253,0.82) 0 2%, rgba(56,189,248,0.48) 6%, transparent 25%), radial-gradient(circle at 33% 66%, rgba(254,240,138,0.68) 0 2%, rgba(52,211,153,0.42) 6%, transparent 23%), radial-gradient(circle at 70% 67%, rgba(245,208,254,0.72) 0 2%, rgba(192,132,252,0.44) 6%, transparent 23%), radial-gradient(circle at 50% 50%, rgba(15,23,42,0.12) 0%, rgba(15,23,42,0.44) 100%)',
              boxShadow: 'inset 0 0 0 2px rgba(254,240,138,0.72), inset 0 0 18px rgba(245,158,11,0.52)',
            }}
          />
        )}
        {isCarvedWood && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-75"
            style={{
              backgroundImage:
                'repeating-linear-gradient(94deg, rgba(139,90,43,0.22) 0px, rgba(69,39,14,0.18) 3px, rgba(217,155,78,0.16) 7px, rgba(69,39,14,0.2) 11px)',
              boxShadow: 'inset 0 0 0 6px rgba(120,66,24,0.82), inset 0 0 16px rgba(36,16,4,0.65)',
            }}
          />
        )}
      </div>
    );
  }

  // Lenticular phase calculation (-1, 0, 1)
  const phase = tiltY < -6 ? -1 : tiltY > 6 ? 1 : 0;
  const strokeColor =
    lightsOff && finishId === 'glow-in-dark'
      ? '#34D399'
      : isSolidGold
      ? '#451A03'
      : card.inkHex;
  const accent =
    lightsOff && finishId === 'glow-in-dark'
      ? '#6EE7B7'
      : isSolidGold
      ? '#854D0E'
      : card.accentHex;

  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden"
      style={{ backgroundColor: isSolidGold ? '#D4A238' : card.paperHex }}
    >
      <svg
        viewBox="0 0 240 300"
        className="w-full h-full select-none pointer-events-none"
        aria-hidden="true"
      >
        {/* Subtle structural hairline framing */}
        <rect
          x="14"
          y="14"
          width="212"
          height="272"
          fill="none"
          stroke={strokeColor}
          strokeOpacity="0.2"
          strokeWidth="1"
        />
        <line x1="14" y1="42" x2="226" y2="42" stroke={strokeColor} strokeOpacity="0.14" strokeWidth="1" />
        <line x1="14" y1="258" x2="226" y2="258" stroke={strokeColor} strokeOpacity="0.14" strokeWidth="1" />

        {renderMotif(
          card.svgMotif || 'wildcard',
          strokeColor,
          accent,
          phase,
          finishId,
          isSolidGold ? '#D4A238' : card.paperHex
        )}
      </svg>
    </div>
  );
}

function resolveVectorColor(
  token: VectorColorToken | undefined,
  ink: string,
  accent: string,
  paperHex: string
): string {
  if (!token || token === 'none') return 'none';
  if (token === 'ink') return ink;
  if (token === 'accent') return accent;
  return paperHex;
}

function renderMathVectorSvg(
  motif: string,
  ink: string,
  accent: string,
  paperHex: string,
  phase: number
) {
  const primitives = getMathSymbolVectorScene(motif, phase);
  return (
    <g>
      {primitives.map((p, idx) => {
        const fill = resolveVectorColor(p.kind === 'line' ? 'none' : p.fill, ink, accent, paperHex);
        const stroke = resolveVectorColor(p.stroke, ink, accent, paperHex);
        const dashArray = 'dash' in p && p.dash ? p.dash.join(' ') : undefined;
        switch (p.kind) {
          case 'path':
            return (
              <path
                key={idx}
                d={p.d}
                fill={fill}
                fillOpacity={p.fillOpacity}
                fillRule={p.fillRule}
                stroke={stroke}
                strokeOpacity={p.strokeOpacity}
                strokeWidth={p.strokeWidth}
                strokeDasharray={dashArray}
                strokeLinecap={p.lineCap ?? 'round'}
                strokeLinejoin={p.lineJoin ?? 'round'}
              />
            );
          case 'circle':
            return (
              <circle
                key={idx}
                cx={p.cx}
                cy={p.cy}
                r={p.r}
                fill={fill}
                fillOpacity={p.fillOpacity}
                stroke={stroke}
                strokeOpacity={p.strokeOpacity}
                strokeWidth={p.strokeWidth}
                strokeDasharray={dashArray}
              />
            );
          case 'ellipse':
            return (
              <ellipse
                key={idx}
                cx={p.cx}
                cy={p.cy}
                rx={p.rx}
                ry={p.ry}
                transform={p.rotateDeg ? `rotate(${p.rotateDeg} ${p.cx} ${p.cy})` : undefined}
                fill={fill}
                fillOpacity={p.fillOpacity}
                stroke={stroke}
                strokeOpacity={p.strokeOpacity}
                strokeWidth={p.strokeWidth}
                strokeDasharray={dashArray}
              />
            );
          case 'line':
            return (
              <line
                key={idx}
                x1={p.x1}
                y1={p.y1}
                x2={p.x2}
                y2={p.y2}
                stroke={stroke}
                strokeOpacity={p.strokeOpacity}
                strokeWidth={p.strokeWidth}
                strokeDasharray={dashArray}
                strokeLinecap={p.lineCap ?? 'round'}
              />
            );
          case 'rect':
            return (
              <rect
                key={idx}
                x={p.x}
                y={p.y}
                width={p.width}
                height={p.height}
                rx={p.rx}
                transform={
                  p.rotateDeg
                    ? `rotate(${p.rotateDeg} ${p.x + p.width / 2} ${p.y + p.height / 2})`
                    : undefined
                }
                fill={fill}
                fillOpacity={p.fillOpacity}
                stroke={stroke}
                strokeOpacity={p.strokeOpacity}
                strokeWidth={p.strokeWidth}
                strokeDasharray={dashArray}
              />
            );
        }
      })}
    </g>
  );
}

function renderMotif(
  motif: string,
  ink: string,
  accent: string,
  phase: number,
  finishId: FinishId,
  paperHex = '#14171D'
) {
  if (isMathVectorMotif(motif)) {
    return renderMathVectorSvg(motif, ink, accent, paperHex, phase);
  }
  switch (motif) {
    case 'monolith':
      return (
        <g>
          <polygon points="120,56 164,96 154,234 86,234 76,96" fill={accent} fillOpacity="0.14" stroke={ink} strokeWidth="2" />
          <line x1="120" y1="56" x2="120" y2="234" stroke={ink} strokeWidth="1.5" strokeOpacity="0.65" />
          <line x1="76" y1="96" x2="164" y2="96" stroke={ink} strokeWidth="1.2" strokeOpacity="0.4" />
        </g>
      );
    case 'compass':
      return (
        <g>
          <circle cx="120" cy="150" r="64" fill="none" stroke={ink} strokeWidth="1.5" strokeOpacity="0.5" />
          <circle cx="120" cy="150" r="46" fill="none" stroke={accent} strokeWidth="1" strokeDasharray="3 4" />
          <polygon points="120,76 134,150 120,224 106,150" fill={accent} fillOpacity="0.22" stroke={ink} strokeWidth="1.6" />
          <polygon points="56,150 120,138 184,150 120,162" fill="none" stroke={ink} strokeWidth="1.4" />
          <circle cx="120" cy="150" r="6" fill={accent} />
        </g>
      );
    case 'lens':
      return (
        <g>
          <circle cx="120" cy="150" r="62" fill={accent} fillOpacity="0.12" stroke={accent} strokeWidth="2.5" />
          <circle cx="120" cy="150" r="44" fill={accent} fillOpacity="0.24" stroke={ink} strokeWidth="1.5" />
          <circle cx="120" cy="150" r="22" fill={accent} fillOpacity="0.55" />
          <path d="M92,122 A38,38 0 0,1 142,116" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeOpacity="0.85" />
        </g>
      );
    case 'weave':
      return (
        <g>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <g key={i}>
              <line x1={65 + i * 22} y1="74" x2={65 + i * 22} y2="226" stroke={ink} strokeWidth="2" strokeOpacity="0.35" />
              <line x1="54" y1={84 + i * 26} x2="186" y2={84 + i * 26} stroke={accent} strokeWidth="2" strokeOpacity="0.55" />
            </g>
          ))}
          <rect x="86" y="116" width="68" height="68" fill="none" stroke={ink} strokeWidth="2" />
        </g>
      );
    case 'seal':
      return (
        <g>
          <circle cx="120" cy="150" r="58" fill={ink} fillOpacity="0.08" stroke={ink} strokeWidth="2" />
          <polygon points="120,102 162,126 162,174 120,198 78,174 78,126" fill="none" stroke={ink} strokeWidth="2" />
          <circle cx="120" cy="150" r="18" fill={ink} fillOpacity="0.18" stroke={ink} strokeWidth="1.5" />
        </g>
      );
    case 'sun-relief':
      return (
        <g>
          <circle cx="120" cy="150" r="40" fill={accent} fillOpacity="0.24" stroke={accent} strokeWidth="2.5" />
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <line
              key={deg}
              x1="120"
              y1="82"
              x2="120"
              y2="100"
              stroke={ink}
              strokeWidth="2"
              transform={`rotate(${deg} 120 150)`}
            />
          ))}
        </g>
      );
    case 'droplets':
      return (
        <g>
          <path d="M120,76 C144,116 158,142 158,168 A38,38 0 1,1 82,168 C82,142 96,116 120,76 Z" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="2" />
          <circle cx="72" cy="108" r="10" fill={accent} fillOpacity="0.5" />
          <circle cx="170" cy="196" r="14" fill={accent} fillOpacity="0.4" />
        </g>
      );
    case 'crown':
      return (
        <g>
          <polygon points="62,188 72,110 100,142 120,92 140,142 168,110 178,188" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="2.4" />
          <rect x="62" y="196" width="116" height="12" fill={accent} fillOpacity="0.5" />
          <circle cx="120" cy="84" r="5" fill={accent} />
        </g>
      );
    case 'mirror':
      return (
        <g>
          <rect x="68" y="84" width="104" height="132" fill="none" stroke={ink} strokeWidth="2" />
          <polygon points="120,104 152,150 120,196 88,150" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="2" />
          <line x1="68" y1="84" x2="172" y2="216" stroke={ink} strokeWidth="1" strokeOpacity="0.35" />
        </g>
      );
    case 'prism':
      return (
        <g>
          <polygon points="120,76 174,186 66,186" fill={accent} fillOpacity="0.2" stroke={ink} strokeWidth="2.2" />
          <line x1="40" y1="154" x2="98" y2="138" stroke="#FFFFFF" strokeWidth="2" strokeOpacity="0.8" />
          <line x1="142" y1="138" x2="206" y2="116" stroke="#EF4444" strokeWidth="2.5" />
          <line x1="145" y1="145" x2="206" y2="146" stroke="#EAB308" strokeWidth="2.5" />
          <line x1="148" y1="152" x2="206" y2="176" stroke="#3B82F6" strokeWidth="2.5" />
        </g>
      );
    case 'wave-prizm':
      return (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <path
              key={i}
              d={`M46,${110 + i * 24} Q120,${80 + i * 24} 194,${110 + i * 24}`}
              fill="none"
              stroke={i % 2 === 0 ? accent : '#FFFFFF'}
              strokeWidth="2.5"
              strokeOpacity="0.85"
            />
          ))}
        </g>
      );
    case 'cosmos':
      return (
        <g>
          <ellipse cx="120" cy="150" rx="74" ry="28" fill="none" stroke={accent} strokeWidth="1.6" transform="rotate(-24 120 150)" />
          <ellipse cx="120" cy="150" rx="74" ry="28" fill="none" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.2" transform="rotate(34 120 150)" />
          <circle cx="120" cy="150" r="20" fill={accent} fillOpacity="0.4" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="64" cy="96" r="3" fill="#FFFFFF" />
          <circle cx="176" cy="112" r="2.5" fill="#FFFFFF" />
          <circle cx="80" cy="208" r="2.5" fill="#FFFFFF" />
        </g>
      );
    case 'shatter':
      return (
        <g>
          <polygon points="120,72 162,124 148,214 82,196 72,118" fill={accent} fillOpacity="0.2" stroke="#ECFEFF" strokeWidth="1.8" />
          <polyline points="72,118 120,148 162,124" fill="none" stroke="#ECFEFF" strokeWidth="1.5" />
          <polyline points="82,196 120,148 148,214" fill="none" stroke="#ECFEFF" strokeWidth="1.5" />
          <line x1="120" y1="72" x2="120" y2="148" stroke="#ECFEFF" strokeWidth="1.5" />
        </g>
      );
    case 'uv-eye':
      return (
        <g>
          <path d="M52,150 Q120,92 188,150 Q120,208 52,150 Z" fill="none" stroke={ink} strokeWidth="2" />
          <circle cx="120" cy="150" r="24" fill={accent} fillOpacity="0.3" stroke={accent} strokeWidth="2" />
          <circle cx="120" cy="150" r="7" fill="#FFFFFF" />
        </g>
      );
    case 'thermal':
      return (
        <g>
          <circle cx="120" cy="150" r="56" fill={accent} fillOpacity="0.16" stroke={accent} strokeWidth="2" />
          <circle cx="120" cy="150" r="36" fill={accent} fillOpacity="0.28" stroke="#FDBA74" strokeWidth="1.5" />
          <circle cx="120" cy="150" r="14" fill="#FB923C" />
        </g>
      );
    case 'lantern':
      return (
        <g>
          <polygon points="120,74 156,118 148,210 92,210 84,118" fill="none" stroke={accent} strokeWidth="2.2" />
          <circle cx="120" cy="152" r="22" fill={accent} fillOpacity="0.35" stroke={accent} strokeWidth="2" />
          <line x1="120" y1="74" x2="120" y2="210" stroke={accent} strokeWidth="1.2" strokeOpacity="0.7" />
        </g>
      );
    case 'etched-arch':
      return (
        <g>
          {[18, 30, 42, 54, 66].map((r) => (
            <circle key={r} cx="120" cy="150" r={r} fill="none" stroke={accent} strokeWidth="1.1" strokeOpacity="0.8" />
          ))}
          <rect x="76" y="106" width="88" height="88" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.6" transform="rotate(45 120 150)" />
        </g>
      );
    case 'starlight-crest':
      return (
        <g>
          <polygon
            points="120,66 132,134 194,150 132,166 120,234 108,166 46,150 108,134"
            fill={accent}
            fillOpacity="0.32"
            stroke="#FEF08A"
            strokeWidth="2"
          />
          <circle cx="120" cy="150" r="38" fill="none" stroke="#FEF08A" strokeWidth="1.2" strokeDasharray="4 4" />
        </g>
      );
    case 'diecut-frame':
      return (
        <g>
          <polygon points="74,80 166,80 184,150 166,220 74,220 56,150" fill="none" stroke={ink} strokeWidth="2.5" />
          <line x1="56" y1="150" x2="184" y2="150" stroke={ink} strokeWidth="1.2" strokeOpacity="0.4" />
          <line x1="120" y1="80" x2="120" y2="220" stroke={ink} strokeWidth="1.2" strokeOpacity="0.4" />
        </g>
      );
    case 'ghost':
      return (
        <g>
          <polygon points="120,76 168,150 120,224 72,150" fill="none" stroke="#64748B" strokeWidth="1.6" />
          <polygon
            points="120,94 152,150 120,206 88,150"
            fill="#FFFFFF"
            fillOpacity="0.55"
            stroke="#475569"
            strokeWidth="1.5"
            transform={`translate(${phase * 4}, 0)`}
          />
        </g>
      );
    case 'lenticular-pendulum': {
      const swing = phase * 42;
      const counterShift = -phase * 16;
      const phaseHue = phase < 0 ? '#38BDF8' : phase > 0 ? '#FB7185' : '#F8FAFC';
      return (
        <g>
          <path
            d="M 42 166 A 126 126 0 0 0 198 166"
            fill="none"
            stroke="#F8FAFC"
            strokeOpacity="0.25"
            strokeWidth="1.2"
          />
          <ellipse
            cx={120 + counterShift}
            cy="138"
            rx="48"
            ry="16"
            fill="none"
            stroke={phaseHue}
            strokeOpacity="0.55"
            strokeWidth="1.5"
            strokeDasharray="4 5"
            transform={`rotate(${phase * 16} ${120 + counterShift} 138)`}
          />
          <circle cx="120" cy="68" r="6" fill="#F8FAFC" />
          <line x1="120" y1="68" x2={120 + swing} y2="184" stroke="#FAFAFA" strokeWidth="2.5" />
          <circle cx={120 + swing} cy="194" r="21" fill={phaseHue} fillOpacity="0.28" stroke="#FAFAFA" strokeWidth="2.2" />
          <polygon
            points={`${120 + swing},180 ${132 + swing},194 ${120 + swing},208 ${108 + swing},194`}
            fill={phaseHue}
          />
          <circle cx="78" cy="194" r="12" fill="none" stroke="#FAFAFA" strokeOpacity={phase === -1 ? 0.75 : 0.2} strokeWidth="1.2" />
          <circle cx="120" cy="194" r="12" fill="none" stroke="#FAFAFA" strokeOpacity={phase === 0 ? 0.75 : 0.2} strokeWidth="1.2" />
          <circle cx="162" cy="194" r="12" fill="none" stroke="#FAFAFA" strokeOpacity={phase === 1 ? 0.75 : 0.2} strokeWidth="1.2" />
        </g>
      );
    }
    case 'hsr-firefly':
    case 'hsr-kafka':
    case 'hsr-march':
    case 'hsr-evernight':
    case 'hsr-acheron':
    case 'hsr-aventurine':
    case 'hsr-sunday':
    case 'hsr-robin':
    case 'hsr-sparkle':
    case 'hsr-phainon':
    case 'hsr-castorice':
    case 'hsr-herta':
    case 'hsr-cyrene':
      return (
        <g>
          <rect
            x="66"
            y="48"
            width="108"
            height="14"
            fill={ink}
            fillOpacity="0.08"
            stroke={accent}
            strokeOpacity="0.45"
            strokeWidth="0.9"
          />
          <text
            x="120"
            y="57.5"
            textAnchor="middle"
            fontSize="7"
            fontFamily="monospace"
            fontWeight="700"
            fill={ink}
            fillOpacity="0.72"
          >
            PLACEHOLDER · HSR
          </text>
          <polygon
            points="120,74 186,150 120,226 54,150"
            fill={accent}
            fillOpacity="0.14"
            stroke={accent}
            strokeOpacity="0.4"
            strokeWidth="1.4"
          />
          <polygon
            points="120,94 156,150 120,206 84,150"
            fill={accent}
            fillOpacity="0.28"
            stroke={ink}
            strokeWidth="2"
          />
          <circle cx="120" cy="150" r="18" fill="none" stroke={accent} strokeWidth="2" />
          <circle cx="120" cy="150" r="6" fill={ink} />
        </g>
      );
    case 'wildcard':
    default: {
      const offset = phase * 24;
      const phaseTone = phase < 0 ? '#38BDF8' : phase > 0 ? '#F59E0B' : accent;
      return (
        <g>
          <rect x="62" y="92" width="116" height="116" fill="none" stroke="#FAFAFA" strokeWidth="1.4" strokeOpacity="0.35" />
          <rect
            x="78"
            y="108"
            width="84"
            height="84"
            fill="none"
            stroke={phaseTone}
            strokeWidth="1.5"
            strokeOpacity="0.72"
            transform={`translate(${-offset * 0.25}, 0) rotate(${phase * 18} 120 150)`}
          />
          <polygon
            points={`${120 + offset * 0.35},68 ${174 + offset},150 ${120 + offset * 0.35},232 ${66 + offset},150`}
            fill={phaseTone}
            fillOpacity={finishId === 'matte' ? 0.16 : 0.38}
            stroke="#FAFAFA"
            strokeWidth="2.2"
          />
          <circle cx={120 + offset * 0.65} cy="150" r="15" fill="#FAFAFA" fillOpacity="0.92" />
        </g>
      );
    }
  }
}
