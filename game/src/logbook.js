// The discovery log: every world surveyed or landed on, in the order it
// happened, written in the fiction's voice.

/** A fresh, empty log. */
export function createLogbook() {
  return { entries: [] };
}

/** Add an entry; keep only the newest few for the HUD panel. */
export function logDiscovery(logbook, text, kind) {
  logbook.entries.push({ text, kind: kind ?? 'info' });
  if (logbook.entries.length > 40) logbook.entries.shift();
}

/** The newest entries, oldest first, for the log panel. */
export function recentEntries(logbook, count) {
  return logbook.entries.slice(-count);
}

/** How many worlds have been surveyed so far. */
export function surveyedCount(logbook) {
  return logbook.entries.filter((entry) => entry.kind === 'survey').length;
}
