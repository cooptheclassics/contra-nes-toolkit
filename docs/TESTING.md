# TESTING

## Commands

Run the synthetic test suite with Node.js 24.10 or later:

```
node --test
```

This executes all test files in the tests/ directory. The session adapter tests cover join, leave, reconnect, capacity limits, weapon assignment, life tracking, death and game-over detection, revive mechanics, stage progression, ready state, and multi-player stress scenarios. All tests use invented data and do not require a game ROM, emulator, or network connection.

To validate the kit structure and manifest:

```
node tools/check-kit.mjs
```

To produce a review report for submission:

```
node tools/check-kit.mjs --review
```

## Multiplayer results

Synthetic tests verify session coordination for 2, 3, and 4 players. All tests pass with Node.js 24.10+. Real-player multiplayer testing has not been performed for this kit version. The session adapter is designed to integrate with a NES emulator or recontracted PC port that supports multiplayer input routing. Integration testing with actual game sessions is required before publication and is marked as unverified in this version.

Disconnect behavior: when a player leaves, their life and weapon state is cleared. When a player reconnects with the same identifier while still in the session, they recover their lives and weapon. Reconnecting after a leave starts as a new player with default state.

Host migration: when the host leaves, the first remaining player in the internal map order becomes the new host. This is verified by synthetic tests.

## Known limits

- The session adapter is a coordination layer only. It does not include the emulator, game engine, network transport, or input routing. Those must be provided separately.
- Weapon types are modeled as simple string identifiers. Production integration must map these to actual in-game weapon states.
- Life tracking is per-player. The original game shares a continue counter; this kit uses independent lives per player.
- The kit does not include game assets, ROM data, or decompiled code. Players must provide their own legally obtained copy of Contra.
- Maximum party size is 4 in this kit, matching the target for this release.