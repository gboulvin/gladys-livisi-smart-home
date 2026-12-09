// Consistency checks between `gladys-assistant-integration.json` and the code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SCENE_ACTIONS_FOR_TEST, WIDGETS_FOR_TEST } from './manifest-helpers.js';
import { DEFAULT_CONFIG } from '../src/config.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const indexSource = await readFile(new URL('../index.js', import.meta.url), 'utf8');

const keysOf = (list) => (list ?? []).map((entry) => entry.key);
const LANGUAGES = ['en', 'fr', 'de', 'es'];

function minGladysVersion() {
  const match = manifest.gladys_version.match(/>=\s*(\d+)\.(\d+)\.(\d+)/);
  assert.ok(match, 'gladys_version must declare a minimum version');
  return match.slice(1).map(Number);
}

const isAtLeast = (version, required) => {
  for (let i = 0; i < required.length; i += 1) {
    if (version[i] !== required[i]) return version[i] > required[i];
  }
  return true;
};

// Every multi-language object of the manifest: objects holding an `en` key.
function* multiLanguageTexts(node, path = '') {
  if (Array.isArray(node)) {
    for (const [i, item] of node.entries()) yield* multiLanguageTexts(item, `${path}[${i}]`);
  } else if (node && typeof node === 'object') {
    if (typeof node.en === 'string') yield [path, node];
    else for (const [k, v] of Object.entries(node)) yield* multiLanguageTexts(v, `${path}.${k}`);
  }
}

test('every manifest action has an onAction handler in index.js', () => {
  for (const key of keysOf(manifest.actions)) {
    assert.ok(indexSource.includes(`onAction('${key}'`), `manifest action "${key}" has no handler`);
  }
});

test('the integration only uses the local network', () => {
  assert.deepEqual(manifest.transports, ['local']);
});

test('categories and capabilities require recent Gladys versions', () => {
  assert.ok(isAtLeast(minGladysVersion(), [5, 1, 0]), `got "${manifest.gladys_version}"`);
});

test('every scene_actions key has a handler, and vice versa', () => {
  const declared = keysOf(manifest.scene_actions);
  assert.deepEqual(Object.keys(SCENE_ACTIONS_FOR_TEST).sort(), [...declared].sort());
});

test('every widgets key has a handler, and vice versa', () => {
  assert.deepEqual(Object.keys(WIDGETS_FOR_TEST).sort(), keysOf(manifest.widgets).sort());
});

test('config_schema defaults stay consistent with DEFAULT_CONFIG', () => {
  for (const field of manifest.config_schema.filter((f) => f.type !== 'section')) {
    assert.ok(field.key in DEFAULT_CONFIG, `${field.key} missing from DEFAULT_CONFIG`);
    if (field.default !== undefined) assert.equal(DEFAULT_CONFIG[field.key], field.default);
  }
});

test('section fields are purely presentational', () => {
  for (const section of manifest.config_schema.filter((f) => f.type === 'section')) {
    assert.equal(section.required, undefined);
    assert.equal(section.default, undefined);
    assert.ok(!(section.key in DEFAULT_CONFIG));
    for (const link of section.links ?? []) assert.match(link.url, /^https:\/\//);
  }
});

test('the manifest version is the package version, and the image is tagged with it', () => {
  assert.equal(manifest.version, pkg.version);
  assert.ok(manifest.docker_image.endsWith(`:${manifest.version}`));
});

test('the catalog description holds 10 to 100 characters per language', () => {
  for (const lang of LANGUAGES) {
    const text = manifest.description[lang];
    assert.ok(text, `description.${lang} is missing`);
    assert.ok(text.length >= 10 && text.length <= 100, `description.${lang}: ${text.length}`);
  }
});

test('every multi-language text is written in en, fr, de and es', () => {
  let count = 0;
  for (const [path, text] of multiLanguageTexts(manifest)) {
    count += 1;
    for (const lang of LANGUAGES) assert.ok(text[lang], `${path}.${lang} is missing`);
  }
  assert.ok(count > 20, 'the manifest holds many texts');
});

test('the launch descriptions were replaced by real ones', () => {
  assert.ok(!/pour Gladys Assistant\.$/.test(manifest.description.fr));
  assert.ok(!/für Gladys Assistant\.$/.test(manifest.description.de));
  assert.ok(!/para Gladys Assistant\.$/.test(manifest.description.es));
});

test('the password is a secret field and dynamic selects have no static options', () => {
  assert.equal(manifest.config_schema.find((f) => f.key === 'password').type, 'secret');
  const fields = [...manifest.scene_triggers, ...manifest.scene_actions].flatMap(
    (i) => i.fields ?? [],
  );
  for (const field of fields.filter((f) => f.source !== undefined)) {
    assert.equal(field.source, 'devices');
    assert.equal(field.options, undefined);
  }
});
