/* Tests for the hide catalog and the per-site settings. Run: node rules.test.mjs

   - rules.js is a plain content-script global, not a module, so it is read and
     evaluated here rather than imported.
   - The migration is the part worth pinning: an install that stored one flat
     set of ticks for every site must carry on hiding exactly what it hid, on
     every site, until a site is changed on its own. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = vm.createContext({});
vm.runInContext(readFileSync(new URL('./rules.js', import.meta.url), 'utf8'), ctx);
// Function declarations land on the context; a top-level `const` does not, so
// the catalog itself has to be read back by evaluating its name.
const { readDeclutterSettings, readDeclutterFor, withSiteChoice, siteKey, rulesForHost, defaultDeclutter } = ctx;
const HIDE_RULES = vm.runInContext('HIDE_RULES', ctx);

let passed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { console.error(`  FAIL ${name}\n       ${e.message}`); process.exitCode = 1; }
};

console.log('catalog');

test('every rule has an id, a label and at least one site', () => {
  for (const rule of HIDE_RULES) {
    assert.ok(rule.id && rule.label, JSON.stringify(rule).slice(0, 60));
    assert.ok(Object.keys(rule.sites).length > 0, rule.id);
  }
});

test('ids are unique', () => {
  const ids = HIDE_RULES.map(r => r.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('twitter.com and x.com are the same site', () => {
  assert.equal(siteKey('twitter.com'), 'x.com');
  assert.equal(siteKey('www.x.com'), 'x.com');
  assert.equal(siteKey('m.youtube.com'), 'youtube.com');
  assert.equal(siteKey('example.com'), null);
});

test('a site is only offered the groups it actually has', () => {
  const x = rulesForHost('x.com').map(r => r.id);
  const yt = rulesForHost('youtube.com').map(r => r.id);
  assert.ok(yt.includes('comments'), yt.join(','));
  assert.ok(!x.includes('comments'), `x.com was offered: ${x.join(',')}`);
});

console.log('migration from the one-global-setting install');

test('an old flat setting still applies to every site', () => {
  const old = { feeds: true, reels: false };
  for (const site of ['youtube.com', 'x.com', 'reddit.com']) {
    const got = readDeclutterFor(old, site);
    assert.equal(got.feeds, true, site);
    assert.equal(got.reels, false, site);
  }
});

test('an unset install falls back to the built-in defaults', () => {
  assert.deepEqual(readDeclutterFor(undefined, 'youtube.com'), defaultDeclutter());
  assert.deepEqual(readDeclutterFor({}, 'x.com'), defaultDeclutter());
});

console.log('per-site choices');

test('turning a group off on one site leaves the others alone', () => {
  const stored = withSiteChoice({ feeds: true }, 'youtube.com', 'feeds', false);
  assert.equal(readDeclutterFor(stored, 'youtube.com').feeds, false);
  assert.equal(readDeclutterFor(stored, 'x.com').feeds, true);
  assert.equal(readDeclutterFor(stored, 'reddit.com').feeds, true);
});

test('two sites hold opposite answers at once', () => {
  let stored = withSiteChoice(undefined, 'youtube.com', 'feeds', true);
  stored = withSiteChoice(stored, 'x.com', 'feeds', false);
  assert.equal(readDeclutterFor(stored, 'youtube.com').feeds, true);
  assert.equal(readDeclutterFor(stored, 'x.com').feeds, false);
});

test('a second change to one site keeps the first', () => {
  let stored = withSiteChoice(undefined, 'youtube.com', 'feeds', false);
  stored = withSiteChoice(stored, 'youtube.com', 'reels', false);
  const got = readDeclutterFor(stored, 'youtube.com');
  assert.equal(got.feeds, false);
  assert.equal(got.reels, false);
});

test('writing a choice never loses another site', () => {
  let stored = withSiteChoice(undefined, 'x.com', 'feeds', false);
  stored = withSiteChoice(stored, 'reddit.com', 'feeds', false);
  stored = withSiteChoice(stored, 'youtube.com', 'feeds', false);
  assert.deepEqual(Object.keys(stored.sites).sort(), ['reddit.com', 'x.com', 'youtube.com']);
});

test('an unknown group id in storage is ignored, not adopted', () => {
  const stored = { sites: { 'youtube.com': { somethingGone: true } } };
  assert.ok(!('somethingGone' in readDeclutterFor(stored, 'youtube.com')));
});

test('the defaults survive a round trip through a site change', () => {
  const stored = withSiteChoice({ feeds: true, reels: false }, 'x.com', 'feeds', false);
  assert.equal(stored.defaults.feeds, true);
  assert.equal(stored.defaults.reels, false);
});

console.log(`\n${passed} passed`);
