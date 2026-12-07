// Drawing only: the world's state and the current screen in, pixels out. The 1280x800
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Every body has its own palette so the map reads as places, not dots; the ship
// has one silhouette — a dart with a lit cockpit — so it is recognisable at a glance.
import { BODIES, FIELD, FONT, FUEL, MISSION, PALETTE, STAR } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_COMPLETE = 'complete';

/** Seeded starfield: fixed positions, three parallax layers, so the sky never shimmers. */
function makeStars() {
  let a = 123456789;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const stars = [];
  for (let i = 0; i < 240; i += 1) {
    stars.push({
      x: next() * FIELD.width,
      y: next() * FIELD.height,
      r: 0.6 + next() * 1.5,
      layer: i % 3,
      phase: next() * Math.PI * 2,
    });
  }
  return stars;
}

const PARALLAX = [0.02, 0.05, 0.1];

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const stars = makeStars();
  const trail = [];
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function wrapLines(value, maxWidth, size, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    const words = value.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (context.measureText(next).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function panel(x, y, width, height, opaque) {
    context.fillStyle = opaque ? '#0a1224' : PALETTE.panel;
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.beginPath();
    context.rect(x, y, width, height);
    context.fill();
    context.stroke();
  }

  function drawSky(state) {
    const gradient = context.createRadialGradient(640, 400, 60, 640, 400, 900);
    gradient.addColorStop(0, '#0a1024');
    gradient.addColorStop(1, PALETTE.backdrop);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Two faint nebulae, fixed in the sky.
    for (const nebula of [
      { x: 220, y: 150, r: 260, color: PALETTE.nebulaA },
      { x: 1060, y: 640, r: 300, color: PALETTE.nebulaB },
    ]) {
      const glow = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      glow.addColorStop(0, nebula.color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = glow;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    // Stars, drifting almost imperceptibly against the ship so the drift is visible.
    const ox = (state.ship.x - FIELD.width / 2);
    const oy = (state.ship.y - FIELD.height / 2);
    for (const star of stars) {
      const p = PARALLAX[star.layer];
      let x = star.x - ox * p;
      let y = star.y - oy * p;
      x = ((x % FIELD.width) + FIELD.width) % FIELD.width;
      y = ((y % FIELD.height) + FIELD.height) % FIELD.height;
      const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * 1.5 + star.phase);
      context.globalAlpha = twinkle;
      context.fillStyle = star.layer === 2 ? '#ffffff' : '#c8d6e8';
      context.beginPath();
      context.arc(x, y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawStar() {
    const glow = context.createRadialGradient(STAR.x, STAR.y, 0, STAR.x, STAR.y, STAR.radius * 3.2);
    glow.addColorStop(0, 'rgba(255, 214, 130, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 170, 80, 0.18)');
    glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
    context.fillStyle = glow;
    context.fillRect(STAR.x - 160, STAR.y - 160, 320, 320);
    const core = context.createRadialGradient(STAR.x - 10, STAR.y - 10, 4, STAR.x, STAR.y, STAR.radius);
    core.addColorStop(0, '#fff6d8');
    core.addColorStop(0.6, '#ffc46b');
    core.addColorStop(1, '#c96a2e');
    context.fillStyle = core;
    context.beginPath();
    context.arc(STAR.x, STAR.y, STAR.radius, 0, Math.PI * 2);
    context.fill();
    text('VELA — dead star', STAR.x, STAR.y + STAR.radius + 20, 13, PALETTE.muted, 'center');
  }

  function drawBody(body, time) {
    const [dark, mid, light] = body.palette;
    if (body.ring) {
      context.save();
      context.translate(body.x, body.y);
      context.rotate(-0.35);
      context.strokeStyle = 'rgba(232, 195, 122, 0.75)';
      context.lineWidth = 7;
      context.beginPath();
      context.ellipse(0, 0, body.radius * 1.7, body.radius * 0.42, 0, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = 'rgba(242, 221, 171, 0.45)';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(0, 0, body.radius * 1.95, body.radius * 0.5, 0, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }
    const shade = context.createRadialGradient(body.x - body.radius * 0.35, body.y - body.radius * 0.35, body.radius * 0.1, body.x, body.y, body.radius);
    shade.addColorStop(0, light);
    shade.addColorStop(0.55, mid);
    shade.addColorStop(1, dark);
    context.fillStyle = shade;
    context.beginPath();
    context.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
    context.fill();
    // Seeded speckles: craters, seas, seams — the surface has texture.
    context.fillStyle = 'rgba(0,0,0,0.22)';
    for (const s of body.speckles) {
      const x = body.x + Math.cos(s.a) * s.d * body.radius;
      const y = body.y + Math.sin(s.a) * s.d * body.radius;
      context.beginPath();
      context.arc(x, y, s.r, 0, Math.PI * 2);
      context.fill();
    }
    if (body.key === 'relic') {
      // The Relic breathes: a slow pulse says "not a planet".
      const pulse = 0.5 + 0.5 * Math.sin(time * 2);
      context.strokeStyle = `rgba(201, 168, 255, ${0.35 + 0.4 * pulse})`;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(body.x, body.y, body.radius + 6 + pulse * 4, 0, Math.PI * 2);
      context.stroke();
    }
    if (body.scanned) {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(body.x, body.y, body.radius + 4, 0, Math.PI * 2);
      context.stroke();
    }
    text(body.name, body.x, body.y - body.radius - 10, 15, body.scanned ? PALETTE.text : PALETTE.muted, 'center', true);
    text(body.scanned ? body.kind : 'uncharted — scan me', body.x, body.y + body.radius + 20, 12, PALETTE.muted, 'center');
  }

  function drawShip(state) {
    const ship = state.ship;
    // Trail: the last positions, fading — the drift made visible.
    trail.push({ x: ship.x, y: ship.y });
    if (trail.length > 26) trail.shift();
    if (ship.landedOn) trail.length = 0;
    for (let i = 1; i < trail.length; i += 1) {
      context.strokeStyle = `rgba(127, 212, 239, ${(i / trail.length) * 0.35})`;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(trail[i - 1].x, trail[i - 1].y);
      context.lineTo(trail[i].x, trail[i].y);
      context.stroke();
    }
    // Scan ring.
    const scanner = state.scanner;
    if (scanner.radius > 2) {
      context.strokeStyle = 'rgba(127, 212, 239, 0.8)';
      context.lineWidth = 1.5;
      context.setLineDash([8, 8]);
      context.beginPath();
      context.arc(ship.x, ship.y, scanner.radius, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    // Thrust flame, flickering, only while burning.
    if (ship.thrusting) {
      const flicker = 16 + Math.sin(state.elapsed * 40) * 5 + Math.random() * 4;
      const flame = context.createLinearGradient(-12, 0, -12 - flicker, 0);
      flame.addColorStop(0, '#ffe9a8');
      flame.addColorStop(0.5, PALETTE.thrust);
      flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
      context.fillStyle = flame;
      context.beginPath();
      context.moveTo(-12, -6);
      context.lineTo(-12 - flicker, 0);
      context.lineTo(-12, 6);
      context.closePath();
      context.fill();
    }
    // The dart: one silhouette, pale hull, gold spine, lit cockpit.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(18, 0);
    context.lineTo(-10, -10);
    context.lineTo(-6, 0);
    context.lineTo(-10, 10);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.gold;
    context.fillRect(-2, -1.5, 12, 3);
    context.fillStyle = '#59c8f0';
    context.beginPath();
    context.arc(6, 0, 3.2, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function clockText(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `T+${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function drawHud(state) {
    // Top strip.
    context.fillStyle = 'rgba(5, 8, 16, 0.72)';
    context.fillRect(0, 0, FIELD.width, 66);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 66, FIELD.width, 1);
    text('VELA DRIFT', 20, 30, 26, PALETTE.text, 'left', true);
    text(MISSION, 20, 54, 13, PALETTE.muted, 'left');
    // Fuel bar, centre.
    const fuelX = 470;
    const fuelW = 220;
    text('FUEL', fuelX - 8, 34, 14, PALETTE.muted, 'right', true);
    context.fillStyle = '#1a2436';
    context.fillRect(fuelX, 20, fuelW, 16);
    const fuelColor = state.fuel <= FUEL.lowAt ? PALETTE.fuelLow : PALETTE.fuelGood;
    context.fillStyle = fuelColor;
    context.fillRect(fuelX, 20, fuelW * (state.fuel / FUEL.max), 16);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(fuelX, 20, fuelW, 16);
    text(`${Math.ceil(state.fuel)}`, fuelX + fuelW + 10, 34, 16, fuelColor, 'left', true);
    // Cargo + charted + clock, right.
    const cargo = `ICE ${state.cargo.ice}   METAL ${state.cargo.metal}   ARTIFACT ${state.cargo.artifacts}`;
    text(cargo, 1260, 30, 16, PALETTE.text, 'right', true);
    text(`CHARTED ${state.charted}/6    ${clockText(state.elapsed)}`, 1260, 54, 13, state.charted >= 6 ? PALETTE.gold : PALETTE.muted, 'right');
    if (state.ship.landedOn) {
      const body = state.ship.landedOn;
      // The landed banner sits low-centre, clear of the planets and the log panel.
      const bannerY = FIELD.height - 210;
      if (!body.harvested) {
        const progress = Math.min(1, state.ship.landedTime / 1.2);
        text(`Harvesting ${body.name}…`, 640, bannerY, 16, PALETTE.gold, 'center', true);
        context.fillStyle = '#1a2436';
        context.fillRect(540, bannerY + 8, 200, 8);
        context.fillStyle = PALETTE.gold;
        context.fillRect(540, bannerY + 8, 200 * progress, 8);
      } else if (body.refuel && state.fuel < FUEL.max) {
        text(`Refuelling at ${body.name}… tanks ${Math.floor(state.fuel)}%`, 640, bannerY, 16, PALETTE.ice, 'center', true);
      } else {
        text(`Landed on ${body.name} — thrust to lift off`, 640, bannerY, 15, PALETTE.muted, 'center');
      }
    }
  }

  function drawDiscoveryLog(state) {
    const x = 16;
    const y = FIELD.height - 188;
    panel(x, y, 440, 164);
    text('DISCOVERY LOG', x + 14, y + 22, 13, PALETTE.gold, 'left', true);
    const entries = state.log.entries;
    for (let i = 0; i < entries.length; i += 1) {
      text(entries[i], x + 14, y + 50 + i * 24, 14, i === entries.length - 1 ? PALETTE.text : PALETTE.muted, 'left');
    }
    if (entries.length === 0) text('Nothing found yet.', x + 14, y + 50, 14, PALETTE.muted, 'left');
  }

  function drawMinimap(state) {
    const x = FIELD.width - 216;
    const y = FIELD.height - 164;
    panel(x, y, 200, 140);
    text('STAR CHART', x + 10, y + 18, 12, PALETTE.gold, 'left', true);
    const scale = 0.13;
    const ox = x + 14;
    const oy = y + 28;
    context.fillStyle = '#ffc46b';
    context.beginPath();
    context.arc(ox + STAR.x * scale, oy + STAR.y * scale, 4, 0, Math.PI * 2);
    context.fill();
    for (const body of state.bodies) {
      context.fillStyle = body.scanned ? body.palette[1] : '#5a6a80';
      context.beginPath();
      context.arc(ox + body.x * scale, oy + body.y * scale, body.scanned ? 4 : 3, 0, Math.PI * 2);
      context.fill();
      if (body.scanned) {
        context.strokeStyle = PALETTE.gold;
        context.beginPath();
        context.arc(ox + body.x * scale, oy + body.y * scale, 6, 0, Math.PI * 2);
        context.stroke();
      }
    }
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(ox + state.ship.x * scale, oy + state.ship.y * scale, 3.5, 0, Math.PI * 2);
    context.fill();
    text('gold ring = charted', x + 10, y + 132, 11, PALETTE.muted, 'left');
  }

  function drawScanReadout(state) {
    const scanner = state.scanner;
    if (!scanner.target || scanner.readoutTime <= 0) return;
    const body = scanner.target;
    // The panel goes on the opposite side from the body it describes, so it never
    // covers the ship that is scanning that body.
    const x = body.x > FIELD.width / 2 ? 16 : FIELD.width - 336;
    const y = 84;
    const lines = wrapLines(body.blurb, 272, 14, false);
    const height = 108 + lines.length * 20;
    panel(x, y, 320, height);
    text(body.name.toUpperCase(), x + 16, y + 28, 18, PALETTE.text, 'left', true);
    text(body.kind, x + 16, y + 50, 14, PALETTE.gold, 'left');
    const finds = [];
    if (body.yieldIce > 0) finds.push(`ICE ${body.yieldIce}`);
    if (body.yieldMetal > 0) finds.push(`METAL ${body.yieldMetal}`);
    if (body.artifact) finds.push('ARTIFACT 1');
    text(finds.join('   ') || 'No resources', x + 16, y + 74, 15, PALETTE.text, 'left', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], x + 16, y + 100 + i * 20, 14, PALETTE.muted, 'left');
    }
    text(body.harvested ? 'Harvested — hold empty' : 'Land with E to harvest', x + 16, y + height - 14, 13, body.harvested ? PALETTE.muted : PALETTE.ice, 'left');
  }

  function drawLandPrompt(state) {
    if (state.ship.landedOn) return;
    // Find the closest body within landing reach and say so.
    let best = null;
    let bestGap = Infinity;
    for (const body of state.bodies) {
      const gap = Math.hypot(body.x - state.ship.x, body.y - state.ship.y) - body.radius;
      if (gap < bestGap) {
        bestGap = gap;
        best = body;
      }
    }
    if (!best || bestGap > 120) return;
    const speed = Math.hypot(state.ship.vx, state.ship.vy);
    const ready = bestGap <= 30 && speed <= 70;
    const msg = ready
      ? `Press E to land on ${best.name}`
      : `Slow down near ${best.name} to land  (speed ${Math.round(speed)})`;
    text(msg, 640, FIELD.height - 216, 16, ready ? PALETTE.gold : PALETTE.muted, 'center', true);
  }

  function drawControlsHint() {
    text('Arrows / WASD thrust   •   F hold to scan   •   E land   •   M chart   •   P pause', 640, FIELD.height - 12, 13, PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt, best) {
    const width = 720;
    const height = 150 + lines.length * 32 + 90;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    panel(x, y, width, height, true);
    text(title, FIELD.width / 2, y + 72, 52, PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 128 + i * 32, 19, i === 0 ? PALETTE.gold : PALETTE.muted, 'center');
    }
    if (best > 0) text(`Best survey ${best}`, FIELD.width / 2, y + height - 64, 17, PALETTE.muted, 'center');
    text(prompt, FIELD.width / 2, y + height - 30, 20, PALETTE.gold, 'center', true);
  }

  /** Paint one frame: the system, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawStar();
    for (const body of state.bodies) drawBody(body, state.elapsed);
    drawShip(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('VELA DRIFT', [
        'A survey ship, a dead star, six worlds to chart.',
        MISSION,
        'Arrows / WASD thrust — the ship drifts, there is no brake.',
        'Hold F to scan a world before you land on it. E lands. Brine ice refuels.',
      ], 'Press ENTER to launch', best);
      return;
    }
    drawHud(state);
    drawDiscoveryLog(state);
    drawMinimap(state);
    drawScanReadout(state);
    drawLandPrompt(state);
    drawControlsHint();
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The dead star will wait.'], 'Press P to resume', 0);
    } else if (screen === SCREEN_COMPLETE) {
      const score = state.charted * 100 + state.cargo.ice + state.cargo.metal * 2 + state.cargo.artifacts * 500;
      drawPanel('SURVEY COMPLETE', [
        `All 6 worlds charted. The Relic is aboard.`,
        `Hold: ${state.cargo.ice} ice · ${state.cargo.metal} metal · ${state.cargo.artifacts} artifact`,
        `Time ${clockText(state.elapsed)}   ·   Rescues ${state.rescued}   ·   Score ${score}`,
      ], 'Press ENTER to survey again', best);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, viewScale: () => view.scale };
}
