import React from 'react';
import {
  getAnyJokerSpec,
  PLANET_MAP,
  SKIP_TAG_MAP,
  TAROT_MAP,
  type PokerHandName,
  type SkipTagId,
} from '../data/daglatroCatalog';
import {
  formatRankLabel,
  getCardEnhancement,
  getEffectiveConsumableSlots,
  getJokerEffectiveSellValue,
  getJokerSlotLimit,
  getPlayingCardEdition,
  getSuitSymbol,
  resolveWarframeRuleId,
  type ActiveJoker,
  type AnteBlindTagSlot,
  type DaglatroRunState,
  type PendingSkipTagEntry,
} from './daglatroEngine';

export type EffectTextTone = 'text' | 'chips' | 'mult' | 'xmult' | 'money' | 'live' | 'keyword';

export interface EffectTextSegment {
  text: string;
  tone: EffectTextTone;
}

const TOKEN_PATTERN =
  /(\+\$?\d+(?:\.\d+)?(?:\s*(?:Chips|Mult|C|M))?|X\d+(?:\.\d+)?(?:\s*Mult)?|\$\d+|-\$\d+|-\d+\s*(?:Chips|Mult)|[1-9]\d*\s+in\s+\d+|1\s+de\s+\d+|\b(?:Flush Five|Flush House|Five of a Kind|Pair|Two Pair|Three of a Kind|Four of a Kind|Full House|Straight Flush|Royal Flush|Straight|Flush|High Card|Planet X|Ceres|Eris|Stone Cards?|Steel Cards?|Glass Cards?|Gold Cards?|Lucky Cards?|Bonus Cards?|Mult Cards?|Wild Cards?|Red Seal|Gold Seal|Blue Seal|Purple Seal|Sello de Mando|Command Seal|Espectral Negativo|Foil|Holographic|Polychrome|Negative|En Llamas|Ablaze|Lenticular|Forjada|TRACED|Tarot|Planeta|Planet|Espectral|Spectral|Boss Blind|Small Blind|Big Blind|Diamonds|Hearts|Spades|Clubs|Diamantes|Corazones|Picas|Tréboles|Trébol)\b)/gi;

export function decodeBasicHtmlEntities(raw: string = ''): string {
  return raw
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripShopLoreSuffix(lore: string = ''): string {
  const clean = decodeBasicHtmlEntities(lore);
  return clean.replace(/\s*Coste en tienda:.*$/i, '').trim();
}

function classifyTokenTone(token: string): EffectTextTone {
  const lower = token.toLowerCase();
  if (/^x\d/i.test(token)) return 'xmult';
  if (lower.includes('chips') || /\+\d+c$/i.test(token)) return 'chips';
  if (lower.includes('mult') || /\+\d+m$/i.test(token)) return 'mult';
  if (token.startsWith('$') || token.startsWith('+$') || token.startsWith('-$')) return 'money';
  if (/^\d+\s+(in|de)\s+\d+$/i.test(token)) return 'keyword';
  return 'keyword';
}

export function tokenizeEffectText(
  text: string,
  liveSubstrings: readonly string[] = []
): EffectTextSegment[] {
  const cleaned = decodeBasicHtmlEntities(text);
  if (!cleaned) return [];

  // First highlight exact live dynamic substrings if supplied
  const segments: EffectTextSegment[] = [];
  const pushPlainAndTokens = (chunk: string) => {
    let lastIdx = 0;
    TOKEN_PATTERN.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = TOKEN_PATTERN.exec(chunk)) !== null) {
      if (m.index > lastIdx) {
        segments.push({ text: chunk.slice(lastIdx, m.index), tone: 'text' });
      }
      const matched = m[0];
      segments.push({ text: matched, tone: classifyTokenTone(matched) });
      lastIdx = m.index + matched.length;
    }
    if (lastIdx < chunk.length) {
      segments.push({ text: chunk.slice(lastIdx), tone: 'text' });
    }
  };

  if (liveSubstrings.length === 0) {
    pushPlainAndTokens(cleaned);
    return segments;
  }

  let cursor = 0;
  const escaped = liveSubstrings
    .filter((s) => s.length > 0)
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (escaped.length === 0) {
    pushPlainAndTokens(cleaned);
    return segments;
  }
  const liveRegex = new RegExp(`(${escaped.join('|')})`, 'g');
  let lm: RegExpExecArray | null;
  while ((lm = liveRegex.exec(cleaned)) !== null) {
    if (lm.index > cursor) {
      pushPlainAndTokens(cleaned.slice(cursor, lm.index));
    }
    const liveVal = lm[0];
    // Give live numeric bonuses appropriate color, or 'live' emerald/amber highlight
    let tone: EffectTextTone = 'live';
    if (/X\d/i.test(liveVal)) tone = 'xmult';
    else if (/Chips/i.test(liveVal)) tone = 'chips';
    else if (/Mult/i.test(liveVal)) tone = 'mult';
    else if (/\$/.test(liveVal)) tone = 'money';
    segments.push({ text: liveVal, tone });
    cursor = lm.index + liveVal.length;
  }
  if (cursor < cleaned.length) {
    pushPlainAndTokens(cleaned.slice(cursor));
  }
  return segments;
}

