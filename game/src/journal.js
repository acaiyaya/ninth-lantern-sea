import { SPECIES } from './species.js';

export function createJournal() {
  return { entries: {}, best: null };
}

export function recordCatch(journal, landed) {
  const previous = journal.entries[landed.id];
  const entry = { count: (previous?.count ?? 0) + 1, bestKg: Math.max(previous?.bestKg ?? 0, landed.kg) };
  return {
    entries: { ...journal.entries, [landed.id]: entry },
    best: (journal.best?.kg ?? 0) >= landed.kg ? journal.best : { ...landed },
  };
}

export function discoveredCount(journal) {
  return Object.keys(journal.entries).length;
}

export function journalGridCells(journal) {
  return SPECIES.map(species => ({ species, entry: journal.entries[species.id] ?? null }));
}

export function bestCatch(journal) {
  return journal.best;
}
