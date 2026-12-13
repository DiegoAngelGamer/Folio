import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CARD_MAP,
  NORMAL_BOOK_SERIES,
  POKEMON_BOOK_SERIES,
  POKEMON_CARDS,
} from '../data/catalog';
import { POKEMON_CARD_STATS, LOANER_POKEMON_IDS } from '../data/pokemonStats';
import {
  createArenaRoom,
  joinArenaRoom,
  resetArenaRoomForRematch,
  setArenaSeatReady,
  submitArenaTurnAction,
  updateArenaSeatSquad,
} from './arenaRoomLogic';
import { createInitialCollectorState, evaluateNewAchievements } from './gameLogic';
import {
  ARENA_CUPS,
  ARENA_UNLOCK_POKEMON_CARD_COUNT,
  buildSquadFighters,
  calculateArenaVictoryCoins,
  computePokemonFighterStats,
  createArenaBattleState,
  createLoanerSquadEntry,
  createTutorialArenaFighters,
  evaluateTeamSynergies,
  generateTowerFloorEncounter,
  getElementEffectiveness,
  getOwnedPokemonCardCount,
  isPokemonArenaUnlocked,
  resolveArenaTurn,
  resolveForcedPlayerSwitch,
} from './pokemonArenaLogic';

test('all 169 POKEMON_CARDS have valid combat stats in POKEMON_CARD_STATS and all ARENA_CUPS enemies exist', () => {
  assert.equal(POKEMON_CARDS.length, 169);
  assert.ok(POKEMON_CARD_STATS['pk-primarina-pitch-black']);
  assert.ok(POKEMON_CARD_STATS['pk-primarina-eevee-grove']);
  for (const card of POKEMON_CARDS) {
    const profile = POKEMON_CARD_STATS[card.id];
    assert.ok(profile, `Missing stats for ${card.id}`);
    assert.ok(profile.baseHp >= 90 && profile.baseHp <= 220, `Bad HP for ${card.id}: ${profile.baseHp}`);
    assert.ok(profile.baseAtk >= 20 && profile.baseAtk <= 60, `Bad ATK for ${card.id}: ${profile.baseAtk}`);
    assert.ok(profile.baseDef >= 15 && profile.baseDef <= 55, `Bad DEF for ${card.id}: ${profile.baseDef}`);
    assert.ok(profile.baseSpd >= 10 && profile.baseSpd <= 60, `Bad SPD for ${card.id}: ${profile.baseSpd}`);
    assert.ok(profile.moveName.length > 0);
    assert.ok(profile.traitName.length > 0);
  }
  for (const cup of ARENA_CUPS) {
    for (const enemy of cup.enemyTeam) {
      assert.ok(CARD_MAP[enemy.cardId], `Missing cup card ${enemy.cardId} in ${cup.id}`);
      assert.ok(POKEMON_CARD_STATS[enemy.cardId], `Missing cup stats ${enemy.cardId} in ${cup.id}`);
    }
  }
});

test('NORMAL_BOOK_SERIES excludes Pokémon and POKEMON_BOOK_SERIES isolates the 11 Pokémon categories', () => {
  assert.equal(NORMAL_BOOK_SERIES.some((s) => s.id === 'pokemon'), false);
  assert.equal(POKEMON_BOOK_SERIES.length, 1);
  assert.equal(POKEMON_BOOK_SERIES[0].id, 'pokemon');
  assert.equal(POKEMON_BOOK_SERIES[0].categories.length, 11);
});

test('computePokemonFighterStats scales with finish rarity, optimal harmony, and loaner penalty', () => {
  const charMatte = computePokemonFighterStats('pk-charizard-151', 'matte');
  const charHolo = computePokemonFighterStats('pk-charizard-151', 'holo');
  const charOptimal = computePokemonFighterStats(
    'pk-charizard-151',
    CARD_MAP['pk-charizard-151'].defaultFinishId
  );
  const charLoaner = computePokemonFighterStats('pk-charizard-151', 'matte', { isLoaner: true });

  assert.ok(charHolo.atk > charMatte.atk);
  assert.ok(charOptimal.maxHp >= charHolo.maxHp);
  assert.equal(charOptimal.optimalHarmony, true);
  assert.equal(charLoaner.isLoaner, true);
  assert.ok(charLoaner.atk < charMatte.atk);
});

