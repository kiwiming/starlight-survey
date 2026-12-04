// Canvas rendering: the parallax starfield, the procedural planets, the
// ship silhouette, the scan pulse, and the HUD — fuel, survey data, salvage,
// clock, discovery log and sector map — kept readable when the frame is
// shrunk to a contact sheet.

import {
  FUEL_LOW_ALARM,
  FUEL_MAX,
  GOAL_SURVEY_DATA,
  LOG_MAX_ENTRIES,
  SCAN_RANGE,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from './config.js';
import { recentEntries } from './logbook.js';
import { shipSpeed } from './ship.js';
import {
  SCREEN_GAMEOVER,
  SCREEN_LANDED,
  SCREEN_SCANNING,
  SCREEN_TITLE,
  SCREEN_VICTORY,
} from './world.js';

const planetCanvases = new Map();

/** Shade a hex colour by a factor (-1 darkens, +1 lightens). */
function shade(hex, factor) {
  const value = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, Math.round(((value >> 16) & 255) * (1 + factor))));
  const g = Math.max(0, Math.min(255, Math.round(((value >> 8) & 255) * (1 + factor))));
  const b = Math.max(0, Math.min(255, Math.round((value & 255) * (1 + factor))));
  return `rgb(${r},${g},${b})`;
}

/** Pre-render one planet's surface once: bands, craters, rim light, night side. */
function planetCanvas(planet) {
  const cached = planetCanvases.get(planet.id);
  if (cached) return cached;
  const size = Math.ceil((planet.radius + 6) * 2);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const centre = size / 2;
  const radius = planet.radius;
  ctx.save();
  ctx.beginPath();
  ctx.arc(centre, centre, radius, 0, Math.PI * 2);
  ctx.clip();
  const gradient = ctx.createRadialGradient(
    centre - radius * 0.35, centre - radius * 0.4, radius * 0.1,
    centre, centre, radius,
  );
  gradient.addColorStop(0, shade(planet.surface, 0.25));
  gradient.addColorStop(0.7, planet.surface);
  gradient.addColorStop(1, planet.deep);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  for (const band of planet.bands) {
    ctx.fillStyle = shade(planet.surface, band.shade);
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, centre + band.y * radius - (band.height * radius) / 2, size, band.height * radius);
  }
  ctx.globalAlpha = 1;
  for (const crater of planet.craters) {
    const cx = centre + Math.cos(crater.angle) * crater.distance * radius;
    const cy = centre + Math.sin(crater.angle) * crater.distance * radius;
    const cr = crater.radius * radius;
    ctx.fillStyle = shade(planet.deep, 0.15);
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = shade(planet.accent, 0.1);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // Night side: the half away from the star falls dark.
  const night = ctx.createLinearGradient(centre - radius, centre, centre + radius, centre);
  night.addColorStop(0, 'rgba(0,0,0,0)');
  night.addColorStop(1, 'rgba(0,0,10,0.55)');
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();
  // Atmosphere rim.
  ctx.strokeStyle = planet.accent;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(centre, centre, radius - 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  planetCanvases.set(planet.id, canvas);
  return canvas;
}

/** Draw the ship: a dart silhouette with a flame while the engines fire. */
function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.heading);
  if (ship.thrusting) {
    const flame = 16 + Math.sin(time * 40) * 5;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(-12, 5);
    ctx.lineTo(-12 - flame, 0);
    ctx.lineTo(-12, -5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dfe8f2';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, 9);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, -9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7fd4e8';
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ff5a3c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-10, 9);
  ctx.lineTo(-14, 13);
  ctx.moveTo(-10, -9);
  ctx.lineTo(-14, -13);
  ctx.stroke();
  ctx.restore();
}

