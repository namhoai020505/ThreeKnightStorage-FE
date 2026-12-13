import { chromium } from "playwright";

const FE = process.env.E2E_FE_URL || "http://localhost:5173";
const API = process.env.E2E_API_URL || "http://localhost:51283/api";

async function launchBrowser() {
  try {
    return await chromium.launch({ headless: true, channel: "msedge" });
  } catch {
    return await chromium.launch({ headless: true });
  }
}

async function main() {
  const loginRes = await fetch(`${API}/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "operations@gmail.com", password: "1" }),
  }).then((r) => r.json());
  const token = loginRes?.data?.accessToken;
  if (!token) throw new Error("Operations login failed");

  const weekSet = new Set(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
  const beforeAll = await fetch(`${API}/manager/facilities/2/shift-roster`, {
    headers: { Authorization: `Bearer ${token}` },
  }).then((r) => r.json());
  const originalWeekItems = (beforeAll.data || [])
    .filter((x) => weekSet.has(new Date(x.startsAt).toISOString().slice(0, 10)))
    .map((x) => ({ shiftId: x.shiftId, employeeId: x.employeeId, dutyRole: x.dutyRole || "staff", allowPast: true }));

  const browser = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto(`${FE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[type="email"]', "operations@gmail.com");
  await page.fill('input[type="password"]', "1");
  await page.click('button[type="submit"]');
  await page.waitForTimeout(2000);

  await page.goto(`${FE}/manager-shifts?facilityId=2`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);

  // 1. Verify "Hủy chọn" instead of "Hủy cọ"
  await page.locator('div[draggable="true"]:has-text("Ca chiều")').first().click();
  await page.waitForTimeout(200);
  const cancelSelectVisible = await page.locator('button:has-text("Hủy chọn")').isVisible().catch(() => false);
  if (!cancelSelectVisible) throw new Error("Expected 'Hủy chọn' button to be visible");
  await page.locator('button:has-text("Hủy chọn")').click();

  // 2. Ensure week has enough shifts for multi-delete test (auto-fill if < 3)
  const cards = page.locator("tbody td div.group.relative.rounded-lg");
  let initialCardCount = await cards.count();
  if (initialCardCount < 3) {
    await page.locator('button:has-text("Tự động xếp ca")').first().click();
    await page.waitForTimeout(2000);
    initialCardCount = await cards.count();
  }

  // 3. Multi-select delete 2 shifts
  await page.locator('button:has-text("Chọn nhiều ca")').click();
  await page.waitForTimeout(200);
  await cards.nth(0).click();
  await cards.nth(1).click();
  await page.waitForTimeout(200);
  await page.locator('button:has-text("Xóa đã chọn (2)")').click();
  await page.waitForTimeout(200);
  await page.locator('button:has-text("Xóa 2 ca")').click();
  await page.waitForTimeout(1200);

  const afterMultiDelete = await cards.count();
  if (afterMultiDelete !== initialCardCount - 2) {
    throw new Error(`Expected ${initialCardCount - 2} cards after deleting 2, got ${afterMultiDelete}`);
  }

  // 4. Delete All Shifts + F5 persistence check
  if (afterMultiDelete > 0) {
    await page.locator('button:has-text("Xóa tất cả ca")').click();
    await page.waitForTimeout(200);
    await page.locator(`button:has-text("Xóa ${afterMultiDelete} ca")`).click();
    await page.waitForTimeout(1200);
  }
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  const afterReload = await cards.count();
  if (afterReload !== 0) {
    throw new Error(`Expected 0 cards after Delete All + F5 reload, got ${afterReload}`);
  }

  await browser.close();

  // Restore original DB assignments cleanly
  if (originalWeekItems.length > 0) {
    await fetch(`${API}/manager/facilities/2/shift-assignments/batch-save`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ assignmentsToAdd: originalWeekItems }),
    });
  }
  console.log("MANAGER SHIFTS BULK E2E PASSED!");
}

main().catch((err) => {
  console.error("MANAGER SHIFTS BULK E2E ERROR:", err);
  process.exit(1);
});
