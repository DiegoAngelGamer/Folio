import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACHIEVEMENTS,
  BALATRO_BOOK_SERIES,
  BALATRO_CARDS,
  BALATRO_LEGENDARY_IDS,
  CARD_MAP,
  NORMAL_BOOK_SERIES,
} from '../data/catalog';
import { PACKS } from '../data/finishes';
import {
  computeCollectionStats,
  createCardInstance,
  createInitialCollectorState,
  evaluateNewAchievements,
  getAchievementProgress,
  getJimboPackSpawnChance,
  getPackUnlockStatus,
  pickCardForFinish,
  POKEMON_PACK_UNLOCK_OTHER_COUNT,
  rollPack,
  rollPackOutcome,
} from './gameLogic';
import { isExpeditionEligibleDef } from './expeditionLogic';
import {
  getBalatroRevealSoundKey,
  getJimboLineAudioKind,
  getUmamusumeRevealSoundKey,
  JIMBO_SPEECH_URLS,
} from './balatroAudioMap';
import {
  BALATRO_INTRO_SCRIPT,
  BALATRO_PACK_EVENT_SCRIPT,
  buildBalatroPackCornerComment,
  computeBurnHoleRadius,
  getAudioForJimboDialogueStep,
  getDialogueLineCharCount,
  isJimboInputLocked,
  JIMBO_BURN_HOLES,
  JIMBO_PACK_EVENT_INPUT_LOCK_MS,
  sliceSegmentsAtCharCount,
} from './jimboLogic';

test('Balatro catalog contains all 150 unique Jokers with valid repository PNG URLs and dedicated book series', () => {
  assert.equal(BALATRO_CARDS.length, 150);
  assert.equal(BALATRO_LEGENDARY_IDS.length, 5);
  assert.equal(NORMAL_BOOK_SERIES.some((s) => s.id === 'balatro'), false);
  assert.equal(BALATRO_BOOK_SERIES.length, 1);
  assert.equal(BALATRO_BOOK_SERIES[0].id, 'balatro');

  const bookCardIds = BALATRO_BOOK_SERIES[0].categories.flatMap((c) => c.cardIds);
  assert.equal(bookCardIds.length, 150);
  assert.equal(new Set(bookCardIds).size, 150);

  const seenSetNumbers = new Set<string>();
  for (let i = 0; i < BALATRO_CARDS.length; i++) {
    const card = BALATRO_CARDS[i];
    assert.equal(card.series, 'Balatro');
    assert.equal(card.bookSeries, 'balatro');
    assert.equal(card.setNumber, `BAL-${String(i + 1).padStart(3, '0')}`);
    assert.ok(!seenSetNumbers.has(card.setNumber));
    seenSetNumbers.add(card.setNumber);
    assert.ok(
      card.imageUrl?.startsWith('https://balatrowiki.org/images/') && card.imageUrl.endsWith('.png'),
      `Invalid Balatro URL for ${card.id}: ${card.imageUrl}`
    );
  }
});

