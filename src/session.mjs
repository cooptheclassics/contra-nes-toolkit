// Session adapter for Contra co-op kit.
// Manages party membership, life sharing, weapon assignment, and player
// lifecycle for a side-scrolling commando mission session.
//
// This module contains original code for coordinating a cooperative
// multiplayer session. It does not contain or depend on decompiled game
// logic, assets, or proprietary data. Game-specific behavior is
// described by public documentation of the original Contra NES release.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';


// Load controller configuration from launcher
function loadControllerConfig() {
  try {
    const __dirname = dirname(fileURLToPath(import.meta.url));
    const configPath = join(__dirname, '..', 'controller-config.json');
    if (existsSync(configPath)) {
      const content = readFileSync(configPath, 'utf8');
      return JSON.parse(content);
    }
  } catch (error) {
    console.warn('Could not load controller config:', error.message);
  }
  return null;
}



const MAX_PARTY_SIZE = 4;

/**
 * Creates a new cooperative session for Contra.
 * @param {object} options
 * @param {number} [options.capacity=4] - Maximum simultaneous players.
 * @returns {Session} The session controller.
 */
export function createSession(options = {}) {

  // Load controller configuration
  const controllerConfig = loadControllerConfig();
  if (controllerConfig) {
    console.log('Loaded controller configuration:', controllerConfig.name);
  }
  const capacity = options.capacity ?? MAX_PARTY_SIZE;
  const players = new Map();
  const weaponState = new Map();
  const lifeState = new Map();
  let hostId = null;
  let state = "idle";
  let currentStage = 0;

  function notify(event, data) {
    // Event hook for the game adapter layer to consume.
  }

  return {
    get state() { return state; },
    get hostId() { return hostId; },
    get playerCount() { return players.size; },
    get capacity() { return capacity; },
    get currentStage() { return currentStage; },

    /**
     * Start a new session with the given host.
     * @param {string} id - Unique player identifier for the host.
     * @returns {boolean} true if session started successfully.
     */
    start(id) {
      if (state !== "idle") return false;
      if (!id || typeof id !== "string") return false;
      state = "active";
      hostId = id;
      players.set(id, {
        id,
        joined: Date.now(),
        lives: 3,
        weapon: "default",
        respawns: 0,
        ready: false
      });
      weaponState.set(id, "default");
      lifeState.set(id, 3);
      notify("session-start", { hostId: id, capacity });
      return true;
    },

    /**
     * End the current session.
     * @returns {boolean} true if session was active.
     */
    end() {
      if (state !== "active") return false;
      state = "ended";
      players.clear();
      weaponState.clear();
      lifeState.clear();
      hostId = null;
      currentStage = 0;
      notify("session-end", {});
      return true;
    },

    /**
     * A player joins the session.
     * @param {string} id - Unique player identifier.
     * @param {string} [name] - Display name.
     * @returns {object} Result with success flag and current player list.
     */
    join(id, name) {
      if (state !== "active") return { success: false, reason: "no-session" };
      if (!id || typeof id !== "string") return { success: false, reason: "invalid-id" };
      if (players.has(id)) return { success: false, reason: "already-joined" };
      if (players.size >= capacity) return { success: false, reason: "party-full" };
      players.set(id, {
        id,
        name: name || `Commander ${players.size + 1}`,
        joined: Date.now(),
        lives: 3,
        weapon: "default",
        respawns: 0,
        ready: false
      });
      weaponState.set(id, "default");
      lifeState.set(id, 3);
      notify("player-join", { id, name, count: players.size });
      return { success: true, players: this.members() };
    },

    /**
     * A player leaves the session.
     * @param {string} id - Unique player identifier.
     * @returns {object} Result with success flag and updated player list.
     */
    leave(id) {
      if (state !== "active") return { success: false, reason: "no-session" };
      if (!players.has(id)) return { success: false, reason: "not-joined" };
      players.delete(id);
      weaponState.delete(id);
      lifeState.delete(id);
      if (hostId === id) {
        hostId = players.size > 0 ? [...players.keys()][0] : null;
        if (hostId) notify("host-migration", { newHostId: hostId });
      }
      notify("player-leave", { id, count: players.size });
      return { success: true, players: this.members() };
    },

    /**
     * A player reconnects after a disconnect.
     * @param {string} id - Unique player identifier.
     * @param {string} [name] - Display name.
     * @returns {object} Result with success flag and recovered state.
     */
    reconnect(id, name) {
      if (state !== "active") return { success: false, reason: "no-session" };
      if (players.has(id)) {
        const player = players.get(id);
        player.reconnected = true;
        player.reconnectTime = Date.now();
        notify("player-reconnect", { id });
        return { success: true, recovered: true, lives: player.lives, weapon: player.weapon };
      }
      return this.join(id, name);
    },

    /**
     * Assign a weapon to a player.
     * @param {string} playerId - The player.
     * @param {string} weapon - Weapon type (default, spread, laser, burner, homing, speed).
     * @returns {object} Result with success and current weapon.
     */
    assignWeapon(playerId, weapon) {
      if (state !== "active") return { success: false, reason: "no-session" };
      if (!players.has(playerId)) return { success: false, reason: "not-joined" };
      const validWeapons = ["default", "spread", "laser", "burner", "homing", "speed"];
      if (!validWeapons.includes(weapon)) return { success: false, reason: "invalid-weapon" };
      const player = players.get(playerId);
      player.weapon = weapon;
      weaponState.set(playerId, weapon);
      notify("weapon-assigned", { playerId, weapon });
      return { success: true, weapon };
    },

    /**
     * Record a player death. Decrements lives.
     * @param {string} playerId - The player who died.
     * @returns {object} Result with remaining lives and game-over flag.
     */
    recordDeath(playerId) {
      if (state !== "active") return { success: false, reason: "no-session" };
      if (!players.has(playerId)) return { success: false, reason: "not-joined" };
      const player = players.get(playerId);
      if (player.lives <= 0) return { success: false, reason: "already-game-over" };
      player.lives--;
      player.respawns++;
      lifeState.set(playerId, player.lives);
      const gameOver = [...players.values()].every(p => p.lives <= 0);
      notify("player-death", { playerId, lives: player.lives, gameOver });
      return { success: true, lives: player.lives, gameOver };
    },

    /**
     * Revive a downed player (shared-life co-op mechanic).
     * @param {string} playerId - The player to revive.
     * @returns {object} Result with success and new life count.
     */
    revive(playerId) {
      if (state !== "active") return { success: false, reason: "no-session" };
      if (!players.has(playerId)) return { success: false, reason: "not-joined" };
      const player = players.get(playerId);
      player.lives = Math.min(player.lives + 1, 3);
      lifeState.set(playerId, player.lives);
      notify("player-revive", { playerId, lives: player.lives });
      return { success: true, lives: player.lives };
    },

    /**
     * Advance to the next stage.
     * @returns {object} Result with new stage number.
     */
    advanceStage() {
      if (state !== "active") return { success: false, reason: "no-session" };
      currentStage++;
      this.resetReady();
      notify("stage-advance", { stage: currentStage });
      return { success: true, stage: currentStage };
    },

    /**
     * Mark a player as ready for the next stage.
     * @param {string} id - Player identifier.
     * @returns {boolean} true if all players are now ready.
     */
    setReady(id) {
      if (!players.has(id)) return false;
      players.get(id).ready = true;
      return [...players.values()].every(p => p.ready);
    },

    /**
     * Reset ready state for all players.
     */
    resetReady() {
      for (const player of players.values()) {
        player.ready = false;
      }
    },

    /**
     * Get weapon state across all players.
     * @returns {object} Map of playerId to weapon type.
     */
    getWeaponState() {
      const result = {};
      for (const [id, weapon] of weaponState) {
        result[id] = weapon;
      }
      return result;
    },

    /**
     * Get life state across all players.
     * @returns {object} Map of playerId to remaining lives.
     */
    getLifeState() {
      const result = {};
      for (const [id, lives] of lifeState) {
        result[id] = lives;
      }
      return result;
    },

    /**
     * List all current members.
     * @returns {Array} Array of player summary objects.
     */
    members() {
      return [...players.values()].map(p => ({
        id: p.id,
        name: p.name,
        lives: p.lives,
        weapon: p.weapon,
        ready: p.ready,
        isHost: p.id === hostId
      }));
    },
    getControllerAssignment(playerId) {
      if (!controllerConfig) return null;
      const playerIndex = [...players.keys()].indexOf(playerId);
      if (playerIndex === -1) return null;
      
      const assignment = controllerConfig.players?.[playerIndex];
      if (!assignment) return null;
      
      return {
        player: assignment.player,
        controllerId: assignment.controller_id,
        controllerName: assignment.controller_name,
        keyboardMapping: assignment.keyboard_mapping
      };
    },

    getAllControllerAssignments() {
      if (!controllerConfig) return [];
      return controllerConfig.players?.map(assignment => ({
        player: assignment.player,
        controllerId: assignment.controller_id,
        controllerName: assignment.controller_name,
        keyboardMapping: assignment.keyboard_mapping
      })) || [];
    }

  };
}