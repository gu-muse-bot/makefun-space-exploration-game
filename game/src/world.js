// The game's rules and state, with no drawing and no browser in it: the survey ship, the
// six bodies of the dead system, fuel, cargo, scanning and landing. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react (sound,
// announcements) without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns.
import { BODIES, FIELD, FUEL, SHIP, STAR } from './config.js';
import { createDiscoveryLog } from './discovery-log.js';
import { createScanner, nearestLandable, updateScan } from './scan.js';
import { createShip, flyShip, landShip, launchShip } from './ship.js';

export const EVENT_DISCOVER = 1;
export const EVENT_LAND = 2;
export const EVENT_HARVEST = 4;
export const EVENT_REFUEL = 8;
export const EVENT_COMPLETE = 16;
export const EVENT_RESCUE = 32;
export const EVENT_LOW_FUEL = 64;

/** Seconds landed before a harvest completes. */
const HARVEST_SECONDS = 1.2;
/** Seconds adrift out of fuel before the rescue tug answers the beacon. */
const RESCUE_SECONDS = 5;

export function createWorld(random) {
  const ship = createShip();
  const scanner = createScanner();
  const log = createDiscoveryLog();
  const bodies = BODIES.map((def) => ({
    ...def,
    // Yields vary a little per survey, from the seed; the map itself never moves.
    yieldIce: def.ice + Math.floor(random() * 11),
    yieldMetal: def.metal + Math.floor(random() * 11),
    scanned: false,
    harvested: false,
    // A few seeded speckles so each body reads as a place, not a flat disc.
    speckles: Array.from({ length: 9 }, () => ({ a: random() * Math.PI * 2, d: random() * 0.62, r: 1.5 + random() * 2.5 })),
  }));
  const state = {
    ship,
    scanner,
    bodies,
    log,
    star: STAR,
    fuel: FUEL.max,
    cargo: { ice: 0, metal: 0, artifacts: 0 },
    charted: 0,
    elapsed: 0,
    complete: false,
    lowFuelWarned: false,
    rescueTimer: 0,
    rescued: 0,
  };

  function reset() {
    ship.x = SHIP.x;
    ship.y = SHIP.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.thrusting = false;
    ship.landedOn = null;
    ship.landedTime = 0;
    scanner.active = false;
    scanner.radius = 0;
    scanner.target = null;
    scanner.readoutTime = 0;
    for (const body of bodies) {
      body.scanned = false;
      body.harvested = false;
    }
    state.fuel = FUEL.max;
    state.cargo.ice = 0;
    state.cargo.metal = 0;
    state.cargo.artifacts = 0;
    state.charted = 0;
    state.elapsed = 0;
    state.complete = false;
    state.lowFuelWarned = false;
    state.rescueTimer = 0;
    state.rescued = 0;
    log.clearLog();
    log.addLog(0, 'Survey launched. Vela system, six worlds, one dead star.');
    log.addLog(0, 'Hold S to scan. Land with E. Brine ice refuels the tanks.');
  }

  /** The survey score: charting matters most, then the hold. */
  function surveyScore() {
    return state.charted * 100 + state.cargo.ice + state.cargo.metal * 2 + state.cargo.artifacts * 500;
  }

  function onDiscovered(body) {
    state.charted += 1;
    const finds = [];
    if (body.yieldIce > 0) finds.push(`${body.yieldIce} ice`);
    if (body.yieldMetal > 0) finds.push(`${body.yieldMetal} metal`);
    if (body.artifact) finds.push('1 ARTIFACT');
    log.addLog(state.elapsed, `Charted ${body.name} — ${body.kind}. ${finds.join(' · ') || 'nothing to take'}.`);
  }

  /**
   * One fixed step. `controls` is { tx, ty, scan, land }. With `harmless` set (the title
   * screen's backdrop) the ship drifts and nothing is charted, spent or logged.
   */
  function step(dt, controls, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (harmless) {
      // Title backdrop: a slow drift across the system, no fuel, no log.
      ship.x += Math.cos(state.elapsed * 0.05) * 8 * dt;
      ship.y += Math.sin(state.elapsed * 0.05) * 8 * dt;
      return events;
    }

    if (ship.landedOn) {
      const body = ship.landedOn;
      ship.landedTime += dt;
      if (body.refuel && state.fuel < FUEL.max) {
        state.fuel = Math.min(FUEL.max, state.fuel + FUEL.refuelPerSecond * dt);
        events |= EVENT_REFUEL;
      }
      if (!body.harvested && ship.landedTime >= HARVEST_SECONDS) {
        body.harvested = true;
        state.cargo.ice += body.yieldIce;
        state.cargo.metal += body.yieldMetal;
        if (body.artifact) state.cargo.artifacts += 1;
        log.addLog(state.elapsed, body.artifact
          ? `Recovered the Relic from ${body.name}. It points deeper out — but there is nothing deeper.`
          : `Harvested ${body.name}: +${body.yieldIce} ice, +${body.yieldMetal} metal.`);
        events |= EVENT_HARVEST;
        if (body.artifact && state.charted >= bodies.length) {
          state.complete = true;
          events |= EVENT_COMPLETE;
        }
      }
      // Any thrust lifts off again.
      if (controls.tx !== 0 || controls.ty !== 0) launchShip(ship);
    } else {
      const burned = flyShip(ship, controls.tx, controls.ty, dt, state.fuel > 0);
      state.fuel = Math.max(0, state.fuel - burned);
      if (state.fuel <= FUEL.lowAt && !state.lowFuelWarned) {
        state.lowFuelWarned = true;
        log.addLog(state.elapsed, 'Fuel low. Brine ice is the only refill in the system.');
        events |= EVENT_LOW_FUEL;
      }
      if (state.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 20) {
        state.rescueTimer += dt;
        if (state.rescueTimer >= RESCUE_SECONDS) {
          state.rescueTimer = 0;
          state.rescued += 1;
          const brine = bodies.find((b) => b.refuel);
          ship.x = brine.x + brine.radius + 60;
          ship.y = brine.y - 40;
          ship.vx = 0;
          ship.vy = 0;
          state.fuel = 50;
          state.cargo.metal = Math.max(0, state.cargo.metal - 10);
          log.addLog(state.elapsed, 'Out of fuel — rescue tug towed the ship to Brine. 50 fuel, 10 metal for the tow.');
          events |= EVENT_RESCUE;
        }
      } else {
        state.rescueTimer = 0;
      }
      if (controls.land) {
        const near = nearestLandable(ship, bodies);
        if (near && near.canLand) {
          landShip(ship, near.body);
          log.addLog(state.elapsed, `Touchdown on ${near.body.name}. Hold still — the harvest takes a moment.`);
          events |= EVENT_LAND;
        }
      }
    }

    updateScan(scanner, ship, bodies, dt, controls.scan, (body) => {
      onDiscovered(body);
      events |= EVENT_DISCOVER;
      if (body.artifact && state.charted >= bodies.length && state.cargo.artifacts > 0) {
        state.complete = true;
        events |= EVENT_COMPLETE;
      }
    });
    return events;
  }

  reset();
  return { state, reset, step, surveyScore };
}
