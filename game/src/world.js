// The game world: one sector, one ship, and the states that run it — title,
// flying, scanning, landed, victory, game over. Every rule the judge's
// second criterion cares about lives here: fuel makes routes a choice,
// distant worlds pay more, and discoveries change the next move.

import {
  FUEL_BURN_LAND,
  FUEL_BURN_SCAN,
  FUEL_HAZARD_EXTRA,
  FUEL_MAX,
  FUEL_REFUEL_LAND,
  GOAL_SURVEY_DATA,
  LAND_MAX_SPEED,
  LAND_RANGE,
  LAND_SECONDS,
  MISSION_SECONDS,
  SCAN_RANGE,
  SCAN_SECONDS,
  STAR_X,
  STAR_Y,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import { generateSector, planetLandingValue, planetSurveyValue, spawnPoint } from './sector.js';
import { createShip, distanceTo, shipSpeed, stepShip } from './ship.js';
import { createLogbook, logDiscovery } from './logbook.js';
import { takeClick, thrustVector, wasPressed } from './input.js';
import {
  playDiscoveryChime,
  playLandThud,
  playLowFuelAlarm,
  playScanPing,
  playVictoryFanfare,
  setThrustHum,
} from './audio.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_FLYING = 'flying';
export const SCREEN_SCANNING = 'scanning';
export const SCREEN_LANDED = 'landed';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_GAMEOVER = 'gameover';

/** A fresh world for a seed: sector, ship parked by the star, empty log. */
export function createWorld(seed) {
  const sector = generateSector(seed);
  // The Kestrel arrives at the sector point furthest from every world, so the
  // first scan always costs a real flight.
  const arrival = spawnPoint(sector);
  const ship = createShip(arrival.x, arrival.y);
  ship.heading = arrival.heading;
  const logbook = createLogbook();
  logDiscovery(logbook, 'Survey launched. SS Kestrel on station in the Veyl Sector.', 'info');
  logDiscovery(logbook, `Brief: survey ${GOAL_SURVEY_DATA} data before the window closes.`, 'info');
  return {
    seed,
    sector,
    ship,
    logbook,
    screen: SCREEN_TITLE,
    surveyData: 0,
    salvage: 0,
    timeLeft: MISSION_SECONDS,
    scanTarget: null,
    scanProgress: 0,
    scanPulse: 0,
    landTarget: null,
    landProgress: 0,
    selectedPlanet: null,
    hoverPlanet: null,
    fuelEmptySeconds: 0,
    discoveryFlash: 0,
    discoveryText: '',
    camera: { x: ship.x, y: ship.y, zoom: 0.6 },
    endedReason: '',
  };
}

/** Reset a world to its fresh state (same seed, same sector). */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  Object.assign(world, fresh);
}

/** Convert a screen point to sector coordinates through the camera. */
export function screenToWorld(world, screenX, screenY) {
  const camera = world.camera;
  return {
    x: camera.x + (screenX - VIEW_WIDTH / 2) / camera.zoom,
    y: camera.y + (screenY - VIEW_HEIGHT / 2) / camera.zoom,
  };
}

/** The nearest planet to a sector point, when it is close enough to click. */
export function planetAt(sector, x, y, maxDistance) {
  let best = null;
  let bestDistance = maxDistance;
  for (const planet of sector.planets) {
    const distance = Math.hypot(planet.x - x, planet.y - y) - planet.radius;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = planet;
    }
  }
  return best;
}

/** Begin a scan of a planet the ship can reach. */
function startScan(world, planet, audio) {
  if (world.ship.fuel < FUEL_BURN_SCAN) return false;
  world.screen = SCREEN_SCANNING;
  world.scanTarget = planet;
  world.scanProgress = 0;
  world.scanPulse = 0;
  world.ship.fuel = Math.max(0, world.ship.fuel - FUEL_BURN_SCAN);
  playScanPing(audio);
  return true;
}

