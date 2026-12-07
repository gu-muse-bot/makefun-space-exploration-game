// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and survey complete.
//
// ?seed=N fixes the survey. ?shot=cover|scan|refuel|chart (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_COMPLETE, EVENT_DISCOVER, EVENT_HARVEST, EVENT_LAND, EVENT_LOW_FUEL, EVENT_REFUEL, EVENT_RESCUE } from './world.js';
import { ACTION_CONFIRM, ACTION_LAND, ACTION_PAUSE, createInput } from './input.js';
import { createSound } from './sound.js';
import { createRenderer, SCREEN_COMPLETE, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best survey then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let scanTickAt = 0;
  /** A land press queued by handleActions, spent by the next step. */
  let landQueued = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each discovery.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    sound.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Chart the six worlds. Brine ice refuels the tanks.');
  }

  function endGame() {
    screen = SCREEN_COMPLETE;
    const score = world.surveyScore();
    if (score > best) {
      best = score;
      saveBest(best);
    }
    sound.complete();
    announce(`Survey complete. Score ${score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) sound.unlock();
    if (actions & ACTION_LAND) landQueued = true;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_COMPLETE)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      sound.setThrust(false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    const thrust = input.thrust(world.state.ship.x, world.state.ship.y, renderer.viewScale());
    const controls = {
      tx: thrust.tx,
      ty: thrust.ty,
      scan: input.scanHeld(),
      land: landQueued,
    };
    landQueued = false;
    if (screen === SCREEN_TITLE) {
      world.step(STEP, controls, true);
      return;
    }
    const events = world.step(STEP, controls, false);
    if (events & EVENT_DISCOVER) {
      sound.discover();
      announce(`Charted. ${world.state.charted} of 6 worlds.`);
    }
    if (events & EVENT_LAND) sound.land();
    if (events & EVENT_HARVEST) sound.harvest();
    if (events & EVENT_LOW_FUEL) sound.warn();
    if (events & EVENT_RESCUE) {
      sound.warn();
      announce('Out of fuel. Rescue tug towed the ship to Brine.');
    }
    if (events & EVENT_COMPLETE) endGame();
    // A soft ping while the scan ring grows, at most twice a second.
    if (controls.scan && world.state.elapsed - scanTickAt > 0.5) {
      scanTickAt = world.state.elapsed;
      sound.scanTick();
    }
    sound.setThrust(world.state.ship.thrusting && screen === SCREEN_PLAY);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      sound.setThrust(false);
      announce('Paused.');
    }
  });

  announce('Vela Drift. Press Enter to launch the survey.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
