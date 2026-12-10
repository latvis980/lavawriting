// Makes public/img/og.png, the picture shown when the site is shared (1200 × 630).
// It's the home page's lava box, without the buttons.
// Run with the preview going (npm run dev), then: node scripts/make-og.mjs
// Needs Playwright: npm i -g playwright
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join } from 'node:path';

const globalRoot = execSync('npm root -g').toString().trim();
const { chromium } = createRequire(join(globalRoot, 'x'))('playwright');
const url = process.env.SITE_URL || 'http://localhost:4321/';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, colorScheme: 'light' });
await page.goto(url, { waitUntil: 'networkidle' });
await page.addStyleTag({ content: `
  .site-header, .site-footer, main > section, .hero-actions, .lava-pause { display: none !important; }
  .hero-wrap { max-width: none !important; padding: 0 !important; }
  .lava-box { height: 630px; border-radius: 0 !important; padding: 64px 84px !important; display: flex; }
  .lava-sheet { flex: 1; display: flex; flex-direction: column; justify-content: center; padding: 56px 72px !important; }
  .hero-title { font-size: 58px !important; }
  .hero-lede { margin: 0 !important; font-size: 22px !important; max-width: 34em !important; }
` });
await page.waitForTimeout(2500);
await page.screenshot({ path: 'public/img/og.png', clip: { x: 0, y: 0, width: 1200, height: 630 } });
await browser.close();
console.log('Saved public/img/og.png');
