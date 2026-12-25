import {
  ACHIEVEMENTS,
  ALL_COLLECTIBLE_CARDS,
  BALATRO_CARDS,
  BOOK_SERIES,
  PRIVATE_GIFT_CARDS,
  PRODIGIOUS_CARDS,
  VTUBERS_CARD_IDS,
  WILDCARD_CARD,
} from '../data/catalog';
import {
  ALL_JOKER_SPECS,
  BOOSTER_PACK_SPECS,
  BOSS_BLINDS,
  PLANET_CARDS,
  POKER_HAND_ORDER,
  SKIP_TAG_SPECS,
  SPECTRAL_CARDS,
  TAROT_CARDS,
  VOUCHERS,
  type BoosterPackId,
  type BossBlindId,
  type CardEdition,
  type CardEnhancement,
  type CardSeal,
  type DaglatroMode,
  type PlanetId,
  type PlayingCardEdition,
  type PokerHandName,
  type Rank,
  type SkipTagId,
  type SpectralId,
  type Suit,
  type TarotId,
  type VoucherId,
} from '../data/daglatroCatalog';
import { ALL_FINISHES, ALL_PACKS, FINISHES, PACKS, PRIVATE_EXCLUSIVE_FINISHES } from '../data/finishes';
import type { SeenAlertsState, ThemeMode } from '../services/storageService';
import type {
  CollectorState,
  DaglatroAchievementStats,
  FinishId,
  OwnedCardInstance,
  PackTypeId,
} from '../types/cards';
import { BOOK_CATEGORY_REWARDS, BOOK_SERIES_REWARDS } from './bookLogic';
import {
  createEmptyDaglatroStats,
  SUITS,
  type ActiveJoker,
  type AnteBlindTagSlot,
  type BlindType,
  type CashOutBreakdown,
  type ConsumableInstance,
  type DaglatroPhase,
  type DaglatroProfileState,
  type DaglatroRunState,
  type HandLevelState,
  type OpenedBoosterState,
  type PendingSkipTagEntry,
  type PlayingCard,
  type ScoringStepEvent,
  type ShopOfferItem,
  type ShopPackSlot,
} from './daglatroEngine';
import {
  createInitialExpeditionState,
  EXPEDITION_MISSION_POOL,
  type ExpeditionBoardState,
} from './expeditionLogic';
import { ARENA_CUPS } from './pokemonArenaLogic';

export const SAVE_TEXT_PREFIX = 'FOLIO1:';
const CODEC_BINARY_MAGIC_0 = 0x46; // 'F'
const CODEC_BINARY_MAGIC_1_V1 = 0x31; // '1'
const CODEC_BINARY_MAGIC_1_V2 = 0x32; // '2'
const LEGACY_ENVELOPE_VERSION = 1;
const ENVELOPE_VERSION = 2;
const FLAG_PASSPHRASE = 0x01;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const PBKDF2_ITERATIONS = 150_000;
const LINE_WRAP_WIDTH = 76;

const STUDIO_HKDF_SECRET = new Uint8Array([
  0x6b, 0x19, 0x8d, 0x44, 0xf2, 0x31, 0x9c, 0x07,
  0x5a, 0xe8, 0x22, 0x71, 0xb4, 0x63, 0xd0, 0x9f,
  0x18, 0x4c, 0xab, 0x55, 0x7e, 0x89, 0x03, 0xdf,
  0xc6, 0x2a, 0x91, 0x60, 0x3b, 0x77, 0xe4, 0x12,
]);

export type SaveCodecErrorCode =
  | 'INVALID_FORMAT'
  | 'UNSUPPORTED_VERSION'
  | 'PASSPHRASE_REQUIRED'
  | 'INVALID_KEY_OR_CORRUPT'
  | 'DECOMPRESS_FAILED';

export class SaveCodecError extends Error {
  readonly code: SaveCodecErrorCode;

  constructor(code: SaveCodecErrorCode, message: string) {
    super(message);
    this.name = 'SaveCodecError';
    this.code = code;
  }
}

export interface FullGameSavePayload {
  collector: CollectorState;
  expedition: ExpeditionBoardState;
  daglatroProfile: DaglatroProfileState;
  daglatroRun: DaglatroRunState | null;
  seenAlerts: SeenAlertsState;
  seenHelpSections: string[];
  tradeDisplayName: string;
  themeMode: ThemeMode;
  performanceMode: boolean;
}

export interface EncryptedSaveHeaderInfo {
  version: number;
  requiresPassphrase: boolean;
  salt: Uint8Array<ArrayBuffer>;
  iv: Uint8Array<ArrayBuffer>;
  ciphertext: Uint8Array<ArrayBuffer>;
  envelopeBytes: Uint8Array<ArrayBuffer>;
}

export interface SaveSummary {
  coins: number;
  cardCount: number;
  packsOpened: number;
  achievementsUnlocked: number;
  expeditionsCompleted: number;
  daglatroRunsPlayed: number;
  daglatroBestScore: number;
  hasActiveDaglatroRun: boolean;
  daglatroRunAnte: number | null;
  balatroUnlocked: boolean;
  themeMode: ThemeMode;
  tradeDisplayName: string;
}

export function summarizeSavePayload(payload: FullGameSavePayload): SaveSummary {
  return {
    coins: payload.collector.coins,
    cardCount: payload.collector.cards.length,
    packsOpened: payload.collector.packsOpened,
    achievementsUnlocked: payload.collector.unlockedAchievements.length,
    expeditionsCompleted: payload.collector.expeditionsCompleted ?? payload.expedition.completedCount ?? 0,
    daglatroRunsPlayed: payload.daglatroProfile.runsPlayed,
    daglatroBestScore: payload.daglatroProfile.bestScore,
    hasActiveDaglatroRun: Boolean(payload.daglatroRun),
    daglatroRunAnte: payload.daglatroRun ? payload.daglatroRun.ante : null,
    balatroUnlocked: Boolean(payload.collector.balatroUnlocked),
    themeMode: payload.themeMode,
    tradeDisplayName: payload.tradeDisplayName,
  };
}

// ---------- Static Dictionaries for Compact Index Encoding ----------

const NEWLY_DISAMBIGUATED_CARD_IDS = [
  'math-laplace-person',
  'math-fourier-person',
  'prod-panzaleon',
  'prod-jm2',
  'prod-uma-eishin-flash',
  'prod-juan-bosco',
];
const DISAMBIGUATED_CARD_ID_SET = new Set([
  ...NEWLY_DISAMBIGUATED_CARD_IDS,
  ...VTUBERS_CARD_IDS,
  'prod-neuro-evil-concert',
  'vt-ironmouse-e',
]);
const CATALOG_CARD_IDS: string[] = Array.from(
  new Set([
    ...ALL_COLLECTIBLE_CARDS.filter((c) => !DISAMBIGUATED_CARD_ID_SET.has(c.id)).map((c) => c.id),
    WILDCARD_CARD.id,
    ...NEWLY_DISAMBIGUATED_CARD_IDS,
    ...VTUBERS_CARD_IDS.filter((id) => id !== 'vt-ironmouse-e'),
    'prod-neuro-evil-concert',
    'vt-ironmouse-e',
    ...PRIVATE_GIFT_CARDS.map((c) => c.id),
  ])
);
const CATALOG_CARD_INDEX = new Map<string, number>(CATALOG_CARD_IDS.map((id, i) => [id, i]));

const FINISH_IDS: FinishId[] = [...ALL_FINISHES, ...PRIVATE_EXCLUSIVE_FINISHES].map((f) => f.id);
const FINISH_INDEX = new Map<string, number>(FINISH_IDS.map((id, i) => [id, i]));

const CANONICAL_PACK_IDS: PackTypeId[] = [
  'standard',
  'collector',
  'aegis',
  'ddlc',
  'ace-attorney',
  'hsr',
  'ado',
  'umamusume',
  'warframe',
  'pokemon',
  'balatro',
  'matematicas',
  'navideno',
  'navideno-poke-balatro',
  'vtubers',
  'fate-ubw',
  'jigokuraku',
];
const PACK_IDS: PackTypeId[] = Array.from(
  new Set<PackTypeId>([...CANONICAL_PACK_IDS, ...ALL_PACKS.map((p) => p.id)])
);
const PACK_INDEX = new Map<string, number>(PACK_IDS.map((id, i) => [id, i]));

const ACHIEVEMENT_IDS: string[] = ACHIEVEMENTS.map((a) => a.id);
const ACHIEVEMENT_INDEX = new Map<string, number>(ACHIEVEMENT_IDS.map((id, i) => [id, i]));

const BOOK_REWARD_KEYS: string[] = [
  ...Object.keys(BOOK_CATEGORY_REWARDS).map((id) => `cat:${id}`),
  ...Object.keys(BOOK_SERIES_REWARDS).map((id) => `series:${id}`),
];
const BOOK_REWARD_INDEX = new Map<string, number>(BOOK_REWARD_KEYS.map((k, i) => [k, i]));

const BALATRO_CARD_IDS: string[] = BALATRO_CARDS.map((c) => c.id);
const BALATRO_CARD_INDEX = new Map<string, number>(BALATRO_CARD_IDS.map((id, i) => [id, i]));

const EXPEDITION_MISSION_IDS: string[] = EXPEDITION_MISSION_POOL.map((m) => m.id);
const EXPEDITION_MISSION_INDEX = new Map<string, number>(
  EXPEDITION_MISSION_IDS.map((id, i) => [id, i])
);

const HELP_SECTION_IDS: string[] = [
  'packs',
  'collection',
  'album',
  'market',
  'fusion',
  'expedition',
  'pokemon-arena',
  'daglatro',
  'trade',
];
const HELP_SECTION_INDEX = new Map<string, number>(HELP_SECTION_IDS.map((id, i) => [id, i]));

const LEGACY_V1_ARENA_CUP_IDS: string[] = [
  'copa-kanto-151',
  'copa-pikachu-cosplay',
  'copa-eeveelution',
  'copa-maestria-elemental',
  'copa-campeon-liga',
];
const ARENA_CUP_IDS: string[] = Array.from(
  new Set([...ARENA_CUPS.map((c) => c.id), ...LEGACY_V1_ARENA_CUP_IDS])
);
const ARENA_CUP_INDEX = new Map<string, number>(ARENA_CUP_IDS.map((id, i) => [id, i]));

const BLIND_TYPES: BlindType[] = ['small', 'big', 'boss'];
const DAGLATRO_PHASES: DaglatroPhase[] = [
  'blind_select',
  'playing',
  'cash_out',
  'shop',
  'booster_open',
  'victory',
  'game_over',
];
const CARD_EDITIONS: CardEdition[] = ['base', 'foil', 'holographic', 'polychrome', 'negative', 'ablaze', 'lenticular', 'forjada'];
const CARD_ENHANCEMENTS: CardEnhancement[] = [
  'none',
  'bonus',
  'mult',
  'wild',
  'glass',
  'steel',
  'stone',
  'gold',
  'lucky',
];
const CARD_SEALS: CardSeal[] = ['none', 'red', 'blue', 'gold', 'purple', 'command'];
const BOSS_BLIND_IDS: BossBlindId[] = BOSS_BLINDS.map((b) => b.id);
const BOSS_BLIND_INDEX = new Map<string, number>(BOSS_BLIND_IDS.map((id, i) => [id, i]));
const JOKER_IDS: string[] = ALL_JOKER_SPECS.map((j) => j.id);
const JOKER_INDEX = new Map<string, number>(JOKER_IDS.map((id, i) => [id, i]));
const PLANET_IDS: PlanetId[] = PLANET_CARDS.map((p) => p.id);
const PLANET_INDEX = new Map<string, number>(PLANET_IDS.map((id, i) => [id, i]));
const TAROT_IDS: TarotId[] = TAROT_CARDS.map((t) => t.id);
const TAROT_INDEX = new Map<string, number>(TAROT_IDS.map((id, i) => [id, i]));
const SPECTRAL_IDS: SpectralId[] = SPECTRAL_CARDS.map((s) => s.id);
const SPECTRAL_INDEX = new Map<string, number>(SPECTRAL_IDS.map((id, i) => [id, i]));
const VOUCHER_IDS: VoucherId[] = VOUCHERS.map((v) => v.id);
const VOUCHER_INDEX = new Map<string, number>(VOUCHER_IDS.map((id, i) => [id, i]));
const BOOSTER_IDS: BoosterPackId[] = BOOSTER_PACK_SPECS.map((b) => b.id);
const BOOSTER_INDEX = new Map<string, number>(BOOSTER_IDS.map((id, i) => [id, i]));
const SKIP_TAG_IDS: SkipTagId[] = SKIP_TAG_SPECS.map((t) => t.id);
const SKIP_TAG_INDEX = new Map<string, number>(SKIP_TAG_IDS.map((id, i) => [id, i]));
const POKER_HAND_INDEX = new Map<PokerHandName, number>(POKER_HAND_ORDER.map((h, i) => [h, i]));
const SUIT_INDEX = new Map<Suit, number>(SUITS.map((s, i) => [s, i]));
const SCORING_TARGET_TYPES = ['hand', 'card', 'joker', 'boss'] as const;
const SCORING_TONES = ['chips', 'mult', 'xmult', 'money', 'rule'] as const;

const DAY_MS = 86_400_000;
const DAY_EPOCH_ANCHOR = Math.floor(Date.UTC(2025, 0, 1) / DAY_MS);
const TS_EPOCH_ANCHOR_MS = Date.UTC(2025, 0, 1);

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder('utf-8', { fatal: true });

// ---------- Binary Writer / Reader ----------

class BinaryWriter {
  private buf: Uint8Array;
  private len = 0;

  constructor(initialCapacity = 512) {
    this.buf = new Uint8Array(initialCapacity);
  }

  private ensure(extra: number): void {
    const needed = this.len + extra;
    if (needed <= this.buf.length) return;
    let nextCap = this.buf.length * 2;
    while (nextCap < needed) nextCap *= 2;
    const next = new Uint8Array(nextCap);
    next.set(this.buf.subarray(0, this.len));
    this.buf = next;
  }

  writeByte(b: number): void {
    this.ensure(1);
    this.buf[this.len++] = b & 0xff;
  }

  writeBool(v: boolean): void {
    this.writeByte(v ? 1 : 0);
  }

  /** Unsigned varint up to Number.MAX_SAFE_INTEGER (arithmetic shifts avoid 32-bit truncation) */
  writeVarUint(value: number): void {
    let v = Math.floor(value);
    if (!Number.isFinite(v) || v < 0) {
      throw new Error(`Expected non-negative finite integer for varint, got ${value}`);
    }
    while (v >= 0x80) {
      this.writeByte((v % 0x80) | 0x80);
      v = Math.floor(v / 0x80);
    }
    this.writeByte(v);
  }

  writeZigZag(value: number): void {
    const v = Math.trunc(value);
    const encoded = v >= 0 ? v * 2 : -v * 2 - 1;
    this.writeVarUint(encoded);
  }

  writeFloat64(value: number): void {
    this.ensure(8);
    const view = new DataView(this.buf.buffer, this.buf.byteOffset + this.len, 8);
    view.setFloat64(0, value, false);
    this.len += 8;
  }

  writeNumber(value: number): void {
    if (
      Number.isInteger(value) &&
      !Object.is(value, -0) &&
      Number.isSafeInteger(value) &&
      Math.abs(value) <= 4_503_599_627_370_495 // fits safe zigzag
    ) {
      if (value >= 0) {
        this.writeByte(0);
        this.writeVarUint(value);
      } else {
        this.writeByte(1);
        this.writeVarUint(-value);
      }
      return;
    }
    this.writeByte(2);
    this.writeFloat64(value);
  }