test('Pokémon pack unlocks after 5 packs from other sources and Balatro unlocks exclusively via Jimbo event without leaking pack count', () => {
  assert.equal(POKEMON_PACK_UNLOCK_OTHER_COUNT, 5);

  const fresh = { packsOpened: 0, packsOpenedByType: {}, balatroUnlocked: false, jimboBaselinePacks: null };
  assert.equal(getPackUnlockStatus(fresh, 'standard').unlocked, true);
  assert.equal(getPackUnlockStatus(fresh, 'pokemon').unlocked, false);
  assert.equal(getPackUnlockStatus(fresh, 'pokemon').remainingOtherPacks, 5);
  assert.equal(getPackUnlockStatus(fresh, 'balatro').unlocked, false);
  assert.equal(getPackUnlockStatus(fresh, 'balatro').requiredOtherPacks, 0);
  assert.equal(getPackUnlockStatus(fresh, 'balatro').remainingOtherPacks, 0);

  // 4 other packs -> Pokémon still locked (1 remaining)
  const fourOther = { packsOpened: 4, packsOpenedByType: { standard: 4 }, balatroUnlocked: false };
  assert.equal(getPackUnlockStatus(fourOther, 'pokemon').unlocked, false);
  assert.equal(getPackUnlockStatus(fourOther, 'pokemon').remainingOtherPacks, 1);

  // 5 other packs -> Pokémon unlocked, Balatro still locked even at 25 packs until Jimbo spawns
  const twentyFivePacksWithoutJimbo = {
    packsOpened: 25,
    packsOpenedByType: { standard: 15, pokemon: 10 },
    balatroUnlocked: false,
  };
  assert.equal(getPackUnlockStatus(twentyFivePacksWithoutJimbo, 'pokemon').unlocked, true);
  assert.equal(getPackUnlockStatus(twentyFivePacksWithoutJimbo, 'balatro').unlocked, false);

  // Once Jimbo unlocks Balatro, getPackUnlockStatus returns unlocked: true
  assert.equal(
    getPackUnlockStatus({ ...twentyFivePacksWithoutJimbo, balatroUnlocked: true }, 'balatro').unlocked,
    true
  );

  // Second Christmas pack ('navideno-poke-balatro') requires BOTH Pokémon AND Balatro unlocked
  assert.equal(getPackUnlockStatus(fresh, 'navideno-poke-balatro').unlocked, false);
  assert.deepEqual(
    getPackUnlockStatus(fresh, 'navideno-poke-balatro').missingPrerequisitePacks,
    ['pokemon', 'balatro']
  );
  assert.equal(
    getPackUnlockStatus(twentyFivePacksWithoutJimbo, 'navideno-poke-balatro').unlocked,
    false
  );
  assert.deepEqual(
    getPackUnlockStatus(twentyFivePacksWithoutJimbo, 'navideno-poke-balatro').missingPrerequisitePacks,
    ['balatro']
  );
  assert.equal(
    getPackUnlockStatus({ ...fourOther, balatroUnlocked: true }, 'navideno-poke-balatro').unlocked,
    false
  );
  assert.deepEqual(
    getPackUnlockStatus({ ...fourOther, balatroUnlocked: true }, 'navideno-poke-balatro').missingPrerequisitePacks,
    ['pokemon']
  );
  assert.equal(
    getPackUnlockStatus({ ...twentyFivePacksWithoutJimbo, balatroUnlocked: true }, 'navideno-poke-balatro').unlocked,
    true
  );
  assert.deepEqual(
    getPackUnlockStatus({ ...twentyFivePacksWithoutJimbo, balatroUnlocked: true }, 'navideno-poke-balatro').missingPrerequisitePacks,
    []
  );
});

test('Jimbo pack spawn ramps from 15 to 20 packs (and +5 to +10 packs for veteran accounts) and drops as non-collectible event', () => {
  // Standard player progression: 0 below 15, starts at 15, peaks at 20+
  assert.equal(getJimboPackSpawnChance({ packsOpened: 14, balatroUnlocked: false }, 'standard'), 0);
  const at15 = getJimboPackSpawnChance({ packsOpened: 15, balatroUnlocked: false }, 'standard');
  const at18 = getJimboPackSpawnChance({ packsOpened: 18, balatroUnlocked: false }, 'standard');
  const at20 = getJimboPackSpawnChance({ packsOpened: 20, balatroUnlocked: false }, 'standard');
  assert.ok(at15 > 0.15 && at15 < 0.35);
  assert.ok(at18 > at15 && at18 < at20);
  assert.ok(at20 >= 0.9);

  // Veteran account (already had >= 20 packs before update): +5..+10 packs from baseline
  assert.equal(
    getJimboPackSpawnChance({ packsOpened: 29, balatroUnlocked: false, jimboBaselinePacks: 25 }, 'pokemon'),
    0
  );
  const vetAt5 = getJimboPackSpawnChance({ packsOpened: 30, balatroUnlocked: false, jimboBaselinePacks: 25 }, 'pokemon');
  const vetAt10 = getJimboPackSpawnChance({ packsOpened: 35, balatroUnlocked: false, jimboBaselinePacks: 25 }, 'pokemon');
  assert.ok(vetAt5 > 0.15 && vetAt5 < vetAt10);
  assert.ok(vetAt10 >= 0.9);

  // Never spawns once unlocked or inside Balatro packs
  assert.equal(getJimboPackSpawnChance({ packsOpened: 20, balatroUnlocked: true }, 'standard'), 0);
  assert.equal(getJimboPackSpawnChance({ packsOpened: 20, balatroUnlocked: false }, 'balatro'), 0);

  // rollPackOutcome replaces 1 non-guaranteed slot with Jimbo event without adding a Balatro card
  const outcome = rollPackOutcome('standard', { rng: Math.random, jimboChance: 1, jimboRoll: 0.1 });
  assert.ok(outcome.jimboDrop);
  assert.equal(outcome.stackItems.filter((item) => item.kind === 'jimbo').length, 1);
  assert.equal(outcome.cards.length, 4);
  assert.equal(outcome.cards.some((c) => CARD_MAP[c.cardId]?.series === 'Balatro'), false);
});

