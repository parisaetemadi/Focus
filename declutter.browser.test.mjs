/* Loads the real unpacked extension in Chromium and serves stand-in pages for
   youtube.com and x.com, so the content script runs for real against markup
   shaped like theirs. Run: node declutter.browser.test.mjs

   - What rules.test.mjs cannot show: that a setting written to storage
     actually reaches an open tab, changes only that site, and does it without
     the extension or the page being reloaded.
   - Extensions need headed Chromium or --headless=new; the old headless mode
     loads no extension at all and every check passes vacuously.
   - Needs playwright. It skips with a message rather than failing when that
     is not installed, since the extension itself has no dependencies. */
let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.log('skipped: playwright not installed (npm i -D playwright)');
  process.exit(0);
}
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const EXT = new URL('.', import.meta.url).pathname.replace(/\/$/, '');
const profile = mkdtempSync(join(tmpdir(), 'focus-'));

const YT = `<!doctype html><html><head><title>YouTube</title></head><body>
  <ytd-browse page-subtype="home"><div id="contents">THE FEED</div></ytd-browse>
  <ytd-reel-shelf-renderer>SHORTS SHELF</ytd-reel-shelf-renderer>
</body></html>`;
const X = `<!doctype html><html><head><title>X</title></head><body>
  <div data-testid="primaryColumn"><div aria-label="Timeline: Your Home Timeline">THE TIMELINE</div></div>
</body></html>`;

const ctx = await chromium.launchPersistentContext(profile, {
  headless: false,
  args: ['--headless=new', `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-sandbox']
});
await ctx.route('https://www.youtube.com/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: YT }));
await ctx.route('https://x.com/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: X }));

// Storage has to be written from an extension page: a content script runs in
// an isolated world and the page itself has no chrome.* at all.
// Chrome derives an unpacked extension's id from its path: sha256 of the
// directory, first 16 bytes, each hex digit shifted into a-p. The MV3 service
// worker starts lazily, so waiting for it to appear would hang.
const extId = createHash('sha256').update(EXT).digest('hex').slice(0, 32)
  .replace(/[0-9a-f]/g, c => String.fromCharCode(97 + parseInt(c, 16)));
const admin = await ctx.newPage();
await admin.goto(`chrome-extension://${extId}/popup.html`);
const setDeclutter = value => admin.evaluate(v => chrome.storage.local.set({ declutter: v }), value);

const shown = async (page, sel) => page.evaluate(s => {
  const n = document.querySelector(s);
  return n ? getComputedStyle(n).display !== 'none' : null;
}, sel);

const yt = await ctx.newPage();
await yt.goto('https://www.youtube.com/');
const x = await ctx.newPage();
await x.goto('https://x.com/');
await yt.waitForTimeout(600);

let failed = 0;
async function check(name, wantYt, wantX) {
  const gotYt = await shown(yt, '#contents');
  const gotX = await shown(x, '[aria-label^="Timeline"]');
  const ok = gotYt === wantYt && gotX === wantX;
  if (!ok) failed++;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name} — youtube feed shown: ${gotYt} (want ${wantYt}), x timeline shown: ${gotX} (want ${wantX})`);
}

// Nothing stored: the built-in defaults, which leave both feeds alone.
await check('an untouched install hides neither feed', true, true);

// Hide feeds on YouTube only — exactly what was asked for.
await setDeclutter({ defaults: { feeds: false }, sites: { 'youtube.com': { feeds: true } } });
await yt.waitForTimeout(500);
await check('feeds off on youtube leaves x alone', false, true);

// Flip it: X hidden, YouTube visible.
await setDeclutter({ defaults: { feeds: false }, sites: { 'x.com': { feeds: true } } });
await yt.waitForTimeout(500);
await check('and the other way round, with no reload', true, false);

// An old install's flat settings must still hide on both.
await setDeclutter({ feeds: true });
await yt.waitForTimeout(500);
await check('an old install\'s one setting still covers every site', false, false);

await ctx.close();
console.log(failed ? `\n${failed} failed` : '\n4 passed');
process.exitCode = failed ? 1 : 0;
