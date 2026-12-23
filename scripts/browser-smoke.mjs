// Run against a production preview, optionally with BASE_URL pointing at a deployed site.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base = (process.env.BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const browser = await chromium.launch({channel:"chrome",headless:!process.env.DEMO});
try {
  const page = await browser.newPage({ viewport: {width: 320, height: 720}, reducedMotion: 'reduce' });
  await page.goto(base + '/demo.html');
  await page.locator('#next').click();
  assert.equal(await page.locator('progress').getAttribute('value'), '2');
  await page.locator('#prev').click();
  assert.equal(await page.locator('progress').getAttribute('value'), '1');
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  for (const path of ["/","/#/sos","/#/app"]) {
    await page.goto(base + path);
    await page.waitForFunction(() => document.body.innerText.trim().length > 30, null, {timeout:12000});
    await page.evaluate(() => document.fonts.ready.then(()=>true));
    console.log(path, await page.title(), await page.evaluate(()=>document.documentElement.scrollWidth));
    const overflow = await page.evaluate(()=>Array.from(document.querySelectorAll("body *")).filter(el=>el.getBoundingClientRect().right>321).slice(0,10).map(el=>el.tagName+"."+el.getAttribute("class")));
    if (overflow.length) console.log("Layout check",overflow);
    if (process.env.DEMO) await page.waitForTimeout(5000);
  }
  
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