test('Balatro pack drops 100% Balatro Jokers and Balatro Jokers never drop from any other pack', () => {
  let seed = 424242;
  const detRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 120; i++) {
    const cards = rollPack('balatro', detRng);
    assert.equal(cards.length, 5);
    for (const inst of cards) {
      assert.equal(CARD_MAP[inst.cardId]?.series, 'Balatro');
    }
    const lent = pickCardForFinish('lenticular', 'balatro', detRng);
    assert.equal(lent.series, 'Balatro');
  }

  const otherPacks = PACKS.filter((p) => p.id !== 'balatro').map((p) => p.id);
  for (const packId of otherPacks) {
    for (let i = 0; i < 60; i++) {
      const cards = rollPack(packId, detRng);
      for (const inst of cards) {
        assert.notEqual(
          CARD_MAP[inst.cardId]?.series,
          'Balatro',
          `${packId} must never drop Balatro card ${inst.cardId}`
        );
      }
      const lent = pickCardForFinish('lenticular', packId, detRng);
      assert.notEqual(lent.series, 'Balatro', `${packId} lenticular must never drop Balatro card`);
    }
  }
});

test('Balatro cards are excluded from expeditions and tracked cleanly in collection stats', () => {
  const joker = CARD_MAP['bal-001-joker'];
  assert.ok(joker);
  assert.equal(isExpeditionEligibleDef(joker), false);

  const c1 = createCardInstance('bal-001-joker', 'matte', () => 0.1);
  const c2 = createCardInstance('bal-150-perkeo', 'starlight', () => 0.2);
  const stats = computeCollectionStats([c1, c2]);
  assert.equal(stats.balatroCount, 2);
  assert.equal(stats.totalBalatroCatalogCards, 150);
  assert.equal(stats.balatroLegendaryCount, 1);
  assert.equal(stats.uniqueCards, 0);
});

test('Balatro card reveal sounds follow strict rarity ranking: Negative > Holo > Polychrome > Foil 1/2 > Generic', () => {
  assert.equal(getBalatroRevealSoundKey('Mítica', false), 'negative');
  assert.equal(getBalatroRevealSoundKey('Ultra Rara', false), 'holo1');
  assert.equal(getBalatroRevealSoundKey('Rara', false), 'polychrome1');
  assert.equal(getBalatroRevealSoundKey('Especial', false), 'foil1');
  assert.equal(getBalatroRevealSoundKey('Especial', true), 'foil2');
  assert.equal(getBalatroRevealSoundKey('Estándar', false), 'generic1');
});

test('Umamusume card reveal sounds map Estándar/Especial to umacard and Rara/Ultra Rara/Mítica to umarare', () => {
  assert.equal(getUmamusumeRevealSoundKey('Estándar'), 'umacard');
  assert.equal(getUmamusumeRevealSoundKey('Especial'), 'umacard');
  assert.equal(getUmamusumeRevealSoundKey('Rara'), 'umarare');
  assert.equal(getUmamusumeRevealSoundKey('Ultra Rara'), 'umarare');
  assert.equal(getUmamusumeRevealSoundKey('Mítica'), 'umarare');
});

