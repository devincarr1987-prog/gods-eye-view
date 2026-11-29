// Wonder Origins smoke test: the registry, GeoJSON, presets, graph and
// rotation snapshot stay valid, and the library entries stay in sync.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import registry from '../../wonder/layers.json' with { type: 'json' };
import presets from '../../wonder/presets.json' with { type: 'json' };
import ontology from '../../wonder/data/ontology.json' with { type: 'json' };
import rotation from '../../wonder/data/rotation.json' with { type: 'json' };
import { CITY_POIS } from '../cityPois.js';
import { LIBRARY_MANIFESTS } from '../library/catalog.js';
import ledger from '../library/ledger.json' with { type: 'json' };
import { seedWonderLibrary, WONDER_SEED_KEY } from './seed.js';
import { layoutGraph, validateGraph } from './graph.js';

const ARKANSAS = [-94.62, 33.0, -89.64, 36.5];
const inside = ([lon, lat], [w, s, e, n]) =>
  lon >= w && lon <= e && lat >= s && lat <= n;

test('every Wonder layer is a valid Data Library entry with a share token', () => {
  for (const layer of registry.layers) {
    const entry = LIBRARY_MANIFESTS.find((m) => m.id === layer.id);
    assert.ok(entry, `${layer.id} is in the catalog`);
    assert.equal(entry.title, layer.title);
    assert.ok(
      ledger.some(([id]) => id === layer.id),
      `${layer.id} has a token`,
    );
  }
  assert.deepEqual(
    registry.layers.map((l) => l.title),
    ['Wonder: NAIP Aerial', 'Wonder: Places', 'Wonder: Air'],
  );
});

test('stock library entries are untouched alongside Wonder ones', () => {
  for (const id of ['naip', 'ar-statewide-imagery', 'eia-power-plants'])
    assert.ok(
      LIBRARY_MANIFESTS.some((m) => m.id === id),
      id,
    );
});

test('Wonder GeoJSON points are real, cited and in Arkansas', () => {
  for (const layer of registry.layers.filter((l) => l.file)) {
    const fc = JSON.parse(
      fs.readFileSync(new URL(`../../wonder/${layer.file}`, import.meta.url)),
    );
    assert.equal(fc.type, 'FeatureCollection');
    assert.ok(fc.features.length > 0);
    for (const f of fc.features) {
      assert.equal(f.geometry.type, 'Point');
      assert.ok(
        inside(f.geometry.coordinates, ARKANSAS),
        `${f.properties.name} in Arkansas`,
      );
      assert.ok(f.properties.name && f.properties.source, 'named and cited');
      assert.equal(f.properties.geocoded, false);
    }
  }
});

test('the Lake Country preset is a CITY_POIS preset centred on Greers Ferry Lake', () => {
  const lake = CITY_POIS['wonder-lake-country'];
  assert.ok(lake);
  assert.equal(lake.name, 'Wonder: Lake Country');
  const [first] = lake.pois;
  assert.ok(
    Math.abs(first.lat - 35.5674) < 0.01 &&
      Math.abs(first.lon + 92.1689) < 0.01,
  );
  for (const id of ['austin', 'nyc', 'tokyo'])
    assert.ok(CITY_POIS[id], `stock ${id} kept`);
  assert.equal(
    presets.presets.length,
    Object.keys(CITY_POIS).filter((k) => k.startsWith('wonder-')).length,
  );
});

test("Inside God's Eye graph cites a source for every node and link", () => {
  assert.deepEqual(validateGraph(ontology), []);
  const pos = layoutGraph(ontology);
  assert.equal(pos.size, ontology.nodes.length);
  const text = JSON.stringify(ontology).toLowerCase();
  assert.ok(!/\$\s?\d/.test(text), 'no dollar figures');
});

test('rotation snapshot is read-only data with no dollar figures', () => {
  assert.ok(rotation.rows.length > 0);
  for (const row of rotation.rows)
    for (const k of ['id', 'agent', 'lane', 'status', 'next'])
      assert.ok(row[k], k);
  assert.ok(!/\$\s?\d/.test(JSON.stringify(rotation)), 'no dollar figures');
});

test('first visit seeds the Wonder layers on, once', () => {
  const store = new Map();
  const storage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
  assert.equal(seedWonderLibrary(storage), true);
  const sel = JSON.parse(store.get('gev:library:v1'));
  assert.deepEqual(
    sel.on,
    registry.layers.map((l) => l.id),
  );
  assert.ok(store.get(WONDER_SEED_KEY));
  store.set('gev:library:v1', JSON.stringify({ added: [], on: [] }));
  assert.equal(
    seedWonderLibrary(storage),
    false,
    "never re-seeds over the viewer's choice",
  );
});

test('generated library files match wonder/layers.json', () => {
  execFileSync(process.execPath, ['scripts/wonder-sync.mjs', '--check'], {
    stdio: 'pipe',
  });
});
