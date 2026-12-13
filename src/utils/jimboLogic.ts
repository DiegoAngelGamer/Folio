import { getJimboLineAudioKind, type JimboSpeechClipKind } from './balatroAudioMap';

export const JIMBO_SPRITE_URL =
  'https://static.wikia.nocookie.net/balatrogame/images/e/ef/Joker.png';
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

export interface JimboScript {
  id: string;
  speakerName?: string;
  imageUrl?: string;
  fallbackImageUrl?: string;
  lines: JimboDialogueLine[];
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

