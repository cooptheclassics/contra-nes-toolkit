# RESEARCH

## Revision

Contra, Nintendo Entertainment System, USA release v1.0. The session adapter in this kit is platform-independent and does not depend on a specific emulator or recompilation target. The original game supports 2-player simultaneous co-op via alternating inputs on the controller port. This kit extends that concept to 2-4 players over a network session.

## Method

The session adapter was designed as an original coordination layer for cooperative multiplayer. It manages party membership, weapon assignment, life tracking, respawn mechanics, and stage progression using synthetic data only. No reverse engineering of the game binary was performed for this kit. The design is based on publicly available documentation of the original Contra NES release and its 2-player co-op mode. All test data is invented.

## Observations

The original Contra NES supports 2-player simultaneous co-op where both players share the same screen and enemy waves. Each player has 3 lives independently. When one player dies, the other can continue. When both are out of lives, the game ends. Weapon power-ups are shared pickups that apply to the collecting player. This kit extends the concept to 4 players with network coordination. The session adapter tracks per-player lives, weapon choices, and respawn state. Confidence is high for the session coordination logic because it is fully testable in isolation. Confidence is moderate for integration with a specific emulator or PC port, which requires manual testing with real players.

## Provenance

All code in src/ and tests/ is original work created for this kit. No decompiled game logic, assembly, memory contents, byte sequences, or proprietary assets were used. The matching decompilation of Contra (vermiceli/nes-contra-us) is referenced for architectural context only; no code was copied from it. The kit is licensed under 0BSD. AI assistance was used for scaffolding and test generation, with all output reviewed and verified by the contributor.