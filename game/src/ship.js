// The survey ship: thrust-and-drift physics only, no drawing and no input. Thrust adds
// acceleration in the pushed direction; there is no brake, only drag, so every burn is a
// commitment and the ship slides past where the pilot aimed — that drift is the game.
import { FIELD, SHIP } from './config.js';

export function createShip() {
  return {
    x: SHIP.x,
    y: SHIP.y,
    vx: 0,
    vy: 0,
    /** Where the nose points: the last thrust direction, eased toward the velocity. */
    angle: -Math.PI / 2,
    thrusting: false,
    /** The body the ship is sitting on, or null while flying. */
    landedOn: null,
    /** Seconds spent landed; the harvest completes over this time. */
    landedTime: 0,
  };
}

/**
 * One fixed step of flight. `tx`/`ty` are the thrust direction (-1..1 each); `canThrust`
 * is false when the tanks are empty. Returns the fuel burned this step.
 */
export function flyShip(ship, tx, ty, dt, canThrust) {
  const pushing = (tx !== 0 || ty !== 0) && canThrust;
  ship.thrusting = pushing;
  if (pushing) {
    const length = Math.hypot(tx, ty) || 1;
    const ax = (tx / length) * SHIP.accel;
    const ay = (ty / length) * SHIP.accel;
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    ship.angle = Math.atan2(ay, ax);
  }
  // Drag: gentle below the cap, firm above it, so the top speed is a soft ceiling.
  const speed = Math.hypot(ship.vx, ship.vy);
  const drag = speed > SHIP.maxSpeed ? 1.6 : 0.12;
  const factor = Math.max(0, 1 - drag * dt);
  ship.vx *= factor;
  ship.vy *= factor;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The map has edges: bounce softly off them instead of leaving the system.
  if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }
  return pushing ? SHIP.burnPerSecond * dt : 0;
}

/** Distance from the ship's nose to a body's surface, and whether a landing is possible. */
export function landingReadiness(ship, body) {
  const dx = body.x - ship.x;
  const dy = body.y - ship.y;
  const gap = Math.hypot(dx, dy) - body.radius;
  const speed = Math.hypot(ship.vx, ship.vy);
  return { gap, speed, canLand: gap <= SHIP.landDistance && speed <= SHIP.landSpeed };
}

/** Park the ship on a body's surface, facing outward. */
export function landShip(ship, body) {
  const dx = ship.x - body.x;
  const dy = ship.y - body.y;
  const length = Math.hypot(dx, dy) || 1;
  ship.x = body.x + (dx / length) * (body.radius + SHIP.radius * 0.6);
  ship.y = body.y + (dy / length) * (body.radius + SHIP.radius * 0.6);
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = Math.atan2(dy, dx);
  ship.landedOn = body;
  ship.landedTime = 0;
  ship.thrusting = false;
}

/** Lift off again: a small push away from the surface so the ship clears it. */
export function launchShip(ship) {
  if (!ship.landedOn) return;
  const body = ship.landedOn;
  ship.vx = Math.cos(ship.angle) * 60;
  ship.vy = Math.sin(ship.angle) * 60;
  ship.landedOn = null;
  ship.landedTime = 0;
}