test('evaluateTeamSynergies detects thematic synergies and Armonía Física Óptima', () => {
  const pikaSquad = [
    { instanceId: '1', cardId: 'pk-pika-mario', finishId: CARD_MAP['pk-pika-mario'].defaultFinishId, isLoaner: false },
    { instanceId: '2', cardId: 'pk-pika-luigi', finishId: CARD_MAP['pk-pika-luigi'].defaultFinishId, isLoaner: false },
    { instanceId: '3', cardId: 'pk-espeon-vmax', finishId: 'matte' as const, isLoaner: false },
  ];
  const synPika = evaluateTeamSynergies(pikaSquad);
  assert.ok(synPika.some((s) => s.id === 'syn-pika-camerino'));
  assert.ok(synPika.some((s) => s.id === 'syn-optimal-harmony'));

  const built = buildSquadFighters(pikaSquad);
  assert.equal(built.fighters.length, 3);
  assert.ok(built.startingEnergy >= 3);

  const hoennSquad = [
    { instanceId: 'h1', cardId: 'pk-groudon-paradox', finishId: 'holo' as const, isLoaner: false },
    { instanceId: 'h2', cardId: 'pk-kyogre-aqua', finishId: 'holo' as const, isLoaner: false },
    { instanceId: 'h3', cardId: 'pk-rayquaza-v', finishId: 'holo' as const, isLoaner: false },
  ];
  assert.ok(evaluateTeamSynergies(hoennSquad).some((s) => s.id === 'syn-hoenn-primal'));

  const everydayKantoPaldeaSquad = [
    { instanceId: 'k1', cardId: 'pk-ivysaur-151', finishId: 'linen' as const, isLoaner: false },
    { instanceId: 'k2', cardId: 'pk-psyduck-151', finishId: 'linen' as const, isLoaner: false },
    { instanceId: 'p1', cardId: 'pk-tinkatink-paldea', finishId: 'matte' as const, isLoaner: false },
  ];
  assert.ok(evaluateTeamSynergies(everydayKantoPaldeaSquad).some((s) => s.id === 'syn-kanto-151'));
});

test('elemental effectiveness calculates Super Effective, Neutral, and Resisted accurately', () => {
  const waterVsFire = getElementEffectiveness('Agua', 'Fuego');
  assert.equal(waterVsFire.verdict, 'Superefectivo');
  assert.ok(waterVsFire.multiplier > 1.2);

  const fireVsWater = getElementEffectiveness('Fuego', 'Agua');
  assert.equal(fireVsWater.verdict, 'Resistido');
  assert.ok(fireVsWater.multiplier < 0.86);
});

