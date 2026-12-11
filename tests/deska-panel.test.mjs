import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { compareQuotes } from '../deska-panel/compare.mjs';
import { demoQuotes } from '../deska-panel/fixtures.mjs';
import { readPreference, savePreference } from '../deska-panel/preferences.mjs';

const panel = new URL('../deska-panel/', import.meta.url);
const read = (path) => readFile(new URL(path, panel), 'utf8');

test('the fixture matches the static demo and the local quote form', async () => {
  const [demo, workflow] = await Promise.all([
    readFile(new URL('../src/main.ts', import.meta.url), 'utf8'),
    readFile(new URL('../src/workflow.ts', import.meta.url), 'utf8'),
  ]);
  const entries = [...demo.matchAll(/name: '([^']+)', price: '\$([\d,]+) MXN', scope: '(\d+) semanas · ((?:no )?incluye) trámite con CFE'/g)];
  assert.deepEqual(demoQuotes.map(({ name, totalMxn, weeks, includesCfe }) => [name, totalMxn, weeks, includesCfe]),
    entries.map(([, name, total, weeks, cfe]) => [name, Number(total.replaceAll(',', '')), Number(weeks), cfe === 'incluye']));
  assert.ok(demoQuotes.every(({ warranty }) => workflow.includes(warranty)));
});

test('the CFE requirement marks offers without removing or mutating them', () => {
  const input = demoQuotes.toReversed();
  const required = compareQuotes(input, true);
  assert.deepEqual(required.sorted.map(({ totalMxn }) => totalMxn), [72000, 79000, 84000]);
  assert.deepEqual(required.sorted.map(({ meetsRequirement }) => meetsRequirement), [false, true, true]);
  assert.equal(required.lowestOverall[0].id, 'solar-loma');
  assert.equal(required.lowestEligible[0].id, 'voltio-verde');
  assert.equal(compareQuotes(input, false).lowestEligible[0].id, 'solar-loma');
  assert.equal(input[0].id, 'estudio-casa-solar');
  assert.equal('meetsRequirement' in input[0], false);
});

test('ties are stable and no offers or matches remain empty', () => {
  const [first, second] = demoQuotes;
  assert.deepEqual(compareQuotes([], true), { sorted: [], lowestOverall: [], lowestEligible: [] });
  assert.deepEqual(compareQuotes([first], true).lowestEligible, []);
  const tied = compareQuotes([{ ...second, totalMxn: first.totalMxn }, first], false);
  assert.deepEqual(tied.lowestOverall.map(({ id }) => id), ['solar-loma', 'voltio-verde']);
  assert.deepEqual(tied.lowestEligible, tied.lowestOverall);
});

test('preferences default to true and persist only the versioned CFE flag', async () => {
  const data = new Map();
  const storage = { get: async (key) => data.get(key) ?? null, set: async (key, value) => data.set(key, value) };
  assert.equal(await readPreference(storage), true);
  await savePreference(storage, false);
  assert.deepEqual(data.get('preferences'), { schemaVersion: 1, requiresCfe: false });
  assert.equal(await readPreference(storage), false);
  for (const corrupt of [{ schemaVersion: 2, requiresCfe: true }, { schemaVersion: 1, requiresCfe: 'false' }]) {
    data.set('preferences', corrupt);
    await assert.rejects(readPreference(storage), /Unsupported preferences/);
  }
  await assert.rejects(readPreference({ get: async () => { throw new Error('offline storage'); } }), /offline storage/);
});

test('package entry, assets and dependencies are local and the manifest has no access grants', async () => {
  const manifest = JSON.parse(await read('panel.json'));
  assert.deepEqual(manifest.permissions, []);
  assert.deepEqual(manifest.network, []);
  for (const capability of ['agent', 'embeds', 'signedInEmbeds', 'account']) assert.equal(capability in manifest, false);
  const names = await readdir(panel);
  const html = await read(manifest.contributes.panel.entry);
  assert.ok(names.includes(manifest.icon));
  for (const [, path] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (path !== '/__deska/sdk.js') assert.ok(names.includes(path), `Unexpected asset: ${path}`);
  }
  const app = await read('app.js');
  for (const [, path] of app.matchAll(/from '\.\/([^']+)'/g)) assert.ok(names.includes(path), `Missing module: ${path}`);
  assert.doesNotMatch(app, /\b(?:localStorage|sessionStorage|fetch|XMLHttpRequest)\b/);
});
