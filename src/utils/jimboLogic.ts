import { BALATRO_LEGENDARY_IDS, CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { OwnedCardInstance } from '../types/cards';
import { getJimboLineAudioKind, type JimboSpeechClipKind } from './balatroAudioMap';

export const JIMBO_SPRITE_URL =
  'https://balatrowiki.org/images/Joker.png';
export const JIMBO_FALLBACK_SPRITE_URL =
  'https://balatrowiki.org/images/Joker.png';

export interface JimboTextSegment {
  text: string;
  bold?: boolean;
  color?: string;
}

export interface JimboDialogueLine {
  id: string;
  segments: JimboTextSegment[];
  typingSpeedMs?: number;
}

export interface JimboChoiceOption {
  id: string;
  label: string;
  variant?: 'primary' | 'secondary';
}

export interface JimboScript {
  id: string;
  speakerName?: string;
  imageUrl?: string;
  fallbackImageUrl?: string;
  appearInputLockMs?: number;
  lines: JimboDialogueLine[];
  choices?: JimboChoiceOption[];
}

export const JIMBO_PACK_EVENT_INPUT_LOCK_MS = 1750;

export function isJimboInputLocked(
  openedAtMs: number | null,
  nowMs: number,
  lockMs = 0
): boolean {
  if (openedAtMs === null || !Number.isFinite(lockMs) || lockMs <= 0) return false;
  return nowMs - openedAtMs < lockMs;
}

export interface JimboBurnHole {
  cx: number;
  cy: number;
  delay: number;
  maxRadius: number;
  ringColor: string;
}

/**
 * Deterministic multi-hole burn pattern spanning [0..1] x [0..1] objectBoundingBox.
 * When burnAmount = 0, every hole has radius 0 (Jimbo 100% intact).
 * When burnAmount = 1, union of holes completely covers [0..1] x [0..1] (Jimbo 100% burned away).
 * Appearing runs burnAmount 1 -> 0 (inverted burn); Disappearing runs burnAmount 0 -> 1 (forward burn).
 */
export const JIMBO_BURN_HOLES: JimboBurnHole[] = [
  { cx: 0.5, cy: 0.5, delay: 0.0, maxRadius: 0.42, ringColor: '#FF5500' },
  { cx: 0.24, cy: 0.28, delay: 0.07, maxRadius: 0.38, ringColor: '#F97316' },
  { cx: 0.78, cy: 0.25, delay: 0.09, maxRadius: 0.40, ringColor: '#FACC15' },
  { cx: 0.22, cy: 0.74, delay: 0.11, maxRadius: 0.40, ringColor: '#FF5500' },
  { cx: 0.76, cy: 0.76, delay: 0.06, maxRadius: 0.42, ringColor: '#FB923C' },
  { cx: 0.52, cy: 0.14, delay: 0.14, maxRadius: 0.36, ringColor: '#FACC15' },
  { cx: 0.48, cy: 0.88, delay: 0.13, maxRadius: 0.36, ringColor: '#FF5500' },
  { cx: 0.12, cy: 0.52, delay: 0.16, maxRadius: 0.36, ringColor: '#FB923C' },
  { cx: 0.88, cy: 0.50, delay: 0.15, maxRadius: 0.36, ringColor: '#FACC15' },
  { cx: 0.05, cy: 0.08, delay: 0.20, maxRadius: 0.34, ringColor: '#F97316' },
  { cx: 0.95, cy: 0.08, delay: 0.22, maxRadius: 0.34, ringColor: '#FF5500' },
  { cx: 0.05, cy: 0.94, delay: 0.21, maxRadius: 0.34, ringColor: '#FACC15' },
  { cx: 0.95, cy: 0.94, delay: 0.19, maxRadius: 0.34, ringColor: '#F97316' },
  { cx: 0.38, cy: 0.38, delay: 0.04, maxRadius: 0.35, ringColor: '#FACC15' },
  { cx: 0.65, cy: 0.60, delay: 0.05, maxRadius: 0.36, ringColor: '#FF5500' },
];

export function computeBurnHoleRadius(hole: JimboBurnHole, burnAmount: number): number {
  const clamped = Math.max(0, Math.min(1, burnAmount));
  if (clamped <= hole.delay) return 0;
  const localT = Math.min(1, (clamped - hole.delay) / Math.max(0.05, 1 - hole.delay));
  // Smooth ease-out expansion for burn-out (and smooth reverse closing when inverted)
  const eased = 1 - Math.pow(1 - localT, 1.5);
  return hole.maxRadius * eased;
}

export function getDialogueLineCharCount(line: JimboDialogueLine): number {
  return line.segments.reduce((sum, seg) => sum + seg.text.length, 0);
}

export interface SlicedJimboSegment extends JimboTextSegment {
  startCharIndex: number;
}

export function sliceSegmentsAtCharCount(
  segments: JimboTextSegment[],
  visibleChars: number
): SlicedJimboSegment[] {
  const result: SlicedJimboSegment[] = [];
  let remaining = Math.max(0, Math.floor(visibleChars));
  let globalOffset = 0;

  for (const seg of segments) {
    if (remaining <= 0) break;
    const take = Math.min(seg.text.length, remaining);
    if (take > 0) {
      result.push({
        text: seg.text.slice(0, take),
        bold: seg.bold,
        color: seg.color,
        startCharIndex: globalOffset,
      });
    }
    remaining -= take;
    globalOffset += seg.text.length;
  }

  return result;
}

export function getAudioForJimboDialogueStep(lineIndex: number): JimboSpeechClipKind {
  return getJimboLineAudioKind(lineIndex);
}

export const BALATRO_INTRO_SCRIPT: JimboScript = {
  id: 'balatro-intro',
  speakerName: 'JIMBO',
  imageUrl: JIMBO_SPRITE_URL,
  fallbackImageUrl: JIMBO_FALLBACK_SPRITE_URL,
  lines: [
    {
      id: 'intro-1',
      segments: [
        { text: '¡Hola, fan de ' },
        { text: 'Balatro', bold: true, color: '#DC2626' },
        { text: '! Ya me conoces, soy ' },
        { text: 'Jimbo', bold: true, color: '#EAB308' },
        { text: '.' },
      ],
    },
    {
      id: 'intro-2',
      segments: [
        { text: '¿Te sorprende encontrarme aquí? He salido un momento de mi mesa para colarme en tu estudio.' },
      ],
    },
    {
      id: 'intro-3',
      segments: [
        { text: 'Veo que ya has abierto bastante camino... ahora tienes ante ti el ' },
        { text: 'Sobre Balatro', bold: true, color: '#B91C1C' },
        { text: ' exclusivo.' },
      ],
    },
    {
      id: 'intro-4',
      segments: [
        { text: '¿Te crees capaz de conseguir los ' },
        { text: '150 comodines', bold: true, color: '#7C3AED' },
        { text: ' y dorar cada funda del ' },
        { text: 'Libro Balatro', bold: true, color: '#0284C7' },
        { text: '?' },
      ],
    },
    {
      id: 'intro-5',
      segments: [
        { text: '¡Que empiecen los multiplicadores! Rasga ese sobre y veamos si te sale un ' },
        { text: 'Negativo', bold: true, color: '#4338CA' },
        { text: '.' },
      ],
    },
  ],
};

export const BALATRO_PACK_EVENT_SCRIPT: JimboScript = {
  id: 'balatro-pack-event',
  speakerName: 'JIMBO',
  imageUrl: JIMBO_SPRITE_URL,
  fallbackImageUrl: JIMBO_FALLBACK_SPRITE_URL,
  appearInputLockMs: JIMBO_PACK_EVENT_INPUT_LOCK_MS,
  lines: [
    {
      id: 'pack-event-1',
      typingSpeedMs: 24,
      segments: [
        { text: '¡Epa! Qué casualidad colarme en este sobre. Ya me conoces, soy ' },
        { text: 'Jimbo', bold: true, color: '#EAB308' },
        { text: '.' },
      ],
    },
    {
      id: 'pack-event-2',
      typingSpeedMs: 24,
      segments: [
        { text: 'He dejado listos unos sobres con mis ' },
        { text: '150 comodines', bold: true, color: '#7C3AED' },
        { text: ' para ver de qué pasta estás hecho.' },
      ],
    },
    {
      id: 'pack-event-3',
      typingSpeedMs: 24,
      segments: [
        { text: '¡' },
        { text: 'Nos vemos en el menú de selección de sobres', bold: true, color: '#DC2626' },
        { text: ', no faltes!' },
      ],
    },
  ],
};

const BALATRO_LEGENDARY_SET = new Set(BALATRO_LEGENDARY_IDS);

export function buildBalatroPackCornerComment(cards: OwnedCardInstance[]): JimboDialogueLine {
  if (cards.length === 0) {
    return {
      id: 'corner-empty',
      typingSpeedMs: 22,
      segments: [
        { text: '¡Vaya sobre más tímido! Abre otro y vemos qué ' },
        { text: 'comodines', bold: true, color: '#DC2626' },
        { text: ' saltan.' },
      ],
    };
  }

  const bestCard = cards.reduce((best, cur) =>
    FINISH_MAP[cur.finishId].order > FINISH_MAP[best.finishId].order ? cur : best
  );
  const bestDef = CARD_MAP[bestCard.cardId];
  const bestFinish = FINISH_MAP[bestCard.finishId];

  const legendaryCard = cards.find((c) => BALATRO_LEGENDARY_SET.has(c.cardId));
  if (legendaryCard) {
    const legDef = CARD_MAP[legendaryCard.cardId];
    return {
      id: `corner-leg-${legendaryCard.cardId}`,
      typingSpeedMs: 22,
      segments: [
        { text: '¡Alto ahí, socio! ¿Acabas de sacar a ' },
        { text: legDef?.title ?? 'un Legendario', bold: true, color: '#EAB308' },
        { text: '? ¡Eso rompe la banca entera!' },
      ],
    };
  }

  if (bestCard.finishId === 'lenticular') {
    return {
      id: `corner-lent-${bestCard.cardId}`,
      typingSpeedMs: 22,
      segments: [
        { text: '¡Ojo al dato! Un ' },
        { text: bestDef?.title ?? 'Comodín', bold: true, color: '#0284C7' },
        { text: ' en ' },
        { text: 'Lenticular', bold: true, color: '#7C3AED' },
        { text: '. ¡La envidia del casino!' },
      ],
    };
  }

  if (bestFinish.tier === 'Mítica') {
    return {
      id: `corner-mythic-${bestCard.cardId}`,
      typingSpeedMs: 22,
      segments: [
        { text: '¡Menuda locura! ' },
        { text: bestDef?.title ?? 'Ese comodín', bold: true, color: '#4338CA' },
        { text: ' brilla a nivel ' },
        { text: 'Negativo', bold: true, color: '#DC2626' },
        { text: '. ¡Sigue así!' },
      ],
    };
  }

  if (bestFinish.tier === 'Ultra Rara') {
    return {
      id: `corner-ultra-${bestCard.cardId}`,
      typingSpeedMs: 22,
      segments: [
        { text: '¡'+ (bestDef?.title ?? 'Vaya joya') + ' ', bold: true, color: '#DB2777' },
        { text: 'Holográfico! Con esa mano te pago hasta las fichas del café.' },
      ],
    };
  }

  if (bestFinish.tier === 'Rara') {
    return {
      id: `corner-rare-${bestCard.cardId}`,
      typingSpeedMs: 22,
      segments: [
        { text: '¡Polícromo en mesa con ' },
        { text: bestDef?.title ?? 'este comodín', bold: true, color: '#7C3AED' },
        { text: '! Los multiplicadores están echando humo.' },
      ],
    };
  }

  const iconicMatch = cards.find((c) =>
    ['bal-001-joker', 'bal-038-gros-michel', 'bal-061-cavendish', 'bal-123-blueprint', 'bal-138-brainstorm', 'bal-046-egg'].includes(
      c.cardId
    )
  );
  if (iconicMatch) {
    const icDef = CARD_MAP[iconicMatch.cardId];
    if (iconicMatch.cardId === 'bal-038-gros-michel') {
      return {
        id: 'corner-banana',
        typingSpeedMs: 22,
        segments: [
          { text: '¡Cuidado con ' },
          { text: 'Gros Michel', bold: true, color: '#EAB308' },
          { text: '! Disfrútalo antes de que diga "Extinto".' },
        ],
      };
    }
    if (iconicMatch.cardId === 'bal-061-cavendish') {
      return {
        id: 'corner-cavendish',
        typingSpeedMs: 22,
        segments: [
          { text: '¡Una ' },
          { text: 'Cavendish', bold: true, color: '#EAB308' },
          { text: ' fresquita! Un x3 que nunca viene mal en la manga.' },
        ],
      };
    }
    if (iconicMatch.cardId === 'bal-123-blueprint' || iconicMatch.cardId === 'bal-138-brainstorm') {
      return {
        id: `corner-copy-${iconicMatch.cardId}`,
        typingSpeedMs: 22,
        segments: [
          { text: '¿' },
          { text: icDef?.title ?? 'Copia maestra', bold: true, color: '#2563EB' },
          { text: '? Tú sabes perfectamente dónde colocar ese comodín.' },
        ],
      };
    }
    if (iconicMatch.cardId === 'bal-001-joker') {
      return {
        id: 'corner-jimbo-self',
        typingSpeedMs: 22,
        segments: [
          { text: '¡Mira qué guapo he salido en ' },
          { text: 'mi propia carta', bold: true, color: '#EAB308' },
          { text: '! +4 Multi de pura simpatía.' },
        ],
      };
    }
    if (iconicMatch.cardId === 'bal-046-egg') {
      return {
        id: 'corner-egg',
        typingSpeedMs: 22,
        segments: [
          { text: '¡Un ' },
          { text: 'Huevo', bold: true, color: '#EAB308' },
          { text: '! Guárdalo bien que en un par de rondas vale su peso en oro.' },
        ],
      };
    }
  }

  if (bestFinish.tier === 'Especial') {
    return {
      id: `corner-foil-${bestCard.cardId}`,
      typingSpeedMs: 22,
      segments: [
        { text: 'Nada mal ese ' },
        { text: bestDef?.title ?? 'comodín', bold: true, color: '#0284C7' },
        { text: ' con brillo ' },
        { text: 'Foil', bold: true, color: '#2563EB' },
        { text: '. ¡Vamos cogiendo ritmo!' },
      ],
    };
  }

  return {
    id: `corner-std-${bestCard.cardId}`,
    typingSpeedMs: 22,
    segments: [
      { text: 'Bueno, ' },
      { text: bestDef?.title ?? 'esos comodines', bold: true, color: '#DC2626' },
      { text: ' cumplen para calentar muñeca. ¡Tira otro sobre y buscamos oro!' },
    ],
  };
}

export const DAGLATRO_MUSIC_PROMPT_SCRIPT: JimboScript = {
  id: 'daglatro-music-prompt',
  speakerName: 'JIMBO',
  imageUrl: JIMBO_SPRITE_URL,
  fallbackImageUrl: JIMBO_FALLBACK_SPRITE_URL,
  lines: [
    {
      id: 'daglatro-music-q-1',
      typingSpeedMs: 22,
      segments: [
        { text: '¡Alto ahí, socio! Veo que es tu ' },
        { text: 'primera vez en DAGlatro', bold: true, color: '#DC2626' },
        { text: '. ¿Quieres que ponga ' },
        { text: 'música de fondo', bold: true, color: '#EAB308' },
        { text: ' mientras juegas?' },
      ],
    },
  ],
  choices: [
    { id: 'yes', label: 'Sí, poner música', variant: 'primary' },
    { id: 'no', label: 'No, sin música', variant: 'secondary' },
  ],
};



