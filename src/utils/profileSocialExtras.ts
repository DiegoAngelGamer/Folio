import type { FinishId, OwnedCardInstance, ProfileWishlistItem } from '../types/cards';

export type ShowcaseReactionId = 'heart' | 'fire' | 'star' | 'envy';

export interface ShowcaseReactionDef {
  id: ShowcaseReactionId;
  emoji: string;
  label: string;
}

export const SHOWCASE_REACTIONS: readonly ShowcaseReactionDef[] = [
  { id: 'heart', emoji: '❤️', label: 'Me encanta' },
  { id: 'fire', emoji: '🔥', label: 'Fuego' },
  { id: 'star', emoji: '⭐', label: 'Estrella' },
  { id: 'envy', emoji: '👀', label: 'Envidia sana' },
] as const;

export type ReactionCountsMap = Record<ShowcaseReactionId, number>;

export function createEmptyReactionCounts(): ReactionCountsMap {
  return { heart: 0, fire: 0, star: 0, envy: 0 };
}

export function isValidReactionId(value: unknown): value is ShowcaseReactionId {
  return value === 'heart' || value === 'fire' || value === 'star' || value === 'envy';
}

export function sanitizeReactionCounts(raw: unknown): ReactionCountsMap {
  const out = createEmptyReactionCounts();
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const def of SHOWCASE_REACTIONS) {
    const n = obj[def.id];
    if (typeof n === 'number' && Number.isFinite(n) && n >= 0) {
      out[def.id] = Math.min(999_999, Math.floor(n));
    }
  }
  return out;
}

export const MAX_GUESTBOOK_TEXT_LEN = 180;
export const MAX_GUESTBOOK_NOTES = 40;
export const MAX_WISHLIST_ITEMS = 5;
export const MAX_OWNED_SUMMARY_IDS = 1200;

export const GUESTBOOK_PRESETS: readonly string[] = [
  '¡Tremenda Lenticular!',
  '¡Vaya vitrina tan top!',
  '¡Qué envidia sana!',
  '¡Necesito esa carta!',
  'Colección legendaria.',
  '¡GG por esos acabados!',
];

export interface GuestbookNote {
  id: string;
  fromId: string;
  fromName: string;
  text: string;
  createdAt: number;
}

const FRIEND_CODE_RE = /^FL-[A-Z2-9]{4}-[A-Z2-9]{4}$/;
const SAFE_ID_RE = /^[a-zA-Z0-9._:-]{1,96}$/;

function cleanInlineText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function normalizeCodeLite(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const up = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = up.length === 10 && up.startsWith('FL') ? up.slice(2) : up;
  if (body.length !== 8) return '';
  const cand = `FL-${body.slice(0, 4)}-${body.slice(4, 8)}`;
  return FRIEND_CODE_RE.test(cand) ? cand : '';
}

export function sanitizeGuestbookNote(raw: unknown): GuestbookNote | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && SAFE_ID_RE.test(obj.id) ? obj.id : '';
  const fromId = normalizeCodeLite(obj.fromId);
  const text = cleanInlineText(obj.text, MAX_GUESTBOOK_TEXT_LEN);
  if (!id || !fromId || !text) return null;
  const fromName = cleanInlineText(obj.fromName, 24) || 'Coleccionista';
  const rawTs =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
      ? Math.floor(obj.createdAt)
      : Date.now();
  const createdAt = Math.min(Date.now() + 5 * 60_000, Math.max(0, rawTs));
  return { id, fromId, fromName, text, createdAt };
}

