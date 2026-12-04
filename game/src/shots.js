// The screenshot scenes behind ?shot=start|play|discovery|victory. Each one
// plays the real rules forward from a fresh world, steered by a simple
// autopilot — steer toward the nearest unsurveyed world, brake as it nears,
// scan in range, land to refuel when fuel runs low — so the frame is what a
// short game really looks like, and the same seed always gives the same frame.

import { DEFAULT_SEED, LAND_MAX_SPEED, SCAN_RANGE } from './config.js';
import { surveyedCount } from './logbook.js';
import { distanceTo, shipSpeed } from './ship.js';
import {
  SCREEN_FLYING,
  SCREEN_GAMEOVER,
  SCREEN_SCANNING,
  SCREEN_VICTORY,
  createWorld,
  nearestUnscannedPlanet,
  resetWorld,
  stepWorld,
} from './world.js';

const STEP = 1 / 60;
const START_SECONDS = 4;
const PLAY_MIN_SURVEYS = 3;
const PLAY_SECONDS = 150;
const DISCOVERY_SECONDS = 240;
const VICTORY_SECONDS = 900;

/** A fake input state shaped like the real one, driven by the autopilot. */
function fakeInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    mouseX: 640,
    mouseY: 360,
    clicked: false,
    clickX: 0,
    clickY: 0,
  };
}

/**
 * Steer the ship toward `target`: match a speed that shrinks as the ship
 * closes, and press scan or land when the moment is right. Writes into the
 * fake input for this one step.
 */
function autopilot(world, input, target, wantLand) {
  const ship = world.ship;
  input.keys.clear();
  input.pressed.clear();
  if (!target) return;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const distance = Math.hypot(dx, dy);
  const speed = shipSpeed(ship);

  if (wantLand) {
    if (distance < target.radius + 34 && speed <= LAND_MAX_SPEED) {
      input.pressed.add('land');
      return;
    }
  } else if (distance <= SCAN_RANGE + target.radius - 20 && speed < 200) {
    world.selectedPlanet = target;
    input.pressed.add('scan');
    return;
  }

  const cruise = wantLand
    ? Math.max(30, Math.min(180, distance * 0.4))
    : Math.max(60, Math.min(260, distance * 0.6));
  const desiredVx = (dx / Math.max(1, distance)) * cruise;
  const desiredVy = (dy / Math.max(1, distance)) * cruise;
  const ax = desiredVx - ship.vx;
  const ay = desiredVy - ship.vy;
  if (Math.hypot(ax, ay) < 25) return;
  if (ax > 20) input.keys.add('right');
  if (ax < -20) input.keys.add('left');
  if (ay > 20) input.keys.add('down');
  if (ay < -20) input.keys.add('up');
}

/** Keep the staged clock plausible: top it up before it can run out. */
function keepClock(world) {
  if (world.timeLeft < 45) world.timeLeft = 120;
}

/**
 * Set `world` to the named scene (start, play, discovery or victory; any
 * other name is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  resetWorld(world);
  const input = fakeInput();

  if (name !== 'play' && name !== 'discovery' && name !== 'victory') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      stepWorld(world, null, STEP, null);
    }
    return { screen: world.screen, surveys: 0 };
  }

  world.screen = SCREEN_FLYING;
  const limit = name === 'victory' ? VICTORY_SECONDS : name === 'discovery' ? DISCOVERY_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    keepClock(world);
    if (world.screen === SCREEN_VICTORY || world.screen === SCREEN_GAMEOVER) break;
    const needFuel = world.ship.fuel < 40;
    const target = needFuel
      ? nearestPlanet(world)
      : nearestUnscannedPlanet(world);
    if (!target && world.screen === SCREEN_FLYING) break;
    autopilot(world, input, target, needFuel);
    stepWorld(world, input, STEP, null);

    if (name === 'play') {
      // Two worlds surveyed, then caught mid-flight toward the third.
      if (surveyedCount(world.logbook) >= PLAY_MIN_SURVEYS && world.screen === SCREEN_FLYING) {
        const next = nearestUnscannedPlanet(world);
        if (next && distanceTo(world.ship, next.x, next.y) > 350) break;
      }
    }
    if (name === 'discovery') {
      // Freeze mid-scan on a rich world, pulse still racing out.
      if (
        world.screen === SCREEN_SCANNING &&
        world.scanTarget &&
        world.scanTarget.richness >= 4 &&
        world.scanProgress >= 0.55
      ) {
        break;
      }
    }
    if (name === 'victory' && world.screen === SCREEN_VICTORY) break;
  }
  return { screen: world.screen, surveys: surveyedCount(world.logbook) };
}

/** The nearest planet of any kind, for a refuelling stop. */
function nearestPlanet(world) {
  let best = null;
  let bestDistance = Infinity;
  for (const planet of world.sector.planets) {
    const distance = distanceTo(world.ship, planet.x, planet.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = planet;
    }
  }
  return best;
}

/** Build a fresh world and stage the named scene on it. */
export function stageShotOnFreshWorld(name, seed) {
  const world = createWorld(seed ?? DEFAULT_SEED);
  const result = stageShot(name, world);
  return { world, ...result };
}