  writeString(str: string): void {
    const bytes = utf8Encoder.encode(str);
    this.writeVarUint(bytes.length);
    this.ensure(bytes.length);
    this.buf.set(bytes, this.len);
    this.len += bytes.length;
  }

  writeIndexed(value: string, dict: Map<string, number>): void {
    const idx = dict.get(value);
    if (idx !== undefined) {
      this.writeVarUint(idx + 1);
    } else {
      this.writeVarUint(0);
      this.writeString(value);
    }
  }

  writeIndexedArray(values: readonly string[], dict: Map<string, number>): void {
    this.writeVarUint(values.length);
    for (const v of values) {
      this.writeIndexed(v, dict);
    }
  }

  writeDateKey(value: string): void {
    if (value === '') {
      this.writeByte(0);
      return;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [yStr, mStr, dStr] = value.split('-');
      const y = Number(yStr);
      const m = Number(mStr);
      const d = Number(dStr);
      const utc = Date.UTC(y, m - 1, d);
      const dt = new Date(utc);
      if (
        dt.getUTCFullYear() === y &&
        dt.getUTCMonth() === m - 1 &&
        dt.getUTCDate() === d
      ) {
        this.writeByte(1);
        this.writeZigZag(Math.floor(utc / DAY_MS) - DAY_EPOCH_ANCHOR);
        return;
      }
    }
    this.writeByte(2);
    this.writeString(value);
  }

  writeRawBytes(bytes: Uint8Array): void {
    this.ensure(bytes.length);
    this.buf.set(bytes, this.len);
    this.len += bytes.length;
  }

  toUint8Array(): Uint8Array<ArrayBuffer> {
    const out = new Uint8Array(new ArrayBuffer(this.len));
    out.set(this.buf.subarray(0, this.len));
    return out;
  }
}

class BinaryReader {
  private offset = 0;
  private readonly view: DataView;

  constructor(private readonly buf: Uint8Array) {
    this.view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  }

  get remaining(): number {
    return this.buf.length - this.offset;
  }

  private assertAvailable(bytes: number): void {
    if (bytes < 0 || this.offset + bytes > this.buf.length) {
      throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Archivo de partida truncado o corrupto.');
    }
  }

  skip(bytes: number): void {
    this.assertAvailable(bytes);
    this.offset += bytes;
  }

  readSlice(bytes: number): Uint8Array {
    this.assertAvailable(bytes);
    const slice = this.buf.subarray(this.offset, this.offset + bytes);
    this.offset += bytes;
    return slice;
  }

  readByte(): number {
    this.assertAvailable(1);
    return this.buf[this.offset++];
  }

  readBool(): boolean {
    const b = this.readByte();
    if (b === 0) return false;
    if (b === 1) return true;
    throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Valor booleano inválido en partida.');
  }

  readVarUint(): number {
    let result = 0;
    let multiplier = 1;
    for (let i = 0; i < 9; i++) {
      const b = this.readByte();
      result += (b & 0x7f) * multiplier;
      if (!Number.isSafeInteger(result)) {
        throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Entero fuera de rango en partida.');
      }
      if ((b & 0x80) === 0) return result;
      multiplier *= 128;
    }
    throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Varint malformado en partida.');
  }

  readZigZag(): number {
    const u = this.readVarUint();
    return u % 2 === 0 ? u / 2 : -((u + 1) / 2);
  }

  readFloat64(): number {
    this.assertAvailable(8);
    const val = this.view.getFloat64(this.offset, false);
    this.offset += 8;
    return val;
  }

  readNumber(): number {
    const tag = this.readByte();
    if (tag === 0) return this.readVarUint();
    if (tag === 1) return -this.readVarUint();
    if (tag === 2) return this.readFloat64();
    throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Etiqueta numérica inválida en partida.');
  }

  readString(): string {
    const byteLen = this.readVarUint();
    this.assertAvailable(byteLen);
    const slice = this.buf.subarray(this.offset, this.offset + byteLen);
    this.offset += byteLen;
    try {
      return utf8Decoder.decode(slice);
    } catch {
      throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Cadena UTF-8 corrupta en partida.');
    }
  }

  readIndexed(list: readonly string[]): string {
    const code = this.readVarUint();
    if (code === 0) return this.readString();
    const idx = code - 1;
    if (idx >= list.length) {
      return `__unknown_idx_${idx}`;
    }
    return list[idx];
  }

  readIndexedArray(list: readonly string[]): string[] {
    const count = this.readVarUint();
    if (count > this.remaining * 2 + 16) {
      throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Longitud de lista corrupta en partida.');
    }
    const out: string[] = new Array(count);
    for (let i = 0; i < count; i++) {
      out[i] = this.readIndexed(list);
    }
    return out;
  }

