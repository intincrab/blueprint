// Build the site first: npm run site. Uses Playwright and an installed Chromium.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const root = resolve('site/dist');
const csp = JSON.parse(readFileSync(root + '/vercel.json')).headers[0].headers.find(h => h.key === 'Content-Security-Policy').value;
const server = createServer((req, res) => {
  const file = req.url === '/' ? '/index.html' : req.url;
  if (!['/index.html', '/playground.html'].includes(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, {'Content-Type':'text/html', 'Content-Security-Policy':csp});
  res.end(readFileSync(root + file));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
let browser;
try {
  const brave = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser';
  const executablePath = process.env.BLUEPRINT_CHROMIUM || (existsSync(chromium.executablePath()) ? undefined : existsSync(brave) ? brave : undefined);
  browser = await chromium.launch({headless:true, executablePath});
  const page = await browser.newPage({viewport:{width:1440,height:1000}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && m.text().includes('Content Security Policy')) errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/playground.html`);
  await page.waitForSelector('#preview svg');
  const ids = await page.locator('#example option').evaluateAll(opts => opts.map(o => o.value));
  assert.equal(ids.length, 21);
  for (const id of ids) {
    await page.selectOption('#example', id);
    assert.equal(await page.locator('#download').isEnabled(), true, id);
    assert.ok(await page.locator('#preview svg').count() > 0, id);
  }
  await page.selectOption('#example', 'cache');
  const spec = JSON.parse(await page.locator('#editor').inputValue());
  spec.title = 'My edited cache </script><script>window.injected=true</script>';
  await page.fill('#editor', JSON.stringify(spec));
  await page.waitForFunction(() => !document.getElementById('download').disabled);
  assert.equal(await page.locator('#preview-title').textContent(), spec.title);
  assert.equal(await page.evaluate(() => window.injected), undefined);
  await page.fill('#editor', '{');
  await page.waitForFunction(() => document.getElementById('status').dataset.state === 'error');
  assert.equal(await page.locator('#download').isDisabled(), true);
  assert.equal(await page.locator('#preview-title').textContent(), spec.title);
  await page.fill('#editor', JSON.stringify({...spec, parts:[{...spec.parts[0],kind:'missing'}]}));
  await page.waitForFunction(() => document.getElementById('status').textContent.includes('unknown kind'));
  await page.fill('#editor', JSON.stringify(spec));
  await page.waitForFunction(() => !document.getElementById('download').disabled);
  await page.selectOption('#example', 'cdn');
  await page.selectOption('#example', 'cache');
  assert.equal(JSON.parse(await page.locator('#editor').inputValue()).title, spec.title);
  async function exportPage(path) {
    const waiting = page.waitForEvent('download');
    await page.click('#download');
    await (await waiting).saveAs(path);
    const offline = await browser.newContext({offline:true});
    const exported = await offline.newPage();
    await exported.goto('file://' + path);
    await exported.waitForSelector('blueprint-scene svg');
    assert.equal(await exported.evaluate(() => window.injected), undefined);
    return {offline, exported};
  }
  let output = await exportPage('/tmp/blueprint-playground-cache.html');
  assert.equal(await output.exported.title(), spec.title);
  await output.offline.close();
  await page.selectOption('#example', 'cdn');
  output = await exportPage('/tmp/blueprint-playground-cdn.html');
  assert.equal(await output.exported.evaluate(() => !!BLUEPRINT.scenes.cache), true);
  await output.exported.locator('[data-link="cache"]').dispatchEvent('click');
  await output.exported.waitForSelector('button[aria-label^="Back to"]');
  await output.offline.close();
  await page.selectOption('#example', 'cache');
  page.once('dialog', d => d.accept());
  await page.click('#reset');
  assert.notEqual(JSON.parse(await page.locator('#editor').inputValue()).title, spec.title);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload();
  await page.waitForSelector('#preview svg');
  await page.screenshot({path:'/tmp/blueprint-playground-desktop.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.reload();
  await page.waitForSelector('#preview svg');
  await page.screenshot({path:'/tmp/blueprint-playground-mobile.png',fullPage:true});
  assert.deepEqual(errors, []);
  console.log('Passed: 21 examples, live edits, invalid JSON/scene validation, draft switching, reset, safe offline HTML exports, linked scenes, CSP, and mobile width.');
} finally {
  if (browser) await browser.close();
  await new Promise(r => server.close(r));
}
