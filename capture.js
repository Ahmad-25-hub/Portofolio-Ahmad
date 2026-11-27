const { chromium } = require('C:/lomba/TaskFlow/node_modules/@playwright/test');

async function main() {
  const url = process.argv[2];
  const outPath = process.argv[3];
  const waitMs = parseInt(process.argv[4] || '2000', 10);

  if (!url || !outPath) {
    console.error('Usage: node capture.js <url> <outPath> [waitMs]');
    process.exit(1);
  }

  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.5,
  });
  const page = await context.newPage();
  console.log(`Navigating to ${url}...`);
  await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: outPath, fullPage: false });
  console.log(`Screenshot saved to ${outPath}`);
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