  readDateKey(): string {
    const tag = this.readByte();
    if (tag === 0) return '';
    if (tag === 1) {
      const days = this.readZigZag() + DAY_EPOCH_ANCHOR;
      const dt = new Date(days * DAY_MS);
      const y = String(dt.getUTCFullYear()).padStart(4, '0');
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const d = String(dt.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    if (tag === 2) return this.readString();
    throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Fecha inválida en partida.');
  }
}

// ---------- Columnar Binary Serialization ----------

function isCanonicalIsoTimestamp(str: string): number | null {
  if (str.length < 20 || !str.endsWith('Z')) return null;
  const ms = Date.parse(str);
  if (!Number.isFinite(ms)) return null;
  try {
    return new Date(ms).toISOString() === str ? ms : null;
  } catch {
    return null;
  }
}

function writeOptionalNumber(w: BinaryWriter, val: number | undefined): void {
  if (val === undefined) {
    w.writeBool(false);
    return;
  }
  w.writeBool(true);
  w.writeNumber(val);
}

function readOptionalNumber(r: BinaryReader): number | undefined {
  if (!r.readBool()) return undefined;
  return r.readNumber();
}

function writePlayingCard(w: BinaryWriter, card: PlayingCard): void {
  const suitIdx = SUIT_INDEX.get(card.suit) ?? 0;
  const rankCode = card.rank - 2; // 0..12
  const editionIdx = CARD_EDITIONS.indexOf(card.edition ?? 'base');
  const hasExplicitEdition = card.edition !== undefined;
  const hasExplicitFaceDown = card.faceDown !== undefined;
  const hasExplicitEnh = card.enhancement !== undefined;
  const hasExplicitSeal = card.seal !== undefined;
  const hasEdOrFace = hasExplicitEdition || hasExplicitFaceDown;
  const hasEnhOrSeal = hasExplicitEnh || hasExplicitSeal;
  // Byte 0: suit (2b) | rank (4b) | hasEdOrFace (1b) | hasEnhOrSeal (1b)
  w.writeByte((suitIdx & 0x03) | ((rankCode & 0x0f) << 2) | (hasEdOrFace ? 0x40 : 0) | (hasEnhOrSeal ? 0x80 : 0));
  if (hasEdOrFace) {
    w.writeByte(
      ((editionIdx >= 0 ? editionIdx : 0) & 0x07) |
        (hasExplicitEdition ? 0x08 : 0) |
        (hasExplicitFaceDown ? 0x10 : 0) |
        (card.faceDown ? 0x20 : 0)
    );
  }
  if (hasEnhOrSeal) {
    w.writeByte((hasExplicitEnh ? 0x01 : 0) | (hasExplicitSeal ? 0x02 : 0));
    if (hasExplicitEnh) {
      w.writeByte(Math.max(0, CARD_ENHANCEMENTS.indexOf(card.enhancement ?? 'none')));
    }
    if (hasExplicitSeal) {
      w.writeByte(Math.max(0, CARD_SEALS.indexOf(card.seal ?? 'none')));
    }
  }
  w.writeNumber(card.extraChips);
  if (/^c_[1-9]\d*$/.test(card.id)) {
    w.writeByte(1);
    w.writeVarUint(Number(card.id.slice(2)));
  } else {
    w.writeByte(0);
    w.writeString(card.id);
  }
}

function readPlayingCard(r: BinaryReader): PlayingCard {
  const b0 = r.readByte();
  const suitIdx = b0 & 0x03;
  const rankCode = (b0 >> 2) & 0x0f;
  const hasEdOrFace = (b0 & 0x40) !== 0;
  const hasEnhOrSeal = (b0 & 0x80) !== 0;
  const suit = SUITS[suitIdx] ?? 'Spades';
  const rank = Math.min(14, Math.max(2, rankCode + 2)) as Rank;
  let edition: PlayingCardEdition | undefined;
  let faceDown: boolean | undefined;
  if (hasEdOrFace) {
    const b1 = r.readByte();
    if ((b1 & 0x08) !== 0) {
      const ed = CARD_EDITIONS[b1 & 0x07] ?? 'base';
      edition = ed === 'negative' ? 'base' : ed;
    }
    if ((b1 & 0x10) !== 0) {
      faceDown = (b1 & 0x20) !== 0;
    }
  }
  let enhancement: CardEnhancement | undefined;
  let seal: CardSeal | undefined;
  if (hasEnhOrSeal) {
    const b2 = r.readByte();
    if ((b2 & 0x01) !== 0) {
      enhancement = CARD_ENHANCEMENTS[r.readByte()] ?? 'none';
    }
    if ((b2 & 0x02) !== 0) {
      seal = CARD_SEALS[r.readByte()] ?? 'none';
    }
  }
  const extraChips = r.readNumber();
  const idTag = r.readByte();
  const id = idTag === 1 ? `c_${r.readVarUint()}` : r.readString();
  const out: PlayingCard = { id, suit, rank, extraChips };
  if (edition !== undefined) out.edition = edition;
  if (faceDown !== undefined) out.faceDown = faceDown;
  if (enhancement !== undefined) out.enhancement = enhancement;
  if (seal !== undefined) out.seal = seal;
  return out;
}

function playingCardsEqual(a: PlayingCard, b: PlayingCard): boolean {
  return (
    a.id === b.id &&
    a.suit === b.suit &&
    a.rank === b.rank &&
    a.extraChips === b.extraChips &&
    a.edition === b.edition &&
    a.faceDown === b.faceDown &&
    a.enhancement === b.enhancement &&
    a.seal === b.seal
  );
}

function writeDeckLinkedCardPile(
  w: BinaryWriter,
  pile: readonly PlayingCard[],
  deck: readonly PlayingCard[]
): void {
  const deckById = new Map<string, number>();
  for (let i = 0; i < deck.length; i++) {
    if (!deckById.has(deck[i].id)) deckById.set(deck[i].id, i);
  }
  w.writeVarUint(pile.length);
  for (const card of pile) {
    const deckIdx = deckById.get(card.id);
    if (deckIdx !== undefined && playingCardsEqual(card, deck[deckIdx])) {
      w.writeVarUint(deckIdx + 1);
    } else {
      w.writeVarUint(0);
      writePlayingCard(w, card);
    }
  }
}

function readDeckLinkedCardPile(
  r: BinaryReader,
  deck: readonly PlayingCard[]
): PlayingCard[] {
  const count = r.readVarUint();
  const out: PlayingCard[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const ref = r.readVarUint();
    if (ref === 0) {
      out[i] = readPlayingCard(r);
    } else {
      const deckIdx = ref - 1;
      if (deckIdx >= deck.length) {
        throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Referencia de carta de baraja inválida.');
      }
      out[i] = { ...deck[deckIdx] };
    }
  }
  return out;
}

function writeActiveJoker(w: BinaryWriter, joker: ActiveJoker): void {
  w.writeString(joker.instanceId);
  w.writeIndexed(joker.jokerId, JOKER_INDEX);

  let flags = 0;
  if (joker.edition !== undefined) flags |= 0x01;
  if (joker.roundsLeft !== null) flags |= 0x02;
  if (joker.handsLeft !== null) flags |= 0x04;
  if (joker.disabledForHand) flags |= 0x08;
  if (joker.faceDown) flags |= 0x10;
  if (joker.midasTriggeredThisRound) flags |= 0x20;
  w.writeByte(flags);

  if (joker.edition !== undefined) {
    w.writeByte(Math.max(0, CARD_EDITIONS.indexOf(joker.edition)));
  }
  w.writeNumber(joker.bonusChips);
  w.writeNumber(joker.bonusMult);
  w.writeNumber(joker.xMult);
  w.writeNumber(joker.sellBonus);
  w.writeNumber(joker.counter);
  if (joker.roundsLeft !== null) w.writeNumber(joker.roundsLeft);
  if (joker.handsLeft !== null) w.writeNumber(joker.handsLeft);
  w.writeByte(SUIT_INDEX.get(joker.targetSuit) ?? 0);
  w.writeByte(joker.targetRank);
  w.writeByte(POKER_HAND_INDEX.get(joker.targetHand) ?? 0);
}

function readActiveJoker(r: BinaryReader): ActiveJoker {
  const instanceId = r.readString();
  const jokerId = r.readIndexed(JOKER_IDS);
  const flags = r.readByte();
  const edition = (flags & 0x01) !== 0 ? CARD_EDITIONS[r.readByte()] ?? 'base' : undefined;
  const bonusChips = r.readNumber();
  const bonusMult = r.readNumber();
  const xMult = r.readNumber();
  const sellBonus = r.readNumber();
  const counter = r.readNumber();
  const roundsLeft = (flags & 0x02) !== 0 ? r.readNumber() : null;
  const handsLeft = (flags & 0x04) !== 0 ? r.readNumber() : null;
  const targetSuit = SUITS[r.readByte()] ?? 'Spades';
  const targetRank = Math.min(14, Math.max(2, r.readByte())) as Rank;
  const targetHand = POKER_HAND_ORDER[r.readByte()] ?? 'High Card';
  const out: ActiveJoker = {
    instanceId,
    jokerId,
    bonusChips,
    bonusMult,
    xMult,
    sellBonus,
    counter,
    roundsLeft,
    handsLeft,
    targetSuit,
    targetRank,
    targetHand,
    disabledForHand: (flags & 0x08) !== 0,
    faceDown: (flags & 0x10) !== 0,
    midasTriggeredThisRound: (flags & 0x20) !== 0,
  };
  if (edition !== undefined) out.edition = edition;
  return out;
}

function writeConsumable(w: BinaryWriter, c: ConsumableInstance): void {
  w.writeString(c.instanceId);
  const kindCode = c.kind === 'planet' ? 0 : c.kind === 'tarot' ? 1 : 2;
  const negCode = c.negativeCopy === undefined ? 0 : c.negativeCopy ? 2 : 1;
  w.writeByte(kindCode | (negCode << 2));
  if (c.kind === 'planet') {
    w.writeIndexed(c.planetId, PLANET_INDEX);
  } else if (c.kind === 'spectral') {
    w.writeIndexed(c.spectralId, SPECTRAL_INDEX);
  } else {
    w.writeIndexed(c.tarotId, TAROT_INDEX);
  }
  w.writeNumber(c.sellBonus);
}

function readConsumable(r: BinaryReader): ConsumableInstance {
  const instanceId = r.readString();
  const meta = r.readByte();
  const kindCode = meta & 0x03;
  const negCode = (meta >> 2) & 0x03;
  const base: ConsumableInstance =
    kindCode === 0
      ? {
          instanceId,
          kind: 'planet',
          planetId: r.readIndexed(PLANET_IDS) as PlanetId,
          sellBonus: 0,
        }
      : kindCode === 1
      ? {
          instanceId,
          kind: 'tarot',
          tarotId: r.readIndexed(TAROT_IDS) as TarotId,
          sellBonus: 0,
        }
      : {
          instanceId,
          kind: 'spectral',
          spectralId: r.readIndexed(SPECTRAL_IDS) as SpectralId,
          sellBonus: 0,
        };
  base.sellBonus = r.readNumber();
  if (negCode === 1) base.negativeCopy = false;
  else if (negCode === 2) base.negativeCopy = true;
  return base;
}

function writeDaglatroRun(w: BinaryWriter, run: DaglatroRunState): void {
  w.writeString(run.runId);
  w.writeNumber(run.ante);
  w.writeByte(Math.max(0, BLIND_TYPES.indexOf(run.blindType)));
  w.writeByte(Math.max(0, DAGLATRO_PHASES.indexOf(run.phase)));

  const bossEntries = Object.entries(run.anteBosses);
  w.writeVarUint(bossEntries.length);
  for (const [anteKey, bossId] of bossEntries) {
    w.writeString(anteKey);
    w.writeIndexed(bossId, BOSS_BLIND_INDEX);
  }

  let runFlags = 0;
  if (run.bossDisabled) runFlags |= 0x01;
  if (run.verdantLeafSatisfied) runFlags |= 0x02;
  if (run.grosMichelExtinct) runFlags |= 0x04;
  if (run.firstHandTypeThisRound !== null) runFlags |= 0x08;
  if (run.forcedCardId !== null) runFlags |= 0x10;
  if (run.openedBooster !== null) runFlags |= 0x20;
  if (run.cashOut !== null) runFlags |= 0x40;
  if (run.lastPlayedHandName !== null) runFlags |= 0x80;
  w.writeByte(runFlags);

  w.writeNumber(run.targetScore);
  w.writeNumber(run.roundScore);
  w.writeNumber(run.money);
  w.writeNumber(run.handsPerRound);
  w.writeNumber(run.discardsPerRound);
  w.writeNumber(run.baseHandSize);
  w.writeNumber(run.handsLeft);
  w.writeNumber(run.discardsLeft);
  w.writeNumber(run.handsPlayedThisRound);
  w.writeNumber(run.discardsUsedThisRound);

  w.writeVarUint(run.playedHandTypesThisRound.length);
  for (const h of run.playedHandTypesThisRound) {
    w.writeByte(POKER_HAND_INDEX.get(h) ?? 0);
  }
  if (run.firstHandTypeThisRound !== null) {
    w.writeByte(POKER_HAND_INDEX.get(run.firstHandTypeThisRound) ?? 0);
  }
  w.writeVarUint(run.playedCardIdsThisAnte.length);
  for (const cid of run.playedCardIdsThisAnte) {
    w.writeString(cid);
  }
  if (run.forcedCardId !== null) {
    w.writeString(run.forcedCardId);
  }

  // Deck & deck-linked piles
  w.writeVarUint(run.deck.length);
  for (const c of run.deck) {
    writePlayingCard(w, c);
  }
  writeDeckLinkedCardPile(w, run.drawPile, run.deck);
  writeDeckLinkedCardPile(w, run.hand, run.deck);
  writeDeckLinkedCardPile(w, run.discardPile, run.deck);

  // Jokers & consumables
  w.writeVarUint(run.jokers.length);
  for (const j of run.jokers) {
    writeActiveJoker(w, j);
  }
  w.writeVarUint(run.consumables.length);
  for (const c of run.consumables) {
    writeConsumable(w, c);
  }

  // Hand levels
  const handEntries = Object.entries(run.handLevels) as Array<[PokerHandName, HandLevelState]>;
  w.writeVarUint(handEntries.length);
  for (const [hName, lv] of handEntries) {
    const hIdx = POKER_HAND_INDEX.get(hName);
    if (hIdx !== undefined) {
      w.writeByte(hIdx + 1);
    } else {
      w.writeByte(0);
      w.writeString(hName);
    }
    w.writeNumber(lv.level);
    w.writeNumber(lv.timesPlayed);
  }

  // Shop offers
  w.writeVarUint(run.shopOffers.length);
  for (const offer of run.shopOffers) {
    w.writeString(offer.offerId);
    if (offer.kind === 'joker') {
      const hasEd = offer.edition !== undefined;
      w.writeByte(0 | (offer.sold ? 0x10 : 0) | (hasEd ? 0x20 : 0));
      w.writeIndexed(offer.jokerId, JOKER_INDEX);
      if (hasEd && offer.edition) {
        w.writeByte(Math.max(0, CARD_EDITIONS.indexOf(offer.edition)));
      }
    } else if (offer.kind === 'planet') {
      w.writeByte(1 | (offer.sold ? 0x10 : 0));
      w.writeIndexed(offer.planetId, PLANET_INDEX);
    } else if (offer.kind === 'tarot') {
      w.writeByte(2 | (offer.sold ? 0x10 : 0));
      w.writeIndexed(offer.tarotId, TAROT_INDEX);
    } else if (offer.kind === 'spectral') {
      w.writeByte(4 | (offer.sold ? 0x10 : 0));
      w.writeIndexed(offer.spectralId, SPECTRAL_INDEX);
    } else {
      w.writeByte(3 | (offer.sold ? 0x10 : 0));
      writePlayingCard(w, offer.card);
    }
    w.writeNumber(offer.cost);
  }

  // Shop packs
  w.writeVarUint(run.shopPacks.length);
  for (const sp of run.shopPacks) {
    w.writeString(sp.slotId);
    w.writeIndexed(sp.packId, BOOSTER_INDEX);
    w.writeNumber(sp.cost);
    w.writeBool(sp.opened);
  }

  w.writeNumber(run.rerollCost);
  w.writeNumber(run.freeRerollsRemaining);
  w.writeNumber(run.nextShopFreeRerollBonus);

  if (run.openedBooster !== null) {
    w.writeIndexed(run.openedBooster.packId, BOOSTER_INDEX);
    w.writeNumber(run.openedBooster.picksRemaining);
    w.writeVarUint(run.openedBooster.options.length);
    for (const opt of run.openedBooster.options) {
      w.writeString(opt.optionId);
      if (opt.kind === 'joker') {
        const hasEd = opt.edition !== undefined;
        w.writeByte(0 | (hasEd ? 0x10 : 0));
        w.writeIndexed(opt.jokerId, JOKER_INDEX);
        if (hasEd && opt.edition) {
          w.writeByte(Math.max(0, CARD_EDITIONS.indexOf(opt.edition)));
        }
      } else if (opt.kind === 'planet') {
        w.writeByte(1);
        w.writeIndexed(opt.planetId, PLANET_INDEX);
      } else if (opt.kind === 'tarot') {
        w.writeByte(2);
        w.writeIndexed(opt.tarotId, TAROT_INDEX);
      } else if (opt.kind === 'spectral') {
        w.writeByte(3);
        w.writeIndexed(opt.spectralId, SPECTRAL_INDEX);
      } else {
        w.writeByte(4);
        writePlayingCard(w, opt.card);
      }
    }
    if (run.openedBooster.packHand !== undefined) {
      w.writeBool(true);
      writeDeckLinkedCardPile(w, run.openedBooster.packHand, run.deck);
    } else {
      w.writeBool(false);
    }
  }

  if (run.cashOut !== null) {
    const co = run.cashOut;
    w.writeString(co.blindName);
    w.writeNumber(co.blindReward);
    w.writeNumber(co.remainingHands);
    w.writeNumber(co.handsBonus);
    w.writeNumber(co.interestEarned);
    w.writeNumber(co.interestCap);
    w.writeVarUint(co.jokerPayouts.length);
    for (const p of co.jokerPayouts) {
      w.writeString(p.name);
      w.writeNumber(p.amount);
    }
    w.writeNumber(co.totalEarned);
    w.writeNumber(co.baseCoinsEarned ?? 0);
    w.writeBool(Boolean(co.baseCoinsCredited));
  }

  w.writeNumber(run.lastPlayedScore);
  if (run.lastPlayedHandName !== null) {
    w.writeByte(POKER_HAND_INDEX.get(run.lastPlayedHandName) ?? 0);
  }

  w.writeVarUint(run.lastScoringEvents.length);
  for (const ev of run.lastScoringEvents) {
    w.writeString(ev.id);
    const tIdx = Math.max(0, SCORING_TARGET_TYPES.indexOf(ev.targetType));
    const toneIdx = Math.max(0, SCORING_TONES.indexOf(ev.tone));
    const hasEd = ev.editionTrigger !== undefined;
    w.writeByte((tIdx & 0x03) | ((toneIdx & 0x07) << 2) | (hasEd ? 0x20 : 0));
    w.writeString(ev.targetId);
    w.writeString(ev.label);
    w.writeString(ev.deltaText);
    w.writeNumber(ev.chipsAfter);
    w.writeNumber(ev.multAfter);
    if (hasEd && ev.editionTrigger) {
      w.writeByte(Math.max(0, CARD_EDITIONS.indexOf(ev.editionTrigger)));
    }
  }

  if (run.lastConsumableUsed === null) {
    w.writeByte(0);
  } else if (run.lastConsumableUsed.kind === 'planet') {
    w.writeByte(1);
    w.writeIndexed(run.lastConsumableUsed.id, PLANET_INDEX);
  } else {
    w.writeByte(2);
    w.writeIndexed(run.lastConsumableUsed.id, TAROT_INDEX);
  }

  w.writeNumber(run.tarotsUsedCount);
  w.writeIndexedArray(run.uniquePlanetsUsed, PLANET_INDEX);
  w.writeNumber(run.cardsDestroyedCount);
  w.writeNumber(run.bossesDefeatedCount);
  w.writeNumber(run.totalHandsPlayed);
  w.writeNumber(run.bestHandScore);
  w.writeString(run.statusBanner);
  w.writeNumber(run.nextUid);
  w.writeIndexedArray(run.vouchers, VOUCHER_INDEX);
  if (run.activeVoucherId === null) {
    w.writeBool(false);
  } else {
    w.writeBool(true);
    w.writeIndexed(run.activeVoucherId, VOUCHER_INDEX);
  }
  w.writeNumber(run.ectoplasmUses);
  w.writeNumber(run.bossRerollsUsedThisAnte);
  w.writeNumber(run.glassDestroyedCount);
  w.writeByte(run.mode === 'folio' ? 1 : 0);

  const writeTagSlot = (slot: AnteBlindTagSlot) => {
    w.writeIndexed(slot.tagId, SKIP_TAG_INDEX);
    if (slot.orbitalHandName !== undefined) {
      w.writeBool(true);
      w.writeByte(POKER_HAND_INDEX.get(slot.orbitalHandName) ?? 0);
    } else {
      w.writeBool(false);
    }
  };
  writeTagSlot(run.anteTags.small);
  writeTagSlot(run.anteTags.big);

  w.writeVarUint(run.pendingTags.length);
  for (const pt of run.pendingTags) {
    w.writeString(pt.uid);
    w.writeIndexed(pt.tagId, SKIP_TAG_INDEX);
  }
  w.writeIndexedArray(run.queuedFreePackIds, BOOSTER_INDEX);
  w.writeByte(run.boosterReturnPhase === 'blind_select' ? 1 : 0);
  w.writeIndexedArray(run.extraVoucherIds, VOUCHER_INDEX);
  w.writeNumber(run.juggleHandSizeBonus);
  w.writeNumber(run.blindsSkippedCount);
  w.writeNumber(run.totalDiscardsUnused);
  w.writeNumber(run.planetsUsedCount ?? run.uniquePlanetsUsed.length);
  w.writeNumber(run.destroyedJokersCount ?? 0);
  w.writeBool(Boolean(run.pendingFireflyEPick));
  w.writeBool(Boolean(run.playedFaceCardThisRound));
}

function readDaglatroRun(r: BinaryReader): DaglatroRunState {
  const runId = r.readString();
  const ante = r.readNumber();
  const blindType = BLIND_TYPES[r.readByte()] ?? 'small';
  const phase = DAGLATRO_PHASES[r.readByte()] ?? 'blind_select';

  const bossCount = r.readVarUint();
  const anteBosses: Record<number, BossBlindId> = {};
  for (let i = 0; i < bossCount; i++) {
    const key = r.readString();
    const bossId = r.readIndexed(BOSS_BLIND_IDS) as BossBlindId;
    (anteBosses as Record<string, BossBlindId>)[key] = bossId;
  }

  const runFlags = r.readByte();
  const bossDisabled = (runFlags & 0x01) !== 0;
  const verdantLeafSatisfied = (runFlags & 0x02) !== 0;
  const grosMichelExtinct = (runFlags & 0x04) !== 0;
  const hasFirstHandType = (runFlags & 0x08) !== 0;
  const hasForcedCardId = (runFlags & 0x10) !== 0;
  const hasOpenedBooster = (runFlags & 0x20) !== 0;
  const hasCashOut = (runFlags & 0x40) !== 0;
  const hasLastPlayedHandName = (runFlags & 0x80) !== 0;

  const targetScore = r.readNumber();
  const roundScore = r.readNumber();
  const money = r.readNumber();
  const handsPerRound = r.readNumber();
  const discardsPerRound = r.readNumber();
  const baseHandSize = r.readNumber();
  const handsLeft = r.readNumber();
  const discardsLeft = r.readNumber();
  const handsPlayedThisRound = r.readNumber();
  const discardsUsedThisRound = r.readNumber();

  const playedHandsLen = r.readVarUint();
  const playedHandTypesThisRound: PokerHandName[] = new Array(playedHandsLen);
  for (let i = 0; i < playedHandsLen; i++) {
    playedHandTypesThisRound[i] = POKER_HAND_ORDER[r.readByte()] ?? 'High Card';
  }
  const firstHandTypeThisRound = hasFirstHandType
    ? POKER_HAND_ORDER[r.readByte()] ?? 'High Card'
    : null;
  const playedCardIdsCount = r.readVarUint();
  const playedCardIdsThisAnte: string[] = new Array(playedCardIdsCount);
  for (let i = 0; i < playedCardIdsCount; i++) {
    playedCardIdsThisAnte[i] = r.readString();
  }
  const forcedCardId = hasForcedCardId ? r.readString() : null;

  const deckLen = r.readVarUint();
  const deck: PlayingCard[] = new Array(deckLen);
  for (let i = 0; i < deckLen; i++) {
    deck[i] = readPlayingCard(r);
  }
  const drawPile = readDeckLinkedCardPile(r, deck);
  const hand = readDeckLinkedCardPile(r, deck);
  const discardPile = readDeckLinkedCardPile(r, deck);

  const jokerCount = r.readVarUint();
  const jokers: ActiveJoker[] = new Array(jokerCount);
  for (let i = 0; i < jokerCount; i++) {
    jokers[i] = readActiveJoker(r);
  }

  const consumableCount = r.readVarUint();
  const consumables: ConsumableInstance[] = new Array(consumableCount);
  for (let i = 0; i < consumableCount; i++) {
    consumables[i] = readConsumable(r);
  }

  const handLvCount = r.readVarUint();
  const handLevels = {} as Record<PokerHandName, HandLevelState>;
  for (let i = 0; i < handLvCount; i++) {
    const code = r.readByte();
    const hName = (code === 0 ? r.readString() : POKER_HAND_ORDER[code - 1] ?? 'High Card') as PokerHandName;
    const level = r.readNumber();
    const timesPlayed = r.readNumber();
    handLevels[hName] = { level, timesPlayed };
  }

  const offerCount = r.readVarUint();
  const shopOffers: ShopOfferItem[] = new Array(offerCount);
  for (let i = 0; i < offerCount; i++) {
    const offerId = r.readString();
    const tag = r.readByte();
    const kindCode = tag & 0x07;
    const sold = (tag & 0x10) !== 0;
    const hasEd = (tag & 0x20) !== 0;
    if (kindCode === 0) {
      const jokerId = r.readIndexed(JOKER_IDS);
      const edition = hasEd ? CARD_EDITIONS[r.readByte()] ?? 'base' : undefined;
      const cost = r.readNumber();
      const item: ShopOfferItem = { offerId, kind: 'joker', jokerId, cost, sold };
      if (edition !== undefined) item.edition = edition;
      shopOffers[i] = item;
    } else if (kindCode === 1) {
      const planetId = r.readIndexed(PLANET_IDS) as PlanetId;
      const cost = r.readNumber();
      shopOffers[i] = { offerId, kind: 'planet', planetId, cost, sold };
    } else if (kindCode === 2) {
      const tarotId = r.readIndexed(TAROT_IDS) as TarotId;
      const cost = r.readNumber();
      shopOffers[i] = { offerId, kind: 'tarot', tarotId, cost, sold };
    } else if (kindCode === 4) {
      const spectralId = r.readIndexed(SPECTRAL_IDS) as SpectralId;
      const cost = r.readNumber();
      shopOffers[i] = { offerId, kind: 'spectral', spectralId, cost, sold };
    } else {
      const card = readPlayingCard(r);
      const cost = r.readNumber();
      shopOffers[i] = { offerId, kind: 'playing_card', card, cost, sold };
    }
  }

  const packCount = r.readVarUint();
  const shopPacks: ShopPackSlot[] = new Array(packCount);
  for (let i = 0; i < packCount; i++) {
    shopPacks[i] = {
      slotId: r.readString(),
      packId: r.readIndexed(BOOSTER_IDS) as BoosterPackId,
      cost: r.readNumber(),
      opened: r.readBool(),
    };
  }

  const rerollCost = r.readNumber();
  const freeRerollsRemaining = r.readNumber();
  const nextShopFreeRerollBonus = r.readNumber();

  let openedBooster: OpenedBoosterState | null = null;
  if (hasOpenedBooster) {
    const packId = r.readIndexed(BOOSTER_IDS) as BoosterPackId;
    const picksRemaining = r.readNumber();
    const optCount = r.readVarUint();
    const options: OpenedBoosterState['options'] = new Array(optCount);
    for (let i = 0; i < optCount; i++) {
      const optionId = r.readString();
      const tag = r.readByte();
      const kindCode = tag & 0x07;
      const hasEd = (tag & 0x10) !== 0;
      if (kindCode === 0) {
        const jokerId = r.readIndexed(JOKER_IDS);
        const edition = hasEd ? CARD_EDITIONS[r.readByte()] ?? 'base' : undefined;
        options[i] =
          edition !== undefined
            ? { optionId, kind: 'joker', jokerId, edition }
            : { optionId, kind: 'joker', jokerId };
      } else if (kindCode === 1) {
        options[i] = {
          optionId,
          kind: 'planet',
          planetId: r.readIndexed(PLANET_IDS) as PlanetId,
        };
      } else if (kindCode === 2) {
        options[i] = {
          optionId,
          kind: 'tarot',
          tarotId: r.readIndexed(TAROT_IDS) as TarotId,
        };
      } else if (kindCode === 3) {
        options[i] = {
          optionId,
          kind: 'spectral',
          spectralId: r.readIndexed(SPECTRAL_IDS) as SpectralId,
        };
      } else {
        options[i] = {
          optionId,
          kind: 'playing_card',
          card: readPlayingCard(r),
        };
      }
    }
    const hasPackHand = r.readBool();
    const packHand = hasPackHand ? readDeckLinkedCardPile(r, deck) : undefined;
    openedBooster =
      packHand !== undefined
        ? { packId, picksRemaining, options, packHand }
        : { packId, picksRemaining, options };
  }

  let cashOut: CashOutBreakdown | null = null;
  if (hasCashOut) {
    const blindName = r.readString();
    const blindReward = r.readNumber();
    const remainingHands = r.readNumber();
    const handsBonus = r.readNumber();
    const interestEarned = r.readNumber();
    const interestCap = r.readNumber();
    const payoutLen = r.readVarUint();
    const jokerPayouts: CashOutBreakdown['jokerPayouts'] = new Array(payoutLen);
    for (let i = 0; i < payoutLen; i++) {
      jokerPayouts[i] = { name: r.readString(), amount: r.readNumber() };
    }
    const totalEarned = r.readNumber();
    const baseCoinsEarned = r.readNumber();
    const baseCoinsCredited = r.readBool();
    cashOut = {
      blindName,
      blindReward,
      remainingHands,
      handsBonus,
      interestEarned,
      interestCap,
      jokerPayouts,
      totalEarned,
      baseCoinsEarned,
      baseCoinsCredited,
    };
  }

  const lastPlayedScore = r.readNumber();
  const lastPlayedHandName = hasLastPlayedHandName
    ? POKER_HAND_ORDER[r.readByte()] ?? 'High Card'
    : null;

  const eventCount = r.readVarUint();
  const lastScoringEvents: ScoringStepEvent[] = new Array(eventCount);
  for (let i = 0; i < eventCount; i++) {
    const id = r.readString();
    const meta = r.readByte();
    const targetType = SCORING_TARGET_TYPES[meta & 0x03] ?? 'hand';
    const tone = SCORING_TONES[(meta >> 2) & 0x07] ?? 'chips';
    const hasEd = (meta & 0x20) !== 0;
    const targetId = r.readString();
    const label = r.readString();
    const deltaText = r.readString();
    const chipsAfter = r.readNumber();
    const multAfter = r.readNumber();
    const ev: ScoringStepEvent = {
      id,
      targetType,
      targetId,
      label,
      deltaText,
      tone,
      chipsAfter,
      multAfter,
    };
    if (hasEd) {
      ev.editionTrigger = CARD_EDITIONS[r.readByte()] ?? 'base';
    }
    lastScoringEvents[i] = ev;
  }

  const lastConsTag = r.readByte();
  const lastConsumableUsed: DaglatroRunState['lastConsumableUsed'] =
    lastConsTag === 1
      ? { kind: 'planet', id: r.readIndexed(PLANET_IDS) as PlanetId }
      : lastConsTag === 2
        ? { kind: 'tarot', id: r.readIndexed(TAROT_IDS) as TarotId }
        : null;

  const tarotsUsedCount = r.readNumber();
  const uniquePlanetsUsed = r.readIndexedArray(PLANET_IDS) as PlanetId[];
  const cardsDestroyedCount = r.readNumber();
  const bossesDefeatedCount = r.readNumber();
  const totalHandsPlayed = r.readNumber();
  const bestHandScore = r.readNumber();
  const statusBanner = r.readString();
  const nextUid = r.readNumber();
  const vouchers = r.readIndexedArray(VOUCHER_IDS) as VoucherId[];
  const activeVoucherId = r.readBool() ? (r.readIndexed(VOUCHER_IDS) as VoucherId) : null;
  const ectoplasmUses = r.readNumber();
  const bossRerollsUsedThisAnte = r.readNumber();
  const glassDestroyedCount = r.readNumber();
  const mode: DaglatroMode = r.readByte() === 1 ? 'folio' : 'normal';

  const readTagSlot = (): AnteBlindTagSlot => {
    const tagId = r.readIndexed(SKIP_TAG_IDS) as SkipTagId;
    const hasOrbital = r.readBool();
    if (hasOrbital) {
      const orbitalHandName = POKER_HAND_ORDER[r.readByte()] ?? 'Flush';
      return { tagId, orbitalHandName };
    }
    return { tagId };
  };
  const anteTags: DaglatroRunState['anteTags'] = {
    small: readTagSlot(),
    big: readTagSlot(),
  };

  const pendingTagCount = r.readVarUint();
  const pendingTags: PendingSkipTagEntry[] = new Array(pendingTagCount);
  for (let i = 0; i < pendingTagCount; i++) {
    pendingTags[i] = {
      uid: r.readString(),
      tagId: r.readIndexed(SKIP_TAG_IDS) as SkipTagId,
    };
  }
  const queuedFreePackIds = r.readIndexedArray(BOOSTER_IDS) as BoosterPackId[];
  const boosterReturnPhase: 'shop' | 'blind_select' =
    r.readByte() === 1 ? 'blind_select' : 'shop';
  const extraVoucherIds = r.readIndexedArray(VOUCHER_IDS) as VoucherId[];
  const juggleHandSizeBonus = r.readNumber();
  const blindsSkippedCount = r.readNumber();
  const totalDiscardsUnused = r.readNumber();
  const planetsUsedCount = r.readNumber();
  const destroyedJokersCount = r.remaining > 0 ? r.readNumber() : 0;
  const pendingFireflyEPick = r.remaining > 0 ? r.readBool() : false;
  const playedFaceCardThisRound = r.remaining > 0 ? r.readBool() : false;

  return {
    runId,
    mode,
    ante,
    blindType,
    phase,
    anteBosses,
    anteTags,
    pendingTags,
    queuedFreePackIds,
    boosterReturnPhase,
    extraVoucherIds,
    juggleHandSizeBonus,
    blindsSkippedCount,
    totalDiscardsUnused,
    bossDisabled,
    verdantLeafSatisfied,
    targetScore,
    roundScore,
    money,
    handsPerRound,
    discardsPerRound,
    baseHandSize,
    handsLeft,
    discardsLeft,
    handsPlayedThisRound,
    discardsUsedThisRound,
    playedHandTypesThisRound,
    firstHandTypeThisRound,
    playedCardIdsThisAnte,
    forcedCardId,
    deck,
    drawPile,
    hand,
    discardPile,
    jokers,
    consumables,
    vouchers,
    activeVoucherId,
    ectoplasmUses,
    bossRerollsUsedThisAnte,
    glassDestroyedCount,
    handLevels,
    shopOffers,
    shopPacks,
    rerollCost,
    freeRerollsRemaining,
    nextShopFreeRerollBonus,
    openedBooster,
    cashOut,
    lastPlayedScore,
    lastPlayedHandName,
    lastScoringEvents,
    lastConsumableUsed,
    tarotsUsedCount,
    planetsUsedCount,
    uniquePlanetsUsed,
    cardsDestroyedCount,
    bossesDefeatedCount,
    grosMichelExtinct,
    destroyedJokersCount,
    pendingFireflyEPick,
    playedFaceCardThisRound,
    totalHandsPlayed,
    bestHandScore,
    statusBanner,
    nextUid,
  };
}

export function serializeSavePayloadBinaryV1(payload: FullGameSavePayload): Uint8Array<ArrayBuffer> {
  const w = new BinaryWriter(2048);
  w.writeByte(CODEC_BINARY_MAGIC_0);
  w.writeByte(CODEC_BINARY_MAGIC_1_V1);
  w.writeByte(LEGACY_ENVELOPE_VERSION);

  const c = payload.collector;

  // Map card instanceId -> array index for cross-references
  const cardInstanceIndex = new Map<string, number>();
  for (let i = 0; i < c.cards.length; i++) {
    if (!cardInstanceIndex.has(c.cards[i].instanceId)) {
      cardInstanceIndex.set(c.cards[i].instanceId, i);
    }
  }

  const writeCardInstanceRef = (instanceId: string) => {
    const idx = cardInstanceIndex.get(instanceId);
    if (idx !== undefined) {
      w.writeVarUint(idx + 1);
    } else {
      w.writeVarUint(0);
      w.writeString(instanceId);
    }
  };

  // --- 1. Collector Scalars & Packed Booleans ---
  w.writeNumber(c.coins);
  w.writeNumber(c.packsOpened);
  w.writeNumber(c.tradesCompleted);
  w.writeNumber(c.duplicatesSold);
  w.writeNumber(c.dailyStreak);
  w.writeDateKey(c.lastDailyClaim);

  // Presence & boolean mask (u32)
  let boolMask = 0;
  if (c.inspectedWildcard) boolMask |= 1 << 0;
  if (c.deepInspectUsed !== undefined) boolMask |= 1 << 1;
  if (c.deepInspectUsed) boolMask |= 1 << 2;
  if (c.inspectorLightFlickered !== undefined) boolMask |= 1 << 3;
  if (c.inspectorLightFlickered) boolMask |= 1 << 4;
  if (c.forensicModeUsed !== undefined) boolMask |= 1 << 5;
  if (c.forensicModeUsed) boolMask |= 1 << 6;
  if (c.inspectorFlipFidgetUsed !== undefined) boolMask |= 1 << 7;
  if (c.inspectorFlipFidgetUsed) boolMask |= 1 << 8;
  if (c.arenaTutorialCompleted !== undefined) boolMask |= 1 << 9;
  if (c.arenaTutorialCompleted) boolMask |= 1 << 10;
  if (c.daglatroTutorialCompleted !== undefined) boolMask |= 1 << 11;
  if (c.daglatroTutorialCompleted) boolMask |= 1 << 12;
  if (c.jimboBalatroIntroSeen !== undefined) boolMask |= 1 << 13;
  if (c.jimboBalatroIntroSeen) boolMask |= 1 << 14;
  if (c.balatroUnlocked !== undefined) boolMask |= 1 << 15;
  if (c.balatroUnlocked) boolMask |= 1 << 16;
  if (payload.themeMode === 'dark') boolMask |= 1 << 17;
  if (payload.performanceMode) boolMask |= 1 << 18;
  if (c.packsOpenedByType !== undefined) boolMask |= 1 << 19;
  if (c.wildcardFinishesTested !== undefined) boolMask |= 1 << 20;
  if (c.grantedMilestoneCards !== undefined) boolMask |= 1 << 21;
  if (c.arenaClaimedCups !== undefined) boolMask |= 1 << 22;
  if (c.unlockedBalatroJokerIds !== undefined) boolMask |= 1 << 23;
  if (c.marketLockedKeys !== undefined) boolMask |= 1 << 24;
  if (c.daglatroMusicPromptSeen !== undefined) boolMask |= 1 << 25;
  if (c.daglatroMusicPromptSeen) boolMask |= 1 << 26;
  if (c.daglatroMusicEnabled !== undefined) boolMask |= 1 << 27;
  if (c.daglatroMusicEnabled) boolMask |= 1 << 28;
  if (c.daglatroStats !== undefined) boolMask |= 1 << 29;
  w.writeVarUint(boolMask);

  // Optional numeric counters
  writeOptionalNumber(w, c.tokensFound);
  writeOptionalNumber(w, c.expeditionsCompleted);
  writeOptionalNumber(w, c.fusionsCompleted);
  writeOptionalNumber(w, c.prodigiousFusionsCompleted);
  writeOptionalNumber(w, c.arenaWins);
  writeOptionalNumber(w, c.arenaTowerRecord);

  // jimboBaselinePacks: 0=undefined, 1=null, 2=number
  if (c.jimboBaselinePacks === undefined) {
    w.writeByte(0);
  } else if (c.jimboBaselinePacks === null) {
    w.writeByte(1);
  } else {
    w.writeByte(2);
    w.writeNumber(c.jimboBaselinePacks);
  }

  // packsOpenedByType
  if (c.packsOpenedByType !== undefined) {
    const entries = Object.entries(c.packsOpenedByType);
    w.writeVarUint(entries.length);
    for (const [k, v] of entries) {
      w.writeIndexed(k, PACK_INDEX);
      if (v === undefined) {
        w.writeBool(false);
      } else {
        w.writeBool(true);
        w.writeNumber(v);
      }
    }
  }

  // --- 2. OwnedCardInstance[] (Columnar Layout for Maximum Entropy Compression) ---
  w.writeVarUint(c.cards.length);
  // Col A: cardId
  for (const card of c.cards) {
    w.writeIndexed(card.cardId, CATALOG_CARD_INDEX);
  }
  // Col B: finishId
  for (const card of c.cards) {
    w.writeIndexed(card.finishId, FINISH_INDEX);
  }
  // Col C: serial
  for (const card of c.cards) {
    w.writeNumber(card.serial);
  }
  // Col D: pulledAt (delta ms when canonical ISO string)
  let prevTs = TS_EPOCH_ANCHOR_MS;
  for (const card of c.cards) {
    const isoMs = isCanonicalIsoTimestamp(card.pulledAt);
    if (isoMs !== null) {
      w.writeByte(1);
      w.writeZigZag(isoMs - prevTs);
      prevTs = isoMs;
    } else {
      w.writeByte(0);
      w.writeString(card.pulledAt);
    }
  }
  // Col E: instanceId
  for (const card of c.cards) {
    w.writeString(card.instanceId);
  }

  // --- 3. Album Slots, Showcase Slots, Achievements, Rewards, Unlocks ---
  const albumEntries = Object.entries(c.albumSlots);
  w.writeVarUint(albumEntries.length);
  for (const [slotKey, instanceId] of albumEntries) {
    w.writeIndexed(slotKey, CATALOG_CARD_INDEX);
    writeCardInstanceRef(instanceId);
  }

  w.writeVarUint(c.showcaseSlots.length);
  for (const entry of c.showcaseSlots) {
    if (entry.endsWith(':toploader')) {
      const id = entry.slice(0, -':toploader'.length);
      const idx = cardInstanceIndex.get(id);
      if (idx !== undefined) {
        w.writeByte(1);
        w.writeVarUint(idx);
        continue;
      }
    } else if (entry.endsWith(':onetouch')) {
      const id = entry.slice(0, -':onetouch'.length);
      const idx = cardInstanceIndex.get(id);
      if (idx !== undefined) {
        w.writeByte(2);
        w.writeVarUint(idx);
        continue;
      }
    }
    w.writeByte(0);
    w.writeString(entry);
  }

  w.writeIndexedArray(c.unlockedAchievements, ACHIEVEMENT_INDEX);
  w.writeIndexedArray(c.claimedAchievements, ACHIEVEMENT_INDEX);
  w.writeIndexedArray(c.claimedBookRewards, BOOK_REWARD_INDEX);

  if (c.wildcardFinishesTested !== undefined) {
    w.writeIndexedArray(c.wildcardFinishesTested, FINISH_INDEX);
  }
  if (c.grantedMilestoneCards !== undefined) {
    w.writeIndexedArray(c.grantedMilestoneCards, CATALOG_CARD_INDEX);
  }
  if (c.arenaClaimedCups !== undefined) {
    w.writeIndexedArray(c.arenaClaimedCups, ARENA_CUP_INDEX);
  }
  if (c.unlockedBalatroJokerIds !== undefined) {
    w.writeIndexedArray(c.unlockedBalatroJokerIds, BALATRO_CARD_INDEX);
  }
  if (c.marketLockedKeys !== undefined) {
    w.writeVarUint(c.marketLockedKeys.length);
    for (const mKey of c.marketLockedKeys) {
      const sep = mKey.indexOf('::');
      if (sep > 0) {
        const cardId = mKey.slice(0, sep);
        const finishId = mKey.slice(sep + 2);
        if (CATALOG_CARD_INDEX.has(cardId) && FINISH_INDEX.has(finishId)) {
          w.writeByte(1);
          w.writeIndexed(cardId, CATALOG_CARD_INDEX);
          w.writeIndexed(finishId, FINISH_INDEX);
          continue;
        }
      }
      w.writeByte(0);
      w.writeString(mKey);
    }
  }
  if (c.daglatroStats !== undefined) {
    const ds = c.daglatroStats;
    w.writeNumber(ds.runsWon);
    w.writeNumber(ds.folioWins);
    w.writeNumber(ds.highestAnte);
    w.writeNumber(ds.bestHandScore);
    w.writeNumber(ds.bossesDefeated);
    w.writeNumber(ds.planetsUsed);
    w.writeNumber(ds.tarotsUsed);
    w.writeNumber(ds.glassBroken);
    w.writeNumber(ds.blindsSkipped);
    w.writeNumber(ds.maxMoney);
    w.writeNumber(ds.wheelNopes);
    w.writeNumber(ds.royalFlushPlayed);
    w.writeNumber(ds.secretHandsPlayed);
    w.writeNumber(ds.noDiscardBossWins);
    w.writeNumber(ds.thinDeckWins);
    w.writeNumber(ds.crossoverJokerWins);
    w.writeNumber(ds.fullHouseMadWins);
    w.writeNumber(ds.highCardWins);
    w.writeNumber(ds.flushWins);
    w.writeNumber(ds.pairWins);
  }

  // --- 4. Expedition Board State ---
  const exp = payload.expedition;
  w.writeIndexedArray(exp.missionIds, EXPEDITION_MISSION_INDEX);
  w.writeNumber(exp.expiresAt);
  w.writeNumber(exp.completedCount);
  if (exp.activeExpedition === null) {
    w.writeBool(false);
  } else {
    w.writeBool(true);
    w.writeIndexed(exp.activeExpedition.missionId, EXPEDITION_MISSION_INDEX);
    w.writeVarUint(exp.activeExpedition.cardInstanceIds.length);
    for (const cid of exp.activeExpedition.cardInstanceIds) {
      writeCardInstanceRef(cid);
    }
    w.writeNumber(exp.activeExpedition.startedAt);
    w.writeNumber(exp.activeExpedition.endsAt - exp.activeExpedition.startedAt);
    w.writeNumber(exp.activeExpedition.rewardCoins);
  }

  // --- 5. DAGlatro Profile & Run ---
  const dp = payload.daglatroProfile;
  w.writeIndexedArray(dp.discoveredJokerIds, JOKER_INDEX);
  w.writeNumber(dp.runsPlayed);
  w.writeNumber(dp.runsWon);
  w.writeNumber(dp.bestScore);
  w.writeNumber(dp.highestAnte);

  if (payload.daglatroRun === null) {
    w.writeBool(false);
  } else {
    w.writeBool(true);
    writeDaglatroRun(w, payload.daglatroRun);
  }

  // --- 6. Alerts, Help Sections & Profile Display ---
  w.writeVarUint(payload.seenAlerts.marketIds.length);
  for (const id of payload.seenAlerts.marketIds) {
    writeCardInstanceRef(id);
  }
  w.writeVarUint(payload.seenAlerts.fusionIds.length);
  for (const id of payload.seenAlerts.fusionIds) {
    writeCardInstanceRef(id);
  }
  w.writeIndexedArray(payload.seenHelpSections, HELP_SECTION_INDEX);
  w.writeString(payload.tradeDisplayName);

  return w.toUint8Array();
}

function deserializeSavePayloadBinaryV1(r: BinaryReader): FullGameSavePayload {
  const version = r.readByte();
  if (version !== LEGACY_ENVELOPE_VERSION) {
    throw new SaveCodecError(
      'UNSUPPORTED_VERSION',
      `Versión de archivo (${version}) no compatible con esta versión de Folio.`
    );
  }

  const coins = r.readNumber();
  const packsOpened = r.readNumber();
  const tradesCompleted = r.readNumber();
  const duplicatesSold = r.readNumber();
  const dailyStreak = r.readNumber();
  const lastDailyClaim = r.readDateKey();

  const boolMask = r.readVarUint();
  const hasBit = (bit: number) => Math.floor(boolMask / 2 ** bit) % 2 === 1;

  const tokensFound = readOptionalNumber(r);
  const expeditionsCompleted = readOptionalNumber(r);
  const fusionsCompleted = readOptionalNumber(r);
  const prodigiousFusionsCompleted = readOptionalNumber(r);
  const arenaWins = readOptionalNumber(r);
  const arenaTowerRecord = readOptionalNumber(r);

  const baselineTag = r.readByte();
  const jimboBaselinePacks =
    baselineTag === 0 ? undefined : baselineTag === 1 ? null : r.readNumber();

  let packsOpenedByType: CollectorState['packsOpenedByType'] | undefined;
  if (hasBit(19)) {
    const count = r.readVarUint();
    packsOpenedByType = {};
    for (let i = 0; i < count; i++) {
      const k = r.readIndexed(PACK_IDS) as PackTypeId;
      const present = r.readBool();
      packsOpenedByType[k] = present ? r.readNumber() : undefined;
    }
  }

  // Columnar OwnedCardInstance[]
  const cardCount = r.readVarUint();
  const cardIds: string[] = new Array(cardCount);
  for (let i = 0; i < cardCount; i++) {
    cardIds[i] = r.readIndexed(CATALOG_CARD_IDS);
  }
  const finishIds: FinishId[] = new Array(cardCount);
  for (let i = 0; i < cardCount; i++) {
    finishIds[i] = r.readIndexed(FINISH_IDS) as FinishId;
  }
  const serials: number[] = new Array(cardCount);
  for (let i = 0; i < cardCount; i++) {
    serials[i] = r.readNumber();
  }
  const pulledAts: string[] = new Array(cardCount);
  let prevTs = TS_EPOCH_ANCHOR_MS;
  for (let i = 0; i < cardCount; i++) {
    const tag = r.readByte();
    if (tag === 1) {
      const ms = prevTs + r.readZigZag();
      prevTs = ms;
      pulledAts[i] = new Date(ms).toISOString();
    } else if (tag === 0) {
      pulledAts[i] = r.readString();
    } else {
      throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Marca temporal inválida en cartas.');
    }
  }
  const instanceIds: string[] = new Array(cardCount);
  for (let i = 0; i < cardCount; i++) {
    instanceIds[i] = r.readString();
  }

  const cards: OwnedCardInstance[] = new Array(cardCount);
  for (let i = 0; i < cardCount; i++) {
    cards[i] = {
      instanceId: instanceIds[i],
      cardId: cardIds[i],
      finishId: finishIds[i],
      serial: serials[i],
      pulledAt: pulledAts[i],
    };
  }

  const readCardInstanceRef = (): string => {
    const code = r.readVarUint();
    if (code === 0) return r.readString();
    const idx = code - 1;
    if (idx >= cards.length) {
      throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Referencia de carta inválida en álbum.');
    }
    return cards[idx].instanceId;
  };

  const albumCount = r.readVarUint();
  const albumSlots: Record<string, string> = {};
  for (let i = 0; i < albumCount; i++) {
    const slotKey = r.readIndexed(CATALOG_CARD_IDS);
    albumSlots[slotKey] = readCardInstanceRef();
  }

  const showcaseCount = r.readVarUint();
  const showcaseSlots: string[] = new Array(showcaseCount);
  for (let i = 0; i < showcaseCount; i++) {
    const tag = r.readByte();
    if (tag === 1 || tag === 2) {
      const idx = r.readVarUint();
      if (idx >= cards.length) {
        throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Referencia de vitrina inválida.');
      }
      showcaseSlots[i] = `${cards[idx].instanceId}:${tag === 1 ? 'toploader' : 'onetouch'}`;
    } else if (tag === 0) {
      showcaseSlots[i] = r.readString();
    } else {
      throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Formato de vitrina inválido.');
    }
  }

  const unlockedAchievements = r.readIndexedArray(ACHIEVEMENT_IDS);
  const claimedAchievements = r.readIndexedArray(ACHIEVEMENT_IDS);
  const claimedBookRewards = r.readIndexedArray(BOOK_REWARD_KEYS);

  const wildcardFinishesTested = hasBit(20)
    ? (r.readIndexedArray(FINISH_IDS) as FinishId[])
    : undefined;
  const grantedMilestoneCards = hasBit(21) ? r.readIndexedArray(CATALOG_CARD_IDS) : undefined;
  const arenaClaimedCups = hasBit(22) ? r.readIndexedArray(LEGACY_V1_ARENA_CUP_IDS) : undefined;
  const unlockedBalatroJokerIds = hasBit(23) ? r.readIndexedArray(BALATRO_CARD_IDS) : undefined;

  let marketLockedKeys: string[] | undefined;
  if (hasBit(24)) {
    const mCount = r.readVarUint();
    marketLockedKeys = new Array(mCount);
    for (let i = 0; i < mCount; i++) {
      const tag = r.readByte();
      if (tag === 1) {
        const cardId = r.readIndexed(CATALOG_CARD_IDS);
        const finishId = r.readIndexed(FINISH_IDS);
        marketLockedKeys[i] = `${cardId}::${finishId}`;
      } else {
        marketLockedKeys[i] = r.readString();
      }
    }
  }

  const collector: CollectorState = {
    coins,
    packsOpened,
    tradesCompleted,
    duplicatesSold,
    dailyStreak,
    lastDailyClaim,
    cards,
    albumSlots,
    showcaseSlots,
    unlockedAchievements,
    claimedAchievements,
    claimedBookRewards,
    inspectedWildcard: hasBit(0),
  };

  if (packsOpenedByType !== undefined) collector.packsOpenedByType = packsOpenedByType;
  if (hasBit(1)) collector.deepInspectUsed = hasBit(2);
  if (tokensFound !== undefined) collector.tokensFound = tokensFound;
  if (wildcardFinishesTested !== undefined) collector.wildcardFinishesTested = wildcardFinishesTested;
  if (hasBit(3)) collector.inspectorLightFlickered = hasBit(4);
  if (hasBit(5)) collector.forensicModeUsed = hasBit(6);
  if (hasBit(7)) collector.inspectorFlipFidgetUsed = hasBit(8);
  if (expeditionsCompleted !== undefined) collector.expeditionsCompleted = expeditionsCompleted;
  if (fusionsCompleted !== undefined) collector.fusionsCompleted = fusionsCompleted;
  if (prodigiousFusionsCompleted !== undefined) {
    collector.prodigiousFusionsCompleted = prodigiousFusionsCompleted;
  }
  if (grantedMilestoneCards !== undefined) collector.grantedMilestoneCards = grantedMilestoneCards;
  if (arenaWins !== undefined) collector.arenaWins = arenaWins;
  if (arenaTowerRecord !== undefined) collector.arenaTowerRecord = arenaTowerRecord;
  if (arenaClaimedCups !== undefined) collector.arenaClaimedCups = arenaClaimedCups;
  if (hasBit(9)) collector.arenaTutorialCompleted = hasBit(10);
  if (hasBit(11)) collector.daglatroTutorialCompleted = hasBit(12);
  if (hasBit(25)) collector.daglatroMusicPromptSeen = hasBit(26);
  if (hasBit(27)) collector.daglatroMusicEnabled = hasBit(28);
  if (hasBit(13)) collector.jimboBalatroIntroSeen = hasBit(14);
  if (hasBit(15)) collector.balatroUnlocked = hasBit(16);
  if (jimboBaselinePacks !== undefined) collector.jimboBaselinePacks = jimboBaselinePacks;
  if (unlockedBalatroJokerIds !== undefined) {
    collector.unlockedBalatroJokerIds = unlockedBalatroJokerIds;
  }
  if (marketLockedKeys !== undefined) collector.marketLockedKeys = marketLockedKeys;
  if (hasBit(29)) {
    const daglatroStats: DaglatroAchievementStats = {
      runsWon: r.readNumber(),
      folioWins: r.readNumber(),
      highestAnte: r.readNumber(),
      bestHandScore: r.readNumber(),
      bossesDefeated: r.readNumber(),
      planetsUsed: r.readNumber(),
      tarotsUsed: r.readNumber(),
      glassBroken: r.readNumber(),
      blindsSkipped: r.readNumber(),
      maxMoney: r.readNumber(),
      wheelNopes: r.readNumber(),
      royalFlushPlayed: r.readNumber(),
      secretHandsPlayed: r.readNumber(),
      noDiscardBossWins: r.readNumber(),
      thinDeckWins: r.readNumber(),
      crossoverJokerWins: r.readNumber(),
      fullHouseMadWins: r.readNumber(),
      highCardWins: r.readNumber(),
      flushWins: r.readNumber(),
      pairWins: r.readNumber(),
    };
    collector.daglatroStats = daglatroStats;
  }

  // Expedition
  const expMissions = r.readIndexedArray(EXPEDITION_MISSION_IDS);
  const expExpiresAt = r.readNumber();
  const expCompletedCount = r.readNumber();
  const hasActiveExp = r.readBool();
  let activeExpedition: ExpeditionBoardState['activeExpedition'] = null;
  if (hasActiveExp) {
    const missionId = r.readIndexed(EXPEDITION_MISSION_IDS);
    const squadLen = r.readVarUint();
    const cardInstanceIds: string[] = new Array(squadLen);
    for (let i = 0; i < squadLen; i++) {
      cardInstanceIds[i] = readCardInstanceRef();
    }
    const startedAt = r.readNumber();
    const durationMs = r.readNumber();
    const rewardCoins = r.readNumber();
    activeExpedition = {
      missionId,
      cardInstanceIds,
      startedAt,
      endsAt: startedAt + durationMs,
      rewardCoins,
    };
  }
  const expedition: ExpeditionBoardState = {
    missionIds: expMissions,
    expiresAt: expExpiresAt,
    activeExpedition,
    completedCount: expCompletedCount,
  };

  // DAGlatro Profile & Run
  const discoveredJokerIds = r.readIndexedArray(JOKER_IDS);
  const runsPlayed = r.readNumber();
  const runsWon = r.readNumber();
  const bestScore = r.readNumber();
  const highestAnte = r.readNumber();
  const daglatroProfile: DaglatroProfileState = {
    discoveredJokerIds,
    runsPlayed,
    runsWon,
    bestScore,
    highestAnte,
  };

  const hasDaglatroRun = r.readBool();
  const daglatroRun = hasDaglatroRun ? readDaglatroRun(r) : null;

  // Alerts, Help & Display Name
  const marketAlertsCount = r.readVarUint();
  const marketIds: string[] = new Array(marketAlertsCount);
  for (let i = 0; i < marketAlertsCount; i++) {
    marketIds[i] = readCardInstanceRef();
  }
  const fusionAlertsCount = r.readVarUint();
  const fusionIds: string[] = new Array(fusionAlertsCount);
  for (let i = 0; i < fusionAlertsCount; i++) {
    fusionIds[i] = readCardInstanceRef();
  }
  const seenHelpSections = r.readIndexedArray(HELP_SECTION_IDS);
  const tradeDisplayName = r.readString();

  return {
    collector,
    expedition,
    daglatroProfile,
    daglatroRun,
    seenAlerts: { marketIds, fusionIds },
    seenHelpSections,
    tradeDisplayName,
    themeMode: hasBit(17) ? 'dark' : 'light',
    performanceMode: hasBit(18),
  };
}

// ---------- V2 Schema-Resilient Binary Format (String Table + TLV + Tagged Records) ----------

const TLV_COLLECTOR_SCALARS = 1;
const TLV_COLLECTOR_CARDS = 2;
const TLV_COLLECTOR_SLOTS = 3;
const TLV_EXPEDITION = 4;
const TLV_DAGLATRO_PROFILE = 5;
const TLV_DAGLATRO_RUN = 6;
const TLV_UI_AND_ALERTS = 7;

const TAG_UNDEFINED = 0;
const TAG_NULL = 1;
const TAG_FALSE = 2;
const TAG_TRUE = 3;
const TAG_NUMBER = 4;
const TAG_STR_IDX = 5;
const TAG_STR_RAW = 6;
const TAG_ARRAY = 7;
const TAG_OBJECT = 8;

const V2_COLLECTOR_SCALAR_ZERO: Record<string, unknown> = {
  coins: 0,
  packsOpened: 0,
  packsOpenedByType: {},
  tradesCompleted: 0,
  duplicatesSold: 0,
  dailyStreak: 0,
  lastDailyClaim: '',
  unlockedAchievements: [],
  claimedAchievements: [],
  claimedBookRewards: [],
  inspectedWildcard: false,
  deepInspectUsed: false,
  tokensFound: 0,
  wildcardFinishesTested: [],
  inspectorLightFlickered: false,
  forensicModeUsed: false,
  inspectorFlipFidgetUsed: false,
  expeditionsCompleted: 0,
  fusionsCompleted: 0,
  prodigiousFusionsCompleted: 0,
  grantedMilestoneCards: [],
  arenaWins: 0,
  arenaTowerRecord: 0,
  arenaClaimedCups: [],
  arenaTutorialCompleted: false,
  daglatroTutorialCompleted: false,
  daglatroMusicPromptSeen: false,
  daglatroMusicEnabled: false,
  jimboBalatroIntroSeen: false,
  balatroUnlocked: false,
  jimboBaselinePacks: null,
  unlockedBalatroJokerIds: [],
  marketLockedKeys: [],
  seenFeatureUnlocks: [],
  daglatroStats: createEmptyDaglatroStats(),
  socialSnapshot: {
    friendsCount: 0,
    friendGiftsSent: 0,
    friendGiftsOpened: 0,
    maxGiftStreak: 0,
    guestbookNotesSent: 0,
    reactionsSentTotal: 0,
    exploreCount: 0,
    coopCardsCount: 0,
    missionsClaimedCount: 0,
    sealsStampedCount: 0,
  },
  menuFunStats: {
    themeToggleCount: 0,
    muteToggleCount: 0,
    logoBoopCount: 0,
    versionHistoryRead: false,
    versionBackdropViewed: false,
    navTabsVisited: [],
    rapidNavBestCount: 0,
    creditsReadCount: 0,
    helpOpenedCount: 0,
    everBrokeAfterPacks: false,
    multiPackUsed: false,
  },
};

const V2_EXPEDITION_ZERO: Record<string, unknown> = {
  missionIds: [],
  expiresAt: 0,
  activeExpedition: null,
  completedCount: 0,
};

const V2_DAGLATRO_PROFILE_ZERO: Record<string, unknown> = {
  discoveredJokerIds: [],
  runsPlayed: 0,
  runsWon: 0,
  bestScore: 0,
  highestAnte: 1,
};

const V2_UI_ZERO: Record<string, unknown> = {
  seenAlerts: { marketIds: [], fusionIds: [] },
  seenHelpSections: [],
  tradeDisplayName: 'Coleccionista',
  themeMode: 'light',
  performanceMode: false,
};

class StringTableBuilder {
  private readonly list: string[] = [];
  private readonly indexMap = new Map<string, number>();

  intern(str: string): number {
    const existing = this.indexMap.get(str);
    if (existing !== undefined) return existing;
    const idx = this.list.length;
    this.list.push(str);
    this.indexMap.set(str, idx);
    return idx;
  }

  get strings(): readonly string[] {
    return this.list;
  }
}

function cloneJsonLike<T>(val: T): T {
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map((item) => cloneJsonLike(item)) as unknown as T;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    out[k] = cloneJsonLike(v);
  }
  return out as T;
}

function jsonValueEquals(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!jsonValueEquals(a[i], b[i])) return false;
    }
    return true;
  }
  const objA = a as Record<string, unknown>;
  const objB = b as Record<string, unknown>;
  const keysA = Object.keys(objA);
  const keysB = Object.keys(objB);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (!(k in objB)) return false;
    if (!jsonValueEquals(objA[k], objB[k])) return false;
  }
  return true;
}

