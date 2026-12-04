// Procedural sector generation: one star, nine worlds on widening rings.
// Worlds further from the star are richer, so the map rewards going further out;
// two of the outer worlds carry a hazard that taxes every visit.

import {
  PLANET_COUNT,
  STAR_X,
  STAR_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import { makeRandom, randomInt, randomPick, randomRange } from './random.js';

// Invented world names, used nowhere else.
const WORLD_NAMES = [
  'Tessara',
  'Brinehold',
  'Cindral',
  'Virelle',
  'Ostram',
  'Kelvara',
  'Dunmere',
  'Ilyss',
  'Threnody',
];

// Each kind carries its own palette and the resource it is worth surveying for.
const WORLD_KINDS = [
  {
    kind: 'rocky',
    resource: 'Rare metals',
    surface: '#8a6f5c',
    deep: '#4a382e',
    accent: '#c9a184',
  },
  {
    kind: 'ocean',
    resource: 'Water ice',
    surface: '#2e6f9e',
    deep: '#123a5c',
    accent: '#7fd4e8',
  },
  {
    kind: 'desert',
    resource: 'Silicate glass',
    surface: '#c99a5b',
    deep: '#7a5230',
    accent: '#f2d49b',
  },
  {
    kind: 'jungle',
    resource: 'Bio samples',
    surface: '#3f7d4a',
    deep: '#1d4023',
    accent: '#8fd694',
  },
  {
    kind: 'volcanic',
    resource: 'Magma ore',
    surface: '#7d2f24',
    deep: '#38120d',
    accent: '#ff9a3d',
  },
  {
    kind: 'ice',
    resource: 'Cryo crystals',
    surface: '#a8c8d8',
    deep: '#5a7d92',
    accent: '#e8f6ff',
  },
  {
    kind: 'gas',
    resource: 'Helium-3',
    surface: '#b98a4e',
    deep: '#6e4a22',
    accent: '#e8c98a',
  },
  {
    kind: 'barren',
    resource: 'Iron deposits',
    surface: '#6e6e72',
    deep: '#3a3a3e',
    accent: '#b8b8c0',
  },
  {
    kind: 'anomaly',
    resource: 'Xenocrystals',
    surface: '#6a4a9e',
    deep: '#2e1d4e',
    accent: '#c98aff',
  },
];

const HAZARDS = ['Radiation storm', 'Gravity shear'];

/**
 * Build the sector for a seed: the star and its worlds, each with a ring
 * distance, an orbit angle, a kind, a richness that grows with distance and,
 * on two outer worlds, a hazard.
 */
export function generateSector(seed) {
  const random = makeRandom(seed);
  const kinds = [...WORLD_KINDS];
  // Shuffle the kinds so no two seeds lay the same worlds out.
  for (let index = kinds.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [kinds[index], kinds[other]] = [kinds[other], kinds[index]];
  }
  const names = [...WORLD_NAMES];
  for (let index = names.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [names[index], names[other]] = [names[other], names[index]];
  }

  const planets = [];
  for (let index = 0; index < PLANET_COUNT; index += 1) {
    const ring = 480 + index * 110 + randomRange(random, -30, 30);
    // Spread the worlds around the star: each takes its own slice of the
    // circle, so no two neighbours sit on top of each other and every hop
    // between worlds costs a real flight.
    const angle = (index / PLANET_COUNT) * Math.PI * 2 + randomRange(random, -0.3, 0.3);
    const x = STAR_X + Math.cos(angle) * ring;
    const y = STAR_Y + Math.sin(angle) * ring * 0.72;
    const kind = kinds[index % kinds.length];
    const distance = Math.hypot(x - STAR_X, y - STAR_Y);
    // Richness grows with distance from the star: the far worlds pay best.
    const richness = Math.max(1, Math.min(5, 1 + Math.floor(distance / 260)));
    const hazard = index >= 6 && random() < 0.6 ? randomPick(random, HAZARDS) : null;
    planets.push({
      id: index,
      name: names[index],
      kind: kind.kind,
      resource: kind.resource,
      surface: kind.surface,
      deep: kind.deep,
      accent: kind.accent,
      x: Math.max(120, Math.min(WORLD_WIDTH - 120, x)),
      y: Math.max(120, Math.min(WORLD_HEIGHT - 120, y)),
      radius: randomInt(random, 42, 78),
      ring,
      richness,
      hazard,
      scanned: false,
      landed: false,
      // Surface detail, drawn once and cached by the renderer.
      craters: Array.from({ length: randomInt(random, 5, 9) }, () => ({
        angle: randomRange(random, 0, Math.PI * 2),
        distance: randomRange(random, 0.15, 0.8),
        radius: randomRange(random, 0.06, 0.16),
      })),
      bands: Array.from({ length: randomInt(random, 3, 6) }, () => ({
        y: randomRange(random, -0.8, 0.8),
        height: randomRange(random, 0.08, 0.22),
        shade: randomRange(random, -0.25, 0.25),
      })),
    });
  }

  // The starfield lives in world space so the parallax layers drift with the camera.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = 90 - layer * 20;
    for (let index = 0; index < count; index += 1) {
      stars.push({
        x: randomRange(random, 0, WORLD_WIDTH),
        y: randomRange(random, 0, WORLD_HEIGHT),
        layer,
        size: randomRange(random, 0.6, 1.6 + layer * 0.5),
        twinkle: randomRange(random, 0, Math.PI * 2),
      });
    }
  }

  return { seed, star: { x: STAR_X, y: STAR_Y, radius: 110 }, planets, stars };
}

/** A planet's survey value: its richness, doubled when a hazard guards it. */
export function planetSurveyValue(planet) {
  return planet.richness * 10 + (planet.hazard ? 10 : 0);
}

/** Where the survey ship arrives: the sector point furthest from every world. */
export function spawnPoint(sector) {
  const candidates = [
    { x: 220, y: 220 },
    { x: WORLD_WIDTH - 220, y: 220 },
    { x: 220, y: WORLD_HEIGHT - 220 },
    { x: WORLD_WIDTH - 220, y: WORLD_HEIGHT - 220 },
    { x: STAR_X, y: 220 },
    { x: STAR_X, y: WORLD_HEIGHT - 220 },
    { x: 220, y: STAR_Y },
    { x: WORLD_WIDTH - 220, y: STAR_Y },
  ];
  let best = candidates[0];
  let bestClearance = -1;
  for (const candidate of candidates) {
    let clearance = Infinity;
    for (const planet of sector.planets) {
      clearance = Math.min(clearance, Math.hypot(planet.x - candidate.x, planet.y - candidate.y) - planet.radius);
    }
    if (clearance > bestClearance) {
      bestClearance = clearance;
      best = candidate;
    }
  }
  return { ...best, heading: Math.atan2(STAR_Y - best.y, STAR_X - best.x) };
}

/** What landing on a planet pays in salvage credits. */
export function planetLandingValue(planet) {
  return planet.richness * 25;
}
