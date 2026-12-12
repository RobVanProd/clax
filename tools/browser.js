// Shared by the Playwright checks. CLAX_URL can also target the live Pages deployment.
const { chromium } = require('playwright');
const { pathToFileURL } = require('url');
const path = require('path');
const launch = () => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
function gameUrl(file = path.join(__dirname, '..', 'index.html')) {
  const url = new URL(process.env.CLAX_URL || pathToFileURL(file));
  url.searchParams.set('test', '1');
  return url.href;
}
module.exports = { launch, gameUrl };