function writeTaggedValue(w: BinaryWriter, val: unknown, st: StringTableBuilder): void {
  if (val === undefined) {
    w.writeByte(TAG_UNDEFINED);
    return;
  }
  if (val === null) {
    w.writeByte(TAG_NULL);
    return;
  }
  if (val === false) {
    w.writeByte(TAG_FALSE);
    return;
  }
  if (val === true) {
    w.writeByte(TAG_TRUE);
    return;
  }
  if (typeof val === 'number') {
    w.writeByte(TAG_NUMBER);
    w.writeNumber(val);
    return;
  }
  if (typeof val === 'string') {
    if (val.length <= 48) {
      w.writeByte(TAG_STR_IDX);
      w.writeVarUint(st.intern(val));
    } else {
      w.writeByte(TAG_STR_RAW);
      w.writeString(val);
    }
    return;
  }
  if (Array.isArray(val)) {
    w.writeByte(TAG_ARRAY);
    w.writeVarUint(val.length);
    for (let i = 0; i < val.length; i++) {
      writeTaggedValue(w, val[i], st);
    }
    return;
  }
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>);
    w.writeByte(TAG_OBJECT);
    w.writeVarUint(entries.length);
    for (const [k, v] of entries) {
      w.writeVarUint(st.intern(k));
      writeTaggedValue(w, v, st);
    }
    return;
  }
  w.writeByte(TAG_UNDEFINED);
}

