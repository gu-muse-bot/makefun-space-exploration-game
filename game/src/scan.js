// Scanning: hold the scan key and a ring grows around the ship. Any body the ring reaches
// is revealed — its kind and its resources — and the first scan of a body charts it and
// writes the discovery log. A scan answers before the pilot commits to a landing.
import { SCAN } from './config.js';
import { landingReadiness } from './ship.js';

export function createScanner() {
  return {
    active: false,
    radius: 0,
    /** The closest revealed body, for the readout panel; null when nothing is in range. */
    target: null,
    /** Seconds until the readout fades after the key is released. */
    readoutTime: 0,
  };
}

/**
 * One fixed step of scanning. `held` is whether the scan key is down. `onDiscovered` is
 * called once per body, the first time the ring reaches it.
 */
export function updateScan(scanner, ship, bodies, dt, held, onDiscovered) {
  scanner.active = held;
  if (held) {
    scanner.radius = Math.min(SCAN.maxRadius, scanner.radius + SCAN.growPerSecond * dt);
    scanner.readoutTime = SCAN.readoutHold;
  } else {
    scanner.radius = Math.max(0, scanner.radius - SCAN.growPerSecond * 2 * dt);
    if (scanner.readoutTime > 0) scanner.readoutTime = Math.max(0, scanner.readoutTime - dt);
  }
  let nearest = null;
  let nearestGap = Infinity;
  for (const body of bodies) {
    const gap = Math.hypot(body.x - ship.x, body.y - ship.y) - body.radius;
    if (gap <= scanner.radius) {
      if (!body.scanned) {
        body.scanned = true;
        onDiscovered(body);
      }
      if (gap < nearestGap) {
        nearestGap = gap;
        nearest = body;
      }
    }
  }
  scanner.target = nearest;
  return scanner;
}

/** The nearest body the ship could land on right now, or null. */
export function nearestLandable(ship, bodies) {
  let best = null;
  let bestGap = Infinity;
  for (const body of bodies) {
    const read = landingReadiness(ship, body);
    if (read.gap < bestGap) {
      bestGap = read.gap;
      best = { body, ...read };
    }
  }
  return best && best.gap <= 120 ? best : null;
}
