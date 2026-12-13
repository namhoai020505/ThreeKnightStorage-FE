import { chromium } from "playwright";

const API = process.env.E2E_API_URL || "http://localhost:51283/api";
const FE = process.env.E2E_FE_URL || "http://localhost:5173";

const results = [];
function record(flow, name, pass, detail = "") {
  results.push({ flow, name, pass, detail });
  console.log(`[${pass ? "PASS" : "FAIL"}] [${flow}] ${name}${detail ? " -> " + detail : ""}`);
}

async function api(path, { method = "GET", token, body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, ok: res.ok, json };
}

async function loginApi(email) {
  const r = await api("/v1/auth/login", { method: "POST", body: { email, password: "1" } });
  if (!r.ok || !r.json?.data?.accessToken) {
    throw new Error(`Login failed for ${email}: HTTP ${r.status}`);
  }
  return r.json.data;
}

async function runApiChecks() {
  const admin = await loginApi("admin@gmail.com");
  const ops = await loginApi("operations@gmail.com");
  const mgr = await loginApi("manager@gmail.com");
  const staff = await loginApi("staff@gmail.com");
  const cust = await loginApi("customer@gmail.com");
  record("Flow 8", "5-Role JWT Login (admin, ops, manager, staff, customer)", true);

  // Flow 1
  const facs = await api("/v1/facilities");
  const types = await api("/v1/unit-types");
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const quote = await api("/v1/pricing/quote", {
    method: "POST",
    body: { facilityId: 1, unitTypeId: 1, startDate: today, durationMonths: 1 },
  });
  record(
    "Flow 1",
    "Facilities + UnitTypes + Quote with startDateShiftCoverage",
    facs.ok && types.ok && quote.ok && Boolean(quote.json?.data?.startDateShiftCoverage),
    `HTTP ${quote.status}, shiftCov=${Boolean(quote.json?.data?.startDateShiftCoverage)}`
  );

  // Flow 2
  const cov = await api(`/v1/facilities/1/shift-coverage?date=${today}`);
  record(
    "Flow 2",
    "Facility Shift Coverage G6 endpoint",
    cov.ok && typeof cov.json?.data?.hasActiveStaffOnShiftNow === "boolean",
    `hasAssigned=${cov.json?.data?.hasAssignedShiftOnDate}, hasActive=${cov.json?.data?.hasActiveStaffOnShiftNow}`
  );

  // Flow 3
  const myRentals = await api("/v1/rentals/my", { token: cust.accessToken });
  const rentals = myRentals.json?.data || [];
  let flow3Ok = myRentals.ok;
  let flow3Detail = `rentals=${rentals.length}`;
  if (rentals.length > 0) {
    const agId = rentals[0].agreementId;
    const items = await api(`/v1/rentals/${agId}/items`, { token: cust.accessToken });
    const hist = await api(`/v1/rentals/${agId}/items/history`, { token: cust.accessToken });
    const staffItems = await api(`/staff/agreements/${agId}/items`, { token: staff.accessToken });
    const preview = await api(
      `/v1/rentals/${agId}/transfer/preview?requestedFacilityId=2&requestedUnitTypeId=1`,
      { token: cust.accessToken }
    );
    flow3Ok = items.ok && hist.ok && staffItems.ok && (preview.ok || preview.status === 422);
    flow3Detail += `, items=${items.status}, hist=${hist.status}, staffItems=${staffItems.status}, preview=${preview.status} (feeLines=${preview.json?.data?.feeLines?.length ?? 0})`;
  }
  const mgrTransfers = await api("/manager/facilities/1/transfer-requests", { token: mgr.accessToken });
  record(
    "Flow 3",
    "Stored Items G4 + History + Staff View + Transfer Fee Preview G1 + Manager List",
    flow3Ok && mgrTransfers.ok,
    `${flow3Detail}, mgrTransfers=${mgrTransfers.status}`
  );

  // Flow 4
  const opsLimits = await api("/v1/operations/policies/transfer-limits", { token: ops.accessToken });
  const opsRanges = await api("/v1/operations/price-ranges", { token: ops.accessToken });
  const opsPromos = await api("/v1/operations/promotions", { token: ops.accessToken });
  const opsReport = await api("/v1/operations/reports/system", { token: ops.accessToken });
  record(
    "Flow 4",
    "Operations Transfer Limits, PriceRanges, Promotions, System Report",
    opsLimits.ok && opsRanges.ok && opsPromos.ok && opsReport.ok,
    `limits=${opsLimits.status}, ranges=${opsRanges.status}, promos=${opsPromos.status}, report=${opsReport.status}`
  );

  // Flow 5
  const mgrShifts = await api("/manager/facilities/1/shifts", { token: mgr.accessToken });
  const opsShifts = await api("/operations/facilities/1/shifts", { token: ops.accessToken });
  record(
    "Flow 5",
    "Multi-facility Shifts (Operations & Facility Manager)",
    mgrShifts.ok && opsShifts.ok,
    `mgr=${mgrShifts.status}, ops=${opsShifts.status}`
  );

  // Flow 6
  const staffMoveOuts = await api("/v1/staff/move-outs?facilityId=1", { token: staff.accessToken });
  record(
    "Flow 6",
    "Staff Move-out Queue & Customer Rentals Overdue/Active check",
    staffMoveOuts.ok && myRentals.ok,
    `moveOuts=${staffMoveOuts.status}`
  );

  // Flow 7
  const cClaims = await api("/customer/compensation-claims", { token: cust.accessToken });
  const sClaims = await api("/staff/compensation-claims", { token: staff.accessToken });
  const mClaims = await api("/manager/facilities/1/compensation-claims", { token: mgr.accessToken });
  const oClaims = await api("/v1/operations/compensation-claims", { token: ops.accessToken });
  const aClaims = await api("/admin/compensation-claims", { token: admin.accessToken });
  record(
    "Flow 7",
    "5-Role Compensation Claims APIs (Customer, Staff, Manager, Ops, Admin)",
    cClaims.ok && sClaims.ok && mClaims.ok && oClaims.ok && aClaims.ok,
    `C=${cClaims.status}, S=${sClaims.status}, M=${mClaims.status}, O=${oClaims.status}, A=${aClaims.status}`
  );

  // Flow 8
  const notifCount = await api("/v1/notifications/unread-count", { token: cust.accessToken });
  const notifList = await api("/v1/notifications?pageNumber=1&pageSize=10", { token: ops.accessToken });
  record(
    "Flow 8",
    "Notification Inbox & Unread Count API",
    notifCount.ok && notifList.ok,
    `custUnread=${notifCount.json?.data?.unreadCount}, opsNotifStatus=${notifList.status}`
  );
}

