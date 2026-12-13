# Contra Co-op Kit

## Overview

A cooperative multiplayer kit for Contra (Nintendo Entertainment System, USA v1.0) that enables 2 to 4 players to run side-scrolling commando missions together. The kit provides an original session adapter for coordinating player membership, weapon assignment, shared life tracking, respawn mechanics, and stage progression on top of a compatible NES emulator or recontracted PC port.

## Requirements

- Contra USA v1.0 ROM (player-owned, not included)
- A NES emulator or recontracted PC port with multiplayer support (such as Mesen, Nestopia, or a N64 Recomp-style static recompilation)
- Node.js 24.10 or later for running tests and kit checks
- A Windows, Linux, or macOS machine capable of running the emulator or port
- A local network or VPN for multiplayer sessions, or port forwarding for internet play

## Setup

1. Clone this repository and navigate into the kit directory.
2. Install Node.js 24.10 or later if not already present.
3. Run `node --test` to verify the session adapter tests pass.
4. Run `node tools/check-kit.mjs` to validate the kit structure.
5. Install your chosen NES emulator or PC port separately following its own documentation. This kit provides the session coordination layer, not the game engine itself.
6. Place your own Contra USA v1.0 ROM in the emulator game folder as instructed by that project.

## Play

1. One player starts a host session. The session adapter assigns them as host.
2. Other players join using the host address and session credentials.
3. Up to 4 players can be in a party at once. Each player controls a commando moving through side-scrolling stages.
4. Players can independently choose their weapon from the available types: default, spread, laser, burner, homing, and speed.
5. Each player starts with 3 lives. When a player dies, their life count decreases. When all players are out of lives, the session ends.
6. A living player can revive a downed teammate, restoring one life up to the maximum of 3.
7. When all players are ready, the host can advance the party to the next stage.
8. If the host disconnects, the first remaining player is automatically promoted to host.
9. Players who disconnect and reconnect retain their lives and weapon choice.

## Troubleshooting

- If a player cannot join, verify the session is active and the party has not reached its capacity of 4.
- If weapon assignment fails, confirm the weapon name is one of: default, spread, laser, burner, homing, speed.
- If revive does not work, verify the target player has at least one remaining life or has been revived by another player.
- If tests fail, confirm you are running Node.js 24.10 or later with `node --version`.
- For emulator-specific issues, consult your emulator's documentation and community.