/** The top bar: fuel gauge, survey progress, salvage, clock. */
function drawTopBar(ctx, world) {
  const barHeight = 46;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.78)';
  ctx.fillRect(0, 0, VIEW_WIDTH, barHeight);
  ctx.fillStyle = 'rgba(127, 212, 232, 0.25)';
  ctx.fillRect(0, barHeight, VIEW_WIDTH, 2);

  ctx.textBaseline = 'middle';
  // Fuel.
  ctx.fillStyle = '#9fb4c8';
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('FUEL', 16, 16);
  const fuelWidth = 220;
  const fuelRatio = world.ship.fuel / FUEL_MAX;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(70, 8, fuelWidth, 16);
  ctx.fillStyle = fuelRatio > 0.25 ? '#5ad67a' : '#ff5a3c';
  if (world.ship.fuel <= FUEL_LOW_ALARM && Math.floor(world.timeLeft * 2) % 2 === 0) {
    ctx.fillStyle = '#ff5a3c';
  }
  ctx.fillRect(70, 8, fuelWidth * fuelRatio, 16);
  ctx.fillStyle = '#e8f2f8';
  ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${Math.ceil(world.ship.fuel)}`, 298, 16);

  // Survey data, the goal figure.
  ctx.fillStyle = '#9fb4c8';
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SURVEY', 360, 16);
  const goalWidth = 220;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(430, 8, goalWidth, 16);
  ctx.fillStyle = '#7fd4e8';
  ctx.fillRect(430, 8, goalWidth * Math.min(1, world.surveyData / GOAL_SURVEY_DATA), 16);
  ctx.fillStyle = '#e8f2f8';
  ctx.fillText(`${world.surveyData} / ${GOAL_SURVEY_DATA}`, 658, 16);

  // Salvage and clock, right aligned.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9fb4c8';
  ctx.fillText('SALVAGE', 960, 16);
  ctx.fillStyle = '#ffd27f';
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${world.salvage} cr`, 1040, 16);
  ctx.fillStyle = '#9fb4c8';
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('TIME', 1090, 16);
  const minutes = Math.floor(Math.max(0, world.timeLeft) / 60);
  const seconds = Math.floor(Math.max(0, world.timeLeft) % 60);
  ctx.fillStyle = world.timeLeft < 60 ? '#ff5a3c' : '#e8f2f8';
  ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${minutes}:${String(seconds).padStart(2, '0')}`, 1264, 16);
  ctx.textAlign = 'left';
}

/** The discovery log panel, bottom left. */
function drawLogPanel(ctx, world) {
  const entries = recentEntries(world.logbook, LOG_MAX_ENTRIES);
  const panelX = 12;
  const panelY = VIEW_HEIGHT - 30 - entries.length * 20 - 30;
  const panelWidth = 560;
  const panelHeight = entries.length * 20 + 34;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.78)';
  ctx.fillRect(panelX, panelY, panelWidth, panelHeight);
  ctx.strokeStyle = 'rgba(127, 212, 232, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(panelX + 0.5, panelY + 0.5, panelWidth, panelHeight);
  ctx.fillStyle = '#7fd4e8';
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('DISCOVERY LOG', panelX + 10, panelY + 15);
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  entries.forEach((entry, index) => {
    ctx.fillStyle = entry.kind === 'survey' ? '#bfe9a8' : entry.kind === 'land' ? '#ffd27f' : '#c8d6e2';
    ctx.fillText(entry.text, panelX + 10, panelY + 38 + index * 20);
  });
}

/** The sector map, bottom right: star, worlds, and the ship's arrow. */
function drawMinimap(ctx, world) {
  const mapWidth = 220;
  const mapHeight = 148;
  const mapX = VIEW_WIDTH - mapWidth - 12;
  const mapY = VIEW_HEIGHT - mapHeight - 12;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.78)';
  ctx.fillRect(mapX, mapY, mapWidth, mapHeight);
  ctx.strokeStyle = 'rgba(127, 212, 232, 0.35)';
  ctx.strokeRect(mapX + 0.5, mapY + 0.5, mapWidth, mapHeight);
  ctx.fillStyle = '#7fd4e8';
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('SECTOR MAP', mapX + 10, mapY + 13);
  const scaleX = (mapWidth - 16) / 3600;
  const scaleY = (mapHeight - 34) / 2400;
  const originX = mapX + 8;
  const originY = mapY + 24;
  const toMap = (x, y) => ({ x: originX + x * scaleX, y: originY + y * scaleY });
  const star = toMap(world.sector.star.x, world.sector.star.y);
  ctx.fillStyle = '#ffd27f';
  ctx.beginPath();
  ctx.arc(star.x, star.y, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of world.sector.planets) {
    const point = toMap(planet.x, planet.y);
    ctx.fillStyle = planet.scanned ? '#5ad67a' : planet.accent;
    ctx.beginPath();
    ctx.arc(point.x, point.y, planet.scanned ? 3.5 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const shipPoint = toMap(world.ship.x, world.ship.y);
  ctx.save();
  ctx.translate(shipPoint.x, shipPoint.y);
  ctx.rotate(world.ship.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, 4);
  ctx.lineTo(-5, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Scan range ring around the ship.
  ctx.strokeStyle = 'rgba(127, 212, 232, 0.3)';
  ctx.beginPath();
  ctx.arc(shipPoint.x, shipPoint.y, SCAN_RANGE * scaleX, 0, Math.PI * 2);
  ctx.stroke();
}

/** Target readout for the selected or hovered planet, top left. */
function drawTargetReadout(ctx, world) {
  const planet = world.selectedPlanet ?? world.hoverPlanet;
  if (!planet) return;
  const distance = Math.hypot(planet.x - world.ship.x, planet.y - world.ship.y);
  const lines = [
    `${planet.name} — ${planet.kind}`,
    `Resource: ${planet.resource} · Richness ${'◆'.repeat(planet.richness)}${'◇'.repeat(5 - planet.richness)}`,
    planet.hazard ? `⚠ ${planet.hazard} — scan costs extra fuel` : null,
    planet.scanned
      ? 'Surveyed ✓'
      : distance <= SCAN_RANGE + planet.radius
        ? 'In scan range — press E or click'
        : `${Math.round(distance)}u away — fly closer to scan`,
  ].filter(Boolean);
  const boxWidth = 330;
  const boxHeight = lines.length * 20 + 16;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.78)';
  ctx.fillRect(12, 56, boxWidth, boxHeight);
  ctx.strokeStyle = planet.scanned ? 'rgba(90, 214, 122, 0.5)' : 'rgba(127, 212, 232, 0.35)';
  ctx.strokeRect(12.5, 56.5, boxWidth, boxHeight);
  ctx.textBaseline = 'middle';
  lines.forEach((line, index) => {
    ctx.fillStyle = index === 0 ? '#e8f2f8' : index === 2 && planet.hazard ? '#ff9a3d' : '#c8d6e2';
    ctx.font = index === 0 ? '700 14px "Segoe UI", system-ui, sans-serif' : '13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(line, 24, 56 + 18 + index * 20);
  });
}

/** The discovery banner that lands the moment, centre screen. */
function drawDiscoveryFlash(ctx, world) {
  if (world.discoveryFlash <= 0) return;
  const alpha = Math.min(1, world.discoveryFlash);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
  const width = ctx.measureText(world.discoveryText).width + 48;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.82)';
  ctx.fillRect((VIEW_WIDTH - width) / 2, 96, width, 44);
  ctx.strokeStyle = '#5ad67a';
  ctx.lineWidth = 2;
  ctx.strokeRect((VIEW_WIDTH - width) / 2 + 1, 97, width - 2, 42);
  ctx.fillStyle = '#bfe9a8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.discoveryText, VIEW_WIDTH / 2, 119);
  ctx.restore();
  ctx.textAlign = 'left';
}

/** A full-screen veil with a centred title, lines and a prompt. */
function drawOverlay(ctx, title, lines, prompt, accent, veilAlpha) {
  ctx.fillStyle = `rgba(4, 8, 18, ${veilAlpha ?? 0.7})`;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = '800 54px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(title, VIEW_WIDTH / 2, 210);
  ctx.fillStyle = '#e8f2f8';
  ctx.font = '17px "Segoe UI", system-ui, sans-serif';
  lines.forEach((line, index) => ctx.fillText(line, VIEW_WIDTH / 2, 290 + index * 30));
  ctx.fillStyle = '#7fd4e8';
  ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(prompt, VIEW_WIDTH / 2, 290 + lines.length * 30 + 40);
  ctx.textAlign = 'left';
}

/** Draw the whole frame for the world's current screen. */
export function drawWorld(ctx, world, time) {
  const camera = world.camera;
  const zoom = camera.zoom;
  const viewLeft = camera.x - VIEW_WIDTH / 2 / zoom;
  const viewTop = camera.y - VIEW_HEIGHT / 2 / zoom;

  // Deep space.
  const background = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  background.addColorStop(0, '#04060f');
  background.addColorStop(1, '#0a1226');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Parallax starfield: near layers move with the camera, far ones barely do.
  for (const star of world.sector.stars) {
    const parallax = 0.25 + star.layer * 0.25;
    const x = (((star.x - viewLeft * parallax) % (VIEW_WIDTH / zoom) + (VIEW_WIDTH / zoom)) % (VIEW_WIDTH / zoom)) * zoom;
    const y = (((star.y - viewTop * parallax) % (VIEW_HEIGHT / zoom) + (VIEW_HEIGHT / zoom)) % (VIEW_HEIGHT / zoom)) * zoom;
    const alpha = 0.45 + 0.35 * Math.sin(time * 1.5 + star.twinkle);
    ctx.fillStyle = `rgba(232, 242, 248, ${alpha})`;
    ctx.fillRect(x, y, star.size, star.size);
  }

  ctx.save();
  ctx.translate(VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camera.x, -camera.y);

  // The star, with a glow that fills the sector's heart.
  const star = world.sector.star;
  const glow = ctx.createRadialGradient(star.x, star.y, 10, star.x, star.y, 320);
  glow.addColorStop(0, 'rgba(255, 210, 127, 0.85)');
  glow.addColorStop(0.35, 'rgba(255, 170, 80, 0.28)');
  glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(star.x, star.y, 320, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd27f';
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath();
  ctx.arc(star.x - 18, star.y - 20, star.radius * 0.55, 0, Math.PI * 2);
  ctx.fill();

  // Worlds, with labels for the ones worth reaching.
  for (const planet of world.sector.planets) {
    const image = planetCanvas(planet);
    ctx.drawImage(image, planet.x - image.width / 2, planet.y - image.height / 2);
    if (planet.hazard && !planet.scanned) {
      ctx.strokeStyle = 'rgba(255, 154, 61, 0.8)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, planet.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (planet === world.selectedPlanet) {
      ctx.strokeStyle = '#7fd4e8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, planet.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = planet.scanned ? '#bfe9a8' : '#e8f2f8';
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${planet.scanned ? '✓ ' : ''}${planet.name}`, planet.x, planet.y - planet.radius - 8);
    ctx.textAlign = 'left';
  }

  // Scan pulse: a ring racing from the ship to the scanned world.
  if (world.screen === SCREEN_SCANNING && world.scanTarget) {
    const target = world.scanTarget;
    const distance = Math.hypot(target.x - world.ship.x, target.y - world.ship.y);
    const pulseRadius = Math.max(10, distance * world.scanPulse);
    ctx.strokeStyle = 'rgba(127, 212, 232, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(world.ship.x, world.ship.y, pulseRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(127, 212, 232, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(world.ship.x, world.ship.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.strokeStyle = '#7fd4e8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius + 6 + Math.sin(time * 8) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Landed: the ship sits on the world's edge.
  if (world.screen === SCREEN_LANDED && world.landTarget) {
    const planet = world.landTarget;
    const angle = Math.atan2(world.ship.y - planet.y, world.ship.x - planet.x);
    ctx.fillStyle = '#5ad67a';
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(
      `SURVEYING ${planet.name}… ${Math.round(world.landProgress * 100)}%`,
      planet.x,
      planet.y - planet.radius - 30,
    );
    ctx.textAlign = 'left';
  }

  drawShip(ctx, world.ship, time);
  ctx.restore();

  // Speed readout, next to the ship in screen space.
  const speed = Math.round(shipSpeed(world.ship));
  ctx.fillStyle = 'rgba(6, 12, 24, 0.7)';
  ctx.fillRect(12, VIEW_HEIGHT - 210, 150, 26);
  ctx.fillStyle = '#c8d6e2';
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Speed ${speed} u/s`, 22, VIEW_HEIGHT - 197);

  drawTopBar(ctx, world);
  drawTargetReadout(ctx, world);
  drawLogPanel(ctx, world);
  drawMinimap(ctx, world);
  drawDiscoveryFlash(ctx, world);

  // Hints, bottom centre.
  ctx.fillStyle = '#9fb4c8';
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD / arrows — thrust    E — scan    Space — land    Click a world — select & scan    M — mute', VIEW_WIDTH / 2, VIEW_HEIGHT - 16);
  ctx.textAlign = 'left';

  if (world.screen === SCREEN_TITLE) {
    drawOverlay(
      ctx,
      'STARLIGHT SURVEY',
      [
        'Pilot the survey ship SS Kestrel across the Veyl Sector.',
        'Scan nine worlds, log what you find, and bank 220 survey data',
        'before the window closes. Distant worlds pay best — but every',
        'burn of fuel is a choice, and two outer worlds bite back.',
      ],
      'PRESS ENTER OR CLICK TO LAUNCH',
      '#7fd4e8',
      0.55,
    );
  } else if (world.screen === SCREEN_VICTORY) {
    drawOverlay(
      ctx,
      'SURVEY COMPLETE',
      [
        `The Veyl Sector is charted: ${world.surveyData} survey data, ${world.salvage} salvage.`,
        world.endedReason,
        'The Kestrel turns for home with a full logbook.',
      ],
      'PRESS R TO SURVEY AGAIN',
      '#5ad67a',
    );
  } else if (world.screen === SCREEN_GAMEOVER) {
    drawOverlay(
      ctx,
      'MISSION FAILED',
      [
        world.endedReason,
        `Survey data banked: ${world.surveyData} / ${GOAL_SURVEY_DATA} · Salvage: ${world.salvage} cr.`,
        'The sector keeps its secrets — for now.',
      ],
      'PRESS R TO TRY AGAIN',
      '#ff5a3c',
    );
  }
}
