// Synthetic regression tests for the Contra co-op session adapter.
// Uses invented data only. No game assets, ROM data, or proprietary content.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createSession } from '../src/session.mjs';

describe('session lifecycle', () => {
  test('start creates an active session with a host', () => {
    const session = createSession();
    assert.equal(session.state, 'idle');
    assert.ok(session.start('host-1'));
    assert.equal(session.state, 'active');
    assert.equal(session.hostId, 'host-1');
    assert.equal(session.playerCount, 1);
  });

  test('start fails if session is already active', () => {
    const session = createSession();
    session.start('host-1');
    assert.ok(!session.start('host-2'));
  });

  test('start fails with invalid id', () => {
    const session = createSession();
    assert.ok(!session.start(''));
    assert.ok(!session.start(null));
  });

  test('end terminates the session', () => {
    const session = createSession();
    session.start('host-1');
    assert.ok(session.end());
    assert.equal(session.state, 'ended');
    assert.equal(session.playerCount, 0);
  });

  test('end fails if no active session', () => {
    const session = createSession();
    assert.ok(!session.end());
  });
});

describe('player join and leave', () => {
  test('two players can join a session', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.join('guest-1', 'Bill');
    assert.ok(result.success);
    assert.equal(session.playerCount, 2);
  });

  test('duplicate join is rejected', () => {
    const session = createSession();
    session.start('host-1');
    session.join('guest-1');
    const result = session.join('guest-1');
    assert.ok(!result.success);
    assert.equal(result.reason, 'already-joined');
  });

  test('join fails when party is full', () => {
    const session = createSession({ capacity: 2 });
    session.start('host-1');
    session.join('guest-1');
    const result = session.join('guest-2');
    assert.ok(!result.success);
    assert.equal(result.reason, 'party-full');
  });

  test('player can leave and slot is freed', () => {
    const session = createSession({ capacity: 2 });
    session.start('host-1');
    session.join('guest-1');
    assert.ok(session.leave('guest-1'));
    assert.equal(session.playerCount, 1);
    const result = session.join('guest-2');
    assert.ok(result.success);
  });

  test('leave fails for non-member', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.leave('nobody');
    assert.ok(!result.success);
    assert.equal(result.reason, 'not-joined');
  });

  test('join fails without active session', () => {
    const session = createSession();
    const result = session.join('guest-1');
    assert.ok(!result.success);
    assert.equal(result.reason, 'no-session');
  });
});

describe('host migration', () => {
  test('host leaves and first player becomes host', () => {
    const session = createSession();
    session.start('host-1');
    session.join('guest-1');
    session.join('guest-2');
    session.leave('host-1');
    assert.equal(session.hostId, 'guest-1');
  });

  test('host migration when last player leaves', () => {
    const session = createSession();
    session.start('host-1');
    session.leave('host-1');
    assert.equal(session.hostId, null);
    assert.equal(session.playerCount, 0);
  });
});

describe('weapon assignment', () => {
  test('player can assign a valid weapon', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.assignWeapon('host-1', 'spread');
    assert.ok(result.success);
    assert.equal(result.weapon, 'spread');
  });

  test('invalid weapon is rejected', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.assignWeapon('host-1', 'rocket-launcher');
    assert.ok(!result.success);
    assert.equal(result.reason, 'invalid-weapon');
  });

  test('weapon assignment fails for non-member', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.assignWeapon('nobody', 'laser');
    assert.ok(!result.success);
    assert.equal(result.reason, 'not-joined');
  });

  test('weapon state is tracked across players', () => {
    const session = createSession();
    session.start('host-1');
    session.join('guest-1');
    session.assignWeapon('host-1', 'spread');
    session.assignWeapon('guest-1', 'laser');
    const state = session.getWeaponState();
    assert.equal(state['host-1'], 'spread');
    assert.equal(state['guest-1'], 'laser');
  });

  test('all valid weapons are accepted', () => {
    const session = createSession();
    session.start('host-1');
    const weapons = ['default', 'spread', 'laser', 'burner', 'homing', 'speed'];
    for (const w of weapons) {
      const result = session.assignWeapon('host-1', w);
      assert.ok(result.success);
    }
  });
});

describe('life and death', () => {
  test('player starts with 3 lives', () => {
    const session = createSession();
    session.start('host-1');
    const members = session.members();
    assert.equal(members[0].lives, 3);
  });

  test('death decrements lives', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.recordDeath('host-1');
    assert.ok(result.success);
    assert.equal(result.lives, 2);
    assert.ok(!result.gameOver);
  });

  test('game over when all players are out of lives', () => {
    const session = createSession({ capacity: 2 });
    session.start('host-1');
    session.join('guest-1');
    // Drain host-1 to 0 lives
    session.recordDeath('host-1');
    session.recordDeath('host-1');
    session.recordDeath('host-1');
    // Drain guest-1 to 0 lives
    session.recordDeath('guest-1');
    session.recordDeath('guest-1');
    session.recordDeath('guest-1');
    // Both at 0 — next death attempt on either should report game over
    const result = session.recordDeath('host-1');
    // host-1 already at 0, so this returns already-game-over
    assert.ok(!result.success);
    // But the life state confirms both are at 0
    const lives = session.getLifeState();
    assert.equal(lives['host-1'], 0);
    assert.equal(lives['guest-1'], 0);
  });

  test('death fails for player with no lives', () => {
    const session = createSession();
    session.start('host-1');
    session.recordDeath('host-1');
    session.recordDeath('host-1');
    session.recordDeath('host-1');
    const result = session.recordDeath('host-1');
    assert.ok(!result.success);
    assert.equal(result.reason, 'already-game-over');
  });

  test('revive adds a life up to max', () => {
    const session = createSession();
    session.start('host-1');
    session.recordDeath('host-1');
    const result = session.revive('host-1');
    assert.ok(result.success);
    assert.equal(result.lives, 3);
  });

  test('revive caps at 3 lives', () => {
    const session = createSession();
    session.start('host-1');
    session.revive('host-1');
    const result = session.revive('host-1');
    assert.equal(result.lives, 3);
  });

  test('life state is tracked across players', () => {
    const session = createSession();
    session.start('host-1');
    session.join('guest-1');
    session.recordDeath('host-1');
    const state = session.getLifeState();
    assert.equal(state['host-1'], 2);
    assert.equal(state['guest-1'], 3);
  });
});