export function getGuestbookWeekKey(ts: number = Date.now()): string {
  const d = new Date(Number.isFinite(ts) ? ts : Date.now());
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNr = (target.getUTCDay() + 6) % 7;
  target.setUTCDate(target.getUTCDate() - dayNr + 3);
  const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4));
  const diff = target.getTime() - firstThursday.getTime();
  const week = 1 + Math.round(diff / (7 * 86_400_000));
  return `${target.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function hasSignedInWeek(
  notes: readonly GuestbookNote[],
  fromId: string,
  weekKey: string = getGuestbookWeekKey()
): boolean {
  const cleanFrom = normalizeCodeLite(fromId);
  if (!cleanFrom) return false;
  return notes.some(
    (n) => normalizeCodeLite(n.fromId) === cleanFrom && getGuestbookWeekKey(n.createdAt) === weekKey
  );
}

export function appendGuestbookNote(
  notes: GuestbookNote[],
  incoming: GuestbookNote
): GuestbookNote[] {
  if (notes.some((n) => n.id === incoming.id)) return notes;
  const incomingWeek = getGuestbookWeekKey(incoming.createdAt);
  const existingSameWeek = notes.find(
    (n) => n.fromId === incoming.fromId && getGuestbookWeekKey(n.createdAt) === incomingWeek
  );
  if (existingSameWeek) {
    // Only 1 signature per person per week — keep the earlier one to prevent overwrite spam
    if (incoming.createdAt >= existingSameWeek.createdAt) return notes;
    const filtered = notes.filter((n) => n.id !== existingSameWeek.id);
    return [incoming, ...filtered]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, MAX_GUESTBOOK_NOTES);
  }
  return [incoming, ...notes]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, MAX_GUESTBOOK_NOTES);
}

export function sanitizeWishlist(raw: unknown): ProfileWishlistItem[] {
  if (!Array.isArray(raw)) return [];
  const out: ProfileWishlistItem[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const cardId = typeof obj.cardId === 'string' && SAFE_ID_RE.test(obj.cardId) ? obj.cardId : '';
    if (!cardId || seen.has(cardId)) continue;
    seen.add(cardId);
    const finishId =
      typeof obj.finishId === 'string' && SAFE_ID_RE.test(obj.finishId)
        ? (obj.finishId as FinishId)
        : undefined;
    out.push(finishId ? { cardId, finishId } : { cardId });
    if (out.length >= MAX_WISHLIST_ITEMS) break;
  }
  return out;
}

export function sanitizeCardIdArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string' || !SAFE_ID_RE.test(item)) continue;
    if (seen.has(item)) continue;
    seen.add(item);
    out.push(item);
    if (out.length >= MAX_OWNED_SUMMARY_IDS) break;
  }
  return out;
}

export interface OwnedCardSummary {
  ownedCardIds: string[];
  duplicateCardIds: string[];
}

export function buildOwnedCardSummary(cards: OwnedCardInstance[]): OwnedCardSummary {
  const counts = new Map<string, number>();
  for (const c of cards) {
    counts.set(c.cardId, (counts.get(c.cardId) ?? 0) + 1);
  }
  const ownedCardIds = Array.from(counts.keys()).sort().slice(0, MAX_OWNED_SUMMARY_IDS);
  const duplicateCardIds = Array.from(counts.entries())
    .filter(([, n]) => n >= 2)
    .map(([id]) => id)
    .sort()
    .slice(0, MAX_OWNED_SUMMARY_IDS);
  return { ownedCardIds, duplicateCardIds };
}

export interface WishlistMatchResult {
  /** Cards from MY wishlist that the friend has as duplicates (best for trading!) */
  friendHasDuplicatesOfMine: string[];
  /** Cards from MY wishlist that the friend owns (at least 1 copy) */
  friendOwnsOfMine: string[];
  /** Cards from the FRIEND's wishlist that I have as duplicates */
  iHaveDuplicatesOfTheirs: string[];
  /** Cards from the FRIEND's wishlist that I own (at least 1 copy) */
  iOwnOfTheirs: string[];
}

export function computeWishlistMatches(
  myWishlist: readonly ProfileWishlistItem[],
  friendOwnedIds: readonly string[],
  friendDuplicateIds: readonly string[],
  friendWishlist: readonly ProfileWishlistItem[],
  myOwnedIds: readonly string[],
  myDuplicateIds: readonly string[]
): WishlistMatchResult {
  const fOwned = new Set(friendOwnedIds);
  const fDups = new Set(friendDuplicateIds);
  const mOwned = new Set(myOwnedIds);
  const mDups = new Set(myDuplicateIds);

  const friendHasDuplicatesOfMine: string[] = [];
  const friendOwnsOfMine: string[] = [];
  for (const item of myWishlist) {
    if (fDups.has(item.cardId)) {
      friendHasDuplicatesOfMine.push(item.cardId);
    } else if (fOwned.has(item.cardId)) {
      friendOwnsOfMine.push(item.cardId);
    }
  }

  const iHaveDuplicatesOfTheirs: string[] = [];
  const iOwnOfTheirs: string[] = [];
  for (const item of friendWishlist) {
    if (mDups.has(item.cardId)) {
      iHaveDuplicatesOfTheirs.push(item.cardId);
    } else if (mOwned.has(item.cardId)) {
      iOwnOfTheirs.push(item.cardId);
    }
  }

  return {
    friendHasDuplicatesOfMine,
    friendOwnsOfMine,
    iHaveDuplicatesOfTheirs,
    iOwnOfTheirs,
  };
}

export interface CollectionComparisonResult {
  commonIds: string[];
  friendOnlyIds: string[];
  meOnlyIds: string[];
  similarityPct: number;
}

export function compareCollections(
  myOwnedIds: readonly string[],
  friendOwnedIds: readonly string[]
): CollectionComparisonResult {
  const mySet = new Set(myOwnedIds);
  const friendSet = new Set(friendOwnedIds);

  const commonIds: string[] = [];
  const meOnlyIds: string[] = [];
  const friendOnlyIds: string[] = [];

  for (const id of mySet) {
    if (friendSet.has(id)) commonIds.push(id);
    else meOnlyIds.push(id);
  }
  for (const id of friendSet) {
    if (!mySet.has(id)) friendOnlyIds.push(id);
  }

  const unionSize = commonIds.length + meOnlyIds.length + friendOnlyIds.length;
  const similarityPct = unionSize > 0 ? Math.round((commonIds.length / unionSize) * 100) : 0;

  commonIds.sort();
  friendOnlyIds.sort();
  meOnlyIds.sort();

  return {
    commonIds,
    friendOnlyIds,
    meOnlyIds,
    similarityPct,
  };
}
