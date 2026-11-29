/**
 * First visit only: add the Wonder Origins library layers and switch them on,
 * so a new viewer lands with Wonder visible. After that the viewer's own
 * choices (DATA LAYERS ▸ Library) win; this never runs again in that browser.
 */
import registry from '../../wonder/layers.json' with { type: 'json' };

export const WONDER_SEED_KEY = 'gev:wonder:seeded:v1';
const LIBRARY_KEY = 'gev:library:v1';

export function wonderLayerIds() {
  return registry.layers.map((layer) => layer.id);
}

/**
 * @param {Storage|null|undefined} storage
 * @returns {boolean} Whether this call seeded the selection.
 */
export function seedWonderLibrary(storage = globalThis.localStorage) {
  try {
    if (!storage || storage.getItem(WONDER_SEED_KEY)) return false;
    const current = JSON.parse(storage.getItem(LIBRARY_KEY) || 'null') || {};
    const added = Array.isArray(current.added) ? [...current.added] : [];
    const on = Array.isArray(current.on) ? [...current.on] : [];
    for (const id of wonderLayerIds()) {
      if (!added.includes(id)) added.push(id);
      if (!on.includes(id)) on.push(id);
    }
    storage.setItem(LIBRARY_KEY, JSON.stringify({ added, on }));
    storage.setItem(WONDER_SEED_KEY, new Date().toISOString());
    return true;
  } catch {
    return false;
  }
}
