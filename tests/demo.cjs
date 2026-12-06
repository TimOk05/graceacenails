'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
const prefix = '/graceacenails/';
const mime = {'.html':'text/html', '.css':'text/css', '.js':'application/javascript', '.webp':'image/webp', '.svg':'image/svg+xml', '.woff2':'font/woff2'};
async function localResource(url) {
  const requestPath = new URL(url, 'http://localhost').pathname;
  if (!requestPath.startsWith(prefix)) return {status:404};
  const file = path.resolve(root, requestPath.slice(prefix.length) || 'index.html');
  if (!file.startsWith(root + path.sep)) return {status:404};
  try {
    const bytes = await fs.readFile(file);
    return {status:200, contentType:mime[path.extname(file)] || 'application/octet-stream', body:bytes};
  } catch { return {status:404}; }
}
const server = http.createServer(async (req, res) => {
  const result = await localResource(req.url);
  res.writeHead(result.status, {'Content-Type':result.contentType || 'text/plain'}).end(result.body);
});

async function run() {
  const out = process.env.QA_OUTPUT || await fs.mkdtemp(path.join(os.tmpdir(), 'grace-ace-qa-'));
  await fs.mkdir(out, {recursive:true});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || undefined});
    for (const [width, height] of [[390,844],[768,1024],[1440,900]]) {
      const context = await browser.newContext({viewport:{width,height}, reducedMotion:'reduce',permissions:['clipboard-read','clipboard-write']});
      const page = await context.newPage();
      if (process.env.QA_LOCAL_TRANSPORT === 'route') {
        await context.route(origin + '/**', async route => route.fulfill(await localResource(route.request().url())));
      }
      const errors = [];
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', e => errors.push(e.message));
      page.on('requestfailed', r => errors.push(r.url()));
      page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
      await page.goto(origin + prefix, {waitUntil:'networkidle'});
      await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(img => img.decode())); });
      assert.match(await page.title(), /Grace Ace Nails/);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      assert.equal(await page.locator('.book').getAttribute('href'), 'https://booksy.com/en-gb/77995_graceacenails_nail-salon_1033813_bristol');
      assert.match(await page.locator('.studio-strip a').getAttribute('href'), /instagram.com\/graceacenails/);
      await page.screenshot({path:path.join(out,'hero-'+width+'.png')});
      await page.screenshot({path:path.join(out,'page-'+width+'.png'),fullPage:true});
      if (width === 390) {
        const toggle = page.getByRole('button',{name:'Open menu'});
        await toggle.click();
        await page.screenshot({path:path.join(out,'menu-390.png')});
        await page.keyboard.press('Escape');
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
        await toggle.click();
        await page.locator('#mobile-nav').getByText('Services').click();
        assert.equal(await page.locator('#services').evaluate(el => el === document.activeElement), true);
        assert.equal(await page.locator('#mobile-nav').isHidden(), true);
      }
      await page.locator('.hero-actions .primary').click();
      assert.equal(new URL(page.url()).hash, '#art-guide');
      for (const tier of ['2','4','3']) {
        await page.locator('[data-tier="'+tier+'"]').click();
        assert.match(await page.locator('#tier-name').innerText(), new RegExp('Tier ' + tier));
        assert.equal(await page.locator('[aria-pressed=true]').count(), 1);
      }
      await page.locator('[data-plan]').click();
      assert.equal(await page.locator('select[name=tier]').inputValue(), '3');
      await page.getByRole('button',{name:'Preview my note'}).click();
      assert.equal(await page.locator('#draft').isHidden(), true);
      await page.getByLabel('Preferred day').fill('Saturday');
      await page.getByLabel('Current nails').selectOption({label:'Bare natural nails'});
      await page.getByLabel('Desired length').selectOption({label:'Short'});
      await page.getByLabel('Design idea').fill('Cherry tartan with silver accents.');
      if (width === 390) await page.screenshot({path:path.join(out,'planner-390.png')});
      await page.getByRole('button',{name:'Preview my note'}).click();
      const note = await page.locator('#note').inputValue();
      assert.match(note,/Tier 3/);
      assert.match(note,/Cherry tartan/);
      await page.getByRole('button',{name:'Copy note'}).click();
      await page.waitForFunction(() => document.querySelector('.draft-status').textContent.startsWith('Note copied.'));
      const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
      assert.equal(clipboardText.replace(/\r\n/g, '\n'), note);
      await page.getByRole('button',{name:'Edit note'}).click();
      assert.equal(await page.getByLabel('Preferred day').inputValue(),'Saturday');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('dialog').isHidden(),true);
      await page.locator('[data-service="Gel-X extensions"]').click();
      assert.equal(await page.getByLabel('Service',{exact:true}).inputValue(),'Gel-X extensions');
      await page.getByRole('button',{name:'Close planner'}).click();
      assert.deepEqual(errors,[]);
      console.log(width+'px: images, navigation, art tiers, planner, validation, clipboard and console OK');
      await context.close();
    }
    console.log('Screenshots: ' + out);
  } finally { if(browser) await browser.close(); await new Promise(resolve=>server.close(resolve)); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});