function getSuitSpanish(suit: ActiveJoker['targetSuit']): string {
  switch (suit) {
    case 'Spades':
      return 'Picas ♠';
    case 'Hearts':
      return 'Corazones ♥';
    case 'Clubs':
      return 'Tréboles ♣';
    case 'Diamonds':
      return 'Diamantes ♦';
  }
}

export interface LiveJokerDescription {
  text: string;
  liveHighlights: string[];
  /** Extra dynamic live status chip if needed */
  liveSummary: string | null;
}

/**
 * Resolves live, accurate effect text for any Balatro or Umamusume Joker,
 * replacing static Balatro Wiki placeholders (`(Currently +0 Mult )`, `[Poker Hand]`, etc.)
 * with actual numbers & targets from the active `run` and `joker`.
 */
export function getLiveJokerDescription(
  jokerId: string,
  joker?: ActiveJoker,
  run?: DaglatroRunState
): LiveJokerDescription {
  const spec = getAnyJokerSpec(jokerId);
  const raw = spec ? stripShopLoreSuffix(spec.effectText) : '';
  const liveHighlights: string[] = [];

  if (!run && !joker) {
    return { text: raw, liveHighlights, liveSummary: null };
  }

  let text = raw;
  let liveSummary: string | null = null;

  const replaceCurrently = (valueStr: string) => {
    liveHighlights.push(valueStr);
    if (/\(Currently\s+[^)]+\)/i.test(text)) {
      text = text.replace(/\(Currently\s+[^)]+\)/gi, `(Ahora: ${valueStr})`);
    } else {
      text = `${text} (Ahora: ${valueStr})`;
    }
  };

  const ruleId = resolveWarframeRuleId(jokerId);
  switch (ruleId) {
    case 'bal-017-joker-stencil': {
      const empty = run ? Math.max(0, getJokerSlotLimit(run.jokers, run.vouchers, run.deckId) - run.jokers.length) : 0;
      const stencils = run ? run.jokers.filter((x) => x.jokerId === 'bal-017-joker-stencil').length : 1;
      const val = `X${Math.max(1, empty + stencils)} Mult`;
      replaceCurrently(val);
      break;
    }
    case 'bal-021-ceremonial-dagger':
    case 'bal-044-ride-the-bus':
    case 'bal-058-green-joker':
    case 'bal-063-red-card':
    case 'bal-096-flash-card':
    case 'bal-098-spare-trousers': {
      const val = `+${joker?.bonusMult ?? 0} Mult`;
      replaceCurrently(val);
      break;
    }
    case 'bal-022-banner': {
      const chips = (run?.discardsLeft ?? 0) * 30;
      const val = `+${chips} Chips`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val})`;
      break;
    }
    case 'bal-025-loyalty-card': {
      const rem = joker?.counter ?? 5;
      const status = rem <= 0 ? '¡ACTIVO esta mano!' : `${rem} restantes`;
      liveHighlights.push(status);
      text = text.replace(/\b5 remaining\b/gi, status);
      liveSummary = rem <= 0 ? 'ACTIVO X4' : `${rem} manos`;
      break;
    }
    case 'bal-027-misprint': {
      const note = 'entre +0 y +23 Mult al azar';
      liveHighlights.push('+0–+23 Mult');
      if (!/random/i.test(text)) {
        text = `${text} (+0–+23 Mult aleatorio)`;
      } else {
        text = text.replace(/\+\?\s*Mult/gi, '+0–+23 Mult');
      }
      liveSummary = note;
      break;
    }
    case 'bal-032-steel-joker': {
      const count = run ? run.deck.filter((c) => getCardEnhancement(c) === 'steel').length : 0;
      replaceCurrently(`X${Number((1 + count * 0.2).toFixed(2))} Mult`);
      break;
    }
    case 'bal-034-abstract-joker': {
      const val = `+${(run?.jokers.length ?? 0) * 3} Mult`;
      replaceCurrently(val);
      break;
    }
    case 'bal-043-supernova': {
      if (run) {
        const bestPlayed = Math.max(0, ...Object.values(run.handLevels).map((h) => h.timesPlayed));
        liveSummary = `Máx. jugadas: +${bestPlayed} Mult`;
      }
      break;
    }
    case 'bal-046-egg': {
      if (joker) {
        const val = `$${getJokerEffectiveSellValue(joker)}`;
        liveHighlights.push(val);
        text = `${text} (Valor de venta actual: ${val})`;
      }
      break;
    }
    case 'bal-049-runner':
    case 'bal-065-square-joker':
    case 'bal-124-wee-joker': {
      replaceCurrently(`+${joker?.bonusChips ?? 0} Chips`);
      break;
    }
    case 'bal-050-ice-cream': {
      const chips = joker?.bonusChips ?? 100;
      const val = `+${chips} Chips`;
      liveHighlights.push(val);
      text = text.replace(/\+100 Chips/i, val);
      break;
    }
    case 'bal-053-blue-joker': {
      const chips = run ? run.drawPile.length * 2 : 104;
      replaceCurrently(`+${chips} Chips`);
      break;
    }
    case 'bal-055-constellation':
    case 'bal-064-madness':
    case 'bal-068-vampire':
    case 'bal-070-hologram':
    case 'bal-075-obelisk':
    case 'bal-091-lucky-cat':
    case 'bal-105-campfire':
    case 'bal-130-hit-the-road':
    case 'bal-146-canio': {
      replaceCurrently(`X${joker?.xMult ?? 1} Mult`);
      break;
    }
    case 'bal-060-to-do-list': {
      const hand = joker?.targetHand ?? 'High Card';
      liveHighlights.push(hand);
      text = text.replace(/\[Poker Hand\]/gi, hand);
      break;
    }
    case 'bal-073-cloud-9': {
      const nines = run ? run.deck.filter((c) => getCardEnhancement(c) !== 'stone' && c.rank === 9).length : 4;
      replaceCurrently(`+$${nines}`);
      break;
    }
    case 'bal-074-rocket': {
      const pay = joker?.counter ?? 1;
      const val = `+$${pay}`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val} al superar Blind)`;
      break;
    }
    case 'bal-080-turtle-bean': {
      const rem = joker?.counter ?? 5;
      const val = `+${rem} tamaño mano`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val})`;
      break;
    }
    case 'bal-081-erosion': {
      const missing = run ? Math.max(0, 52 - run.deck.length) : 0;
      text = text.replace(/\[the deck's starting size\]/gi, '52');
      replaceCurrently(`+${missing * 4} Mult`);
      break;
    }
    case 'bal-083-mail-in-rebate': {
      const r = joker ? formatRankLabel(joker.targetRank) : 'A';
      liveHighlights.push(r);
      text = text.replace(/\[rank\]/gi, r);
      break;
    }
    case 'bal-086-fortune-teller': {
      const m = run?.tarotsUsedCount ?? 0;
      replaceCurrently(`+${m} Mult`);
      break;
    }
    case 'bal-089-stone-joker': {
      const stones = run ? run.deck.filter((c) => getCardEnhancement(c) === 'stone').length : 0;
      replaceCurrently(`+${stones * 25} Chips`);
      break;
    }
    case 'bal-093-bull': {
      const chips = Math.max(0, run?.money ?? 0) * 2;
      replaceCurrently(`+${chips} Chips`);
      break;
    }
    case 'bal-097-popcorn': {
      const m = joker?.bonusMult ?? 20;
      const val = `+${m} Mult`;
      liveHighlights.push(val);
      text = text.replace(/\+20 Mult/i, val);
      break;
    }
    case 'bal-099-ancient-joker': {
      const suit = joker ? getSuitSpanish(joker.targetSuit) : 'Corazones ♥';
      liveHighlights.push(suit);
      text = text.replace(/\[suit\]/gi, suit);
      break;
    }
    case 'bal-100-ramen': {
      const xm = joker?.xMult ?? 2;
      const val = `X${xm} Mult`;
      liveHighlights.push(val);
      text = text.replace(/X2 Mult/i, val);
      break;
    }
    case 'bal-102-seltzer': {
      const rem = joker?.handsLeft ?? 10;
      const val = `${rem} manos`;
      liveHighlights.push(val);
      text = text.replace(/10 hands/gi, val);
      break;
    }
    case 'bal-103-castle': {
      const suit = joker ? getSuitSpanish(joker.targetSuit) : 'Picas ♠';
      liveHighlights.push(suit);
      text = text.replace(/\[suit\]/gi, suit);
      replaceCurrently(`+${joker?.bonusChips ?? 0} Chips`);
      break;
    }
    case 'bal-110-swashbuckler': {
      const sellSum = run
        ? run.jokers.reduce(
            (acc, o) => (o.instanceId === joker?.instanceId ? acc : acc + getJokerEffectiveSellValue(o)),
            0
          )
        : 0;
      replaceCurrently(`+${sellSum} Mult`);
      break;
    }
    case 'bal-114-throwback': {
      const xm = Number((1 + (run?.blindsSkippedCount ?? 0) * 0.25).toFixed(2));
      replaceCurrently(`X${xm} Mult`);
      break;
    }
    case 'bal-120-glass-joker': {
      const xm = Number((1 + (run?.glassDestroyedCount ?? 0) * 0.75).toFixed(2));
      replaceCurrently(`X${xm} Mult`);
      break;
    }
    case 'bal-127-the-idol': {
      const r = joker ? formatRankLabel(joker.targetRank) : 'A';
      const s = joker ? getSuitSymbol(joker.targetSuit) : '♠';
      const combo = `${r}${s}`;
      liveHighlights.push(combo);
      text = text.replace(/\[rank\]\s*of\s*\[suit\]/gi, combo);
      break;
    }
    case 'bal-137-invisible-joker': {
      const cnt = Math.min(2, joker?.counter ?? 0);
      const val = `${cnt}/2`;
      liveHighlights.push(val);
      text = text.replace(/\(Currently\s*0\s*\/2\)/gi, `(Ahora: ${val})`);
      break;
    }
    case 'bal-139-satellite': {
      const planets = run?.uniquePlanetsUsed.length ?? 0;
      const val = `+$${planets}`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val} por ronda)`;
      break;
    }
    case 'bal-141-driver-s-license': {
      const enh = run ? run.deck.filter((c) => getCardEnhancement(c) !== 'none').length : 0;
      const val = `${enh}/16 mejoradas`;
      replaceCurrently(val);
      break;
    }
    case 'bal-145-bootstraps': {
      const m = Math.floor(Math.max(0, run?.money ?? 0) / 5) * 2;
      replaceCurrently(`+${m} Mult`);
      break;
    }
    case 'bal-148-yorick': {
      const rem = joker?.counter ?? 23;
      const xm = joker?.xMult ?? 1;
      liveHighlights.push(`${rem} desc.`);
      text = text.replace(/23\s*\[23\]/g, `23 (${rem} restantes)`);
      replaceCurrently(`X${xm} Mult`);
      break;
    }
    // ---- Umamusume Dynamic Scalers ----
    case 'uma-tokai-teio':
    case 'uma-agnes-tachyon':
    case 'uma-duramente':
    case 'uma-eishin-flash': {
      const val = `X${joker?.xMult ?? 1} Mult`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val})`;
      break;
    }
    case 'uma-kitasan-black': {
      const xm = Number((1 + (run?.bossesDefeatedCount ?? 0) * 0.15).toFixed(2));
      const val = `X${xm} Mult`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val})`;
      break;
    }
    case 'uma-oguri-cap': {
      const chips = (run?.cardsDestroyedCount ?? 0) * 15;
      const val = `+${chips} Chips`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val} base)`;
      break;
    }
    case 'uma-super-creek': {
      const cnt = run
        ? run.deck.filter((c) => {
            const e = getCardEnhancement(c);
            return e === 'steel' || e === 'gold';
          }).length
        : 0;
      const val = `+${cnt * 15} Chips / +${cnt * 3} Mult`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val})`;
      break;
    }
    case 'uma-manhattan-cafe': {
      const val = `+${joker?.bonusMult ?? 0} Mult`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val})`;
      break;
    }
    case 'uma-orfevre': {
      const extra = Math.min(1, Math.floor(Math.max(0, run?.money ?? 0) / 10) * 0.2);
      const val = `X${Number((1 + extra).toFixed(2))} Mult`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val})`;
      break;
    }
    case 'uma-twin-turbo': {
      const nextHand = run?.phase === 'playing' ? run.handsPlayedThisRound : 0;
      const chips = Math.max(15, 90 - nextHand * 25);
      const val = `+${chips} Chips`;
      liveHighlights.push(val);
      text = `${text} (Siguiente mano: ${val})`;
      break;
    }
    case 'uma-seiun-sky': {
      const pay = joker?.midasTriggeredThisRound ? '+$4' : '+$2';
      liveHighlights.push(pay);
      text = `${text} (Esta ronda: ${pay})`;
      break;
    }
    case 'uma-eishin-flash-zirkus': {
      const hasDuo = run?.jokers.some((o) => !o.disabledForHand && o.jokerId === 'uma-eishin-flash') ?? false;
      const first = run?.phase === 'playing' && run.handsPlayedThisRound === 0;
      const val = hasDuo || first ? 'X2.25 Mult' : 'X1.85 Mult';
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val})`;
      break;
    }
    // ---- Warframe Dynamic Scalers ----
    case 'wf-excalibur-umbra': {
      const val = `X${joker?.xMult ?? 1.75} Mult`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val})`;
      break;
    }
    case 'wf-ember': {
      const val = `+${8 + (joker?.bonusMult ?? 0)} Mult`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val})`;
      break;
    }
    case 'wf-mesa': {
      if ((joker?.xMult ?? 1) > 1) {
        const val = `+X${Number(((joker?.xMult ?? 1) - 1).toFixed(2))} Mult`;
        liveHighlights.push(val);
        text = `${text} (Acumulado: ${val})`;
      }
      break;
    }
    case 'wf-saryn': {
      const sp = joker?.counter ?? 0;
      const val = `${sp} Esporas (+${sp * 2} Mult)`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val})`;
      break;
    }
    case 'wf-valkyr': {
      const val = `X${Number((2.35 + Math.max(0, (joker?.xMult ?? 1) - 1)).toFixed(2))} Mult`;
      liveHighlights.push(val);
      text = `${text} (Histeria: ${val})`;
      break;
    }
    case 'wf-octavia': {
      const beatLabels = ['1/4 (+70 Chips)', '2/4 (+14 Mult)', '3/4 (X1.65 Mult)', '4/4 (+$5 y +1 Nv)'];
      const beat = beatLabels[(((joker?.counter ?? 0) % 4) + 4) % 4];
      liveHighlights.push(beat);
      text = `${text} (Siguiente: ${beat})`;
      break;
    }
    case 'wf-chroma': {
      const elems = ['Fuego (+18 Mult)', 'Hielo (+130 Chips)', 'Eléctrico (+$5)', 'Toxina (X2 Mult)'];
      const elem = elems[(((joker?.counter ?? 0) % 4) + 4) % 4];
      liveHighlights.push(elem);
      text = `${text} (Elemento: ${elem})`;
      break;
    }
    case 'wf-uriel': {
      const ablazeCount = run
        ? run.deck.filter((c) => getPlayingCardEdition(c) === 'ablaze').length
        : 0;
      const val = `X${Number((2.5 + ablazeCount * 0.35).toFixed(2))} Mult`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val} · ${ablazeCount} En Llamas)`;
      break;
    }
    case 'wf-jade': {
      const cons = run?.consumables.length ?? 0;
      const val = `+${cons * 25} Chips / +${cons * 6} Mult`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val})`;
      break;
    }
    case 'wf-stalker': {
      const base = run?.blindType === 'boss' ? 2.5 : 1.5;
      const val = `X${Number((base + Math.max(0, (joker?.xMult ?? 1) - 1)).toFixed(2))} Mult`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val})`;
      break;
    }
    case 'wf-jade-stalker': {
      const hasDuo =
        run?.jokers.some(
          (o) =>
            !o.disabledForHand &&
            (resolveWarframeRuleId(o.jokerId) === 'wf-jade' ||
              resolveWarframeRuleId(o.jokerId) === 'wf-stalker')
        ) ?? false;
      const val = hasDuo ? 'X3.5 Mult' : 'X2 Mult';
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val})`;
      break;
    }
    case 'hsr-robin': {
      const bonus = joker?.bonusMult ?? 0;
      const roundGain = Math.min(5, joker?.counter ?? 0);
      const val = `+${bonus} Mult`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val} · Ronda ${roundGain}/5)`;
      break;
    }
    case 'hsr-aventurine': {
      const avGain = Math.min(20, Math.floor(Math.max(0, run?.money ?? 0) / 10) * 5);
      const val = `+$${avGain}`;
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val} al terminar la ronda)`;
      break;
    }
    case 'hsr-firefly-sam': {
      const xVal = `X${Number((1 + (run?.destroyedJokersCount ?? 0) * 0.5).toFixed(2))} Mult`;
      liveHighlights.push(xVal);
      text = `${text} (Ahora: ${xVal})`;
      break;
    }
    case 'hsr-acheron': {
      const left = Math.max(0, joker?.roundsLeft ?? 1);
      text = `${text} (Retiro automático en ${left} ronda)`;
      break;
    }
    case 'prod-hsr-firefly': {
      const c = joker?.bonusChips ?? 26.7;
      const m = joker?.bonusMult ?? 10;
      const x = joker?.xMult ?? 1;
      const val = `+${c} Chips / +${m} Mult / X${x} Mult`;
      liveHighlights.push(`+${c} Chips`, `+${m} Mult`, `X${x} Mult`);
      text = `${text} (Ahora: ${val})`;
      break;
    }
    case 'hsr-aven-sunday-gala':
    case 'hsr-aven-robin-gala': {
      const hasDuo =
        (run?.jokers.some((o) => !o.disabledForHand && o.jokerId === 'hsr-aven-sunday-gala') ?? false) &&
        (run?.jokers.some((o) => !o.disabledForHand && o.jokerId === 'hsr-aven-robin-gala') ?? false);
      const val = hasDuo ? '+25 Chips' : '+15 Chips';
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val}${hasDuo ? ' · Sinergia activa' : ''})`;
      break;
    }
    case 'hsr-aven-sunday-angel':
    case 'hsr-aven-robin-angel': {
      const hasDuo =
        (run?.jokers.some((o) => !o.disabledForHand && o.jokerId === 'hsr-aven-sunday-angel') ?? false) &&
        (run?.jokers.some((o) => !o.disabledForHand && o.jokerId === 'hsr-aven-robin-angel') ?? false);
      const val = hasDuo ? '+7 Mult' : '+4 Mult';
      liveHighlights.push(val);
      text = `${text} (Ahora: ${val}${hasDuo ? ' · Sinergia activa' : ''})`;
      break;
    }
    case 'hsr-phainon': {
      const c = joker?.bonusChips ?? 3;
      const m = joker?.bonusMult ?? 3;
      const copies = run?.jokers.filter((o) => o.jokerId === 'hsr-phainon').length ?? 1;
      const val = `+${c} Chips / +${m} Mult`;
      liveHighlights.push(`+${c} Chips`, `+${m} Mult`);
      text = `${text} (Ahora: ${val} · ${copies}/3 copias${copies >= 3 ? ' · X2.5 Mult activo' : ''})`;
      break;
    }
    case 'prod-22-de-marzo': {
      const m = joker?.bonusMult ?? 0;
      const deckLen = run?.deck.length ?? 0;
      const val = `+${m} Mult`;
      liveHighlights.push(val);
      if (deckLen === 22) liveHighlights.push('X22 Mult');
      text = `${text} (Ahora: ${val} · Mazo ${deckLen}/22${deckLen === 22 ? ' · X22 Mult ACTIVO' : ''})`;
      break;
    }
    case 'ubw-shirou': {
      const forjadaDeck =
        run?.deck.filter((c) => getPlayingCardEdition(c) === 'forjada').length ?? 0;
      const tag = `${forjadaDeck} Forjada en baraja`;
      liveHighlights.push(tag);
      text = `${text} (Ahora: ${tag})`;
      break;
    }
    case 'ubw-rin': {
      const gems = joker?.counter ?? 0;
      const mVal = `+${gems * 3} Mult`;
      liveHighlights.push(mVal);
      const bossReady = run?.blindType === 'boss' && run?.handsPlayedThisRound === 0;
      text = `${text} (Joya: $${gems} → ${mVal}${bossReady ? ' · Lista en esta mano' : ''})`;
      break;
    }
    case 'ubw-saber': {
      const x = Number(Math.min(3.5, Math.max(1.4, joker?.xMult ?? 1.4)).toFixed(2));
      const xVal = `X${x} Mult`;
      liveHighlights.push(xVal);
      text = `${text} (Ahora: ${xVal})`;
      break;
    }
    case 'ubw-archer': {
      const c = joker?.bonusChips ?? 0;
      const cVal = `+${c} Chips`;
      liveHighlights.push(cVal);
      text = `${text} (Acumulado: ${cVal})`;
      break;
    }
    case 'ubw-lancer': {
      const stateTag = joker?.midasTriggeredThisRound ? 'Ya usada esta ronda' : 'Lista X2';
      liveHighlights.push(stateTag);
      text = `${text} (Estado: ${stateTag})`;
      break;
    }
    case 'ubw-caster': {
      if (run && run.hand.length > 0) {
        const unsealed = run.hand.filter((c) => (c.seal ?? 'none') === 'none').length;
        const tag = `${unsealed} sin sello en mano`;
        liveHighlights.push(tag);
        text = `${text} (Ahora: ${tag})`;
      }
      break;
    }
    case 'ubw-rider': {
      const stoneDeck =
        run?.deck.filter((c) => getCardEnhancement(c) === 'stone').length ?? 0;
      const tag = `${stoneDeck} Stone Cards en baraja`;
      liveHighlights.push(tag);
      text = `${text} (Ahora: ${tag})`;
      break;
    }
    case 'ubw-gilgamesh': {
      const over = Math.max(0, (run?.money ?? 0) - 10);
      const g = Number(Math.min(4, Math.max(1.2, 1.2 + over * 0.05)).toFixed(2));
      const gVal = `X${g} Mult`;
      liveHighlights.push(gVal);
      text = `${text} (Ahora: ${gVal})`;
      break;
    }
    case 'ubw-assassin': {
      liveHighlights.push('3 cartas');
      break;
    }
    case 'ubw-ubw': {
      const enhDeck =
        run?.deck.filter(
          (c) => getPlayingCardEdition(c) !== 'base' || getCardEnhancement(c) !== 'none'
        ).length ?? 0;
      const ubwFactor = Number(Math.min(10, 2 + enhDeck * 0.12).toFixed(2));
      const xVal = `X${ubwFactor} Mult`;
      liveHighlights.push(xVal);
      text = `${text} (Ahora: ${xVal} · ${enhDeck} mejoradas)`;
      break;
    }
    default:
      break;
  }

  return { text, liveHighlights, liveSummary };
}

export function getLiveSkipTagDescription(
  slotOrTagId: AnteBlindTagSlot | PendingSkipTagEntry | SkipTagId,
  run?: DaglatroRunState
): { name: string; description: string; liveNote: string | null } {
  const tagId: SkipTagId = typeof slotOrTagId === 'string' ? slotOrTagId : slotOrTagId.tagId;
  const spec = SKIP_TAG_MAP[tagId];
  let liveNote: string | null = null;

  if (tagId === 'orbital' && typeof slotOrTagId === 'object' && 'orbitalHandName' in slotOrTagId && slotOrTagId.orbitalHandName) {
    liveNote = `Mano: ${slotOrTagId.orbitalHandName} (+3 Nv.)`;
  } else if (tagId === 'speed' && run) {
    liveNote = `Al omitir: +$${(run.blindsSkippedCount + 1) * 5}`;
  } else if (tagId === 'handy' && run) {
    liveNote = `Actual: +$${run.totalHandsPlayed}`;
  } else if (tagId === 'garbage' && run) {
    liveNote = `Actual: +$${run.totalDiscardsUnused}`;
  } else if (tagId === 'economy' && run) {
    liveNote = `Ganancia actual: +$${Math.min(40, Math.max(0, run.money))}`;
  }

  return {
    name: spec.name,
    description: spec.descriptionEs,
    liveNote,
  };
}

export function getLastConsumableLabel(run: Pick<DaglatroRunState, 'lastConsumableUsed'>): string | null {
  if (!run.lastConsumableUsed) return null;
  if (run.lastConsumableUsed.kind === 'planet') {
    return PLANET_MAP[run.lastConsumableUsed.id]?.name ?? run.lastConsumableUsed.id;
  }
  return TAROT_MAP[run.lastConsumableUsed.id]?.name ?? run.lastConsumableUsed.id;
}

export function getEffectiveConsumableTooltipText(
  kind: 'planet' | 'tarot' | 'spectral',
  id: string,
  baseText: string,
  run?: DaglatroRunState
): { text: string; liveHighlights: string[] } {
  const clean = decodeBasicHtmlEntities(baseText);
  if (kind === 'tarot' && id === 'the-fool' && run) {
    const last = getLastConsumableLabel(run);
    if (last) {
      const tag = `Último: ${last}`;
      return { text: `${clean} (${tag})`, liveHighlights: [tag] };
    }
    const emptyTag = `Sin último Tarot/Planeta · Espacios: ${run.consumables.filter((c) => !c.negativeCopy).length}/${getEffectiveConsumableSlots(run)}`;
    return { text: `${clean} (${emptyTag})`, liveHighlights: [emptyTag] };
  }
  return { text: clean, liveHighlights: [] };
}

const TONE_CLASS_MAP: Record<EffectTextTone, string> = {
  text: '',
  chips: 'font-bold text-sky-300',
  mult: 'font-bold text-rose-400',
  xmult: 'inline-block px-1 py-0 rounded bg-rose-500/25 text-rose-300 border border-rose-400/35 font-bold',
  money: 'font-bold text-amber-300',
  live: 'font-bold text-emerald-300 bg-emerald-500/15 px-1 rounded',
  keyword: 'font-semibold text-amber-200',
};

export const StyledEffectText: React.FC<{
  text: string;
  liveHighlights?: readonly string[];
  className?: string;
}> = ({ text, liveHighlights = [], className = '' }) => {
  const segments = tokenizeEffectText(text, liveHighlights);
  return (
    <span className={className}>
      {segments.map((seg, i) =>
        seg.tone === 'text' ? (
          <React.Fragment key={i}>{seg.text}</React.Fragment>
        ) : (
          <span key={i} className={TONE_CLASS_MAP[seg.tone]}>
            {seg.text}
          </span>
        )
      )}
    </span>
  );
};
