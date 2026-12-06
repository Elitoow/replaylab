import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const project = fileURLToPath(new URL('../', import.meta.url));
const cli = path.join(project, 'cli_public');
const web = path.join(project, 'web');
const captureDir = path.join(project, 'reports', 'captures');
const downloadDir = path.join(project, 'reports', 'downloads');
const python = process.platform === 'win32' ? 'python' : 'python3';
const chromePath = process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);

test('public CLI reports import into ReplayLab Web and export with correct comparison signals', async t => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'replaylab-d03-flow-'));
  const baselineDir = path.join(temp, 'baseline');
  const currentDir = path.join(temp, 'current');
  const cliComparisonDir = path.join(temp, 'cli-comparison');
  const run = (...args) => execFileSync(python, ['-m', 'replaylab_cli', ...args], { cwd: cli, encoding: 'utf8', timeout: 20000 });
  run('demo', '--profile', 'baseline', '--out', baselineDir);
  run('demo', '--profile', 'current', '--out', currentDir);
  run('compare', '--baseline', path.join(baselineDir, 'run.json'), '--current', path.join(currentDir, 'run.json'), '--out', cliComparisonDir);
  const cliResult = JSON.parse(await readFile(path.join(cliComparisonDir, 'comparison.json'), 'utf8'));
  assert.deepEqual(cliResult.summary, { regressions: 2, improvements: 1, added: 1, removed: 1, duration_changes: 1, status_changes: 0, output_changes: 0, unchanged: 3 });

  if (chromePath) assert.ok(existsSync(chromePath), `Chromium executable not found: ${chromePath}`);
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const relative = pathname === '/' || pathname === '/replaylab/' ? 'index.html' : pathname.replace(/^\/replaylab\//, '').replace(/^\//, '');
    const resolved = path.resolve(web, relative);
    if (!resolved.startsWith(path.resolve(web) + path.sep)) return response.writeHead(400).end('bad path');
    try {
      const bytes = await readFile(resolved);
      const type = resolved.endsWith('.js') ? 'text/javascript; charset=utf-8' : resolved.endsWith('.css') ? 'text/css; charset=utf-8' : resolved.endsWith('.svg') ? 'image/svg+xml' : 'text/html; charset=utf-8';
      response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(bytes);
    } catch { response.writeHead(404).end('not found'); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const browser = await chromium.launch({ headless: true, ...(chromePath ? { executablePath: chromePath } : {}) });
  t.after(async () => {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
    await rm(temp, { recursive: true, force: true });
  });

  await mkdir(captureDir, { recursive: true });
  await mkdir(downloadDir, { recursive: true });
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (!request.url().startsWith(`http://127.0.0.1:${address.port}/`)) external.push(request.url()); });
  await page.goto(`http://127.0.0.1:${address.port}/replaylab/`);
  await page.locator('#baselineFile').setInputFiles(path.join(baselineDir, 'run.json'));
  await page.locator('#currentFile').setInputFiles(path.join(currentDir, 'run.json'));
  await page.getByText('Comparison report imported locally. No file was transmitted.').waitFor();
  assert.equal(await page.locator('#regressionCount').textContent(), '3');
  const rows = page.locator('#comparisonRows tr');
  assert.equal(await rows.filter({ hasText: 'demo-regression' }).locator('.change-regression').textContent(), 'regression');
  assert.match(await rows.filter({ hasText: 'demo-timeout' }).textContent(), /timeout/);
  assert.equal(await rows.filter({ hasText: 'demo-added' }).locator('.change-added').textContent(), 'added');
  assert.match(await rows.filter({ hasText: 'demo-removed' }).textContent(), /removed/);
  assert.match(await rows.filter({ hasText: 'demo-slow' }).locator('td').nth(4).textContent(), /slower by 0\.\d{3} s/);
  await page.screenshot({ path: path.join(captureDir, 'replaylab-d03-cli-desktop.png'), fullPage: true });

  const csvEvent = page.waitForEvent('download');
  await page.locator('#exportCsv').click();
  const csvDownload = await csvEvent;
  const csvBytes = await readFile(await csvDownload.path());
  await writeFile(path.join(downloadDir, 'replaylab-d03-cli-comparison.csv'), csvBytes);
  assert.match(csvBytes.toString('utf8'), /demo-regression/);
  assert.match(csvBytes.toString('utf8'), /demo-slow/);

  const jsonEvent = page.waitForEvent('download');
  await page.locator('#exportJson').click();
  const jsonDownload = await jsonEvent;
  const jsonBytes = await readFile(await jsonDownload.path());
  await writeFile(path.join(downloadDir, 'replaylab-d03-cli-comparison.json'), jsonBytes);
  const exported = JSON.parse(jsonBytes.toString('utf8'));
  assert.equal(exported.summary.regressions, 3);
  assert.ok(exported.comparisons.some(item => item.id === 'demo-slow' && item.baseline.duration_s < item.current.duration_s));

  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.screenshot({ path: path.join(captureDir, 'replaylab-d03-cli-mobile.png'), fullPage: true });
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  await context.close();
});
