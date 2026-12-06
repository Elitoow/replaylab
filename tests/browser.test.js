import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../web/', import.meta.url));
const fixtures = fileURLToPath(new URL('../fixtures/', import.meta.url));
const captures = fileURLToPath(new URL('../reports/captures/', import.meta.url));
const downloads = fileURLToPath(new URL('../reports/downloads/', import.meta.url));
const chromePath = process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);

test('Chromium imports, compares, secures, exports and serves reports under a subpath', async t => {
  if (chromePath) assert.ok(existsSync(chromePath), `Chromium executable not found: ${chromePath}`);
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const relative = pathname === '/' || pathname === '/replaylab/'
      ? 'index.html'
      : pathname.replace(/^\/replaylab\//, '').replace(/^\//, '');
    const resolved = path.resolve(root, relative);
    if (!resolved.startsWith(path.resolve(root) + path.sep)) {
      response.writeHead(400).end('bad path');
      return;
    }
    try {
      const bytes = await readFile(resolved);
      const contentType = resolved.endsWith('.js') ? 'text/javascript; charset=utf-8'
        : resolved.endsWith('.css') ? 'text/css; charset=utf-8'
        : resolved.endsWith('.svg') ? 'image/svg+xml'
        : resolved.endsWith('.json') ? 'application/json'
        : 'text/html; charset=utf-8';
      response.writeHead(200, { 'content-type': contentType, 'cache-control': 'no-store' }).end(bytes);
    } catch {
      response.writeHead(404).end('not found');
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const launchOptions = { headless: true };
  if (chromePath) launchOptions.executablePath = chromePath;
  const browser = await chromium.launch(launchOptions);
  t.after(async () => { await browser.close(); await new Promise(resolve => server.close(resolve)); });
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  const externalRequests = [];
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (!request.url().startsWith(`http://127.0.0.1:${address.port}/`)) externalRequests.push(request.url());
  });
  await page.goto(`http://127.0.0.1:${address.port}/replaylab/`);
  assert.match(page.url(), /\/replaylab\/$/);
  await mkdir(captures, { recursive: true });
  await mkdir(downloads, { recursive: true });
  const desktopPath = path.join(captures, 'replaylab-d02-desktop.png');
  await page.screenshot({ path: desktopPath, fullPage: true });
  assert.deepEqual((await readFile(desktopPath)).subarray(0, 8), Buffer.from([137,80,78,71,13,10,26,10]));

  await page.locator('#baselineFile').setInputFiles(path.join(fixtures, 'browser-baseline.json'));
  await page.locator('#currentFile').setInputFiles(path.join(fixtures, 'browser-current.json'));
  await assert.doesNotReject(() => page.getByText('Comparison report imported locally. No file was transmitted.').waitFor());
  assert.equal(await page.locator('#regressionCount').textContent(), '2');
  assert.equal(await page.locator('#changedCount').textContent(), '3');
  const rows = page.locator('#comparisonRows tr');
  assert.equal(await rows.filter({ hasText: 'added-case' }).locator('.change-added').textContent(), 'added');
  assert.equal(await rows.filter({ hasText: 'removed-case' }).locator('.change-regression').textContent(), 'regression');
  assert.equal(await rows.filter({ hasText: 'regression-case' }).locator('.change-regression').textContent(), 'regression');
  assert.equal(await rows.filter({ hasText: 'status-changed-case' }).locator('.change-status-changed').textContent(), 'status changed');
  assert.equal(await rows.filter({ hasText: 'stable-case' }).locator('.change-stable').textContent(), 'stable');
  assert.match(await rows.filter({ hasText: 'stable-case' }).textContent(), /0\.300 s/);

  await page.locator('#searchInput').fill('stable-case');
  assert.equal(await page.locator('#comparisonRows tr').count(), 1);
  await page.locator('#searchInput').fill('');
  await page.locator('#statusFilter').selectOption('failed');
  assert.equal(await page.locator('#comparisonRows tr').count(), 2);
  await page.locator('#statusFilter').selectOption('');

  await rows.filter({ hasText: 'regression-case' }).locator('.log-button').click();
  assert.match(await page.locator('#logContent').textContent(), /controlled synthetic failure/);
  assert.equal(await page.locator('#logContent img, #logContent svg').count(), 0);
  assert.equal(await page.evaluate(() => window.__replayLabXss), undefined);

  const csvPromise = page.waitForEvent('download');
  await page.locator('#exportCsv').click();
  const csvDownload = await csvPromise;
  const csvBytes = await readFile(await csvDownload.path());
  const savedCsvPath = path.join(downloads, 'replaylab-comparison.csv');
  await writeFile(savedCsvPath, csvBytes);
  assert.deepEqual(await readFile(savedCsvPath), csvBytes);
  const csv = csvBytes.toString('utf8');
  assert.match(csv, /"'=HYPERLINK\(""https:\/\/evil\.invalid""\)"/);
  assert.match(csv, /"1\.25"/);
  assert.match(csv, /"'\+SUM\(1,2\)"/);
  assert.equal(csvDownload.suggestedFilename(), 'replaylab-comparison.csv');

  const jsonPromise = page.waitForEvent('download');
  await page.locator('#exportJson').click();
  const jsonDownload = await jsonPromise;
  const jsonBytes = await readFile(await jsonDownload.path());
  const savedJsonPath = path.join(downloads, 'replaylab-comparison.json');
  await writeFile(savedJsonPath, jsonBytes);
  assert.deepEqual(await readFile(savedJsonPath), jsonBytes);
  const json = JSON.parse(jsonBytes.toString('utf8'));
  assert.equal(json.format, 'replaylab-comparison/1.0');
  assert.equal(json.summary.regressions, 2);
  assert.equal(json.summary.statusChanged, 1);
  assert.equal(jsonDownload.suggestedFilename(), 'replaylab-comparison.json');

  await page.locator('#baselineFile').setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{') });
  await page.waitForFunction(() => /not valid JSON/.test(document.querySelector('#importMessage')?.textContent || ''));
  assert.match(await page.locator('#importMessage').textContent(), /not valid JSON/);
  assert.equal(await page.locator('#regressionCount').textContent(), '2');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  const mobilePath = path.join(captures, 'replaylab-d02-mobile.png');
  await page.screenshot({ path: mobilePath, fullPage: true });
  assert.deepEqual((await readFile(mobilePath)).subarray(0, 8), Buffer.from([137,80,78,71,13,10,26,10]));
  assert.ok((await stat(mobilePath)).size > 10000);
  await page.locator('#restoreDemo').click();
  assert.match(await page.locator('#importMessage').textContent(), /fictitious demonstration data/);
  assert.deepEqual(externalRequests, []);
  assert.deepEqual(errors, []);
  await context.close();
});