test('Jimbo script uses yellow bold Jimbo highlight, alternates audio clips cleanly, and burn holes obey 0..1 boundary invariants', () => {
  assert.ok(BALATRO_INTRO_SCRIPT.lines.length >= 4);
  const line0Text = BALATRO_INTRO_SCRIPT.lines[0].segments.map((s) => s.text).join('');
  assert.ok(line0Text.includes('Jimbo'));
  const jimboSeg = BALATRO_INTRO_SCRIPT.lines[0].segments.find((s) => s.text === 'Jimbo');
  assert.ok(jimboSeg?.bold);
  assert.equal(jimboSeg?.color, '#EAB308');

  // Audio alternates between jimbo1.mp3 (even index / appear) and jimbo2.mp3 (odd index)
  assert.equal(getJimboLineAudioKind(0), 'sonido');
  assert.equal(getJimboLineAudioKind(1), 'voice');
  assert.equal(getAudioForJimboDialogueStep(2), 'sonido');
  assert.equal(getAudioForJimboDialogueStep(3), 'voice');
  assert.ok(JIMBO_SPEECH_URLS.sonido.endsWith('jimbo1.mp3'));
  assert.ok(JIMBO_SPEECH_URLS.voice.endsWith('jimbo2.mp3'));

  // Typewriter segment slicing respects char counts cleanly
  const total0 = getDialogueLineCharCount(BALATRO_INTRO_SCRIPT.lines[0]);
  const partial = sliceSegmentsAtCharCount(BALATRO_INTRO_SCRIPT.lines[0].segments, 10);
  assert.equal(partial.reduce((sum, s) => sum + s.text.length, 0), 10);
  const full = sliceSegmentsAtCharCount(BALATRO_INTRO_SCRIPT.lines[0].segments, total0);
  assert.equal(full.map((s) => s.text).join(''), line0Text);

  // Burn holes have 0 radius when burnAmount=0 (solid Jimbo) and full radius when burnAmount=1
  for (const hole of JIMBO_BURN_HOLES) {
    assert.equal(computeBurnHoleRadius(hole, 0), 0);
    assert.ok(Math.abs(computeBurnHoleRadius(hole, 1) - hole.maxRadius) < 1e-6);
  }

  // Quick pack-event script invites the player to the pack selection menu and enforces initial input lock
  assert.equal(BALATRO_PACK_EVENT_SCRIPT.lines.length, 3);
  assert.equal(BALATRO_PACK_EVENT_SCRIPT.appearInputLockMs, JIMBO_PACK_EVENT_INPUT_LOCK_MS);
  assert.ok((BALATRO_PACK_EVENT_SCRIPT.appearInputLockMs ?? 0) >= 1000);
  assert.equal(isJimboInputLocked(1000, 1400, JIMBO_PACK_EVENT_INPUT_LOCK_MS), true);
  assert.equal(
    isJimboInputLocked(1000, 1000 + JIMBO_PACK_EVENT_INPUT_LOCK_MS, JIMBO_PACK_EVENT_INPUT_LOCK_MS),
    false
  );
  assert.equal(isJimboInputLocked(null, 1500, JIMBO_PACK_EVENT_INPUT_LOCK_MS), false);
  assert.equal(isJimboInputLocked(1000, 1200, 0), false);

  const fullEventText = BALATRO_PACK_EVENT_SCRIPT.lines
    .map((l) => l.segments.map((s) => s.text).join(''))
    .join(' ');
  assert.ok(fullEventText.includes('Jimbo'));
  assert.ok(fullEventText.includes('Nos vemos en el menú de selección de sobres'));

  // ach-balatro-jimbo achievement unlocks when balatroUnlocked is true and stays within 240 coin cap
  const jimboAch = ACHIEVEMENTS.find((a) => a.id === 'ach-balatro-jimbo');
  assert.ok(jimboAch);
  assert.ok(jimboAch.rewardCoins <= 240);
  const baseState = createInitialCollectorState();
  assert.equal(getAchievementProgress(baseState, 'balatroUnlocked'), 0);
  const unlockedState = { ...baseState, balatroUnlocked: true };
  assert.equal(getAchievementProgress(unlockedState, 'balatroUnlocked'), 1);
  assert.ok(evaluateNewAchievements(unlockedState).includes('ach-balatro-jimbo'));
});