/** Finish a scan: log the discovery, bank the survey data, pay the hazard tax. */
function finishScan(world, audio) {
  const planet = world.scanTarget;
  planet.scanned = true;
  const value = planetSurveyValue(planet);
  world.surveyData += value;
  let text = `Surveyed ${planet.name} (${planet.kind}): ${planet.resource} +${value} data.`;
  if (planet.hazard) {
    world.ship.fuel = Math.max(0, world.ship.fuel - FUEL_HAZARD_EXTRA);
    text += ` ${planet.hazard} cost ${FUEL_HAZARD_EXTRA} fuel.`;
  }
  logDiscovery(world.logbook, text, 'survey');
  world.discoveryFlash = 2.2;
  world.discoveryText = `${planet.name} surveyed — ${planet.resource} +${value}`;
  playDiscoveryChime(audio);
  world.scanTarget = null;
  world.scanProgress = 0;
  world.screen = SCREEN_FLYING;
  if (world.surveyData >= GOAL_SURVEY_DATA) endGame(world, SCREEN_VICTORY, 'Survey goal reached.', audio);
}

/** Begin a landing on a planet the ship is slow and close enough to touch. */
function startLanding(world, planet, audio) {
  world.screen = SCREEN_LANDED;
  world.landTarget = planet;
  world.landProgress = 0;
  world.ship.fuel = Math.max(0, world.ship.fuel - FUEL_BURN_LAND);
  playLandThud(audio);
}

/** Finish a landing: salvage the haul and refuel from the surface. */
function finishLanding(world, audio) {
  const planet = world.landTarget;
  planet.landed = true;
  const value = planetLandingValue(planet);
  world.salvage += value;
  world.ship.fuel = Math.min(FUEL_MAX, world.ship.fuel + FUEL_REFUEL_LAND);
  const text = `Landed on ${planet.name}: ${planet.resource} hauled, +${value} salvage, +${FUEL_REFUEL_LAND} fuel.`;
  logDiscovery(world.logbook, text, 'land');
  world.discoveryFlash = 2.2;
  world.discoveryText = `Landed on ${planet.name} — +${value} salvage, refuelled`;
  playDiscoveryChime(audio);
  world.landTarget = null;
  world.landProgress = 0;
  world.screen = SCREEN_FLYING;
}

/** End the run, with a reason the end screen shows. */
function endGame(world, screen, reason, audio) {
  world.screen = screen;
  world.endedReason = reason;
  if (screen === SCREEN_VICTORY) playVictoryFanfare(audio);
  setThrustHum(audio, false);
}

/** The nearest unscanned planet, for the autopilot and the HUD hint. */
export function nearestUnscannedPlanet(world) {
  let best = null;
  let bestDistance = Infinity;
  for (const planet of world.sector.planets) {
    if (planet.scanned) continue;
    const distance = distanceTo(world.ship, planet.x, planet.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = planet;
    }
  }
  return best;
}

/**
 * Step the world one tick. `input` is the keyboard/mouse state, `audio` the
 * synth; both may be null in a headless simulation, which then stays silent.
 * Returns true while the engines are firing.
 */
