import { chromium } from "playwright";

const FE = process.env.E2E_FE_URL || "http://localhost:5173";

async function launchBrowser() {
  try {
    return await chromium.launch({ headless: true, channel: "msedge" });
  } catch {
    return await chromium.launch({ headless: true });
  }
}

async function main() {
  const browser = await launchBrowser();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await context.newPage();

  // 1. Check 404 NotFoundPage fallback
  await page.goto(`${FE}/this-route-does-not-exist-404`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  const has404 = await page.locator("text=404").first().isVisible().catch(() => false);
  console.log("[PASS/CHECK] 1. 404 NotFoundPage renders:", has404);
  if (!has404) throw new Error("404 NotFoundPage did not render");

  // 2. Login as Customer and verify /billing CSV export button
  await page.goto(`${FE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[type="email"]', "customer@gmail.com");
  await page.fill('input[type="password"]', "1");
  await page.click('button[type="submit"]');
  await page.waitForTimeout(2000);

  await page.goto(`${FE}/billing`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  const csvBtn = page.locator('button:has-text("Xuất CSV"), button:has-text("Export CSV")').first();
  const csvVisible = await csvBtn.isVisible().catch(() => false);
  console.log("[PASS/CHECK] 2. Billing Export CSV button visible:", csvVisible);
  if (!csvVisible) throw new Error("Export CSV button not found on /billing");

  if (await csvBtn.isEnabled().catch(() => false)) {
    const [download] = await Promise.all([page.waitForEvent("download"), csvBtn.click()]);
    console.log("[PASS/CHECK] 3. Billing CSV downloaded:", download.suggestedFilename());
  }

  await browser.close();
  console.log("BILLING & 404 E2E PASSED!");
}

main().catch((err) => {
  console.error("BILLING & 404 E2E ERROR:", err);
  process.exit(1);
});
