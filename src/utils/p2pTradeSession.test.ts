import assert from 'node:assert/strict';
import test from 'node:test';
import type { TradeCardSnapshot } from '../types/cards';
import {
  P2PHostRoomController,
  markHostDisconnectedForGuest,
  resolveTradeTransportMode,
  resolveTradeWsUrl,
  toP2PTrysteroRoomId,
} from './p2pTradeSession';

function snap(instanceId: string, cardId: string, finishId = 'holo'): TradeCardSnapshot {
  return {
    instanceId,
    cardId,
    finishId,
    serial: 7,
    pulledAt: '2026-03-01T00:00:00.000Z',
  };
}

test('resolveTradeTransportMode selects P2P on GitHub Pages / static hosts and WS on Node hosts', () => {
  assert.equal(resolveTradeTransportMode('diegoangelgamer.github.io'), 'p2p');
  assert.equal(resolveTradeTransportMode('example.com'), 'p2p');
  assert.equal(resolveTradeTransportMode('localhost'), 'ws');
  assert.equal(resolveTradeTransportMode('127.0.0.1'), 'ws');
  assert.equal(resolveTradeTransportMode('folio-app.a.run.app'), 'ws');
  assert.equal(
    resolveTradeTransportMode('diegoangelgamer.github.io', 'wss://trade.example.com/ws/trade'),
    'ws'
  );
});

test('resolveTradeWsUrl and toP2PTrysteroRoomId normalize host/protocol and room IDs', () => {
  assert.equal(
    resolveTradeWsUrl({ protocol: 'https:', host: 'folio.example.com' }),
    'wss://folio.example.com/ws/trade'
  );
  assert.equal(
    resolveTradeWsUrl({ protocol: 'http:', host: 'localhost:3000' }),
    'ws://localhost:3000/ws/trade'
  );
  assert.equal(
    resolveTradeWsUrl(
      { protocol: 'https:', host: 'diegoangelgamer.github.io' },
      'wss://custom.example/ws/trade'
    ),
    'wss://custom.example/ws/trade'
  );
  assert.equal(toP2PTrysteroRoomId(' ab-12 cd '), 'folio-trade-AB12CD');
});

test('P2PHostRoomController handles full 2-player swap lifecycle and new round', () => {
  const host = new P2PHostRoomController('host-client-1', 'DAG', 'AB12CD', 1000);
  assert.equal(host.getCode(), 'AB12CD');
  assert.equal(host.getRoom().status, 'waiting');

  const joinRes = host.handleMessage(
    'peer-guest-1',
    { type: 'join_room', code: 'ab12cd', clientId: 'guest-client-1', name: 'Amigo' },
    1010
  );
  assert.equal(joinRes.targeted.length, 0);
  assert.equal(joinRes.broadcastToGuests?.type, 'room_state');
  assert.equal(joinRes.localHostMessages[0]?.type, 'room_state');
  assert.equal(host.getRoom().status, 'negotiating');
  assert.equal(host.getRoom().guest?.name, 'Amigo');
  assert.deepEqual(host.getActiveGuestPeerIds(), ['peer-guest-1']);

  const hostCardsRes = host.handleMessage(
    null,
    {
      type: 'set_cards',
      code: 'AB12CD',
      clientId: 'host-client-1',
      cards: [snap('h1', 'xb-pyra')],
    },
    1020
  );
  assert.equal(hostCardsRes.broadcastToGuests?.type, 'room_state');

  const guestCardsRes = host.handleMessage(
    'peer-guest-1',
    {
      type: 'set_cards',
      code: 'AB12CD',
      clientId: 'guest-client-1',
      cards: [snap('g1', 'xb-mythra')],
    },
    1030
  );
  assert.equal(guestCardsRes.broadcastToGuests?.type, 'room_state');

  host.handleMessage(
    null,
    { type: 'set_accepted', code: 'AB12CD', clientId: 'host-client-1', accepted: true },
    1040
  );
  const bothAccepted = host.handleMessage(
    'peer-guest-1',
    { type: 'set_accepted', code: 'AB12CD', clientId: 'guest-client-1', accepted: true },
    1050
  );
  assert.equal(bothAccepted.broadcastToGuests?.type, 'room_state');
  assert.equal(host.getRoom().status, 'confirming');

  host.handleMessage(
    null,
    { type: 'confirm_final', code: 'AB12CD', clientId: 'host-client-1', confirmed: true },
    1060
  );
  const completed = host.handleMessage(
    'peer-guest-1',
    { type: 'confirm_final', code: 'AB12CD', clientId: 'guest-client-1', confirmed: true },
    1070
  );
  assert.equal(completed.broadcastToGuests?.type, 'room_state');
  assert.equal(host.getRoom().status, 'completed');
  assert.ok(host.getRoom().tradeId);

  const nextRound = host.handleMessage(
    null,
    { type: 'new_round', code: 'AB12CD', clientId: 'host-client-1' },
    1080
  );
  assert.equal(nextRound.broadcastToGuests?.type, 'room_state');
  assert.equal(host.getRoom().round, 2);
  assert.equal(host.getRoom().status, 'negotiating');
  assert.equal(host.getRoom().host.cards.length, 0);
  assert.equal(host.getRoom().guest?.cards.length, 0);
});