function readTaggedValue(r: BinaryReader, strings: readonly string[]): unknown {
  const tag = r.readByte();
  switch (tag) {
    case TAG_UNDEFINED:
      return undefined;
    case TAG_NULL:
      return null;
    case TAG_FALSE:
      return false;
    case TAG_TRUE:
      return true;
    case TAG_NUMBER:
      return r.readNumber();
    case TAG_STR_IDX: {
      const idx = r.readVarUint();
      return idx < strings.length ? strings[idx] : '';
    }
    case TAG_STR_RAW:
      return r.readString();
    case TAG_ARRAY: {
      const len = r.readVarUint();
      const out = new Array(len);
      for (let i = 0; i < len; i++) {
        out[i] = readTaggedValue(r, strings);
      }
      return out;
    }
    case TAG_OBJECT: {
      const len = r.readVarUint();
      const obj: Record<string, unknown> = {};
      for (let i = 0; i < len; i++) {
        const keyIdx = r.readVarUint();
        const key = keyIdx < strings.length ? strings[keyIdx] : `__unk_key_${keyIdx}`;
        const val = readTaggedValue(r, strings);
        if (val !== undefined) {
          obj[key] = val;
        }
      }
      return obj;
    }
    default:
      throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Etiqueta de valor inválida en partida.');
  }
}