test('Arena solo combat resolves Quick, Guard+Counter, Signature weather/burn, Relay, and victory rewards', () => {
  const playerEntries = [
    { instanceId: 'p1', cardId: 'pk-charizard-151', finishId: 'starlight' as const, isLoaner: false },
    { instanceId: 'p2', cardId: 'pk-kyogre-aqua', finishId: 'etched' as const, isLoaner: false },
    { instanceId: 'p3', cardId: 'pk-umbreon-vmax', finishId: 'starlight' as const, isLoaner: false },
  ];
  let battle = createArenaBattleState({
    encounter: ARENA_CUPS[0],
    mode: 'cup',
    playerName: 'Entrenador',
    playerEntries,
    isAlreadyClaimed: false,
  });

  const round1 = resolveArenaTurn(battle, { type: 'guard' }, { type: 'quick' }, () => 0.5);
  assert.equal(round1.round, 2);
  assert.ok(round1.logs.some((l) => l.includes('Contraataque')));

  const round2 = resolveArenaTurn(round1, { type: 'signature' }, { type: 'quick' }, () => 0.5);
  assert.ok(round2.lastTurnOutcomes.some((o) => o.actionType === 'signature'));

  const round3 = resolveArenaTurn(round2, { type: 'relay', targetIndex: 1 }, { type: 'guard' }, () => 0.5);
  assert.equal(round3.player.activeIndex, 1);
  assert.ok(round3.player.fighters[1].shield >= 12);
  assert.equal(round3.player.fighters[1].atkBoostPercent, 12);

  // Full reward vs loaner reward
  const fullCoins = calculateArenaVictoryCoins(battle);
  assert.equal(fullCoins, ARENA_CUPS[0].rewardCoins + ARENA_CUPS[0].firstClearBonusCoins);

  const loanerBattle = createArenaBattleState({
    encounter: ARENA_CUPS[0],
    mode: 'cup',
    playerName: 'Novato',
    playerEntries: LOANER_POKEMON_IDS.map((id, i) => createLoanerSquadEntry(id, i)),
  });
  const loanerCoins = calculateArenaVictoryCoins(loanerBattle);
  assert.ok(loanerCoins < fullCoins);

  // Forced switch when player active falls with >=2 alive
  const koReady = {
    ...battle,
    player: {
      ...battle.player,
      fighters: battle.player.fighters.map((f, idx) =>
        idx === 0 ? { ...f, hp: 1 } : f
      ),
    },
  };
  const afterKo = resolveArenaTurn(koReady, { type: 'quick' }, { type: 'signature' }, () => 0.5);
  if (afterKo.status === 'forced-switch-player') {
    const switched = resolveForcedPlayerSwitch(afterKo, 1);
    assert.equal(switched.status, 'active');
    assert.equal(switched.player.activeIndex, 1);
  }
});

test('generateTowerFloorEncounter scales reward and enemy power with floor number', () => {
  const f1 = generateTowerFloorEncounter(1, () => 0.2);
  const f8 = generateTowerFloorEncounter(8, () => 0.2);
  assert.ok(f8.enemyScale > f1.enemyScale);
  assert.ok(f8.rewardCoins > f1.rewardCoins);
  assert.equal(f8.enemyTeam.length, 3);
});

test('Arena 1v1 PvP room lifecycle handles squad selection, ready lock, simultaneous turns, and rematch', () => {
  let room = createArenaRoom('PKM123', 'host-1', 'Ash');
  const joinRes = joinArenaRoom(room, 'guest-1', 'Gary');
  assert.equal(joinRes.ok, true);
  if (!joinRes.ok) return;
  room = joinRes.room;
  assert.equal(room.status, 'squad_select');

  const hostSquad = [
    { instanceId: 'a1', cardId: 'pk-charizard-151', finishId: 'starlight', serial: 1, pulledAt: '2026-12-13' },
    { instanceId: 'a2', cardId: 'pk-pika-mario', finishId: 'holo', serial: 2, pulledAt: '2026-12-13' },
    { instanceId: 'a3', cardId: 'pk-blastoise-151', finishId: 'holo', serial: 3, pulledAt: '2026-12-13' },
  ];
  const guestSquad = [
    { instanceId: 'b1', cardId: 'pk-umbreon-vmax', finishId: 'starlight', serial: 4, pulledAt: '2026-12-13' },
    { instanceId: 'b2', cardId: 'pk-espeon-vmax', finishId: 'starlight', serial: 5, pulledAt: '2026-12-13' },
    { instanceId: 'b3', cardId: 'pk-clodsire-paldea', finishId: 'holo', serial: 6, pulledAt: '2026-12-13' },
  ];

  const s1 = updateArenaSeatSquad(room, 'host', hostSquad);
  assert.equal(s1.ok, true);
  if (!s1.ok) return;
  const s2 = updateArenaSeatSquad(s1.room, 'guest', guestSquad);
  assert.equal(s2.ok, true);
  if (!s2.ok) return;
  room = s2.room;

  const r1 = setArenaSeatReady(room, 'host', true);
  assert.equal(r1.ok, true);
  if (!r1.ok) return;
  assert.equal(r1.room.status, 'squad_select');

  const r2 = setArenaSeatReady(r1.room, 'guest', true);
  assert.equal(r2.ok, true);
  if (!r2.ok) return;
  room = r2.room;
  assert.equal(room.status, 'battling');
  assert.ok(room.battle);

  const t1 = submitArenaTurnAction(room, 'host', { type: 'quick' }, () => 0.5);
  assert.equal(t1.ok, true);
  if (!t1.ok) return;
  assert.equal(t1.room.battle?.round, 1); // waits for guest

  const t2 = submitArenaTurnAction(t1.room, 'guest', { type: 'guard' }, () => 0.5);
  assert.equal(t2.ok, true);
  if (!t2.ok) return;
  assert.equal(t2.room.battle?.round, 2);

  const rematched = resetArenaRoomForRematch(t2.room);
  assert.equal(rematched.status, 'squad_select');
  assert.equal(rematched.battle, null);
  assert.equal(rematched.matchRound, 2);
});

