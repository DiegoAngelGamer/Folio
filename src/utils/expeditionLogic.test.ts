import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoSelectBestSquad,
  calculateExpeditionReward,
  EXPEDITION_MISSION_MAP,
  EXPEDITION_MISSION_POOL,
  formatMissionDuration,
  generateMissionBoard,
  getExpeditionMilestoneProgress,
  getExpeditionTelemetryEvents,
  getRouteTrace,
  sanitizeExpeditionBoardState,
  SECRET_EISHIN_EXPEDITION_ID,
  SECRET_EISHIN_MIN_COMPLETED,
  validateSquadForMission,
} from './expeditionLogic';
import { CARD_MAP } from '../data/catalog';
import { createCardInstance } from './gameLogic';

test('mission pool includes varied long-duration missions and generateMissionBoard always provides 1 free + 2 distinct restricted missions', () => {
  assert.ok(EXPEDITION_MISSION_POOL.length >= 14);
  for (const m of EXPEDITION_MISSION_POOL) {
    assert.ok(m.durationSec >= 120, `${m.id} duration should be >= 120s`);
  }
  assert.equal(formatMissionDuration(120), '2m');
  assert.equal(formatMissionDuration(195), '3m 15s');

  for (let i = 0; i < 12; i++) {
    const board = generateMissionBoard([], 1_000_000, () => ((i * 37 + 13) % 100) / 100);
    assert.equal(board.missionIds.length, 3);
    assert.equal(new Set(board.missionIds).size, 3);
    const defs = board.missionIds.map((id) => EXPEDITION_MISSION_MAP[id]);
    assert.equal(defs[0].isFree, true);
    assert.equal(defs[1].isFree, false);
    assert.equal(defs[2].isFree, false);
  }
});

test('validateSquadForMission enforces 3-4 squad size, excludes Archivo Base, and checks mission constraints', () => {
  const xb2 = createCardInstance('xb-pyra', 'holo', () => 0.1);
  const xb3 = createCardInstance('xc3-mio', 'cosmos-holo', () => 0.2);
  const ddlc1 = createCardInstance('ddlc-monika', 'linen', () => 0.3);
  const ddlc2 = createCardInstance('ddlc-sayori', 'linen', () => 0.35);
  const aa1 = createCardInstance('aa-phoenix', 'linen', () => 0.4);
  const base1 = createCardInstance('gen-monolito', 'linen', () => 0.5);
  const pk1 = createCardInstance('pk-charizard-151', 'starlight', () => 0.55);
  const bal1 = createCardInstance('bal-001-joker', 'holo', () => 0.58);

  // Too small (2 cards)
  assert.equal(validateSquadForMission('free-perimeter', [xb2, xb3]).valid, false);
  // 3 external-series cards valid on free mission
  assert.equal(validateSquadForMission('free-perimeter', [xb2, xb3, ddlc1]).valid, true);
  // Rejects squad containing Archivo Base, Pokémon, or Balatro card even on free mission
  assert.equal(validateSquadForMission('free-perimeter', [xb2, xb3, base1]).valid, false);
  assert.equal(validateSquadForMission('free-perimeter', [xb2, xb3, pk1]).valid, false);
  assert.equal(validateSquadForMission('free-perimeter', [xb2, xb3, bal1]).valid, false);

  // 4 cards required on deep sweep
  assert.equal(validateSquadForMission('free-deep-sweep', [xb2, xb3, ddlc1]).valid, false);
  assert.equal(validateSquadForMission('free-deep-sweep', [xb2, xb3, ddlc1, aa1]).valid, true);

  // Xenoblade 2 check
  assert.equal(validateSquadForMission('req-xb2', [xb3, ddlc1, aa1]).valid, false);
  assert.equal(validateSquadForMission('req-xb2', [xb2, ddlc1, aa1]).valid, true);

  // Cosmos Holo check
  assert.equal(validateSquadForMission('req-cosmos', [xb2, ddlc1, aa1]).valid, false);
  assert.equal(validateSquadForMission('req-cosmos', [xb2, xb3, aa1]).valid, true);

  // All Linen check (using non-Archivo Base cards)
  assert.equal(validateSquadForMission('req-all-linen', [ddlc1, aa1, xb2]).valid, false);
  assert.equal(validateSquadForMission('req-all-linen', [ddlc1, ddlc2, aa1]).valid, true);

  // XB2 + XB3 alliance check
  assert.equal(validateSquadForMission('req-xb-alliance', [xb2, ddlc1, aa1]).valid, false);
  assert.equal(validateSquadForMission('req-xb-alliance', [xb2, xb3, aa1]).valid, true);
});