async function loginUi(page, email) {
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.goto(`${FE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', "1");
  await page.click('button[type="submit"]');
  await page.waitForTimeout(2200);
}

async function launchBrowser() {
  try {
    return await chromium.launch({ headless: true, channel: "msedge" });
  } catch {
    return await chromium.launch({ headless: true });
  }
}

async function runUiChecks() {
  const browser = await launchBrowser();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const pageErrors = [];
  const api403s = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("response", (res) => {
    if (res.url().includes(":51283") && res.status() === 403) {
      api403s.push(`${res.request().method()} ${res.url()}`);
    }
  });

  // Guest Flow 1 & Flow 8 AI launcher
  await page.goto(`${FE}/`, { waitUntil: "networkidle" });
  const aiBtn = await page.locator('button:has-text("Trợ lý AI"), button[aria-label*="AI"]').count();
  record("Flow 8", "Guest Landing Page & AI Assistant Launcher", aiBtn > 0, `aiLauncherCount=${aiBtn}`);

  await page.goto(`${FE}/units`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  record("Flow 1", "Customer /units Catalog Page renders", page.url().includes("/units"));

  // Customer UI checks (Flows 1, 2, 3, 6, 7, 8)
  await loginUi(page, "customer@gmail.com");
  await page.goto(`${FE}/storage-pass`, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);
  const invNoPin = await page.locator("text=Lịch sử khai báo").isVisible().catch(() => false);
  record("Flow 3", "UI /storage-pass shows Inventory without PIN unlock", invNoPin);

  await page.goto(`${FE}/my-units`, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);
  record("Flow 6", "UI /my-units loads active/overdue units", page.url().includes("/my-units"));

  await page.goto(`${FE}/compensation-claims`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const custClaimH1 = (await page.locator("h1").textContent().catch(() => "")) || "";
  record("Flow 7", "UI Customer /compensation-claims renders", custClaimH1.toLowerCase().includes("bồi thường"), custClaimH1.trim());

  await page.goto(`${FE}/notifications`, { waitUntil: "networkidle" });
  const notifH1 = (await page.locator("h1").textContent().catch(() => "")) || "";
  record("Flow 8", "UI /notifications Inbox renders", Boolean(notifH1), notifH1.trim());

  // Staff UI checks (Flows 1 TC-04, 2, 5, 7)
  await loginUi(page, "staff@gmail.com");
  await page.goto(`${FE}/walk-in`, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  record("Flow 1", "TC-04 /walk-in redirects Staff to /staff-dashboard", page.url().includes("/staff-dashboard"), page.url());

  const staffCompTab = await page.locator('button:has-text("Bồi thường")').isVisible().catch(() => false);
  await page.goto(`${FE}/staff-shifts`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const staffShiftPageOk = page.url().includes("/staff-shifts");
  record("Flow 5 & 7", "UI StaffDashboard Compensation tab & /staff-shifts route load", staffCompTab && staffShiftPageOk);

  // Manager UI checks (Flows 2, 3, 4, 5, 7)
  await loginUi(page, "manager@gmail.com");
  for (const route of ["/manager-dashboard", "/manager-pricing", "/manager-transfer-requests", "/manager-shifts", "/manager-tickets", "/manager-compensation-claims"]) {
    await page.goto(`${FE}${route}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(600);
  }
  record("Flow 2-7", "UI Facility Manager routes load cleanly", page.url().includes("/manager-compensation-claims"));

  // Operations UI checks (Flows 4, 5, 7)
  await loginUi(page, "operations@gmail.com");
  for (const route of ["/ops-overview", "/ops-policies", "/ops-pricing", "/ops-promotions", "/ops-reports", "/manager-shifts", "/ops-compensation-claims"]) {
    await page.goto(`${FE}${route}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(600);
  }
  record("Flow 4-7", "UI Business Operations Manager routes load cleanly", page.url().includes("/ops-compensation-claims"));

  // Admin UI checks & route guard (Flows 7, 8)
  await loginUi(page, "admin@gmail.com");
  await page.goto(`${FE}/admin-users`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  await page.goto(`${FE}/admin-compensation-claims`, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  const adminOnComp = page.url().includes("/admin-compensation-claims");
  await page.goto(`${FE}/ops-overview`, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  const guardSwitchBtn = await page.locator("text=operations@gmail.com").count();
  const blockedFromOps = !page.url().includes("/ops-overview") || guardSwitchBtn > 0;
  record(
    "Flow 7 & 8",
    "UI Admin Audit & RequireAuth blocks cross-role /ops-overview",
    adminOnComp && blockedFromOps,
    `blockedFromOps=${blockedFromOps}, guardRendered=${guardSwitchBtn > 0}`
  );

  record(
    "All Flows",
    "Zero Page Runtime Errors & Zero Backend 403s during UI navigation",
    pageErrors.length === 0 && api403s.length === 0,
    `pageErrors=${pageErrors.length}, api403s=${api403s.length}${api403s.length ? " (" + api403s.join("; ") + ")" : ""}`
  );

  await browser.close();
}

(async () => {
  await runApiChecks();
  await runUiChecks();
  const failed = results.filter((r) => !r.pass);
  console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} PASSED`);
  if (failed.length > 0) process.exit(1);
})().catch((err) => {
  console.error("E2E VERIFICATION ERROR:", err);
  process.exit(1);
});
