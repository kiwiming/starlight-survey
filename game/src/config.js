// Tuning constants for Starlight Survey: one survey ship, one star sector,
// a fuel budget and a clock that turn every route into a decision.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// The sector is bigger than the screen; the camera follows the ship.
export const WORLD_WIDTH = 3600;
export const WORLD_HEIGHT = 2400;
export const STAR_X = WORLD_WIDTH / 2;
export const STAR_Y = WORLD_HEIGHT / 2;

// Ship flight model: thrust-and-drift, no brakes but a little drag.
export const SHIP_THRUST = 210;
export const SHIP_MAX_SPEED = 300;
export const SHIP_DRAG = 0.04;
export const SHIP_RADIUS = 14;

// Fuel: the resource every route spends.
export const FUEL_MAX = 100;
export const FUEL_BURN_THRUST = 2.2;
export const FUEL_BURN_SCAN = 4;
export const FUEL_BURN_LAND = 2;
export const FUEL_HAZARD_EXTRA = 10;
export const FUEL_REFUEL_LAND = 22;
export const FUEL_LOW_ALARM = 22;

// The survey goal and the clock.
export const GOAL_SURVEY_DATA = 220;
export const MISSION_SECONDS = 300;
export const PLANET_COUNT = 9;

// Scanning and landing reach.
export const SCAN_RANGE = 300;
export const SCAN_SECONDS = 2.0;
export const LAND_RANGE = 46;
export const LAND_MAX_SPEED = 70;
export const LAND_SECONDS = 2.0;

// Discovery log panel.
export const LOG_MAX_ENTRIES = 6;

// Sectors are seeded so a ?shot= frame is the same every run.
export const DEFAULT_SEED = 20261204;