test('getRouteTrace anchors activeSegment to the last passed checkpoint instead of always starting at node 0', () => {
  const nodes = EXPEDITION_MISSION_MAP['free-perimeter'].routeNodes; // 4 nodes: 0, 1, 2, 3

  // Segment 0 -> 1 (progress = 0.2 < 1/3)
  const leg0 = getRouteTrace(nodes, 0.2);
  assert.equal(leg0.lastCheckpointIndex, 0);
  assert.deepEqual(leg0.activeSegment.from, { x: nodes[0].x, y: nodes[0].y });

  // Segment 1 -> 2 (progress = 0.5, past checkpoint 1)
  const leg1 = getRouteTrace(nodes, 0.5);
  assert.equal(leg1.lastCheckpointIndex, 1);
  assert.deepEqual(leg1.activeSegment.from, { x: nodes[1].x, y: nodes[1].y });
  assert.equal(leg1.completedNodes.length, 2);

  // Segment 2 -> 3 (progress = 0.85, past checkpoint 2)
  const leg2 = getRouteTrace(nodes, 0.85);
  assert.equal(leg2.lastCheckpointIndex, 2);
  assert.deepEqual(leg2.activeSegment.from, { x: nodes[2].x, y: nodes[2].y });
  assert.equal(leg2.completedNodes.length, 3);
});

test('sanitizeExpeditionBoardState replaces stale removed mission IDs', () => {
  const stale = {
    missionIds: ['free-perimeter', 'req-base-squad', 'req-xb2'],
    expiresAt: 9999999999999,
    activeExpedition: null,
    completedCount: 4,
  };
  const sanitized = sanitizeExpeditionBoardState(stale, 1_000_000);
  assert.equal(sanitized.missionIds.length, 3);
  assert.ok(!sanitized.missionIds.includes('req-base-squad'));
  assert.equal(sanitized.completedCount, 4);
});

test('calculateExpeditionReward and telemetry scale cleanly with squad and progress', () => {
  const c1 = createCardInstance('xb-pyra', 'holo', () => 0.1);
  const c2 = createCardInstance('xc3-mio', 'starlight', () => 0.2);
  const c3 = createCardInstance('aa-phoenix', 'matte', () => 0.3);
  const c4 = createCardInstance('ddlc-monika', 'spot-uv', () => 0.4);

  const r3 = calculateExpeditionReward('free-perimeter', [c1, c2, c3]);
  const r4 = calculateExpeditionReward('free-perimeter', [c1, c2, c3, c4]);
  assert.ok(r4 > r3);

  const mission = EXPEDITION_MISSION_MAP['free-perimeter'];
  const logsStart = getExpeditionTelemetryEvents(mission, [c1, c2, c3], 0);
  const logsMid = getExpeditionTelemetryEvents(mission, [c1, c2, c3], 0.5);
  const logsEnd = getExpeditionTelemetryEvents(mission, [c1, c2, c3], 1);

  assert.equal(logsStart.length, 1);
  assert.equal(logsMid.length, 3);
  assert.equal(logsEnd.length, 5);
});

test('validateSquadForMission validates Honkai: Star Rail missions req-hsr and req-hsr-amphoreus', () => {
  const xb2 = createCardInstance('xb-pyra', 'holo', () => 0.1);
  const aa1 = createCardInstance('aa-phoenix', 'linen', () => 0.2);
  const ddlc1 = createCardInstance('ddlc-monika', 'linen', () => 0.3);
  const firefly = createCardInstance('hsr-firefly', 'thermochromic', () => 0.4);
  const phainon = createCardInstance('hsr-phainon', 'starlight', () => 0.5);

  assert.equal(validateSquadForMission('req-hsr', [xb2, aa1, ddlc1]).valid, false);
  assert.equal(validateSquadForMission('req-hsr', [xb2, aa1, firefly]).valid, true);

  assert.equal(validateSquadForMission('req-hsr-amphoreus', [xb2, aa1, firefly]).valid, false);
  assert.equal(validateSquadForMission('req-hsr-amphoreus', [xb2, aa1, phainon]).valid, true);
});

