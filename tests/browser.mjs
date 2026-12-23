import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';

const modulePath = process.env.PLAYWRIGHT_CORE;
const {chromium} = await import(modulePath ? pathToFileURL(modulePath) : 'playwright');
const html = await readFile(new URL('../index.html', import.meta.url));
const server = createServer((request, response) => {
  response.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
  response.end(html);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = process.argv[2] || 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({executablePath: process.env.CHROME_PATH});
const address = 'QA only & "north" #42, Test Suburb';
const storagePrefix = 'redlands-lights-';

try {
  for (const [width, height, mobile] of [[320, 568, true], [390, 844, true], [1440, 900, false]]) {
    const context = await browser.newContext({viewport: {width, height}, isMobile: mobile, hasTouch: mobile});
    try {
      const page = await context.newPage();
      const errors = [];
      const requests = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('request', request => requests.push(request.url()));
      await context.route('https://tile.openstreetmap.org/**', route => route.abort());
      await page.addInitScript(() => {
        window.openedDirections = [];
        window.open = url => window.openedDirections.push(url);
      });
      const response = await page.goto(url);
      assert.equal(response.status(), 200);
      assert.deepEqual(await response.body(), html);
      await page.locator('#map-status').getByText('some street tiles unavailable', {exact: false}).waitFor();
      for (const [route, count] of [['classic', 10], ['recommended', 13], ['full', 15]]) {
        await page.locator('[data-route="' + route + '"]').click();
        assert.equal(await page.locator('.stop').count(), count);
        assert.equal(await page.locator('.pin:visible').count(), count);
        assert.equal(await page.locator('[data-route="' + route + '"]').getAttribute('aria-pressed'), 'true');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const routes = await page.locator('#nav-sections a').evaluateAll(links => links.map(link => link.href));
        const reconstructed = [];
        for (const section of routes.map(link => new URL(link).searchParams)) {
          if (!reconstructed.length) reconstructed.push(section.get('origin'));
          else assert.equal(section.get('origin'), reconstructed.at(-1));
          const waypoints = section.get('waypoints')?.split('|') || [];
          assert.ok(waypoints.length <= 3);
          reconstructed.push(...waypoints, section.get('destination'));
        }
        assert.deepEqual(reconstructed, await page.evaluate(route => window.PUBLIC_ROUTES[route].points.map(p => p.address), route));
      }
      await page.locator('#origin').fill(address);
      await page.getByRole('button', {name: 'Save start'}).click();
      assert.equal(await page.locator('#start-line').textContent(), address);
      assert.ok(requests.every(request => !request.includes('QA+only') && !request.includes('QA%20only')));
      assert.equal(await page.locator('a[href*="QA"]').count(), 0);
      await page.locator('#next-panel [data-private-leg="start"]').click();
      await page.locator('[data-private-leg="return"]').click();
      const [first, last] = (await page.evaluate(() => window.openedDirections)).map(link => new URL(link));
      assert.equal(first.hostname, 'www.google.com');
      assert.equal(first.searchParams.get('origin'), address);
      assert.equal(last.searchParams.get('destination'), address);
      const endpoints = await page.evaluate(() => [window.PUBLIC_ROUTES.full.points[0].address, window.PUBLIC_ROUTES.full.points.at(-1).address]);
      assert.equal(first.searchParams.get('destination'), endpoints[0]);
      assert.equal(last.searchParams.get('origin'), endpoints[1]);
      for (const [id, value] of [['departure', '23:55'], ['out-min', '15'], ['back-min', '20']]) {
        await page.locator('#' + id).fill(value);
        await page.locator('#' + id).blur();
      }
      assert.equal(await page.locator('#stop-1 .stop-time').textContent(), '12:10 am');
      assert.equal(await page.locator('#return-time').textContent(), '2:46 am');
      await page.locator('#stop-2 [data-action="map"]').click();
      assert.match(await page.locator('#map-selection').textContent(), /Ormiston Grove/);
      assert.equal(await page.locator('.pin:focus').count(), 1);
      await page.locator('#fit').click();
      await page.locator('#next-panel [data-action="visited"]').click();
      await page.locator('#stop-7 [data-action="skipped"]').click();
      await page.locator('[data-route="classic"]').click();
      assert.match(await page.locator('#progress-label').textContent(), /^1 \/ 10 visited$/);
      await page.reload();
      assert.equal(await page.locator('#origin').inputValue(), address);
      assert.equal(await page.locator('#departure').inputValue(), '23:55');
      await page.locator('[data-route="full"]').click();
      assert.match(await page.locator('#progress-label').textContent(), /^1 \/ 15 visited.*1 skipped$/);
      await page.locator('#stop-7 [data-action="undo"]').click();
      page.once('dialog', dialog => dialog.accept());
      await page.locator('#reset').click();
      assert.equal(await page.locator('#progress-label').textContent(), '0 / 15 visited');
      await page.locator('#clear-address').click();
      await page.reload();
      assert.equal(await page.locator('#origin').inputValue(), '');
      assert.equal(await page.locator('[data-private-leg]').count(), 0);
      await page.evaluate(prefix => {
        localStorage.setItem(prefix + 'route-v1', JSON.stringify('constructor'));
        localStorage.setItem(prefix + 'progress-v1', '[]');
        localStorage.setItem(prefix + 'departure-v1', '"99:99"');
      }, storagePrefix);
      await page.reload();
      assert.equal(await page.locator('.stop').count(), 13);
      assert.equal(await page.locator('#departure').inputValue(), '18:00');
      assert.equal(await page.locator('#welcome-image').getAttribute('src'), null);
      const fixture = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 1200;
        canvas.height = 800;
        canvas.getContext('2d').fillRect(0, 0, 1200, 800);
        return canvas.toDataURL('image/png').split(',')[1];
      });
      const beforeArt = requests.filter(request => !request.startsWith('data:')).length;
      await page.locator('#welcome-file').setInputFiles({
        name: 'fixture.png', mimeType: 'image/png', buffer: Buffer.from(fixture, 'base64'),
      });
      await page.waitForFunction(() => document.querySelector('#welcome-image').naturalWidth === 640);
      assert.equal(await page.locator('#welcome-status').textContent(), 'Artwork saved in this browser.');
      assert.equal(requests.filter(request => !request.startsWith('data:')).length, beforeArt);
      await page.reload();
      await page.waitForFunction(() => document.querySelector('#welcome-image').naturalWidth === 640);
      await page.locator('#welcome-file').setInputFiles({
        name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('invalid'),
      });
      await page.getByText('This image could not be opened.', {exact: false}).waitFor();
      assert.equal(await page.locator('#welcome-image').evaluate(image => image.naturalWidth), 640);
      await page.locator('#welcome-remove').click();
      await page.reload();
      assert.equal(await page.locator('#welcome-image').getAttribute('src'), null);
      assert.equal(await page.evaluate(() => localStorage.getItem('redlands-lights-welcome-v1')), null);
      assert.deepEqual(errors, []);
      console.log(width + 'x' + height + ': route regression, tile failure and local artwork passed');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