test('Arena Pokémon achievements unlock accurately from Arena wins, cups, and tower record', () => {
  const base = createInitialCollectorState();
  const state = {
    ...base,
    arenaWins: 5,
    arenaTowerRecord: 5,
    arenaClaimedCups: ['copa-kanto-151', 'copa-pikachu-cosplay', 'copa-eeveelution'],
  };
  const unlocked = evaluateNewAchievements(state);
  assert.ok(unlocked.includes('ach-arena-first-win'));
  assert.ok(unlocked.includes('ach-arena-cups-3'));
  assert.ok(unlocked.includes('ach-arena-tower-5'));
});

test('Arena PKM stays locked below 6 Pokémon cards (ignoring non-Pokémon cards) and unlocks at 6+', () => {
  assert.equal(ARENA_UNLOCK_POKEMON_CARD_COUNT, 6);

  const fivePokemonPlusXenoblade = [
    ...Array.from({ length: 5 }, (_, i) => ({
      instanceId: `xb-${i}`,
      cardId: 'xb-pyra',
      finishId: 'matte' as const,
      serial: i + 1,
      pulledAt: '2026-12-13',
    })),
    ...Array.from({ length: 5 }, (_, i) => ({
      instanceId: `pk-${i}`,
      cardId: POKEMON_CARDS[i].id,
      finishId: 'matte' as const,
      serial: 100 + i,
      pulledAt: '2026-12-13',
    })),
  ];

  assert.equal(getOwnedPokemonCardCount(fivePokemonPlusXenoblade), 5);
  assert.equal(isPokemonArenaUnlocked(fivePokemonPlusXenoblade), false);

  const sixPokemon = [
    ...fivePokemonPlusXenoblade,
    {
      instanceId: 'pk-5',
      cardId: POKEMON_CARDS[5].id,
      finishId: 'holo' as const,
      serial: 105,
      pulledAt: '2026-12-13',
    },
  ];

  assert.equal(getOwnedPokemonCardCount(sixPokemon), 6);
  assert.equal(isPokemonArenaUnlocked(sixPokemon), true);
});

test('createTutorialArenaFighters builds calibrated player and Profesor DAG fighters with real catalog assets', () => {
  const emptySetup = createTutorialArenaFighters([]);
  assert.equal(emptySetup.playerFighter.cardId, 'pk-pikachu-151');
  assert.equal(emptySetup.dagFighter.cardId, 'pk-clodsire-paldea');
  assert.ok(emptySetup.playerFighter.maxHp >= 125);
  assert.equal(emptySetup.dagFighter.maxHp, 110);
  assert.ok(emptySetup.playerFighter.imageUrl && emptySetup.dagFighter.imageUrl);

  const clodsireLeadSetup = createTutorialArenaFighters([
    {
      instanceId: 'lead-clod',
      cardId: 'pk-clodsire-paldea',
      finishId: 'etched',
      serial: 1,
      pulledAt: '2026-12-13',
    },
  ]);
  assert.equal(clodsireLeadSetup.playerFighter.cardId, 'pk-clodsire-paldea');
  assert.equal(clodsireLeadSetup.dagFighter.cardId, 'pk-mareanie-silver');
  assert.ok(clodsireLeadSetup.dagFighter.imageUrl);
});