test('validateSquadForMission validates Umamusume missions req-uma and req-uma-triple', () => {
  const xb2 = createCardInstance('xb-pyra', 'holo', () => 0.1);
  const aa1 = createCardInstance('aa-phoenix', 'linen', () => 0.2);
  const ddlc1 = createCardInstance('ddlc-monika', 'linen', () => 0.3);
  const spe = createCardInstance('uma-special-week', 'holo', () => 0.4);
  const kita = createCardInstance('uma-kitasan-black', 'starlight', () => 0.5);

  assert.equal(validateSquadForMission('req-uma', [xb2, aa1, ddlc1]).valid, false);
  assert.equal(validateSquadForMission('req-uma', [xb2, aa1, spe]).valid, true);

  assert.equal(validateSquadForMission('req-uma-triple', [xb2, aa1, spe]).valid, false);
  assert.equal(validateSquadForMission('req-uma-triple', [xb2, aa1, kita]).valid, true);
});

test('autoSelectBestSquad picks the highest-reward valid squad matching mission constraints', () => {
  const xb2Low = createCardInstance('xb-pyra', 'matte', () => 0.1);
  const xb2Opt = createCardInstance('xb-nia', CARD_MAP['xb-nia'].defaultFinishId, () => 0.15);
  const xb3Star = createCardInstance('xc3-mio', 'starlight', () => 0.2);
  const hsrEtched = createCardInstance('hsr-firefly', 'etched', () => 0.25);
  const aaLinen = createCardInstance('aa-phoenix', 'linen', () => 0.3);
  const ddlcLinen = createCardInstance('ddlc-monika', 'linen', () => 0.35);
  const umaGhost = createCardInstance('uma-kitasan-black', 'ghost-rare', () => 0.4);
  const baseHigh = createCardInstance('gen-monolito', 'lenticular', () => 0.5);
  const pool = [xb2Low, xb2Opt, xb3Star, hsrEtched, aaLinen, ddlcLinen, umaGhost, baseHigh];

  // Free mission skips Archivo Base and takes top 4 highest finish order
  const freeSquad = autoSelectBestSquad('free-perimeter', pool);
  assert.ok(freeSquad);
  assert.equal(freeSquad.length, 4);
  assert.equal(validateSquadForMission('free-perimeter', freeSquad).valid, true);
  assert.ok(!freeSquad.some((c) => c.cardId === 'gen-monolito'));

  // Restricted mission: req-unique-finishes
  const uniqueSquad = autoSelectBestSquad('req-unique-finishes', pool);
  assert.ok(uniqueSquad);
  assert.equal(validateSquadForMission('req-unique-finishes', uniqueSquad).valid, true);

  // Restricted mission: req-xb-alliance
  const allianceSquad = autoSelectBestSquad('req-xb-alliance', pool);
  assert.ok(allianceSquad);
  assert.equal(validateSquadForMission('req-xb-alliance', allianceSquad).valid, true);

  // Restricted mission: req-uma-triple
  const umaSquad = autoSelectBestSquad('req-uma-triple', pool);
  assert.ok(umaSquad);
  assert.equal(validateSquadForMission('req-uma-triple', umaSquad).valid, true);

  // Impossible mission (only 2 linen cards available, needs >= 3)
  assert.equal(autoSelectBestSquad('req-all-linen', pool), null);
});