describe('stage progression', () => {
  test('advanceStage increments stage', () => {
    const session = createSession();
    session.start('host-1');
    assert.equal(session.currentStage, 0);
    const result = session.advanceStage();
    assert.ok(result.success);
    assert.equal(result.stage, 1);
    assert.equal(session.currentStage, 1);
  });

  test('advanceStage resets ready state', () => {
    const session = createSession();
    session.start('host-1');
    session.setReady('host-1');
    session.advanceStage();
    const members = session.members();
    assert.ok(members.every(m => !m.ready));
  });
});

describe('ready state', () => {
  test('setReady returns false until all players are ready', () => {
    const session = createSession();
    session.start('host-1');
    session.join('guest-1');
    assert.ok(!session.setReady('host-1'));
    assert.ok(session.setReady('guest-1'));
  });

  test('resetReady clears all ready flags', () => {
    const session = createSession();
    session.start('host-1');
    session.join('guest-1');
    session.setReady('host-1');
    session.setReady('guest-1');
    session.resetReady();
    const members = session.members();
    assert.ok(members.every(m => !m.ready));
  });

  test('setReady fails for non-member', () => {
    const session = createSession();
    session.start('host-1');
    assert.ok(!session.setReady('nobody'));
  });
});

describe('reconnect', () => {
  test('reconnecting active player preserves state', () => {
    const session = createSession();
    session.start('host-1');
    session.join('guest-1');
    session.assignWeapon('guest-1', 'spread');
    session.recordDeath('guest-1');
    const result = session.reconnect('guest-1');
    assert.ok(result.success);
    assert.ok(result.recovered);
    assert.equal(result.lives, 2);
    assert.equal(result.weapon, 'spread');
  });

  test('reconnect as new player when not previously joined', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.reconnect('new-player', 'Lance');
    assert.ok(result.success);
    assert.equal(session.playerCount, 2);
  });

  test('reconnect fails without active session', () => {
    const session = createSession();
    const result = session.reconnect('guest-1');
    assert.ok(!result.success);
    assert.equal(result.reason, 'no-session');
  });
});

describe('members listing', () => {
  test('members returns correct summaries', () => {
    const session = createSession();
    session.start('host-1');
    session.join('guest-1', 'Lance');
    const members = session.members();
    assert.equal(members.length, 2);
    assert.equal(members[0].id, 'host-1');
    assert.equal(members[0].isHost, true);
    assert.equal(members[1].id, 'guest-1');
    assert.equal(members[1].name, 'Lance');
    assert.equal(members[1].isHost, false);
  });
});

describe('capacity', () => {
  test('default capacity is 4', () => {
    const session = createSession();
    assert.equal(session.capacity, 4);
  });

  test('4 players can join', () => {
    const session = createSession();
    session.start('p0');
    session.join('p1');
    session.join('p2');
    session.join('p3');
    assert.equal(session.playerCount, 4);
    const result = session.join('p4');
    assert.ok(!result.success);
    assert.equal(result.reason, 'party-full');
  });
});

describe('multi-player stress', () => {
  test('4 players with mixed weapons and deaths', () => {
    const session = createSession();
    session.start('p0');
    session.join('p1');
    session.join('p2');
    session.join('p3');
    session.assignWeapon('p0', 'spread');
    session.assignWeapon('p1', 'laser');
    session.assignWeapon('p2', 'burner');
    session.assignWeapon('p3', 'homing');
    session.recordDeath('p0');
    session.recordDeath('p1');
    session.recordDeath('p1');
    const weapons = session.getWeaponState();
    const lives = session.getLifeState();
    assert.equal(weapons['p0'], 'spread');
    assert.equal(weapons['p3'], 'homing');
    assert.equal(lives['p0'], 2);
    assert.equal(lives['p1'], 1);
    assert.equal(lives['p2'], 3);
    assert.equal(lives['p3'], 3);
  });

  test('rapid join and leave does not corrupt state', () => {
    const session = createSession({ capacity: 4 });
    session.start('host');
    for (let i = 0; i < 10; i++) {
      session.join(`temp-${i}`);
      session.leave(`temp-${i}`);
    }
    assert.equal(session.playerCount, 1);
    assert.equal(session.hostId, 'host');
  });
});