function writeDiffObject(
  w: BinaryWriter,
  obj: Record<string, unknown>,
  baseline: Record<string, unknown>,
  st: StringTableBuilder,
  skipKeys?: Set<string>
): void {
  const diffs: Array<[string, unknown]> = [];
  for (const [baseKey, baseVal] of Object.entries(baseline)) {
    if (skipKeys?.has(baseKey)) continue;
    if (!(baseKey in obj)) {
      diffs.push([baseKey, undefined]);
    } else if (!jsonValueEquals(obj[baseKey], baseVal)) {
      diffs.push([baseKey, obj[baseKey]]);
    }
  }
  for (const [k, v] of Object.entries(obj)) {
    if (skipKeys?.has(k)) continue;
    if (k in baseline) continue;
    diffs.push([k, v]);
  }
  w.writeVarUint(diffs.length);
  for (const [k, v] of diffs) {
    w.writeVarUint(st.intern(k));
    writeTaggedValue(w, v, st);
  }
}

function readDiffObject(
  r: BinaryReader,
  baseline: Record<string, unknown>,
  strings: readonly string[]
): Record<string, unknown> {
  const out = cloneJsonLike(baseline);
  const count = r.readVarUint();
  for (let i = 0; i < count; i++) {
    const keyIdx = r.readVarUint();
    const key = keyIdx < strings.length ? strings[keyIdx] : `__unk_key_${keyIdx}`;
    const val = readTaggedValue(r, strings);
    if (val === undefined) {
      delete out[key];
    } else {
      out[key] = val;
    }
  }
  return out;
}

function writePlayingCardV2(w: BinaryWriter, card: PlayingCard, st: StringTableBuilder): void {
  const suitIdx = SUIT_INDEX.get(card.suit) ?? 0;
  const rankCode = Math.min(12, Math.max(0, card.rank - 2));
  const hasEd = card.edition !== undefined;
  const hasFaceDown = card.faceDown !== undefined;
  const hasEnh = card.enhancement !== undefined;
  const hasSeal = card.seal !== undefined;
  w.writeByte(
    (suitIdx & 0x03) |
      ((rankCode & 0x0f) << 2) |
      (hasEd ? 0x40 : 0) |
      (hasFaceDown ? 0x80 : 0)
  );
  w.writeByte((hasEnh ? 0x01 : 0) | (hasSeal ? 0x02 : 0) | (card.faceDown ? 0x04 : 0));
  if (hasEd) w.writeVarUint(st.intern(card.edition!));
  if (hasEnh) w.writeVarUint(st.intern(card.enhancement!));
  if (hasSeal) w.writeVarUint(st.intern(card.seal!));
  w.writeNumber(card.extraChips);
  if (/^c_[1-9]\d*$/.test(card.id)) {
    w.writeByte(1);
    w.writeVarUint(Number(card.id.slice(2)));
  } else {
    w.writeByte(0);
    w.writeString(card.id);
  }
}

function readPlayingCardV2(r: BinaryReader, strings: readonly string[]): PlayingCard {
  const b0 = r.readByte();
  const b1 = r.readByte();
  const suitIdx = b0 & 0x03;
  const rankCode = (b0 >> 2) & 0x0f;
  const hasEd = (b0 & 0x40) !== 0;
  const hasFaceDown = (b0 & 0x80) !== 0;
  const hasEnh = (b1 & 0x01) !== 0;
  const hasSeal = (b1 & 0x02) !== 0;
  const faceDownVal = (b1 & 0x04) !== 0;

  const edition = hasEd ? (strings[r.readVarUint()] as PlayingCardEdition | undefined) : undefined;
  const enhancement = hasEnh ? (strings[r.readVarUint()] as CardEnhancement | undefined) : undefined;
  const seal = hasSeal ? (strings[r.readVarUint()] as CardSeal | undefined) : undefined;
  const extraChips = r.readNumber();
  const idTag = r.readByte();
  const id = idTag === 1 ? `c_${r.readVarUint()}` : r.readString();

  const out: PlayingCard = {
    id,
    suit: SUITS[suitIdx] ?? 'Spades',
    rank: Math.min(14, Math.max(2, rankCode + 2)) as Rank,
    extraChips,
  };
  if (edition !== undefined) out.edition = edition;
  if (hasFaceDown) out.faceDown = faceDownVal;
  if (enhancement !== undefined) out.enhancement = enhancement;
  if (seal !== undefined) out.seal = seal;
  return out;
}

function writeDeckLinkedCardPileV2(
  w: BinaryWriter,
  pile: readonly PlayingCard[],
  deck: readonly PlayingCard[],
  st: StringTableBuilder
): void {
  const deckById = new Map<string, number>();
  for (let i = 0; i < deck.length; i++) {
    if (!deckById.has(deck[i].id)) deckById.set(deck[i].id, i);
  }
  w.writeVarUint(pile.length);
  for (const card of pile) {
    const deckIdx = deckById.get(card.id);
    if (deckIdx !== undefined && playingCardsEqual(card, deck[deckIdx])) {
      w.writeVarUint(deckIdx + 1);
    } else {
      w.writeVarUint(0);
      writePlayingCardV2(w, card, st);
    }
  }
}

function readDeckLinkedCardPileV2(
  r: BinaryReader,
  deck: readonly PlayingCard[],
  strings: readonly string[]
): PlayingCard[] {
  const count = r.readVarUint();
  const out: PlayingCard[] = [];
  for (let i = 0; i < count; i++) {
    const ref = r.readVarUint();
    if (ref === 0) {
      out.push(readPlayingCardV2(r, strings));
    } else {
      const deckIdx = ref - 1;
      if (deckIdx < deck.length) {
        out.push({ ...deck[deckIdx] });
      }
    }
  }
  return out;
}

