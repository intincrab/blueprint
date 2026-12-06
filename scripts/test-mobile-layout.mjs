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
      const geometry = await page.evaluate(() => ({
        width:innerWidth, scroll:document.documentElement.scrollWidth,
        links:[...document.querySelectorAll('.nav a')].filter(e => e.getBoundingClientRect().width).map(e => {
          const r = e.getBoundingClientRect();return {text:e.textContent.trim(),left:r.left,right:r.right};
        })
      }));
      assert.ok(geometry.scroll <= width, `${width}px, scrolled=${scrolled}: page grows to ${geometry.scroll}px`);
      for (const link of geometry.links) assert.ok(link.left >= 0 && link.right <= width, `${width}px: ${link.text} is off screen`);
      for (const name of ['Examples','Playground','Install']) assert.ok(geometry.links.some(l => l.text === name), `${width}px: missing ${name}`);
    }
  }
  await page.setViewportSize({width:375,height:844});
  await page.evaluate(() => scrollTo(0,0));
  await page.waitForTimeout(300);
  await page.screenshot({path:'/tmp/blueprint-mobile-nav.png'});
  console.log('Passed: no horizontal overflow and all main links visible at 14 widths, before and after scrolling.');
} finally { await browser.close(); }
