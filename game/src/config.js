// Every tuning number and colour in one place. The playfield is a fixed 1280x800 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.
// VELA DRIFT: a survey ship charts a dead star system. Fuel is the decision: every burn
// costs fuel, only the ice moon Brine refills it, and the far Relic is worth the trip.

export const FIELD = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The dead star at the middle of the system. A lamp, not a hazard. */
export const STAR = { x: 640, y: 400, radius: 46 };

export const SHIP = {
  x: 640,
  y: 620,
  /** px/s^2 of thrust. */
  accel: 300,
  /** Soft speed cap: drag grows past this speed, so the ship never outruns the map. */
  maxSpeed: 430,
  /** Fuel burned per second of thrust. */
  burnPerSecond: 5,
  /** The ship may land when it is this close to a body and this slow. */
  landDistance: 30,
  landSpeed: 70,
  radius: 14,
};

export const FUEL = {
  max: 100,
  /** Fuel per second while landed on the ice moon Brine. */
  refuelPerSecond: 34,
  /** Below this, the HUD fuel bar turns red and the log warns once. */
  lowAt: 25,
};

/** Scan: hold the scan key and the ring grows; bodies inside it are revealed. */
export const SCAN = {
  maxRadius: 280,
  growPerSecond: 220,
  /** Seconds a scan readout stays on screen after the key is released. */
  readoutHold: 2.5,
};

/** One body per place worth reaching. Positions are fixed; yields come from the seed. */
export const BODIES = [
  { key: 'cinder', name: 'Cinder', kind: 'Scorched rock', x: 430, y: 300, radius: 34, palette: ['#7a3b22', '#c96f3f', '#e8a06a'], ice: 0, metal: 40, blurb: 'A cracked furnace-world. Metal seams glow in the canyons.' },
  { key: 'ferrum', name: 'Ferrum', kind: 'Metal world', x: 640, y: 132, radius: 30, palette: ['#3d4a5c', '#6f8296', '#aebfcc'], ice: 0, metal: 55, blurb: 'A solid ball of worked iron. Somebody mined here once.' },
  { key: 'aurelia', name: 'Aurelia', kind: 'Ringed giant', x: 890, y: 255, radius: 62, ring: true, palette: ['#8a6d3b', '#d9b36a', '#f2ddab'], ice: 30, metal: 20, blurb: 'A ringed giant, cold and patient. Ice hides in the ring shadow.' },
  { key: 'halcyon', name: 'Halcyon', kind: 'Ocean world', x: 985, y: 565, radius: 44, palette: ['#14486b', '#2f7ea8', '#7fc4dd'], ice: 25, metal: 25, blurb: 'One endless sea under thin cloud. The water is drinkable ice.' },
  { key: 'brine', name: 'Brine', kind: 'Ice moon — refuel here', x: 295, y: 560, radius: 26, palette: ['#bcd6e2', '#e8f4f8', '#ffffff'], ice: 60, metal: 0, refuel: true, blurb: 'A bright ice moon. Land here and the tanks fill again.' },
  { key: 'relic', name: 'The Relic', kind: 'Derelict relay', x: 1155, y: 125, radius: 18, palette: ['#5c5470', '#8f86ad', '#cfc8e8'], ice: 0, metal: 0, artifact: 1, blurb: 'Not a planet. A dead relay, still warm, still listening.' },
];

export const PALETTE = {
  backdrop: '#05070f',
  nebulaA: '#16213d',
  nebulaB: '#2a1b3d',
  panel: 'rgba(8, 14, 28, 0.92)',
  panelEdge: '#2c4a6b',
  text: '#eef3f8',
  muted: '#93a7bd',
  gold: '#e8c37a',
  ice: '#7fd4ef',
  metal: '#c9a25e',
  artifact: '#c9a8ff',
  fuelGood: '#5ed68a',
  fuelLow: '#e5534b',
  ship: '#f2f5f7',
  thrust: '#ffb347',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survey is kept between visits (this browser only). */
export const BEST_KEY = 'vela-drift.best';

/** Mission text, shown in the HUD and on the title screen. */
export const MISSION = 'Chart all 6 worlds. Find the Relic. Come home with a full hold.';