export function serializeSavePayloadBinary(payload: FullGameSavePayload): Uint8Array<ArrayBuffer> {
  const st = new StringTableBuilder();
  const c = payload.collector;

  const cardInstanceIndex = new Map<string, number>();
  for (let i = 0; i < c.cards.length; i++) {
    if (!cardInstanceIndex.has(c.cards[i].instanceId)) {
      cardInstanceIndex.set(c.cards[i].instanceId, i);
    }
  }

  const writeCardRef = (bw: BinaryWriter, instanceId: string) => {
    const idx = cardInstanceIndex.get(instanceId);
    if (idx !== undefined) {
      bw.writeVarUint(idx + 1);
    } else {
      bw.writeVarUint(0);
      bw.writeString(instanceId);
    }
  };

  const sections: Array<{ id: number; bytes: Uint8Array<ArrayBuffer> }> = [];
  const pushSection = (id: number, fn: (bw: BinaryWriter) => void) => {
    const bw = new BinaryWriter(256);
    fn(bw);
    sections.push({ id, bytes: bw.toUint8Array() });
  };

  // Section 1: Collector Scalars & Lists (self-describing tagged diff)
  pushSection(TLV_COLLECTOR_SCALARS, (bw) => {
    writeDiffObject(
      bw,
      c as unknown as Record<string, unknown>,
      V2_COLLECTOR_SCALAR_ZERO,
      st,
      new Set(['cards', 'albumSlots', 'showcaseSlots'])
    );
  });

  // Section 2: OwnedCardInstance[] (Columnar layout referencing local StringTable)
  pushSection(TLV_COLLECTOR_CARDS, (bw) => {
    bw.writeVarUint(c.cards.length);
    for (const card of c.cards) {
      bw.writeVarUint(st.intern(card.cardId));
    }
    for (const card of c.cards) {
      bw.writeVarUint(st.intern(card.finishId));
    }
    for (const card of c.cards) {
      bw.writeNumber(card.serial);
    }
    let prevTs = TS_EPOCH_ANCHOR_MS;
    for (const card of c.cards) {
      const isoMs = isCanonicalIsoTimestamp(card.pulledAt);
      if (isoMs !== null) {
        bw.writeByte(1);
        bw.writeZigZag(isoMs - prevTs);
        prevTs = isoMs;
      } else {
        bw.writeByte(0);
        bw.writeString(card.pulledAt);
      }
    }
    for (const card of c.cards) {
      bw.writeString(card.instanceId);
    }
  });

  // Section 3: Album Slots & Showcase Slots
  pushSection(TLV_COLLECTOR_SLOTS, (bw) => {
    const albumEntries = Object.entries(c.albumSlots);
    bw.writeVarUint(albumEntries.length);
    for (const [slotKey, instanceId] of albumEntries) {
      bw.writeVarUint(st.intern(slotKey));
      writeCardRef(bw, instanceId);
    }

    bw.writeVarUint(c.showcaseSlots.length);
    for (const entry of c.showcaseSlots) {
      if (entry.endsWith(':toploader')) {
        const id = entry.slice(0, -':toploader'.length);
        const idx = cardInstanceIndex.get(id);
        if (idx !== undefined) {
          bw.writeByte(1);
          bw.writeVarUint(idx);
          continue;
        }
      } else if (entry.endsWith(':onetouch')) {
        const id = entry.slice(0, -':onetouch'.length);
        const idx = cardInstanceIndex.get(id);
        if (idx !== undefined) {
          bw.writeByte(2);
          bw.writeVarUint(idx);
          continue;
        }
      }
      bw.writeByte(0);
      bw.writeString(entry);
    }
  });

  // Section 4: Expedition Board
  pushSection(TLV_EXPEDITION, (bw) => {
    writeDiffObject(
      bw,
      payload.expedition as unknown as Record<string, unknown>,
      V2_EXPEDITION_ZERO,
      st
    );
  });

  // Section 5: DAGlatro Profile
  pushSection(TLV_DAGLATRO_PROFILE, (bw) => {
    writeDiffObject(
      bw,
      payload.daglatroProfile as unknown as Record<string, unknown>,
      V2_DAGLATRO_PROFILE_ZERO,
      st
    );
  });

  // Section 6: Active DAGlatro Run (optional TLV)
  if (payload.daglatroRun !== null) {
    const run = payload.daglatroRun;
    pushSection(TLV_DAGLATRO_RUN, (bw) => {
      bw.writeVarUint(run.deck.length);
      for (const card of run.deck) {
        writePlayingCardV2(bw, card, st);
      }
      writeDeckLinkedCardPileV2(bw, run.drawPile, run.deck, st);
      writeDeckLinkedCardPileV2(bw, run.hand, run.deck, st);
      writeDeckLinkedCardPileV2(bw, run.discardPile, run.deck, st);

      const { deck: _d, drawPile: _dr, hand: _h, discardPile: _di, ...restRun } = run;
      writeTaggedValue(bw, restRun, st);
    });
  }

  // Section 7: Alerts, Help Sections & Preferences
  pushSection(TLV_UI_AND_ALERTS, (bw) => {
    writeDiffObject(
      bw,
      {
        seenAlerts: payload.seenAlerts,
        seenHelpSections: payload.seenHelpSections,
        tradeDisplayName: payload.tradeDisplayName,
        themeMode: payload.themeMode,
        performanceMode: payload.performanceMode,
      },
      V2_UI_ZERO,
      st
    );
  });

  // Assemble final V2 stream: Magic('F','2') + Version(2) + StringTable + TLV sections
  const out = new BinaryWriter(2048);
  out.writeByte(CODEC_BINARY_MAGIC_0);
  out.writeByte(CODEC_BINARY_MAGIC_1_V2);
  out.writeByte(ENVELOPE_VERSION);

  const strings = st.strings;
  out.writeVarUint(strings.length);
  for (let i = 0; i < strings.length; i++) {
    out.writeString(strings[i]);
  }

  for (const sec of sections) {
    out.writeByte(sec.id);
    out.writeVarUint(sec.bytes.byteLength);
    out.writeRawBytes(sec.bytes);
  }

  return out.toUint8Array();
}

function deserializeSavePayloadBinaryV2(r: BinaryReader): FullGameSavePayload {
  const formatVersion = r.readByte();
  if (formatVersion < ENVELOPE_VERSION) {
    throw new SaveCodecError(
      'UNSUPPORTED_VERSION',
      `Versión de archivo (${formatVersion}) no compatible con esta versión de Folio.`
    );
  }

  const stringCount = r.readVarUint();
  const strings: string[] = new Array(stringCount);
  for (let i = 0; i < stringCount; i++) {
    strings[i] = r.readString();
  }

  let collectorScalars = cloneJsonLike(V2_COLLECTOR_SCALAR_ZERO);
  let cards: OwnedCardInstance[] = [];
  let albumSlots: Record<string, string> = {};
  let showcaseSlots: string[] = [];
  let expeditionObj = cloneJsonLike(V2_EXPEDITION_ZERO);
  let daglatroProfileObj = cloneJsonLike(V2_DAGLATRO_PROFILE_ZERO);
  let daglatroRun: DaglatroRunState | null = null;
  let uiObj = cloneJsonLike(V2_UI_ZERO);

  while (r.remaining > 0) {
    const sectionId = r.readByte();
    const byteLen = r.readVarUint();
    const slice = r.readSlice(byteLen);
    const sr = new BinaryReader(slice);

    switch (sectionId) {
      case TLV_COLLECTOR_SCALARS: {
        collectorScalars = readDiffObject(sr, V2_COLLECTOR_SCALAR_ZERO, strings);
        break;
      }
      case TLV_COLLECTOR_CARDS: {
        const cardCount = sr.readVarUint();
        const cardIds: string[] = new Array(cardCount);
        for (let i = 0; i < cardCount; i++) {
          const idx = sr.readVarUint();
          cardIds[i] = idx < strings.length ? strings[idx] : '__unknown_card';
        }
        const finishIds: FinishId[] = new Array(cardCount);
        for (let i = 0; i < cardCount; i++) {
          const idx = sr.readVarUint();
          finishIds[i] = (idx < strings.length ? strings[idx] : 'matte') as FinishId;
        }
        const serials: number[] = new Array(cardCount);
        for (let i = 0; i < cardCount; i++) {
          serials[i] = sr.readNumber();
        }
        const pulledAts: string[] = new Array(cardCount);
        let prevTs = TS_EPOCH_ANCHOR_MS;
        for (let i = 0; i < cardCount; i++) {
          const tag = sr.readByte();
          if (tag === 1) {
            const ms = prevTs + sr.readZigZag();
            prevTs = ms;
            pulledAts[i] = new Date(ms).toISOString();
          } else {
            pulledAts[i] = sr.readString();
          }
        }
        const instanceIds: string[] = new Array(cardCount);
        for (let i = 0; i < cardCount; i++) {
          instanceIds[i] = sr.readString();
        }
        cards = new Array(cardCount);
        for (let i = 0; i < cardCount; i++) {
          cards[i] = {
            instanceId: instanceIds[i],
            cardId: cardIds[i],
            finishId: finishIds[i],
            serial: serials[i],
            pulledAt: pulledAts[i],
          };
        }
        break;
      }
      case TLV_COLLECTOR_SLOTS: {
        const readCardRef = (): string => {
          const code = sr.readVarUint();
          if (code === 0) return sr.readString();
          const idx = code - 1;
          return idx < cards.length ? cards[idx].instanceId : '';
        };
        const albumCount = sr.readVarUint();
        albumSlots = {};
        for (let i = 0; i < albumCount; i++) {
          const keyIdx = sr.readVarUint();
          const slotKey = keyIdx < strings.length ? strings[keyIdx] : `__unk_slot_${keyIdx}`;
          const instId = readCardRef();
          if (instId) albumSlots[slotKey] = instId;
        }
        const showcaseCount = sr.readVarUint();
        showcaseSlots = [];
        for (let i = 0; i < showcaseCount; i++) {
          const tag = sr.readByte();
          if (tag === 1 || tag === 2) {
            const idx = sr.readVarUint();
            if (idx < cards.length) {
              showcaseSlots.push(`${cards[idx].instanceId}:${tag === 1 ? 'toploader' : 'onetouch'}`);
            }
          } else if (tag === 0) {
            showcaseSlots.push(sr.readString());
          }
        }
        break;
      }
      case TLV_EXPEDITION: {
        expeditionObj = readDiffObject(sr, V2_EXPEDITION_ZERO, strings);
        break;
      }
      case TLV_DAGLATRO_PROFILE: {
        daglatroProfileObj = readDiffObject(sr, V2_DAGLATRO_PROFILE_ZERO, strings);
        break;
      }
      case TLV_DAGLATRO_RUN: {
        const deckLen = sr.readVarUint();
        const deck: PlayingCard[] = new Array(deckLen);
        for (let i = 0; i < deckLen; i++) {
          deck[i] = readPlayingCardV2(sr, strings);
        }
        const drawPile = readDeckLinkedCardPileV2(sr, deck, strings);
        const hand = readDeckLinkedCardPileV2(sr, deck, strings);
        const discardPile = readDeckLinkedCardPileV2(sr, deck, strings);
        const restRun = (readTaggedValue(sr, strings) as Record<string, unknown>) ?? {};
        daglatroRun = {
          ...restRun,
          deck,
          drawPile,
          hand,
          discardPile,
        } as unknown as DaglatroRunState;
        break;
      }
      case TLV_UI_AND_ALERTS: {
        uiObj = readDiffObject(sr, V2_UI_ZERO, strings);
        break;
      }
      default:
        // Unknown future TLV section: slice already consumed safely!
        break;
    }
  }

  const collector = {
    ...collectorScalars,
    cards,
    albumSlots,
    showcaseSlots,
  } as unknown as CollectorState;

  return {
    collector,
    expedition: expeditionObj as unknown as ExpeditionBoardState,
    daglatroProfile: daglatroProfileObj as unknown as DaglatroProfileState,
    daglatroRun,
    seenAlerts: (uiObj.seenAlerts as SeenAlertsState) ?? { marketIds: [], fusionIds: [] },
    seenHelpSections: Array.isArray(uiObj.seenHelpSections)
      ? (uiObj.seenHelpSections as string[])
      : [],
    tradeDisplayName:
      typeof uiObj.tradeDisplayName === 'string' ? uiObj.tradeDisplayName : 'Coleccionista',
    themeMode: uiObj.themeMode === 'dark' ? 'dark' : 'light',
    performanceMode: Boolean(uiObj.performanceMode),
  };
}

export function deserializeSavePayloadBinary(bytes: Uint8Array): FullGameSavePayload {
  const r = new BinaryReader(bytes);
  const m0 = r.readByte();
  const m1 = r.readByte();
  if (m0 !== CODEC_BINARY_MAGIC_0) {
    throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Cabecera binaria de partida inválida.');
  }
  if (m1 === CODEC_BINARY_MAGIC_1_V1) {
    return deserializeSavePayloadBinaryV1(r);
  }
  if (m1 === CODEC_BINARY_MAGIC_1_V2) {
    return deserializeSavePayloadBinaryV2(r);
  }
  throw new SaveCodecError('INVALID_KEY_OR_CORRUPT', 'Cabecera binaria de partida inválida.');
}

// ---------- Compression (deflate-raw) + AES-256-GCM Encryption ----------

async function transformDeflateStream(
  input: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream
): Promise<Uint8Array<ArrayBuffer>> {
  const writer = stream.writable.getWriter();
  const writePromise = writer.write(input).then(() => writer.close());
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
    }
  }
  await writePromise;
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

async function compressRawBytes(raw: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  return transformDeflateStream(raw, new CompressionStream('deflate-raw'));
}

async function decompressRawBytes(compressed: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  try {
    return await transformDeflateStream(compressed, new DecompressionStream('deflate-raw'));
  } catch {
    throw new SaveCodecError('DECOMPRESS_FAILED', 'No se pudo descomprimir el archivo de partida.');
  }
}

