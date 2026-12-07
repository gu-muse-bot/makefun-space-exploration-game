// The screenshot scenes behind ?shot=cover|scan|refuel|chart. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (a velocity controller: aim at a waypoint, brake as it arrives, scan when in
// range, land when slow), so the frame is what a short game really looks like and the
// same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { SCREEN_COMPLETE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;
/** Hard cap per scene, in seconds of simulated play. */
const SCENE_LIMIT = 150;
/** Cruise speed toward a waypoint; slower when arriving, so the ship can land. */
const CRUISE = 200;
const ARRIVE = 55;

/**
 * Thrust that steers the ship toward (tx, ty): aim for a velocity pointing at the target,
 * capped at `speed`, and thrust along the difference between that and the current velocity.
 * Returns { tx, ty } in -1..1.
 */
function steerTo(state, tx, ty, speed) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 4) return { tx: 0, ty: 0 };
  const wantX = (dx / distance) * Math.min(speed, distance * 1.2);
  const wantY = (dy / distance) * Math.min(speed, distance * 1.2);
  const ax = (wantX - ship.vx) * 2;
  const ay = (wantY - ship.vy) * 2;
  const length = Math.hypot(ax, ay);
  if (length < 25) return { tx: 0, ty: 0 };
  return { tx: ax / length, ty: ay / length };
}

function bodyByKey(state, key) {
  return state.bodies.find((b) => b.key === key);
}

/** Fly to a body, scan it, land on it and harvest it. Returns true when harvested.
 *  With `stayLanded`, the ship stays parked after the harvest instead of lifting off. */
function surveyBody(world, body, seconds, stayLanded) {
  const state = world.state;
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const ship = state.ship;
    let controls;
    if (ship.landedOn) {
      // Wait out the harvest, then lift off — unless this scene wants the ship parked.
      if (stayLanded) {
        controls = { tx: 0, ty: 0, scan: false, land: false };
      } else {
        controls = ship.landedTime > 1.4
          ? { tx: 0, ty: -1, scan: false, land: false }
          : { tx: 0, ty: 0, scan: false, land: false };
      }
    } else {
      const distance = Math.hypot(body.x - ship.x, body.y - ship.y);
      const speed = distance > 140 ? CRUISE : ARRIVE;
      const steer = steerTo(state, body.x, body.y, speed);
      const inScanRange = distance - body.radius < 240;
      const canLand = distance - body.radius <= 30 && Math.hypot(ship.vx, ship.vy) <= 70;
      controls = { tx: steer.tx, ty: steer.ty, scan: inScanRange, land: canLand };
    }
    world.step(SAMPLE, controls, false);
    if (body.harvested && (stayLanded || !state.ship.landedOn)) return true;
  }
  return body.harvested && (stayLanded || !state.ship.landedOn);
}

function stageCover(world) {
  const state = world.state;
  const aurelia = bodyByKey(state, 'aurelia');
  surveyBody(world, aurelia, 120);
  // Photo pose: off the ringed giant's shoulder, scan ring open, log already full.
  const photoX = aurelia.x - 175;
  const photoY = aurelia.y + 95;
  for (let i = 0; i < Math.floor(20 / SAMPLE); i += 1) {
    const ship = state.ship;
    if (ship.landedOn) {
      world.step(SAMPLE, { tx: 0, ty: -1, scan: false, land: false }, false);
      continue;
    }
    const distance = Math.hypot(photoX - ship.x, photoY - ship.y);
    const steer = steerTo(state, photoX, photoY, distance > 60 ? 120 : 40);
    world.step(SAMPLE, { tx: steer.tx, ty: steer.ty, scan: true, land: false }, false);
    if (distance < 30 && state.scanner.radius > 200) break;
  }
  return { screen: SCREEN_PLAY, best: world.surveyScore() };
}

function stageScan(world) {
  const state = world.state;
  const halcyon = bodyByKey(state, 'halcyon');
  for (let i = 0; i < Math.floor(SCENE_LIMIT / SAMPLE); i += 1) {
    const ship = state.ship;
    const distance = Math.hypot(halcyon.x - ship.x, halcyon.y - ship.y);
    const steer = steerTo(state, halcyon.x, halcyon.y, distance > 140 ? CRUISE : 60);
    world.step(SAMPLE, { tx: steer.tx, ty: steer.ty, scan: distance - halcyon.radius < 260, land: false }, false);
    if (halcyon.scanned && state.scanner.radius > 200 && distance - halcyon.radius < 200) break;
  }
  return { screen: SCREEN_PLAY, best: world.surveyScore() };
}

function stageRefuel(world) {
  const state = world.state;
  const brine = bodyByKey(state, 'brine');
  surveyBody(world, brine, 120, true);
  // The shot the plan asks for: tanks nearly dry, refuel running, ship still parked on
  // the ice. Set the fuel low after the harvest (the flight out here burned the tanks),
  // then let a moment of real refuel show.
  state.fuel = 16;
  state.lowFuelWarned = true;
  state.log.addLog(state.elapsed, 'Fuel low. Brine ice is the only refill in the system.');
  for (let i = 0; i < Math.floor(0.25 / SAMPLE); i += 1) {
    world.step(SAMPLE, { tx: 0, ty: 0, scan: false, land: false }, false);
  }
  return { screen: SCREEN_PLAY, best: world.surveyScore() };
}

function stageChart(world) {
  // Title backdrop: the system drifting behind the title panel.
  for (let i = 0; i < Math.floor(8 / SAMPLE); i += 1) {
    world.step(SAMPLE, { tx: 0, ty: 0, scan: false, land: false }, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}

/**
 * Set `world` to the named scene (cover, scan, refuel or chart; any other name is cover)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'scan') return stageScan(world);
  if (name === 'refuel') return stageRefuel(world);
  if (name === 'chart') return stageChart(world);
  return stageCover(world);
}