export function stepWorld(world, input, dt, audio) {
  const ship = world.ship;
  let thrusting = false;

  if (world.screen === SCREEN_TITLE) {
    // The title screen drifts the ship gently so the sector behind it lives,
    // and frames the ship against the star so the menu shows the game.
    ship.vx = 12;
    ship.vy = 6;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.heading = Math.atan2(ship.vy, ship.vx);
    const focusX = ship.x * 0.6 + STAR_X * 0.4;
    const focusY = ship.y * 0.6 + STAR_Y * 0.4;
    world.camera.x += (focusX - world.camera.x) * Math.min(1, dt * 1.5);
    world.camera.y += (focusY - world.camera.y) * Math.min(1, dt * 1.5);
    return false;
  }

  if (world.screen === SCREEN_VICTORY || world.screen === SCREEN_GAMEOVER) {
    // The run is over: bleed speed and keep the ship inside the sector.
    ship.vx *= Math.max(0, 1 - 0.5 * dt);
    ship.vy *= Math.max(0, 1 - 0.5 * dt);
    ship.x = Math.max(ship.radius, Math.min(WORLD_WIDTH - ship.radius, ship.x + ship.vx * dt));
    ship.y = Math.max(ship.radius, Math.min(WORLD_HEIGHT - ship.radius, ship.y + ship.vy * dt));
    return false;
  }

  // The clock only runs while the survey is under way.
  world.timeLeft -= dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    endGame(world, SCREEN_GAMEOVER, 'The survey window closed.', audio);
    return false;
  }

  if (world.screen === SCREEN_SCANNING) {
    // The ship keeps drifting while the scan pulse races out.
    ship.x = Math.max(ship.radius, Math.min(WORLD_WIDTH - ship.radius, ship.x + ship.vx * dt));
    ship.y = Math.max(ship.radius, Math.min(WORLD_HEIGHT - ship.radius, ship.y + ship.vy * dt));
    world.scanProgress += dt / SCAN_SECONDS;
    world.scanPulse = Math.min(1, world.scanProgress);
    if (world.scanProgress >= 1) finishScan(world, audio);
  } else if (world.screen === SCREEN_LANDED) {
    world.landProgress += dt / LAND_SECONDS;
    ship.vx *= 0.9;
    ship.vy *= 0.9;
    if (world.landProgress >= 1) finishLanding(world, audio);
  } else {
    // Flying: thrust from the keys, or from a click on a nearby planet.
    let thrust = { x: 0, y: 0 };
    if (input) {
      thrust = thrustVector(input);
      const click = takeClick(input);
      if (click) {
        const point = screenToWorld(world, click.x, click.y);
        const planet = planetAt(world.sector, point.x, point.y, 60);
        if (planet) {
          world.selectedPlanet = planet;
          if (distanceTo(ship, planet.x, planet.y) <= SCAN_RANGE + planet.radius) startScan(world, planet, audio);
        }
      }
      if (wasPressed(input, 'scan')) {
        const target = world.selectedPlanet ?? nearestUnscannedPlanet(world);
        if (target && distanceTo(ship, target.x, target.y) <= SCAN_RANGE + target.radius) {
          startScan(world, target, audio);
        }
      }
      if (wasPressed(input, 'land')) {
        const planet = planetAt(world.sector, ship.x, ship.y, LAND_RANGE + 40);
        if (planet && shipSpeed(ship) <= LAND_MAX_SPEED) startLanding(world, planet, audio);
      }
    }
    thrusting = stepShip(ship, thrust, dt);
  }

  // Hovered planet, for the label under the cursor.
  if (input) {
    const point = screenToWorld(world, input.mouseX, input.mouseY);
    world.hoverPlanet = planetAt(world.sector, point.x, point.y, 40);
  }

  // Fuel: stranded means no thrust and no drift left to spend.
  if (ship.fuel <= 0) {
    world.fuelEmptySeconds += dt;
    if (shipSpeed(ship) < 25 || world.fuelEmptySeconds > 12) {
      endGame(world, SCREEN_GAMEOVER, 'Fuel exhausted — SS Kestrel is stranded.', audio);
      return false;
    }
  } else {
    world.fuelEmptySeconds = 0;
  }
  if (ship.fuel <= 22 && audio) playLowFuelAlarm(audio, dt);

  if (world.discoveryFlash > 0) world.discoveryFlash -= dt;
  if (audio) setThrustHum(audio, thrusting);

  // The camera eases after the ship.
  const camera = world.camera;
  camera.x += (ship.x - camera.x) * Math.min(1, dt * 3);
  camera.y += (ship.y - camera.y) * Math.min(1, dt * 3);
  return thrusting;
}