async function deriveAesKey(
  passphrase: string,
  requiresPassphrase: boolean,
  salt: Uint8Array<ArrayBuffer>
): Promise<CryptoKey> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto SubtleCrypto no está disponible en este entorno.');
  }

  if (requiresPassphrase) {
    const keyMaterial = await subtle.importKey(
      'raw',
      utf8Encoder.encode(`FOLIO-PW-V1:${passphrase}`),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    return subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  const baseKey = await subtle.importKey('raw', STUDIO_HKDF_SECRET, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt,
      info: utf8Encoder.encode('FOLIO-ARCHIVE-KEY-V1'),
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function buildAuthenticatedHeader(
  version: number,
  flags: number,
  salt: Uint8Array<ArrayBuffer>,
  iv: Uint8Array<ArrayBuffer>
): Uint8Array<ArrayBuffer> {
  const aad = new Uint8Array(new ArrayBuffer(6 + SALT_BYTES + IV_BYTES));
  aad[0] = 0x46; // F
  aad[1] = 0x4f; // O
  aad[2] = 0x4c; // L
  aad[3] = 0x31; // 1
  aad[4] = version;
  aad[5] = flags;
  aad.set(salt, 6);
  aad.set(iv, 6 + SALT_BYTES);
  return aad;
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(bytes.length, i + chunkSize));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(str: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9\-_]+$/.test(str)) {
    throw new SaveCodecError('INVALID_FORMAT', 'El código contiene caracteres no válidos.');
  }
  const padLen = (4 - (str.length % 4)) % 4;
  const base64 = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  let binary: string;
  try {
    binary = atob(base64);
  } catch {
    throw new SaveCodecError('INVALID_FORMAT', 'Formato Base64url inválido.');
  }
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function wrapSaveText(prefixAndB64: string, width = LINE_WRAP_WIDTH): string {
  const lines: string[] = [];
  for (let i = 0; i < prefixAndB64.length; i += width) {
    lines.push(prefixAndB64.slice(i, i + width));
  }
  return lines.join('\n');
}

export function inspectEncryptedSaveHeader(rawText: string): EncryptedSaveHeaderInfo {
  const normalized = rawText.replace(/\s+/g, '').trim();
  if (!normalized.startsWith(SAVE_TEXT_PREFIX)) {
    throw new SaveCodecError(
      'INVALID_FORMAT',
      `El código debe comenzar por "${SAVE_TEXT_PREFIX}".`
    );
  }
  const b64Part = normalized.slice(SAVE_TEXT_PREFIX.length);
  if (b64Part.length < 20) {
    throw new SaveCodecError('INVALID_FORMAT', 'El código de partida está incompleto.');
  }
  const envelopeBytes = decodeBase64Url(b64Part);
  const minBytes = 2 + SALT_BYTES + IV_BYTES + 16; // header + salt + iv + GCM 128-bit auth tag
  if (envelopeBytes.length < minBytes) {
    throw new SaveCodecError('INVALID_FORMAT', 'El código es demasiado corto para ser válido.');
  }

  const version = envelopeBytes[0];
  if (version !== LEGACY_ENVELOPE_VERSION && version !== ENVELOPE_VERSION) {
    throw new SaveCodecError(
      'UNSUPPORTED_VERSION',
      `Versión de guardado (${version}) no compatible.`
    );
  }
  const flags = envelopeBytes[1];
  const salt = new Uint8Array(new ArrayBuffer(SALT_BYTES));
  salt.set(envelopeBytes.subarray(2, 2 + SALT_BYTES));
  const iv = new Uint8Array(new ArrayBuffer(IV_BYTES));
  iv.set(envelopeBytes.subarray(2 + SALT_BYTES, 2 + SALT_BYTES + IV_BYTES));
  const ciphertext = new Uint8Array(
    new ArrayBuffer(envelopeBytes.length - (2 + SALT_BYTES + IV_BYTES))
  );
  ciphertext.set(envelopeBytes.subarray(2 + SALT_BYTES + IV_BYTES));

  return {
    version,
    requiresPassphrase: (flags & FLAG_PASSPHRASE) !== 0,
    salt,
    iv,
    ciphertext,
    envelopeBytes,
  };
}

export interface EncodedSaveResult {
  code: string;
  lineCount: number;
  charCount: number;
  rawBinaryBytes: number;
  compressedBytes: number;
  encryptedBytes: number;
  requiresPassphrase: boolean;
}

export async function encodeEncryptedSave(
  payload: FullGameSavePayload,
  passphrase = '',
  formatVersion: 1 | 2 = ENVELOPE_VERSION
): Promise<EncodedSaveResult> {
  const cleanPass = passphrase.trim();
  const requiresPassphrase = cleanPass.length > 0;
  const flags = requiresPassphrase ? FLAG_PASSPHRASE : 0;

  const binary =
    formatVersion === 1
      ? serializeSavePayloadBinaryV1(payload)
      : serializeSavePayloadBinary(payload);
  const compressed = await compressRawBytes(binary);

  const salt = new Uint8Array(new ArrayBuffer(SALT_BYTES));
  const iv = new Uint8Array(new ArrayBuffer(IV_BYTES));
  globalThis.crypto.getRandomValues(salt);
  globalThis.crypto.getRandomValues(iv);

  const key = await deriveAesKey(cleanPass, requiresPassphrase, salt);
  const aad = buildAuthenticatedHeader(formatVersion, flags, salt, iv);

  const encryptedBuf = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad },
    key,
    compressed
  );
  const ciphertext = new Uint8Array(encryptedBuf);

  const envelope = new Uint8Array(2 + SALT_BYTES + IV_BYTES + ciphertext.byteLength);
  envelope[0] = formatVersion;
  envelope[1] = flags;
  envelope.set(salt, 2);
  envelope.set(iv, 2 + SALT_BYTES);
  envelope.set(ciphertext, 2 + SALT_BYTES + IV_BYTES);

  const packed = `${SAVE_TEXT_PREFIX}${encodeBase64Url(envelope)}`;
  const code = wrapSaveText(packed);

  return {
    code,
    lineCount: code.split('\n').length,
    charCount: code.length,
    rawBinaryBytes: binary.byteLength,
    compressedBytes: compressed.byteLength,
    encryptedBytes: envelope.byteLength,
    requiresPassphrase,
  };
}

export async function decodeEncryptedSave(
  rawText: string,
  passphrase = ''
): Promise<FullGameSavePayload> {
  const header = inspectEncryptedSaveHeader(rawText);
  const cleanPass = passphrase.trim();

  if (header.requiresPassphrase && !cleanPass) {
    throw new SaveCodecError(
      'PASSPHRASE_REQUIRED',
      'Esta partida está cifrada con contraseña. Introdúcela para desbloquearla.'
    );
  }

  const flags = header.requiresPassphrase ? FLAG_PASSPHRASE : 0;
  const key = await deriveAesKey(cleanPass, header.requiresPassphrase, header.salt);
  const aad = buildAuthenticatedHeader(header.version, flags, header.salt, header.iv);

  let decryptedBuf: ArrayBuffer;
  try {
    decryptedBuf = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: header.iv, additionalData: aad },
      key,
      header.ciphertext
    );
  } catch {
    throw new SaveCodecError(
      'INVALID_KEY_OR_CORRUPT',
      header.requiresPassphrase
        ? 'Contraseña incorrecta o código de partida alterado.'
        : 'Código de partida dañado, incompleto o manipulado.'
    );
  }

  const compressed = new Uint8Array(decryptedBuf);
  const rawBinary = await decompressRawBytes(compressed);
  return deserializeSavePayloadBinary(rawBinary);
}

/**
 * Generates a 100% unlocked FullGameSavePayload (cards, finishes, book, achievements,
 * Arena PKM, Balatro/DAGlatro jokers & packs) used by the secret "ecatamente" load code.
 */
export function createMaxUnlockedSavePayload(
  baseSnapshot?: Partial<FullGameSavePayload>
): FullGameSavePayload {
  const nowIso = new Date().toISOString();
  const seenCardIds = new Set<string>();
  const allDefs = [...ALL_COLLECTIBLE_CARDS, WILDCARD_CARD].filter((def) => {
    if (seenCardIds.has(def.id)) return false;
    seenCardIds.add(def.id);
    return true;
  });

  const cards: OwnedCardInstance[] = [];
  const cardInstanceByDefId = new Map<string, OwnedCardInstance>();
  const ownedFinishes = new Set<FinishId>();
  let seq = 1;

  for (const def of allDefs) {
    const finishId: FinishId = def.isProdigious ? 'lenticular' : def.defaultFinishId;
    const inst: OwnedCardInstance = {
      instanceId: `eca_${String(seq).padStart(4, '0')}_${def.id}`,
      cardId: def.id,
      finishId,
      serial: ((seq * 17) % 999) + 1,
      pulledAt: nowIso,
    };
    seq += 1;
    cards.push(inst);
    cardInstanceByDefId.set(def.id, inst);
    ownedFinishes.add(finishId);
  }

  // Ensure every finish in FINISHES is owned on at least one card instance
  for (const finish of FINISHES) {
    if (!ownedFinishes.has(finish.id)) {
      cards.push({
        instanceId: `eca_${String(seq).padStart(4, '0')}_fin_${finish.id}`,
        cardId: 'gen-monolito',
        finishId: finish.id,
        serial: ((seq * 13) % 999) + 1,
        pulledAt: nowIso,
      });
      seq += 1;
      ownedFinishes.add(finish.id);
    }
  }

  const albumSlots: Record<string, string> = {};
  const claimedBookRewardSet = new Set<string>([
    ...Object.keys(BOOK_CATEGORY_REWARDS).map((id) => `cat:${id}`),
    ...Object.keys(BOOK_SERIES_REWARDS).map((id) => `series:${id}`),
  ]);

  for (const series of BOOK_SERIES) {
    claimedBookRewardSet.add(`series:${series.id}`);
    for (const cat of series.categories) {
      claimedBookRewardSet.add(`cat:${cat.id}`);
      for (const cardId of cat.cardIds) {
        const inst = cardInstanceByDefId.get(cardId);
        if (inst) {
          albumSlots[cardId] = inst.instanceId;
        }
      }
    }
  }

  const showcaseCandidates = [
    ...PRODIGIOUS_CARDS.slice(0, 4),
    WILDCARD_CARD,
    ...allDefs.slice(0, 6),
  ];
  const showcaseSlots: string[] = [];
  const usedShowcaseIds = new Set<string>();
  for (const def of showcaseCandidates) {
    if (showcaseSlots.length >= 6) break;
    const inst = cardInstanceByDefId.get(def.id);
    if (!inst || usedShowcaseIds.has(inst.instanceId)) continue;
    usedShowcaseIds.add(inst.instanceId);
    const frame = showcaseSlots.length % 2 === 0 ? 'onetouch' : 'toploader';
    showcaseSlots.push(`${inst.instanceId}:${frame}`);
  }

  const packsOpenedByType: Partial<Record<PackTypeId, number>> = {};
  for (const pack of PACKS) {
    packsOpenedByType[pack.id] = 10;
  }

  const allAchievements = ACHIEVEMENTS.map((a) => a.id);
  const allMilestones = PRODIGIOUS_CARDS.filter(
    (c) => typeof c.prodigiousAchievementTarget === 'number'
  ).map((c) => c.id);

  const collector: CollectorState = {
    coins: 999_999,
    packsOpened: Math.max(150, PACKS.length * 10),
    packsOpenedByType,
    tradesCompleted: Math.max(10, baseSnapshot?.collector?.tradesCompleted ?? 0),
    duplicatesSold: Math.max(100, baseSnapshot?.collector?.duplicatesSold ?? 0),
    dailyStreak: Math.max(7, baseSnapshot?.collector?.dailyStreak ?? 0),
    lastDailyClaim: baseSnapshot?.collector?.lastDailyClaim ?? '',
    cards,
    albumSlots,
    showcaseSlots,
    unlockedAchievements: allAchievements,
    claimedAchievements: allAchievements,
    claimedBookRewards: Array.from(claimedBookRewardSet),
    inspectedWildcard: true,
    deepInspectUsed: true,
    tokensFound: Math.max(5, baseSnapshot?.collector?.tokensFound ?? 0),
    goldenEventNextTokens: Math.max(5, baseSnapshot?.collector?.tokensFound ?? 0) + 1,
    wildcardFinishesTested: FINISHES.map((f) => f.id),
    inspectorLightFlickered: true,
    forensicModeUsed: true,
    inspectorFlipFidgetUsed: true,
    expeditionsCompleted: Math.max(15, baseSnapshot?.collector?.expeditionsCompleted ?? 0),
    fusionsCompleted: Math.max(15, baseSnapshot?.collector?.fusionsCompleted ?? 0),
    prodigiousFusionsCompleted: Math.max(
      5,
      baseSnapshot?.collector?.prodigiousFusionsCompleted ?? 0
    ),
    grantedMilestoneCards: allMilestones,
    arenaWins: Math.max(20, baseSnapshot?.collector?.arenaWins ?? 0),
    arenaTowerRecord: Math.max(10, baseSnapshot?.collector?.arenaTowerRecord ?? 0),
    arenaClaimedCups: ARENA_CUPS.map((c) => c.id),
    arenaTutorialCompleted: true,
    daglatroTutorialCompleted: true,
    daglatroMusicPromptSeen: true,
    daglatroMusicEnabled: Boolean(baseSnapshot?.collector?.daglatroMusicEnabled),
    jimboBalatroIntroSeen: true,
    balatroUnlocked: true,
    jimboBaselinePacks: null,
    unlockedBalatroJokerIds: BALATRO_CARDS.map((c) => c.id),
    marketLockedKeys: baseSnapshot?.collector?.marketLockedKeys
      ? [...baseSnapshot.collector.marketLockedKeys]
      : [],
    seenFeatureUnlocks: baseSnapshot?.collector?.seenFeatureUnlocks
      ? [...baseSnapshot.collector.seenFeatureUnlocks]
      : [],
    daglatroStats: {
      runsWon: Math.max(3, baseSnapshot?.collector?.daglatroStats?.runsWon ?? 0),
      folioWins: Math.max(1, baseSnapshot?.collector?.daglatroStats?.folioWins ?? 0),
      highestAnte: Math.max(10, baseSnapshot?.collector?.daglatroStats?.highestAnte ?? 0),
      bestHandScore: Math.max(1_000_000, baseSnapshot?.collector?.daglatroStats?.bestHandScore ?? 0),
      bossesDefeated: Math.max(12, baseSnapshot?.collector?.daglatroStats?.bossesDefeated ?? 0),
      planetsUsed: Math.max(15, baseSnapshot?.collector?.daglatroStats?.planetsUsed ?? 0),
      tarotsUsed: Math.max(20, baseSnapshot?.collector?.daglatroStats?.tarotsUsed ?? 0),
      glassBroken: Math.max(5, baseSnapshot?.collector?.daglatroStats?.glassBroken ?? 0),
      blindsSkipped: Math.max(10, baseSnapshot?.collector?.daglatroStats?.blindsSkipped ?? 0),
      maxMoney: Math.max(100, baseSnapshot?.collector?.daglatroStats?.maxMoney ?? 0),
      wheelNopes: Math.max(3, baseSnapshot?.collector?.daglatroStats?.wheelNopes ?? 0),
      royalFlushPlayed: Math.max(1, baseSnapshot?.collector?.daglatroStats?.royalFlushPlayed ?? 0),
      secretHandsPlayed: Math.max(1, baseSnapshot?.collector?.daglatroStats?.secretHandsPlayed ?? 0),
      noDiscardBossWins: Math.max(1, baseSnapshot?.collector?.daglatroStats?.noDiscardBossWins ?? 0),
      thinDeckWins: Math.max(1, baseSnapshot?.collector?.daglatroStats?.thinDeckWins ?? 0),
      crossoverJokerWins: Math.max(1, baseSnapshot?.collector?.daglatroStats?.crossoverJokerWins ?? 0),
      fullHouseMadWins: Math.max(1, baseSnapshot?.collector?.daglatroStats?.fullHouseMadWins ?? 0),
      highCardWins: Math.max(1, baseSnapshot?.collector?.daglatroStats?.highCardWins ?? 0),
      flushWins: Math.max(1, baseSnapshot?.collector?.daglatroStats?.flushWins ?? 0),
      pairWins: Math.max(1, baseSnapshot?.collector?.daglatroStats?.pairWins ?? 0),
    },
  };

  return {
    collector,
    expedition: baseSnapshot?.expedition
      ? {
          ...baseSnapshot.expedition,
          completedCount: Math.max(15, baseSnapshot.expedition.completedCount ?? 0),
        }
      : {
          ...createInitialExpeditionState(),
          completedCount: 15,
        },
    daglatroProfile: {
      discoveredJokerIds: ALL_JOKER_SPECS.map((j) => j.id),
      runsPlayed: Math.max(5, baseSnapshot?.daglatroProfile?.runsPlayed ?? 0),
      runsWon: Math.max(1, baseSnapshot?.daglatroProfile?.runsWon ?? 0),
      bestScore: Math.max(250_000, baseSnapshot?.daglatroProfile?.bestScore ?? 0),
      highestAnte: 8,
    },
    daglatroRun: baseSnapshot?.daglatroRun ?? null,
    seenAlerts: baseSnapshot?.seenAlerts ?? { marketIds: [], fusionIds: [] },
    seenHelpSections: [...HELP_SECTION_IDS],
    tradeDisplayName: baseSnapshot?.tradeDisplayName ?? 'Coleccionista',
    themeMode: baseSnapshot?.themeMode ?? 'light',
    performanceMode: Boolean(baseSnapshot?.performanceMode),
  };
}
