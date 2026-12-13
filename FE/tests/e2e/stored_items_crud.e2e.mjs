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
    body: JSON.stringify({ email: "customer@gmail.com", password: "1" }),
  }).then((r) => r.json());
  const token = loginRes?.data?.accessToken;
  if (!token) throw new Error("Customer login failed");

  const rentalsRes = await fetch(`${API}/v1/rentals/my`, {
    headers: { Authorization: `Bearer ${token}` },
  }).then((r) => r.json());
  const rentals = Array.isArray(rentalsRes?.data) ? rentalsRes.data : rentalsRes?.data?.items || [];
  const activeRental = rentals.find((r) => {
    const s = String(r.status || r.agreementStatus || r.rentalStatus || "").toLowerCase();
    return s === "active" || s === "checked_in" || s === "checkedin";
  });
  const agId = activeRental?.agreementId;
  if (!agId) {
    console.log("[SKIP] No active rental agreement for customer@gmail.com. Statuses:", rentals.map((r) => ({ id: r.agreementId, status: r.status, agreementStatus: r.agreementStatus, rentalStatus: r.rentalStatus })));
    return;
  }

  const itemName = `E2E-Item-${Date.now()}`;
  const editedName = `${itemName}-Edited`;

  const browser = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto(`${FE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[type="email"]', "customer@gmail.com");
  await page.fill('input[type="password"]', "1");
  await page.click('button[type="submit"]');
  await page.waitForTimeout(2000);

  await page.goto(`${FE}/storage-pass?agreementId=${agId}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);

  // 1. Open Declare Items modal without unlocking PIN (G4 / G6)
  await page.locator('button:has-text("Thêm"), button:has-text("Declare")').first().click();
  await page.waitForTimeout(400);
  const modal = page.locator('div.fixed.inset-0').last();
  await modal.locator('input[type="text"]').first().fill(itemName);
  await modal.locator('button[type="submit"]').first().click();
  await page.waitForTimeout(1200);

  const createdVisible = await page.locator(`text=${itemName}`).first().isVisible().catch(() => false);
  console.log("[PASS/CHECK] 1. Declared item visible:", createdVisible);
  if (!createdVisible) throw new Error("Declared item not visible after save");

  // 2. Edit item
  const row = page.locator("tr", { hasText: itemName }).first();
  await row.locator('button:has-text("Sửa"), button:has-text("Edit")').first().click();
  await page.waitForTimeout(300);
  const editModal = page.locator('div.fixed.inset-0').last();
  const editInput = editModal.locator('input[type="text"]').first();
  await editInput.fill(editedName);
  await editModal.locator('button[type="submit"]').first().click();
  await page.waitForTimeout(1200);

  const editedVisible = await page.locator(`text=${editedName}`).first().isVisible().catch(() => false);
  console.log("[PASS/CHECK] 2. Edited item visible:", editedVisible);
  if (!editedVisible) throw new Error("Edited item not visible after update");

  // 3. Delete item (keep DB clean)
  page.once("dialog", (d) => d.accept());
  const editedRow = page.locator("tr", { hasText: editedName }).first();
  await editedRow.locator('button:has-text("Xóa"), button:has-text("Delete")').first().click();
  await page.waitForTimeout(1200);

  const stillVisible = await page.locator(`text=${editedName}`).first().isVisible().catch(() => false);
  console.log("[PASS/CHECK] 3. Deleted item removed cleanly:", !stillVisible);
  if (stillVisible) throw new Error("Deleted item still visible");

  await browser.close();
  console.log("STORED ITEMS CRUD E2E PASSED!");
}

main().catch((err) => {
  console.error("STORED ITEMS CRUD E2E ERROR:", err);
  process.exit(1);
});