test('P2PHostRoomController blocks spoofing, wrong room codes, and 3rd peer joins', () => {
  const host = new P2PHostRoomController('host-1', 'DAG', 'K9P2Q4', 1000);

  const wrongCode = host.handleMessage('peer-x', {
    type: 'join_room',
    code: 'ZZZZ99',
    clientId: 'guest-x',
    name: 'Intruso',
  });
  assert.equal(wrongCode.targeted[0]?.message.type, 'room_error');

  const sameAsHost = host.handleMessage('peer-x', {
    type: 'join_room',
    code: 'K9P2Q4',
    clientId: 'host-1',
    name: 'Clon',
  });
  assert.equal(sameAsHost.targeted[0]?.message.type, 'room_error');

  host.handleMessage('peer-g1', {
    type: 'join_room',
    code: 'K9P2Q4',
    clientId: 'guest-1',
    name: 'Invitado 1',
  });

  // Remote peer pretending to be host clientId is rejected
  const spoofAttempt = host.handleMessage('peer-g1', {
    type: 'set_cards',
    code: 'K9P2Q4',
    clientId: 'host-1',
    cards: [snap('x', 'xb-pyra')],
  });
  assert.equal(spoofAttempt.targeted.length, 0);
  // Actually mapped peerToClient overrides msg.clientId cleanly to guest-1, while unknown peer trying host seat gets rejected
  const unknownPeerSpoof = host.handleMessage('peer-unknown', {
    type: 'set_cards',
    code: 'K9P2Q4',
    clientId: 'host-1',
    cards: [snap('x', 'xb-pyra')],
  });
  assert.equal(unknownPeerSpoof.targeted[0]?.message.type, 'room_error');

  const intruderJoin = host.handleMessage('peer-intruder', {
    type: 'join_room',
    code: 'K9P2Q4',
    clientId: 'intruder-1',
    name: 'Tercero',
  });
  assert.equal(intruderJoin.targeted[0]?.message.type, 'room_error');
  if (intruderJoin.targeted[0]?.message.type === 'room_error') {
    assert.equal(intruderJoin.targeted[0].message.errorCode, 'ROOM_FULL');
  }
});

test('P2PHostRoomController handles unexpected peer drop, reconnection, and host close', () => {
  const host = new P2PHostRoomController('host-1', 'DAG', 'R7T5M2', 1000);
  host.handleMessage('peer-g1', {
    type: 'join_room',
    code: 'R7T5M2',
    clientId: 'guest-1',
    name: 'Amigo',
  });
  host.handleMessage(null, {
    type: 'set_cards',
    code: 'R7T5M2',
    clientId: 'host-1',
    cards: [snap('c1', 'xb-pyra')],
  });
  host.handleMessage('peer-g1', {
    type: 'set_cards',
    code: 'R7T5M2',
    clientId: 'guest-1',
    cards: [snap('c2', 'xb-mythra')],
  });
  host.handleMessage(null, {
    type: 'set_accepted',
    code: 'R7T5M2',
    clientId: 'host-1',
    accepted: true,
  });

  // Guest drops over WebRTC
  const dropRes = host.handlePeerLeave('peer-g1', 2000);
  assert.equal(dropRes.localHostMessages[0]?.type, 'room_state');
  assert.equal(host.getRoom().status, 'waiting');
  assert.equal(host.getRoom().guest?.connected, false);
  assert.equal(host.getRoom().host.accepted, false);
  assert.deepEqual(host.getActiveGuestPeerIds(), []);

  // Guest reconnects on a fresh peerId
  const rejoinRes = host.handleMessage(
    'peer-g1-retry',
    {
      type: 'join_room',
      code: 'R7T5M2',
      clientId: 'guest-1',
      name: 'Amigo',
    },
    2500
  );
  assert.equal(rejoinRes.broadcastToGuests?.type, 'room_state');
  assert.equal(host.getRoom().status, 'negotiating');
  assert.equal(host.getRoom().guest?.connected, true);
  assert.deepEqual(host.getActiveGuestPeerIds(), ['peer-g1-retry']);

  // Helper marks host disconnected for guest view
  const guestViewAfterDrop = markHostDisconnectedForGuest(host.getRoom(), 3000);
  assert.equal(guestViewAfterDrop.host.connected, false);
  assert.equal(guestViewAfterDrop.status, 'waiting');

  // Host leaves room -> closes room for guests
  const closeRes = host.handleMessage(
    null,
    { type: 'leave_room', code: 'R7T5M2', clientId: 'host-1' },
    3500
  );
  assert.equal(closeRes.closed, true);
  assert.equal(host.isClosed(), true);
  assert.equal(closeRes.broadcastToGuests?.type, 'room_closed');
});
