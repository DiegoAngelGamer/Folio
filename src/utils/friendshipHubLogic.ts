import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { FinishId, FriendshipSealId, OwnedCardInstance, RarityTier } from '../types/cards';
import { normalizeCodeLite } from './profileSocialExtras';

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------
const SAFE_ID_RE = /^[a-zA-Z0-9._:-]{1,96}$/;
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function getLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(now: Date = new Date()): string {
  const copy = new Date(now.getTime());
  copy.setDate(copy.getDate() - 1);
  return getLocalDateKey(copy);
}

export function getIsoWeekKey(now: Date = new Date()): string {
  const target = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNr = (target.getUTCDay() + 6) % 7;
  target.setUTCDate(target.getUTCDate() - dayNr + 3);
  const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4));
  const diff = target.getTime() - firstThursday.getTime();
  const week = 1 + Math.round(diff / (7 * 86_400_000));
  return `${target.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// 1. Recado / Sobre diario («Paquete de amigo»)
// ---------------------------------------------------------------------------
export type FriendGiftMotifId =
  | 'corazones'
  | 'fuegos'
  | 'estrellas'
  | 'trebol'
  | 'corona'
  | 'navidad';

export interface FriendGiftMotifDef {
  id: FriendGiftMotifId;
  emoji: string;
  label: string;
  gradientCss: string;
  borderHex: string;
}

export const FRIEND_GIFT_MOTIFS: readonly FriendGiftMotifDef[] = [
  {
    id: 'corazones',
    emoji: '💕',
    label: 'Corazones',
    gradientCss: 'linear-gradient(135deg, #BE123C 0%, #FB7185 52%, #FDE047 100%)',
    borderHex: '#FB7185',
  },
  {
    id: 'fuegos',
    emoji: '🔥',
    label: 'Puro Fuego',
    gradientCss: 'linear-gradient(135deg, #7C2D12 0%, #EA580C 52%, #FACC15 100%)',
    borderHex: '#FB923C',
  },
  {
    id: 'estrellas',
    emoji: '✨',
    label: 'Estelar',
    gradientCss: 'linear-gradient(135deg, #1E1B4B 0%, #4F46E5 55%, #38BDF8 100%)',
    borderHex: '#818CF8',
  },
  {
    id: 'trebol',
    emoji: '🍀',
    label: 'Buena Suerte',
    gradientCss: 'linear-gradient(135deg, #064E3B 0%, #10B981 55%, #A7F3D0 100%)',
    borderHex: '#34D399',
  },
  {
    id: 'corona',
    emoji: '👑',
    label: 'Edición VIP',
    gradientCss: 'linear-gradient(135deg, #422006 0%, #CA8A04 52%, #FEF08A 100%)',
    borderHex: '#FACC15',
  },
  {
    id: 'navidad',
    emoji: '🎄',
    label: 'Festivo',
    gradientCss: 'linear-gradient(135deg, #064E3B 0%, #DC2626 55%, #FDE047 100%)',
    borderHex: '#FDE047',
  },
] as const;

export const FRIEND_GIFT_MOTIF_MAP: Record<FriendGiftMotifId, FriendGiftMotifDef> =
  Object.fromEntries(FRIEND_GIFT_MOTIFS.map((m) => [m.id, m])) as Record<
    FriendGiftMotifId,
    FriendGiftMotifDef
  >;

export const FRIEND_GIFT_SERIES_OPTIONS: readonly { id: string; label: string }[] = [
  { id: 'any', label: 'Sorpresa (todas las series)' },
  { id: 'Pokémon', label: 'Pokémon' },
  { id: 'Xenoblade', label: 'Xenoblade' },
  { id: 'VTubers', label: 'VTubers' },
  { id: 'Ado', label: 'Ado' },
  { id: 'DDLC', label: 'DDLC' },
  { id: 'Ace Attorney', label: 'Ace Attorney' },
  { id: 'Honkai: Star Rail', label: 'Honkai: Star Rail' },
  { id: 'Umamusume', label: 'Umamusume' },
  { id: 'Warframe', label: 'Warframe' },
  { id: "Hell's Paradise", label: "Hell's Paradise" },
  { id: 'Balatro', label: 'Balatro' },
  { id: 'Matemáticas', label: 'Matemáticas' },
];

export const MAX_FRIEND_GIFT_NOTE_LEN = 100;
export const FRIEND_GIFT_CARD_COUNT = 3;
export const MAX_PENDING_FRIEND_GIFTS = 30;
export const MAX_SENT_GIFT_OPENED_RECEIPTS = 150;

export interface FriendGiftPayload {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  series: string;
  motif: FriendGiftMotifId;
  note: string;
  dateKey: string;
  createdAt: number;
}

export interface FriendGiftOpenedReceipt {
  giftId: string;
  fromId: string;
  openerId: string;
  openerName: string;
  cards: OwnedCardInstance[];
  openedAt: number;
}

export function canSendDailyGiftToday(
  lastSentDate: string | undefined,
  now: Date = new Date()
): boolean {
  if (!lastSentDate || !DATE_KEY_RE.test(lastSentDate)) return true;
  return lastSentDate !== getLocalDateKey(now);
}

export function computeNextGiftStreak(
  lastSentDate: string | undefined,
  currentStreak: number | undefined,
  now: Date = new Date()
): { streak: number; dateKey: string } {
  const today = getLocalDateKey(now);
  const yesterday = getYesterdayDateKey(now);
  const prev = Math.max(0, Math.floor(currentStreak ?? 0));
  if (lastSentDate === today) {
    return { streak: Math.max(1, prev), dateKey: today };
  }
  if (lastSentDate === yesterday) {
    return { streak: prev + 1, dateKey: today };
  }
  return { streak: 1, dateKey: today };
}

export interface FriendGiftStreakEntry {
  streak: number;
  lastSentDate: string;
}

export function canSendGiftToFriendToday(
  byFriend: Record<string, FriendGiftStreakEntry> | undefined,
  friendId: string,
  now: Date = new Date()
): boolean {
  const key = normalizeCodeLite(friendId);
  if (!key) return false;
  const entry = byFriend?.[key];
  if (!entry || !entry.lastSentDate) return true;
  return entry.lastSentDate !== getLocalDateKey(now);
}

export function getDisplayFriendStreak(
  entry: FriendGiftStreakEntry | undefined,
  now: Date = new Date()
): number {
  if (!entry || !entry.lastSentDate) return 0;
  const today = getLocalDateKey(now);
  const yesterday = getYesterdayDateKey(now);
  if (entry.lastSentDate === today || entry.lastSentDate === yesterday) {
    return Math.max(0, Math.floor(entry.streak));
  }
  return 0;
}

export function computeNextFriendGiftStreak(
  entry: FriendGiftStreakEntry | undefined,
  now: Date = new Date()
): FriendGiftStreakEntry {
  const res = computeNextGiftStreak(entry?.lastSentDate, entry?.streak, now);
  return { streak: res.streak, lastSentDate: res.dateKey };
}

export interface StreakFlameTier {
  id: string;
  minDays: number;
  name: string;
  shortTag: string;
  primaryColor: string;
  secondaryColor: string;
  glowRgba: string;
  textColorClass: string;
  animClass: string;
  auraClass: string;
}

export const STREAK_FLAME_TIERS: readonly StreakFlameTier[] = [
  {
    id: 'ash',
    minDays: 0,
    name: 'Ceniza Dormida',
    shortTag: 'Sin llama',
    primaryColor: '#64748B',
    secondaryColor: '#94A3B8',
    glowRgba: 'rgba(100,116,139,0.2)',
    textColorClass: 'text-[#64748B] dark:text-[#94A3B8]',
    animClass: '',
    auraClass: '',
  },
  {
    id: 'spark',
    minDays: 1,
    name: 'Chispa Ámbar',
    shortTag: 'Chispa',
    primaryColor: '#F59E0B',
    secondaryColor: '#FDE047',
    glowRgba: 'rgba(245,158,11,0.45)',
    textColorClass: 'text-amber-600 dark:text-amber-400',
    animClass: 'flame-anim-flicker',
    auraClass: '',
  },
  {
    id: 'solar',
    minDays: 3,
    name: 'Llama Solar',
    shortTag: 'Solar',
    primaryColor: '#EA580C',
    secondaryColor: '#FACC15',
    glowRgba: 'rgba(234,88,12,0.58)',
    textColorClass: 'text-orange-600 dark:text-orange-400',
    animClass: 'flame-anim-dance',
    auraClass: 'ring-1 ring-orange-400/40',
  },
  {
    id: 'crimson',
    minDays: 7,
    name: 'Flama Carmesí',
    shortTag: 'Carmesí',
    primaryColor: '#E11D48',
    secondaryColor: '#FB923C',
    glowRgba: 'rgba(225,29,72,0.65)',
    textColorClass: 'text-rose-600 dark:text-rose-400',
    animClass: 'flame-anim-blaze',
    auraClass: 'ring-1 ring-rose-500/50',
  },
  {
    id: 'cobalt',
    minDays: 14,
    name: 'Fuego Cobalto',
    shortTag: 'Cobalto',
    primaryColor: '#0EA5E9',
    secondaryColor: '#67E8F9',
    glowRgba: 'rgba(14,165,233,0.72)',
    textColorClass: 'text-sky-600 dark:text-sky-400',
    animClass: 'flame-anim-jet',
    auraClass: 'ring-1 ring-sky-400/60',
  },
  {
    id: 'jade',
    minDays: 30,
    name: 'Llama Esmeralda',
    shortTag: 'Esmeralda',
    primaryColor: '#10B981',
    secondaryColor: '#A7F3D0',
    glowRgba: 'rgba(16,185,129,0.75)',
    textColorClass: 'text-emerald-600 dark:text-emerald-400',
    animClass: 'flame-anim-mystic',
    auraClass: 'ring-1 ring-emerald-400/65',
  },
  {
    id: 'amethyst',
    minDays: 60,
    name: 'Fuego Amatista',
    shortTag: 'Amatista',
    primaryColor: '#A855F7',
    secondaryColor: '#F472B6',
    glowRgba: 'rgba(168,85,247,0.78)',
    textColorClass: 'text-purple-600 dark:text-purple-300',
    animClass: 'flame-anim-arcane',
    auraClass: 'ring-2 ring-purple-400/65',
  },
  {
    id: 'aurora',
    minDays: 100,
    name: 'Llama Aurora',
    shortTag: 'Aurora',
    primaryColor: '#22D3EE',
    secondaryColor: '#F43F5E',
    glowRgba: 'rgba(34,211,238,0.8)',
    textColorClass: 'text-cyan-500 dark:text-cyan-300',
    animClass: 'flame-anim-aurora',
    auraClass: 'ring-2 ring-cyan-300/75',
  },
  {
    id: 'crown',
    minDays: 180,
    name: 'Corona Celestial',
    shortTag: 'Celestial',
    primaryColor: '#FDE047',
    secondaryColor: '#FFFFFF',
    glowRgba: 'rgba(253,224,71,0.9)',
    textColorClass: 'text-yellow-600 dark:text-yellow-200',
    animClass: 'flame-anim-crown',
    auraClass: 'ring-2 ring-yellow-300/90',
  },
  {
    id: 'supernova',
    minDays: 365,
    name: 'Supernova Eterna',
    shortTag: 'Eterna',
    primaryColor: '#FB7185',
    secondaryColor: '#38BDF8',
    glowRgba: 'rgba(251,113,133,0.95)',
    textColorClass: 'text-fuchsia-500 dark:text-fuchsia-300',
    animClass: 'flame-anim-supernova',
    auraClass: 'ring-2 ring-fuchsia-400',
  },
] as const;

export function resolveStreakFlameTier(days: number): {
  current: StreakFlameTier;
  next: StreakFlameTier | null;
  progressPct: number;
} {
  const safe = Math.max(0, Math.floor(days));
  let idx = 0;
  for (let i = 0; i < STREAK_FLAME_TIERS.length; i += 1) {
    if (safe >= STREAK_FLAME_TIERS[i].minDays) idx = i;
  }
  const current = STREAK_FLAME_TIERS[idx];
  const next = STREAK_FLAME_TIERS[idx + 1] ?? null;
  const progressPct = next
    ? Math.min(100, Math.round(((safe - current.minDays) / Math.max(1, next.minDays - current.minDays)) * 100))
    : 100;
  return { current, next, progressPct };
}

export function sanitizeFriendGift(raw: unknown): FriendGiftPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && SAFE_ID_RE.test(obj.id) ? obj.id : '';
  const fromId = normalizeCodeLite(obj.fromId);
  const toId = normalizeCodeLite(obj.toId);
  if (!id || !fromId || !toId || fromId === toId) return null;
  const motif: FriendGiftMotifId =
    typeof obj.motif === 'string' && obj.motif in FRIEND_GIFT_MOTIF_MAP
      ? (obj.motif as FriendGiftMotifId)
      : 'estrellas';
  const rawSeries = cleanText(obj.series, 40) || 'any';
  const validSeries = FRIEND_GIFT_SERIES_OPTIONS.some((s) => s.id === rawSeries)
    ? rawSeries
    : 'any';
  const fromName = cleanText(obj.fromName, 24) || 'Coleccionista';
  const note = cleanText(obj.note, MAX_FRIEND_GIFT_NOTE_LEN);
  const dateKey =
    typeof obj.dateKey === 'string' && DATE_KEY_RE.test(obj.dateKey)
      ? obj.dateKey
      : getLocalDateKey();
  const createdAt =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
      ? Math.min(Date.now() + 5 * 60_000, Math.max(0, Math.floor(obj.createdAt)))
      : Date.now();
  return { id, fromId, fromName, toId, series: validSeries, motif, note, dateKey, createdAt };
}

export function sanitizeFriendGiftOpenedReceipt(raw: unknown): FriendGiftOpenedReceipt | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const giftId = typeof obj.giftId === 'string' && SAFE_ID_RE.test(obj.giftId) ? obj.giftId : '';
  const fromId = normalizeCodeLite(obj.fromId);
  const openerId = normalizeCodeLite(obj.openerId);
  if (!giftId || !fromId || !openerId || fromId === openerId) return null;

  const openerName = cleanText(obj.openerName, 24) || 'Coleccionista';
  const rawCards = Array.isArray(obj.cards) ? obj.cards : [];
  const cards: OwnedCardInstance[] = [];
  const seenInstances = new Set<string>();
  const nowIso = new Date().toISOString();

  for (let i = 0; i < rawCards.length; i += 1) {
    const item = rawCards[i];
    if (!item || typeof item !== 'object') continue;
    const c = item as Record<string, unknown>;
    const cardId = typeof c.cardId === 'string' && CARD_MAP[c.cardId] ? c.cardId : '';
    const finishId =
      typeof c.finishId === 'string' && c.finishId in FINISH_MAP
        ? (c.finishId as FinishId)
        : null;
    if (!cardId || !finishId) continue;

    const rawInstId =
      typeof c.instanceId === 'string' && SAFE_ID_RE.test(c.instanceId)
        ? c.instanceId
        : `fgopen_${giftId}_${i}`;
    if (seenInstances.has(rawInstId)) continue;
    seenInstances.add(rawInstId);

    const serial =
      typeof c.serial === 'number' && Number.isFinite(c.serial) && c.serial >= 1
        ? Math.min(999_999, Math.floor(c.serial))
        : 1;
    const pulledAt =
      typeof c.pulledAt === 'string' && c.pulledAt.trim().length > 0
        ? c.pulledAt.trim().slice(0, 40)
        : nowIso;

    cards.push({
      instanceId: rawInstId,
      cardId,
      finishId,
      serial,
      pulledAt,
    });
    if (cards.length >= FRIEND_GIFT_CARD_COUNT) break;
  }

  if (cards.length === 0) return null;

  const openedAt =
    typeof obj.openedAt === 'number' && Number.isFinite(obj.openedAt)
      ? Math.min(Date.now() + 5 * 60_000, Math.max(0, Math.floor(obj.openedAt)))
      : Date.now();

  return { giftId, fromId, openerId, openerName, cards, openedAt };
}

const GIFT_FINISH_POOL: ReadonlyArray<{ id: FinishId; weight: number }> = [
  { id: 'glossy', weight: 22 },
  { id: 'metallic-foil', weight: 18 },
  { id: 'holo', weight: 16 },
  { id: 'refractor', weight: 13 },
  { id: 'cosmos-holo', weight: 10 },
  { id: 'cracked-ice', weight: 8 },
  { id: 'starlight', weight: 6 },
  { id: 'corazones', weight: 4 },
  { id: 'lenticular', weight: 3 },
];

export function rollFriendPackCards(
  series: string,
  rng: () => number = Math.random
): OwnedCardInstance[] {
  const allDefs = Object.values(CARD_MAP).filter((c) => !c.isWildcard);
  const matching =
    series && series !== 'any'
      ? allDefs.filter((c) => c.series.toLowerCase() === series.toLowerCase())
      : allDefs;
  const pool = matching.length >= FRIEND_GIFT_CARD_COUNT ? matching : allDefs;
  if (pool.length === 0) return [];

  const totalWeight = GIFT_FINISH_POOL.reduce((s, f) => s + f.weight, 0);
  const pickFinish = (slotIdx: number): FinishId => {
    // Guarantee at least one exciting finish on the 3rd card
    if (slotIdx === FRIEND_GIFT_CARD_COUNT - 1) {
      const r = rng();
      if (r < 0.14) return 'corazones';
      if (r < 0.28) return 'lenticular';
      if (r < 0.55) return 'starlight';
      return 'cosmos-holo';
    }
    let roll = rng() * totalWeight;
    for (const item of GIFT_FINISH_POOL) {
      roll -= item.weight;
      if (roll <= 0) return item.id;
    }
    return 'holo';
  };

  const out: OwnedCardInstance[] = [];
  const chosenIds = new Set<string>();
  const nowIso = new Date().toISOString();

  for (let i = 0; i < FRIEND_GIFT_CARD_COUNT; i += 1) {
    let picked = pool[Math.floor(rng() * pool.length) % pool.length];
    for (let retry = 0; retry < 12; retry += 1) {
      if (!chosenIds.has(picked.id)) break;
      picked = pool[Math.floor(rng() * pool.length) % pool.length];
    }
    chosenIds.add(picked.id);
    const finishId = pickFinish(i);
    const safeFinish: FinishId = FINISH_MAP[finishId] ? finishId : 'holo';
    out.push({
      instanceId: `fg_${Date.now().toString(36)}_${i}_${Math.floor(rng() * 1e6).toString(36)}`,
      cardId: picked.id,
      finishId: safeFinish,
      serial: Math.max(1, Math.floor(rng() * 999) + 1),
      pulledAt: nowIso,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// 2. Muro de hits
// ---------------------------------------------------------------------------
export type HitReactionId = 'clap' | 'fire' | 'envy';

export const HIT_REACTIONS: ReadonlyArray<{ id: HitReactionId; emoji: string; label: string }> = [
  { id: 'clap', emoji: '👏', label: 'Aplauso' },
  { id: 'fire', emoji: '🔥', label: 'Fuego' },
  { id: 'envy', emoji: '👀', label: 'Envidia sana' },
] as const;

export function isValidHitReactionId(val: unknown): val is HitReactionId {
  return val === 'clap' || val === 'fire' || val === 'envy';
}

export type HitKind = 'pull' | 'set_complete' | 'milestone';

export interface HitEventPayload {
  id: string;
  playerId: string;
  username: string;
  kind: HitKind;
  headline: string;
  cardId?: string;
  finishId?: FinishId;
  createdAt: number;
}

export const MAX_HITS_FEED = 40;

export function isHitWorthyPull(cardId: string, finishId: FinishId): boolean {
  const def = CARD_MAP[cardId];
  const fin = FINISH_MAP[finishId];
  if (!def || !fin) return false;
  if (def.isProdigious || fin.tier === 'Mítica') return true;
  if (
    finishId === 'lenticular' ||
    finishId === 'ghost-rare' ||
    finishId === 'oro-macizo' ||
    finishId === 'navidena' ||
    finishId === 'fuegos-artificiales' ||
    finishId === 'corazones' ||
    finishId === 'lazo-carmesi' ||
    finishId === 'petalo-sakura' ||
    finishId === 'constelacion-duo' ||
    finishId === 'die-cut' ||
    finishId === 'starlight'
  ) {
    return true;
  }
  return fin.order >= 18;
}

export function sanitizeHitEvent(raw: unknown): HitEventPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && SAFE_ID_RE.test(obj.id) ? obj.id : '';
  const playerId = normalizeCodeLite(obj.playerId);
  const headline = cleanText(obj.headline, 140);
  if (!id || !playerId || !headline) return null;
  const username = cleanText(obj.username, 24) || 'Coleccionista';
  const kind: HitKind =
    obj.kind === 'pull' || obj.kind === 'set_complete' || obj.kind === 'milestone'
      ? obj.kind
      : 'pull';
  const cardId =
    typeof obj.cardId === 'string' && CARD_MAP[obj.cardId] ? obj.cardId : undefined;
  const finishId =
    typeof obj.finishId === 'string' && obj.finishId in FINISH_MAP
      ? (obj.finishId as FinishId)
      : undefined;
  const createdAt =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
      ? Math.min(Date.now() + 5 * 60_000, Math.max(0, Math.floor(obj.createdAt)))
      : Date.now();
  return { id, playerId, username, kind, headline, cardId, finishId, createdAt };
}

export function mergeHitsFeed(
  existing: HitEventPayload[],
  incoming: HitEventPayload
): HitEventPayload[] {
  if (existing.some((h) => h.id === incoming.id)) return existing;
  return [incoming, ...existing]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, MAX_HITS_FEED);
}

// ---------------------------------------------------------------------------
// 3. Álbum / Vitrina Cooperativa
// ---------------------------------------------------------------------------
export const MAX_COOP_MEMBERS = 4;
export const MAX_COOP_CARDS_PER_MEMBER = 4;
export const MAX_COOP_BOARDS = 8;

export interface CoopCardItem {
  instanceId: string;
  cardId: string;
  finishId: FinishId;
  serial: number;
}

export interface CoopMemberContribution {
  boardId: string;
  boardTitle: string;
  playerId: string;
  username: string;
  cards: CoopCardItem[];
  updatedAt: number;
}

export interface CoopBoardInvite {
  boardId: string;
  boardTitle: string;
  fromId: string;
  fromName: string;
  createdAt: number;
}

export interface CoopBoardView {
  boardId: string;
  title: string;
  members: Record<string, CoopMemberContribution>;
  updatedAt: number;
}

export function generateCoopBoardId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let body = '';
  for (let i = 0; i < 6; i += 1) {
    body += chars[Math.floor(Math.random() * chars.length) % chars.length];
  }
  return `COOP-${body}`;
}

export function normalizeCoopBoardId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const up = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').trim();
  const stripped = up.startsWith('COOP-') ? up.slice(5) : up.startsWith('COOP') ? up.slice(4) : up;
  const clean = stripped.replace(/[^A-Z0-9]/g, '');
  if (clean.length !== 6) return '';
  return `COOP-${clean}`;
}

export function sanitizeCoopContribution(raw: unknown): CoopMemberContribution | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const boardId = normalizeCoopBoardId(obj.boardId);
  const playerId = normalizeCodeLite(obj.playerId);
  if (!boardId || !playerId) return null;
  const boardTitle = cleanText(obj.boardTitle, 38) || 'Vitrina Cooperativa';
  const username = cleanText(obj.username, 24) || 'Coleccionista';
  const rawCards = Array.isArray(obj.cards) ? obj.cards : [];
  const cards: CoopCardItem[] = [];
  const seen = new Set<string>();
  for (const c of rawCards) {
    if (!c || typeof c !== 'object') continue;
    const item = c as Record<string, unknown>;
    const instanceId =
      typeof item.instanceId === 'string' && SAFE_ID_RE.test(item.instanceId)
        ? item.instanceId
        : '';
    const cardId =
      typeof item.cardId === 'string' && CARD_MAP[item.cardId] ? item.cardId : '';
    const finishId =
      typeof item.finishId === 'string' && item.finishId in FINISH_MAP
        ? (item.finishId as FinishId)
        : 'matte';
    const serial =
      typeof item.serial === 'number' && Number.isFinite(item.serial) && item.serial >= 1
        ? Math.floor(item.serial)
        : 1;
    if (!instanceId || !cardId || seen.has(instanceId)) continue;
    seen.add(instanceId);
    cards.push({ instanceId, cardId, finishId, serial });
    if (cards.length >= MAX_COOP_CARDS_PER_MEMBER) break;
  }
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? Math.max(0, Math.floor(obj.updatedAt))
      : Date.now();
  return { boardId, boardTitle, playerId, username, cards, updatedAt };
}

export function sanitizeCoopInvite(raw: unknown): CoopBoardInvite | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const boardId = normalizeCoopBoardId(obj.boardId);
  const fromId = normalizeCodeLite(obj.fromId);
  if (!boardId || !fromId) return null;
  const boardTitle = cleanText(obj.boardTitle, 38) || 'Vitrina Cooperativa';
  const fromName = cleanText(obj.fromName, 24) || 'Coleccionista';
  const createdAt =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
      ? Math.min(Date.now() + 5 * 60_000, Math.max(0, Math.floor(obj.createdAt)))
      : Date.now();
  return { boardId, boardTitle, fromId, fromName, createdAt };
}

export function upsertCoopContribution(
  boards: Record<string, CoopBoardView>,
  contrib: CoopMemberContribution
): Record<string, CoopBoardView> {
  const existing = boards[contrib.boardId];
  const memberIds = existing ? Object.keys(existing.members) : [];
  if (
    existing &&
    !existing.members[contrib.playerId] &&
    memberIds.length >= MAX_COOP_MEMBERS
  ) {
    return boards;
  }
  const prevContrib = existing?.members[contrib.playerId];
  if (prevContrib && prevContrib.updatedAt > contrib.updatedAt) {
    return boards;
  }
  const nextBoard: CoopBoardView = {
    boardId: contrib.boardId,
    title: contrib.boardTitle || existing?.title || 'Vitrina Cooperativa',
    members: {
      ...(existing?.members ?? {}),
      [contrib.playerId]: contrib,
    },
    updatedAt: Math.max(existing?.updatedAt ?? 0, contrib.updatedAt),
  };
  return {
    ...boards,
    [contrib.boardId]: nextBoard,
  };
}

// ---------------------------------------------------------------------------
// 4. Misiones de amistad
// ---------------------------------------------------------------------------
export interface FriendshipWeeklyCounters {
  weekKey: string;
  tradesThisWeek: number;
  profileReactionsThisWeek: number;
  giftsSentThisWeek: number;
  hitReactionsThisWeek: number;
}

export interface FriendshipSealDef {
  id: FriendshipSealId;
  name: string;
  shortLabel: string;
  finishId: FinishId;
  rarity: RarityTier;
  accentHex: string;
  glowHex: string;
  waxFrom: string;
  waxTo: string;
  symbol: 'heart' | 'ribbon' | 'petal' | 'star';
  sourceHint: string;
  description: string;
}

export const FRIENDSHIP_SEALS: readonly FriendshipSealDef[] = [
  {
    id: 'sello-lazo',
    name: 'Sello Lazo',
    shortLabel: 'Lazo',
    finishId: 'lazo-carmesi',
    rarity: 'Rara',
    accentHex: '#E11D48',
    glowHex: '#FDA4AF',
    waxFrom: '#9F1239',
    waxTo: '#FB7185',
    symbol: 'ribbon',
    sourceHint: 'Intercambio semanal, Buena vibra en vitrinas o Pluma social',
    description: 'Infusión satinada carmesí con trama jacquard y doble costura dorada.',
  },
  {
    id: 'sello-corazon',
    name: 'Sello Corazón',
    shortLabel: 'Corazón',
    finishId: 'corazones',
    rarity: 'Ultra Rara',
    accentHex: '#F43F5E',
    glowHex: '#FDE047',
    waxFrom: '#BE123C',
    waxTo: '#F472B6',
    symbol: 'heart',
    sourceHint: 'Racha de amistad (3 días) o Pequeña comunidad (3 amigos)',
    description: 'Infusión nacarada 3D de corazones en relieve, bisel oro rosa y pulso rubí.',
  },
  {
    id: 'sello-petalo',
    name: 'Sello Pétalo',
    shortLabel: 'Pétalo',
    finishId: 'petalo-sakura',
    rarity: 'Ultra Rara',
    accentHex: '#F472B6',
    glowHex: '#FCE7F3',
    waxFrom: '#DB2777',
    waxTo: '#F9A8D4',
    symbol: 'petal',
    sourceHint: 'Cartero de sobres semanal o Pared compartida (Vitrina Co-op)',
    description: 'Infusión primaveral con pétalos de cerezo flotantes y nácar de amanecer.',
  },
  {
    id: 'sello-estelar',
    name: 'Sello Estelar',
    shortLabel: 'Estelar',
    finishId: 'constelacion-duo',
    rarity: 'Mítica',
    accentHex: '#38BDF8',
    glowHex: '#FDE047',
    waxFrom: '#0369A1',
    waxTo: '#6366F1',
    symbol: 'star',
    sourceHint: 'Pequeña comunidad (reúne 3 amigos)',
    description: 'Infusión mítica de constelaciones gemelas en cian celestial y oro rosa.',
  },
] as const;

export const FRIENDSHIP_SEAL_MAP: Record<FriendshipSealId, FriendshipSealDef> =
  FRIENDSHIP_SEALS.reduce(
    (acc, seal) => {
      acc[seal.id] = seal;
      return acc;
    },
    {} as Record<FriendshipSealId, FriendshipSealDef>
  );

export function getTotalFriendshipSeals(
  seals?: Partial<Record<FriendshipSealId, number>>
): number {
  if (!seals) return 0;
  return FRIENDSHIP_SEALS.reduce((sum, s) => sum + Math.max(0, Math.floor(seals[s.id] ?? 0)), 0);
}

export interface FriendshipMissionReward {
  coins?: number;
  themeId?: string;
  frameId?: string;
  titleId?: string;
  heartFinishTokens?: number;
  sealRewards?: Partial<Record<FriendshipSealId, number>>;
  label: string;
}

export interface FriendshipMissionDef {
  id: string;
  scope: 'weekly' | 'milestone';
  title: string;
  description: string;
  target: number;
  reward: FriendshipMissionReward;
}

export const FRIENDSHIP_MISSIONS: readonly FriendshipMissionDef[] = [
  {
    id: 'w-trade-1',
    scope: 'weekly',
    title: 'Intercambio semanal',
    description: 'Completa 1 intercambio con un amigo esta semana.',
    target: 1,
    reward: {
      coins: 2500,
      sealRewards: { 'sello-lazo': 1 },
      label: '1 Sello Lazo + 2.500 monedas',
    },
  },
  {
    id: 'w-react-3',
    scope: 'weekly',
    title: 'Buena vibra en vitrinas',
    description: 'Reacciona a 3 vitrinas de amigos esta semana.',
    target: 3,
    reward: {
      frameId: 'lazo-amistad',
      coins: 800,
      sealRewards: { 'sello-lazo': 1 },
      label: 'Marco «Lazo de Amistad» + 1 Sello Lazo + 800 monedas',
    },
  },
  {
    id: 'w-gift-2',
    scope: 'weekly',
    title: 'Cartero de sobres',
    description: 'Envía 2 sobres diarios de amigo esta semana.',
    target: 2,
    reward: {
      themeId: 'pastel-amistad',
      coins: 1000,
      sealRewards: { 'sello-petalo': 1 },
      label: 'Fondo «Cielo Pastel de Amistad» + 1 Sello Pétalo + 1.000 monedas',
    },
  },
  {
    id: 'w-hit-react-3',
    scope: 'weekly',
    title: 'Fan del Muro de Hits',
    description: 'Aplaude o reacciona a 3 hits en el Muro esta semana.',
    target: 3,
    reward: {
      titleId: 'title-hypeador',
      coins: 1500,
      label: 'Título «Hypeador Oficial» + 1.500 monedas',
    },
  },
  {
    id: 'm-coop-1',
    scope: 'milestone',
    title: 'Pared compartida',
    description: 'Aporta al menos 1 carta a una Vitrina Cooperativa.',
    target: 1,
    reward: {
      frameId: 'galeria-duo',
      sealRewards: { 'sello-petalo': 1 },
      label: 'Marco exclusivo «Galería Dúo» + 1 Sello Pétalo',
    },
  },
  {
    id: 'm-gift-streak-3',
    scope: 'milestone',
    title: 'Racha de amistad',
    description: 'Alcanza una racha de 3 días seguidos enviando sobres de amigo.',
    target: 3,
    reward: {
      sealRewards: { 'sello-corazon': 1 },
      label: '1 Sello Corazón (Corazones de Amistad)',
    },
  },
  {
    id: 'm-gb-3',
    scope: 'milestone',
    title: 'Pluma social',
    description: 'Deja 3 recados en el libro de firmas de otros coleccionistas.',
    target: 3,
    reward: {
      themeId: 'salon-corazones',
      sealRewards: { 'sello-lazo': 1 },
      label: 'Fondo exclusivo «Salón de Corazones» + 1 Sello Lazo',
    },
  },
  {
    id: 'm-friends-3',
    scope: 'milestone',
    title: 'Pequeña comunidad',
    description: 'Reúne 3 amigos en tu lista.',
    target: 3,
    reward: {
      titleId: 'title-alma-fiesta',
      coins: 2000,
      sealRewards: { 'sello-corazon': 1, 'sello-estelar': 1 },
      label: 'Título «Alma de la Fiesta» + 2.000 monedas + 1 Sello Corazón + 1 Sello Estelar',
    },
  },
];

export interface FriendshipMissionContext {
  weekly: FriendshipWeeklyCounters;
  friendsCount: number;
  coopCardsContributed: number;
  giftStreak: number;
  guestbookNotesSent: number;
  claimedIds: readonly string[];
}

export function createEmptyWeeklyCounters(weekKey: string = getIsoWeekKey()): FriendshipWeeklyCounters {
  return {
    weekKey,
    tradesThisWeek: 0,
    profileReactionsThisWeek: 0,
    giftsSentThisWeek: 0,
    hitReactionsThisWeek: 0,
  };
}

export function getMissionClaimKey(def: FriendshipMissionDef, weekKey: string): string {
  return def.scope === 'weekly' ? `${def.id}:${weekKey}` : def.id;
}

export function getMissionProgress(
  def: FriendshipMissionDef,
  ctx: FriendshipMissionContext
): { progress: number; completed: boolean; claimed: boolean; claimKey: string } {
  let raw = 0;
  switch (def.id) {
    case 'w-trade-1':
      raw = ctx.weekly.tradesThisWeek;
      break;
    case 'w-react-3':
      raw = ctx.weekly.profileReactionsThisWeek;
      break;
    case 'w-gift-2':
      raw = ctx.weekly.giftsSentThisWeek;
      break;
    case 'w-hit-react-3':
      raw = ctx.weekly.hitReactionsThisWeek;
      break;
    case 'm-coop-1':
      raw = ctx.coopCardsContributed;
      break;
    case 'm-gift-streak-3':
      raw = ctx.giftStreak;
      break;
    case 'm-gb-3':
      raw = ctx.guestbookNotesSent;
      break;
    case 'm-friends-3':
      raw = ctx.friendsCount;
      break;
    default:
      raw = 0;
  }
  const progress = Math.min(def.target, Math.max(0, raw));
  const claimKey = getMissionClaimKey(def, ctx.weekly.weekKey);
  const claimed = ctx.claimedIds.includes(claimKey);
  return { progress, completed: progress >= def.target, claimed, claimKey };
}