test('secret Eishin Flash expedition unlocks silently at 10 completed expeditions, hides once owned, and validates squad cleanly', () => {
  assert.equal(
    EXPEDITION_MISSION_POOL.some((m) => m.id === SECRET_EISHIN_EXPEDITION_ID),
    false
  );
  const secretDef = EXPEDITION_MISSION_MAP[SECRET_EISHIN_EXPEDITION_ID];
  assert.ok(secretDef);
  assert.equal(secretDef.isSecretExclusive, true);
  assert.equal(secretDef.rewardCardId, 'prod-uma-eishin-flash');
  assert.equal(secretDef.unlockMinCompleted, SECRET_EISHIN_MIN_COMPLETED);

  // Never appears before 10 completed expeditions even when rng always returns 0
  const boardBefore = generateMissionBoard([], 1_000_000, () => 0, {
    completedCount: SECRET_EISHIN_MIN_COMPLETED - 1,
    ownedCardIds: new Set(),
  });
  assert.equal(boardBefore.missionIds.includes(SECRET_EISHIN_EXPEDITION_ID), false);

  // Can appear silently in slot 2 once completedCount >= 10 and unowned
  const boardUnlocked = generateMissionBoard([], 1_000_000, () => 0, {
    completedCount: SECRET_EISHIN_MIN_COMPLETED,
    ownedCardIds: new Set(),
  });
  assert.equal(boardUnlocked.missionIds[2], SECRET_EISHIN_EXPEDITION_ID);
  assert.equal(new Set(boardUnlocked.missionIds).size, 3);

  // Hidden once the player already owns prod-uma-eishin-flash
  const boardOwned = generateMissionBoard([], 1_000_000, () => 0, {
    completedCount: SECRET_EISHIN_MIN_COMPLETED + 5,
    ownedCardIds: new Set(['prod-uma-eishin-flash']),
  });
  assert.equal(boardOwned.missionIds.includes(SECRET_EISHIN_EXPEDITION_ID), false);

  // Sanitization keeps an active board containing the secret expedition
  const sanitized = sanitizeExpeditionBoardState(
    {
      missionIds: boardUnlocked.missionIds,
      expiresAt: boardUnlocked.expiresAt,
      activeExpedition: null,
      completedCount: SECRET_EISHIN_MIN_COMPLETED,
    },
    1_000_000
  );
  assert.equal(sanitized.missionIds.includes(SECRET_EISHIN_EXPEDITION_ID), true);

  // Squad validation: requires 4 cards, >= 1 Umamusume, >= 2 cards order >= 6
  const uma = createCardInstance('uma-special-week', 'holo', () => 0.1);
  const rare1 = createCardInstance('xb-pyra', 'holo', () => 0.2);
  const low1 = createCardInstance('aa-phoenix', 'matte', () => 0.3);
  const low2 = createCardInstance('ddlc-monika', 'matte', () => 0.4);
  const low3 = createCardInstance('xb-nia', 'matte', () => 0.5);

  assert.equal(validateSquadForMission(SECRET_EISHIN_EXPEDITION_ID, [uma, rare1, low1]).valid, false);
  assert.equal(validateSquadForMission(SECRET_EISHIN_EXPEDITION_ID, [rare1, low1, low2, low3]).valid, false);
  assert.equal(validateSquadForMission(SECRET_EISHIN_EXPEDITION_ID, [uma, low1, low2, low3]).valid, false);
  assert.equal(validateSquadForMission(SECRET_EISHIN_EXPEDITION_ID, [uma, rare1, low1, low2]).valid, true);

  const autoSquad = autoSelectBestSquad(SECRET_EISHIN_EXPEDITION_ID, [uma, rare1, low1, low2, low3]);
  assert.ok(autoSquad);
  assert.equal(autoSquad.length, 4);
  assert.equal(validateSquadForMission(SECRET_EISHIN_EXPEDITION_ID, autoSquad).valid, true);
});

test('getExpeditionMilestoneProgress tracks expeditions up to threshold, clamps current, and hides once owned', () => {
  const m0 = getExpeditionMilestoneProgress(0);
  assert.equal(m0.current, 0);
  assert.equal(m0.target, SECRET_EISHIN_MIN_COMPLETED);
  assert.equal(m0.unlocked, false);
  assert.equal(m0.showCounter, true);

  const m5 = getExpeditionMilestoneProgress(5);
  assert.equal(m5.current, 5);
  assert.equal(m5.unlocked, false);
  assert.equal(m5.showCounter, true);

  const m9 = getExpeditionMilestoneProgress(9);
  assert.equal(m9.current, 9);
  assert.equal(m9.unlocked, false);
  assert.equal(m9.showCounter, true);

  const m10 = getExpeditionMilestoneProgress(10);
  assert.equal(m10.current, 10);
  assert.equal(m10.unlocked, true);
  assert.equal(m10.showCounter, true);

  const m15 = getExpeditionMilestoneProgress(15);
  assert.equal(m15.current, 10);
  assert.equal(m15.target, 10);
  assert.equal(m15.unlocked, true);
  assert.equal(m15.showCounter, true);

  const mOwned = getExpeditionMilestoneProgress(12, new Set(['prod-uma-eishin-flash']));
  assert.equal(mOwned.unlocked, true);
  assert.equal(mOwned.showCounter, false);
});

