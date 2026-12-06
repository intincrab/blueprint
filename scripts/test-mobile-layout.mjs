// Build first with npm run site. Check the homepage's responsive navigation.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const brave = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser';
const executablePath = process.env.BLUEPRINT_CHROMIUM || (existsSync(chromium.executablePath()) ? chromium.executablePath() : existsSync(brave) ? brave : undefined);
const browser = await chromium.launch({headless:true, executablePath});
try {
  const page = await browser.newPage({reducedMotion:'reduce'});
  await page.goto(process.env.BLUEPRINT_SITE_URL || pathToFileURL(resolve('site/dist/index.html')).href, {waitUntil:'domcontentloaded'});
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320,360,375,390,414,430,560,600,720,721,768,820,1024,1440]) {
    await page.setViewportSize({width,height:844});
    for (const scrolled of [false,true]) {
      await page.evaluate(scrolled => scrollTo(0, scrolled ? 1200 : 0), scrolled);
      await page.waitForTimeout(100);
      if (width <= 720) {
        assert.equal(await page.locator('#nav-toggle').getAttribute('aria-expanded'), 'false');
        assert.equal(await page.locator('#nav-links').isVisible(), false);
        assert.ok((await page.locator('.bar').boundingBox()).height <= 70, 'Mobile header must stay compact');
        await page.click('#nav-toggle');
        assert.equal(await page.locator('#nav-toggle').getAttribute('aria-expanded'), 'true');
      }
      const geometry = await page.evaluate(() => ({
        width:innerWidth, scroll:document.documentElement.scrollWidth,
        links:[...document.querySelectorAll('.nav a')].filter(e => e.getBoundingClientRect().width).map(e => {
          const r = e.getBoundingClientRect();return {text:e.textContent.trim(),left:r.left,right:r.right};
        })
      }));
      assert.ok(geometry.scroll <= width, `${width}px, scrolled=${scrolled}: page grows to ${geometry.scroll}px`);
      for (const link of geometry.links) assert.ok(link.left >= 0 && link.right <= width, `${width}px: ${link.text} is off screen`);
      for (const name of ['Examples','Playground','Install']) assert.ok(geometry.links.some(l => l.text === name), `${width}px: missing ${name}`);
      if (width <= 720) {
        for (const name of ['How it works','GitHub ↗']) assert.ok(geometry.links.some(l => l.text === name));
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#nav-links').isVisible(), false);
        assert.equal(await page.locator('#nav-toggle').evaluate(e => e === document.activeElement), true);
      }
    }
  }
  await page.setViewportSize({width:375,height:844});
  await page.evaluate(() => scrollTo(0,0));
  await page.waitForTimeout(300);
  await page.screenshot({path:'/tmp/blueprint-mobile-nav.png'});
  await page.click('#nav-toggle');
  await page.screenshot({path:'/tmp/blueprint-mobile-menu-open.png'});
  await page.locator('#nav-links a[href="#examples"]').click();
  assert.equal(await page.locator('#nav-links').isVisible(), false, 'Link selection closes menu');
  await page.click('#nav-toggle');
  await page.mouse.click(5, 400);
  assert.equal(await page.locator('#nav-links').isVisible(), false, 'Outside click closes menu');
  await page.click('#nav-toggle');
  await page.setViewportSize({width:1024,height:844});
  assert.equal(await page.locator('#nav-toggle').isVisible(), false);
  assert.equal(await page.locator('#nav-links').isVisible(), true);
  await page.setViewportSize({width:375,height:844});
  await page.waitForFunction(() => getComputedStyle(document.getElementById('nav-links')).display === 'none');
  assert.equal(await page.locator('#nav-toggle').getAttribute('aria-expanded'), 'false', 'Resize resets disclosure');
  console.log('Passed: compact header, menu links, Escape/focus, outside click, link dismissal, resize, and no overflow at 14 widths.');
} finally { await browser.close(); }
