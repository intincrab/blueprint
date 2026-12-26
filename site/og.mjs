#!/usr/bin/env node
// Render the site's share card (Open Graph / Twitter / Discord / Slack): site/og.png, 1200×630.
//   NODE_PATH=<playwright>/node_modules node site/og.mjs
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { launchChromium } from '../scripts/lib/chromium.mjs';
import { readScenes, sceneScript } from '../scripts/lib/scene-file.mjs';
import { drawMachine, runMachines, MACHINE_CSS, HATCH, FONTS } from './machine.mjs';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..');
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('playwright-core'); }

const BP = require('../runtime/blueprint.js');

const html = `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="${FONTS}">
<style>
:root{--ink:#1f3fbf;--red:#d92c23;--paper:#fff;--pen:'Nixie One',serif}
*{box-sizing:border-box}
html,body{margin:0;width:1200px;height:630px;overflow:hidden}
body{position:relative;background:#fff;color:var(--ink);font-family:'Familjen Grotesk',sans-serif}
.mach{position:absolute;left:0;bottom:0;width:1200px;height:192px}
.copy{position:absolute;left:56px;top:50px;width:560px}
.mark{display:flex;align-items:center;gap:12px;font:36px/1 var(--pen);-webkit-text-stroke:.7px;letter-spacing:-.03em}
.mark svg{width:38px;height:38px}
h1{margin:42px 0 0;font:400 73px/1.02 var(--pen);letter-spacing:-.045em;-webkit-text-stroke:1.2px;white-space:nowrap}
h1 span{display:block}
p{margin:20px 0 0;font-size:25px;line-height:1.35;color:#142a86;max-width:20em}
.sheet{position:absolute;left:660px;top:38px;width:640px}
.sheet .bp-svg{border-radius:0!important}
${MACHINE_CSS}
</style>
${HATCH}
${drawMachine(BP, 'floor')}
<div class="copy">
  <div class="mark"><svg viewBox="0 0 32 32" fill="none" stroke="#1f3fbf" stroke-width="3" stroke-linecap="round"><path d="M14.4 3 L8 28"/><circle cx="18.6" cy="20.4" r="7.2"/><circle cx="18.6" cy="20.4" r="2.6" fill="#d92c23" stroke="none"/></svg>blueprint</div>
  <h1><span>Ask how it works.</span><span>Get the drawing.</span></h1>
  <p>A Claude Code skill that answers with an animated patent sheet.</p>
</div>
<div class="sheet" id="sheet"></div>
<script src="${pathToFileURL(join(root, 'runtime/blueprint.js'))}"></script>
<script>${sceneScript(readScenes(join(root, 'examples/small/cache.js')))}</script>
<script>
(${runMachines})(true);
window.ready = document.fonts.ready
  .then(() => Promise.all(['400 73px "Nixie One"', '400 25px "Familjen Grotesk"', '500 12px "IBM Plex Mono"'].map(f => document.fonts.load(f))))
  .then(() => { const c = BLUEPRINT.mount(document.getElementById('sheet'), BLUEPRINT.scenes.cache, { play: 'still', controls: false, font: false }); c.seek(c.timeline.total); return true; });
</script>`;

// Start the browser before making the temp folder, so a failed start leaves nothing behind.
const browser = await launchChromium(pw).catch(e => { console.error(e.message); process.exit(1); });
const work = mkdtempSync(join(tmpdir(), 'bp-og-'));
try {
  writeFileSync(join(work, 'og.html'), html);
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(join(work, 'og.html')).href);
  await page.evaluate(() => window.ready);
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(here, 'og.png'), type: 'png' });
} finally {
  await browser.close().catch(() => {});
  rmSync(work, { recursive: true, force: true });
}
console.log('wrote ' + join(here, 'og.png'));
