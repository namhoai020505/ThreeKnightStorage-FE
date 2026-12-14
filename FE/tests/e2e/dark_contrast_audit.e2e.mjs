import { chromium } from "playwright";

const FE_URL = process.env.E2E_FE_URL || "http://localhost:5173";
const API_URL = process.env.E2E_API_URL || "http://localhost:51283/api";

async function launchBrowser() {
  try {
    return await chromium.launch({ headless: true, channel: "msedge" });
  } catch {
    return await chromium.launch({ headless: true });
  }
}

async function scanPage(page, label) {
  await page.evaluate(() => {
    document.documentElement.classList.add("dark");
  });
  await page.waitForTimeout(250);

  const issues = await page.evaluate(() => {
    function parseRgba(str) {
      if (!str) return null;
      const m = str.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/);
      if (m) {
        return {
          r: parseFloat(m[1]),
          g: parseFloat(m[2]),
          b: parseFloat(m[3]),
          a: m[4] !== undefined ? parseFloat(m[4]) : 1,
        };
      }
      const c = document.createElement("canvas");
      c.width = 1;
      c.height = 1;
      const ctx = c.getContext("2d");
      ctx.fillStyle = str;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
    }

    function composite(fg, bg) {
      const a = fg.a + bg.a * (1 - fg.a);
      if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
      return {
        r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
        g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
        b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
        a,
      };
    }

    function getEffectiveBg(el) {
      const layers = [];
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const cs = getComputedStyle(cur);
        const bg = parseRgba(cs.backgroundColor);
        if (bg && bg.a > 0.01) {
          layers.push(bg);
          if (bg.a >= 0.99) break;
        }
        cur = cur.parentElement;
      }
      let base = { r: 9, g: 9, b: 11, a: 1 };
      for (let i = layers.length - 1; i >= 0; i--) {
        base = composite(layers[i], base);
      }
      return base;
    }

    function luminance({ r, g, b }) {
      const lin = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    }

    function contrastRatio(l1, l2) {
      const hi = Math.max(l1, l2);
      const lo = Math.min(l1, l2);
      return (hi + 0.05) / (lo + 0.05);
    }

    const found = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const txt = node.nodeValue?.trim();
      if (!txt || txt === "/" || txt === "•" || txt === "·") continue;
      const el = node.parentElement;
      if (!el) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) < 0.3) continue;
      if (cs.webkitBackgroundClip === "text" || cs.backgroundClip === "text") continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;

      const fgRaw = parseRgba(cs.color);
      if (!fgRaw) continue;
      const bg = getEffectiveBg(el);
      const fg = composite(fgRaw, bg);

      const cr = contrastRatio(luminance(fg), luminance(bg));
      const lBg = luminance(bg);

      if ((lBg > 0.25 && cr < 4.5) || cr < 3.0) {
        found.push({
          text: txt.slice(0, 50),
          cr: Number(cr.toFixed(2)),
          fg: `rgb(${Math.round(fg.r)},${Math.round(fg.g)},${Math.round(fg.b)})`,
          bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`,
          cls: (el.className?.toString?.() || "").slice(0, 120),
        });
      }
    }
    return found;
  });

  console.log(`[${issues.length === 0 ? "PASS" : "FAIL"}] [DARK-AUDIT] ${label} -> ${issues.length} issue(s)`);
  for (const it of issues) {
    console.log(`  CR=${it.cr} "${it.text}" fg=${it.fg} bg=${it.bg} class="${it.cls}"`);
  }
  return issues.length;
}

async function main() {
  const loginRes = await fetch(`${API_URL}/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "customer@gmail.com", password: "1" }),
  }).then((r) => r.json());
  const token = loginRes?.data?.accessToken;
  const rentalsRes = token
    ? await fetch(`${API_URL}/v1/rentals/my`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json())
    : null;
  const agId = rentalsRes?.data?.[0]?.agreementId || 1;

  const browser = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto(`${FE_URL}/login`, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.setItem("theme", "dark");
    document.documentElement.classList.add("dark");
  });

  let totalIssues = 0;
  totalIssues += await scanPage(page, "LOGIN PAGE");

  await page.fill('input[type="email"]', "customer@gmail.com");
  await page.fill('input[type="password"]', "1");
  await page.click('button[type="submit"]');
  await page.waitForTimeout(2000);

  const routes = [
    ["/", "LANDING"],
    ["/units", "UNITS CATALOG"],
    ["/storage-detail?facilityId=1&unitTypeId=1", "STORAGE DETAIL"],
    ["/my-units", "MY UNITS"],
    ["/access-control", "ACCESS CONTROL"],
    [`/storage-pass?agreementId=${agId}`, "STORAGE PASS"],
    ["/billing", "BILLING"],
    ["/support", "SUPPORT"],
    ["/compensation-claims", "COMPENSATION CLAIMS"],
    ["/notifications", "NOTIFICATIONS"],
    ["/profile", "PROFILE"],
  ];

  for (const [route, label] of routes) {
    await page.goto(`${FE_URL}${route}`, { waitUntil: "networkidle" }).catch(() => {});
    await page.waitForTimeout(800);
    totalIssues += await scanPage(page, label);
  }

  await browser.close();
  console.log(`\nDARK CONTRAST AUDIT SUMMARY: ${totalIssues} total issue(s)`);
  if (totalIssues > 0) process.exit(1);
}

main().catch((err) => {
  console.error("DARK AUDIT ERROR:", err);
  process.exit(1);
});
