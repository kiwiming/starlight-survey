// The survey ship: thrust-and-drift flight, fuel burn, and the heading the
// renderer draws the silhouette along.

import {
  FUEL_BURN_THRUST,
  FUEL_MAX,
  SHIP_DRAG,
  SHIP_MAX_SPEED,
  SHIP_RADIUS,
  SHIP_THRUST,
} from './config.js';

/** A fresh ship, parked beside the star at the sector's heart. */
export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    heading: -Math.PI / 2,
    thrusting: false,
    thrustDirection: 0,
    fuel: FUEL_MAX,
    radius: SHIP_RADIUS,
  };
}

/**
 * Step the ship one tick: apply thrust in the pushed direction, burn fuel
 * while thrusting, bleed a little speed to drag, and keep it inside the sector.
 * Returns true while the engines are firing.
 */
export function stepShip(ship, thrust, dt) {
  ship.thrusting = false;
  ship.thrustDirection = 0;
  if (thrust.x !== 0 || thrust.y !== 0) {
    if (ship.fuel <= 0) return false;
    const length = Math.hypot(thrust.x, thrust.y);
    const nx = thrust.x / length;
    const ny = thrust.y / length;
    ship.vx += nx * SHIP_THRUST * dt;
    ship.vy += ny * SHIP_THRUST * dt;
    ship.heading = Math.atan2(ny, nx);
    ship.thrusting = true;
    ship.thrustDirection = Math.atan2(ny, nx);
    ship.fuel = Math.max(0, ship.fuel - FUEL_BURN_THRUST * dt);
  }
  const drag = Math.max(0, 1 - SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(ship.radius, Math.min(3600 - ship.radius, ship.x));
  ship.y = Math.max(ship.radius, Math.min(2400 - ship.radius, ship.y));
  return ship.thrusting;
}

/** The ship's current speed, for the HUD and the landing rule. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Distance from the ship to a point in the sector. */
export function distanceTo(ship, x, y) {
  return Math.hypot(x - ship.x, y - ship.y);
}
