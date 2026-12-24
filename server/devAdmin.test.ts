import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import express from 'express';
import { ALL_COLLECTIBLE_CARDS } from '../src/data/catalog';
import { createDevAdminRouter } from './devAdmin';
import { attachSocialWebSocketServer } from './socialHub';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

async function startTestApp(router: express.Router): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> {
  const app = express();
  app.use('/api/dev', router);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  return {
    baseUrl: `http://127.0.0.1:${address.port}/api/dev`,
    close: () => new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

function makeMockSocialAdmin() {
  const accounts = [
    {
      playerId: 'FL-AAAA-BBBB',
      username: 'Alpha',
      lastSeenAt: 1000,
      online: false,
      friendCount: 1,
      approxBytes: 240,
    },
    {
      playerId: 'FL-CCCC-DDDD',
      username: 'Beta',
      lastSeenAt: 2000,
      online: true,
      friendCount: 1,
      approxBytes: 300,
    },
  ];
  return {
    listAccounts: () => [...accounts],
    getStoreStats: () => ({
      accountCount: accounts.length,
      onlineCount: accounts.filter((a) => a.online).length,
      storeBytes: 540,
      maxProfiles: 2000,
    }),
    deleteAccount: (rawPlayerId: string) => {
      const idx = accounts.findIndex((a) => a.playerId === rawPlayerId);
      if (idx === -1) {
        return { deleted: false, playerId: rawPlayerId, disconnectedSockets: 0, removedFriendLinks: 0 };
      }
      accounts.splice(idx, 1);
      return { deleted: true, playerId: rawPlayerId, disconnectedSockets: 0, removedFriendLinks: 1 };
    },
  };
}

test('devAdmin: first-run setup claims scrypt hash, locks setup, never stores plaintext, and env overrides claimed', async () => {
  const dir = makeTempDir('folio-dev-admin-');
  const secretsPath = path.join(dir, 'secrets.json');
  const socialAdmin = makeMockSocialAdmin();
  const deleteClaimKey = 'delete-claim-passphrase-123';
  const selectorClaimKey = 'selector-claim-passphrase-456';

  const serverA = await startTestApp(
    createDevAdminRouter({
      socialAdmin,
      secretsPath,
      env: {},
    })
  );

  try {
    const status0 = await fetch(`${serverA.baseUrl}/status`).then((r) => r.json());
    assert.equal(status0.delete.source, 'unset');
    assert.equal(status0.selector.source, 'unset');

    // Too-short key rejected
    const shortRes = await fetch(`${serverA.baseUrl}/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'delete', key: 'short' }),
    });
    assert.equal(shortRes.status, 400);

    // Claim delete & selector keys
    const setupDelete = await fetch(`${serverA.baseUrl}/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'delete', key: deleteClaimKey }),
    });
    assert.equal(setupDelete.status, 201);
    const deleteAuth = await setupDelete.json();
    assert.equal(deleteAuth.ok, true);
    assert.match(deleteAuth.token, /^[a-f0-9]{64}$/);

    const setupSelector = await fetch(`${serverA.baseUrl}/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'selector', key: selectorClaimKey }),
    });
    assert.equal(setupSelector.status, 201);

    // Second setup attempt must fail with 409
    const secondSetup = await fetch(`${serverA.baseUrl}/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'delete', key: 'another-secret-key-999' }),
    });
    assert.equal(secondSetup.status, 409);

    // Persisted file must never contain plaintext keys
    const rawFile = fs.readFileSync(secretsPath, 'utf8');
    assert.equal(rawFile.includes(deleteClaimKey), false);
    assert.equal(rawFile.includes(selectorClaimKey), false);
    const parsed = JSON.parse(rawFile);
    assert.match(parsed.delete.salt, /^[a-f0-9]{32}$/);
    assert.match(parsed.delete.hash, /^[a-f0-9]{128}$/);

    // Lock revokes token immediately
    const lockRes = await fetch(`${serverA.baseUrl}/lock`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${deleteAuth.token}` },
    });
    assert.equal(lockRes.status, 200);
    const afterLock = await fetch(`${serverA.baseUrl}/accounts`, {
      headers: { Authorization: `Bearer ${deleteAuth.token}` },
    });
    assert.equal(afterLock.status, 401);
  } finally {
    await serverA.close();
  }

  // Restart with env override — env key MUST win over claimed hash
  const envDeleteKey = 'env-override-master-key-789';
  const serverB = await startTestApp(
    createDevAdminRouter({
      socialAdmin,
      secretsPath,
      env: { FOLIO_DEV_DELETE_KEY: envDeleteKey },
    })
  );

  try {
    const statusB = await fetch(`${serverB.baseUrl}/status`).then((r) => r.json());
    assert.equal(statusB.delete.source, 'env');
    assert.equal(statusB.selector.source, 'claimed');

    // Old claimed key rejected for delete
    const oldRes = await fetch(`${serverB.baseUrl}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'delete', key: deleteClaimKey }),
    });
    assert.equal(oldRes.status, 401);

    // Env key accepted
    const envRes = await fetch(`${serverB.baseUrl}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'delete', key: envDeleteKey }),
    });
    assert.equal(envRes.status, 200);
  } finally {
    await serverB.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('devAdmin: enforces scope separation, input validation, rate limiting, and no wildcard CORS', async () => {
  const dir = makeTempDir('folio-dev-scope-');
  const secretsPath = path.join(dir, 'secrets.json');
  const socialAdmin = makeMockSocialAdmin();
  const sampleCardId = ALL_COLLECTIBLE_CARDS[0].id;

  const server = await startTestApp(
    createDevAdminRouter({
      socialAdmin,
      secretsPath,
      env: {
        FOLIO_DEV_DELETE_KEY: 'delete-env-secret-111',
        FOLIO_DEV_SELECTOR_KEY: 'selector-env-secret-222',
      },
      maxAuthAttempts: 3,
      rateWindowMs: 60_000,
    })
  );

  try {
    // Unlock both scopes
    const delUnlock = await fetch(`${server.baseUrl}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'delete', key: 'delete-env-secret-111' }),
    });
    assert.equal(delUnlock.headers.get('access-control-allow-origin'), null);
    assert.match(delUnlock.headers.get('cache-control') || '', /no-store/i);
    const { token: deleteToken } = await delUnlock.json();

    const selUnlock = await fetch(`${server.baseUrl}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'selector', key: 'selector-env-secret-222' }),
    });
    const { token: selectorToken } = await selUnlock.json();

    // Cross-scope access must fail with 403
    const crossAccounts = await fetch(`${server.baseUrl}/accounts`, {
      headers: { Authorization: `Bearer ${selectorToken}` },
    });
    assert.equal(crossAccounts.status, 403);

    const crossDelete = await fetch(`${server.baseUrl}/accounts/FL-AAAA-BBBB`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${selectorToken}` },
    });
    assert.equal(crossDelete.status, 403);

    const crossGrant = await fetch(`${server.baseUrl}/selector/authorize-grant`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${deleteToken}`,
      },
      body: JSON.stringify({ cardId: sampleCardId, finishId: 'holo', count: 1 }),
    });
    assert.equal(crossGrant.status, 403);

    // Valid authorize-grant clamps count and rejects unknown card/finish
    const badCard = await fetch(`${server.baseUrl}/selector/authorize-grant`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${selectorToken}`,
      },
      body: JSON.stringify({ cardId: 'does-not-exist', finishId: 'holo', count: 1 }),
    });
    assert.equal(badCard.status, 400);

    const badFinish = await fetch(`${server.baseUrl}/selector/authorize-grant`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${selectorToken}`,
      },
      body: JSON.stringify({ cardId: sampleCardId, finishId: 'fake-finish', count: 1 }),
    });
    assert.equal(badFinish.status, 400);

    const goodGrant = await fetch(`${server.baseUrl}/selector/authorize-grant`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${selectorToken}`,
      },
      body: JSON.stringify({ cardId: sampleCardId, finishId: 'thermochromic', count: 99 }),
    });
    assert.equal(goodGrant.status, 200);
    const grantPayload = await goodGrant.json();
    assert.deepEqual(grantPayload.grant, {
      cardId: sampleCardId,
      finishId: 'thermochromic',
      count: 10,
    });

    // Account deletion works with deleteToken
    const listRes = await fetch(`${server.baseUrl}/accounts`, {
      headers: { Authorization: `Bearer ${deleteToken}` },
    }).then((r) => r.json());
    assert.equal(listRes.accounts.length, 2);

    const delRes = await fetch(`${server.baseUrl}/accounts/FL-AAAA-BBBB`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${deleteToken}` },
    }).then((r) => r.json());
    assert.equal(delRes.deleted, true);
    assert.equal(delRes.stats.accountCount, 1);

    // Rate limiting triggers 429 after maxAuthAttempts failed tries
    for (let i = 0; i < 3; i++) {
      const bad = await fetch(`${server.baseUrl}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: 'delete', key: `wrong-attempt-${i}` }),
      });
      assert.equal(bad.status, 401);
    }
    const throttled = await fetch(`${server.baseUrl}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'delete', key: 'wrong-attempt-final' }),
    });
    assert.equal(throttled.status, 429);
  } finally {
    await server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('devAdmin: allows trusted reverse-proxy Origins (APP_URL, x-forwarded-host, NG_ALLOWED_HOSTS), accepts short env keys, and rejects untrusted Origins', async () => {
  const dir = makeTempDir('folio-dev-origin-');
  const secretsPath = path.join(dir, 'secrets.json');
  const socialAdmin = makeMockSocialAdmin();
  const proxyOrigin = 'https://ais-dev-example.europe-west2.run.app';
  const allowedOrigin = 'https://ais-pre-example.europe-west2.run.app';
  const forwardedOrigin = 'https://custom-proxy.example.com';

  const server = await startTestApp(
    createDevAdminRouter({
      socialAdmin,
      secretsPath,
      env: {
        FOLIO_DEV_DELETE_KEY: 'SHORT',
        FOLIO_DEV_SELECTOR_KEY: 'SHORT',
        APP_URL: proxyOrigin,
        NG_ALLOWED_HOSTS: 'ais-pre-example.europe-west2.run.app',
      },
    })
  );

  try {
    // APP_URL Origin works behind localhost proxy Host
    const appUrlRes = await fetch(`${server.baseUrl}/unlock`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: proxyOrigin,
      },
      body: JSON.stringify({ scope: 'delete', key: 'SHORT' }),
    });
    assert.equal(appUrlRes.status, 200);
    const { token } = await appUrlRes.json();

    // NG_ALLOWED_HOSTS Origin works
    const allowedHostRes = await fetch(`${server.baseUrl}/unlock`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: allowedOrigin,
      },
      body: JSON.stringify({ scope: 'selector', key: 'SHORT' }),
    });
    assert.equal(allowedHostRes.status, 200);

    // x-forwarded-host Origin works
    const forwardedRes = await fetch(`${server.baseUrl}/lock`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Origin: forwardedOrigin,
        'X-Forwarded-Host': 'custom-proxy.example.com, internal.local',
      },
    });
    assert.equal(forwardedRes.status, 200);

    // Untrusted external Origin MUST be rejected with 403
    const evilRes = await fetch(`${server.baseUrl}/unlock`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil-attacker.example',
      },
      body: JSON.stringify({ scope: 'delete', key: 'SHORT' }),
    });
    assert.equal(evilRes.status, 403);

    // Case-sensitive secret still rejects wrong case
    const wrongCaseRes = await fetch(`${server.baseUrl}/unlock`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: proxyOrigin,
      },
      body: JSON.stringify({ scope: 'delete', key: 'short' }),
    });
    assert.equal(wrongCaseRes.status, 401);
  } finally {
    await server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('socialHub admin: listAccounts and deleteAccount clean reverse friend links and persist removal', () => {
  const dir = makeTempDir('folio-social-admin-');
  const storePath = path.join(dir, 'social-store.json');
  const hash = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

  const seed = {
    version: 1,
    players: {
      'FL-2222-3333': {
        playerId: 'FL-2222-3333',
        secretHash: hash('secret-alpha-123456'),
        lastSeenAt: 1000,
        profile: {
          playerId: 'FL-2222-3333',
          username: 'Alicia',
          bio: '',
          avatar: { mode: 'initial', color: '#FFE600', zoom: 1, offsetX: 0, offsetY: 0, rotation: 0 },
          featuredStatKeys: ['totalCards', 'uniqueCards', 'packsOpened'],
          showcaseCardIds: [],
          updatedAt: 1000,
          stats: {
            totalCards: 0,
            uniqueCards: 0,
            packsOpened: 0,
            tradesCompleted: 0,
            achievementsUnlocked: 0,
            mythicCount: 0,
            optimalCount: 0,
            coins: 0,
          },
        },
        friends: { 'FL-4444-5555': 1500 },
      },
      'FL-4444-5555': {
        playerId: 'FL-4444-5555',
        secretHash: hash('secret-beta-123456'),
        lastSeenAt: 2000,
        profile: {
          playerId: 'FL-4444-5555',
          username: 'Bruno',
          bio: '',
          avatar: { mode: 'initial', color: '#38BDF8', zoom: 1, offsetX: 0, offsetY: 0, rotation: 0 },
          featuredStatKeys: ['totalCards', 'uniqueCards', 'packsOpened'],
          showcaseCardIds: [],
          updatedAt: 2000,
          stats: {
            totalCards: 0,
            uniqueCards: 0,
            packsOpened: 0,
            tradesCompleted: 0,
            achievementsUnlocked: 0,
            mythicCount: 0,
            optimalCount: 0,
            coins: 0,
          },
        },
        friends: { 'FL-2222-3333': 1600 },
      },
    },
  };
  fs.writeFileSync(storePath, JSON.stringify(seed), 'utf8');

  const hub = attachSocialWebSocketServer(() => {}, storePath);
  try {
    const listed = hub.listAccounts();
    assert.equal(listed.length, 2);
    assert.equal(listed[0].playerId, 'FL-2222-3333');
    assert.equal(listed[1].playerId, 'FL-4444-5555');

    const del = hub.deleteAccount('FL-2222-3333');
    assert.equal(del.deleted, true);
    assert.equal(del.removedFriendLinks, 2);

    const afterList = hub.listAccounts();
    assert.equal(afterList.length, 1);
    assert.equal(afterList[0].playerId, 'FL-4444-5555');
    assert.equal(afterList[0].friendCount, 0);

    const persisted = JSON.parse(fs.readFileSync(storePath, 'utf8'));
    assert.equal(persisted.players['FL-2222-3333'], undefined);
    assert.deepEqual(persisted.players['FL-4444-5555'].friends, {});
  } finally {
    hub.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