test('buildBalatroPackCornerComment adapts lively remarks to Legendary, Lenticular, tier, iconic Jokers, and empty pulls', () => {
  const emptyComment = buildBalatroPackCornerComment([]);
  assert.equal(emptyComment.id, 'corner-empty');

  const legCard = createCardInstance('bal-150-perkeo', 'matte', () => 0.1);
  const legComment = buildBalatroPackCornerComment([legCard]);
  assert.equal(legComment.id, 'corner-leg-bal-150-perkeo');
  assert.ok(legComment.segments.some((s) => s.text === 'Perkeo' && s.bold));

  const lentCard = createCardInstance('bal-002-greedy-joker', 'lenticular', () => 0.1);
  const lentComment = buildBalatroPackCornerComment([lentCard]);
  assert.equal(lentComment.id, 'corner-lent-bal-002-greedy-joker');
  assert.ok(lentComment.segments.some((s) => s.text === 'Lenticular' && s.bold));

  // Mítica finish ('starlight' / 'sunburst' etc.)
  const mythicCard = createCardInstance('bal-002-greedy-joker', 'starlight', () => 0.1);
  const mythicComment = buildBalatroPackCornerComment([mythicCard]);
  assert.equal(mythicComment.id, 'corner-mythic-bal-002-greedy-joker');

  // Ultra Rara finish ('cracked-ice')
  const ultraCard = createCardInstance('bal-002-greedy-joker', 'cracked-ice', () => 0.1);
  const ultraComment = buildBalatroPackCornerComment([ultraCard]);
  assert.equal(ultraComment.id, 'corner-ultra-bal-002-greedy-joker');

  // Rara finish ('holo')
  const rareCard = createCardInstance('bal-002-greedy-joker', 'holo', () => 0.1);
  const rareComment = buildBalatroPackCornerComment([rareCard]);
  assert.equal(rareComment.id, 'corner-rare-bal-002-greedy-joker');

  // Iconic Jokers on matte fallback
  const bananaCard = createCardInstance('bal-038-gros-michel', 'matte', () => 0.1);
  assert.equal(buildBalatroPackCornerComment([bananaCard]).id, 'corner-banana');

  const cavendishCard = createCardInstance('bal-061-cavendish', 'matte', () => 0.1);
  assert.equal(buildBalatroPackCornerComment([cavendishCard]).id, 'corner-cavendish');

  const blueprintCard = createCardInstance('bal-123-blueprint', 'matte', () => 0.1);
  assert.equal(buildBalatroPackCornerComment([blueprintCard]).id, 'corner-copy-bal-123-blueprint');

  const selfCard = createCardInstance('bal-001-joker', 'matte', () => 0.1);
  assert.equal(buildBalatroPackCornerComment([selfCard]).id, 'corner-jimbo-self');

  const eggCard = createCardInstance('bal-046-egg', 'matte', () => 0.1);
  assert.equal(buildBalatroPackCornerComment([eggCard]).id, 'corner-egg');

  // Especial finish ('metallic-foil') on non-iconic card
  const foilCard = createCardInstance('bal-002-greedy-joker', 'metallic-foil', () => 0.1);
  assert.equal(buildBalatroPackCornerComment([foilCard]).id, 'corner-foil-bal-002-greedy-joker');

  // Estándar finish on non-iconic card
  const stdCard = createCardInstance('bal-002-greedy-joker', 'matte', () => 0.1);
  assert.equal(buildBalatroPackCornerComment([stdCard]).id, 'corner-std-bal-002-greedy-joker');
});

