import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const base = "http://127.0.0.1:12001";
const tester = { email: "tester@vortek.test", password: "VortekTester!2026" };
const admin = { email: "admin@vortek.test", password: "VortekAdmin!2026" };
mkdirSync("artifacts/after", { recursive: true });

const pages = [
  ["/", "landing"],
  ["/auth", "auth"],
  ["/privacy", "privacy"],
  ["/dashboard", "dashboard"],
  ["/binary-trading", "trading"],
  ["/plans", "plans"],
  ["/wallet", "wallet"],
  ["/deposit", "deposit"],
  ["/withdrawal", "withdrawal"],
  ["/transactions", "activity"],
  ["/positions", "positions"],
  ["/support", "support"],
  ["/settings", "settings"],
];

const browser = await chromium.launch();
for (const [label, width, height, creds] of [
  ["desktop", 1440, 900, tester],
  ["mobile", 390, 844, tester],
  ["tablet", 768, 1024, tester],
]) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  if (creds) {
    const res = await page.request.post(`${base}/api/auth/login`, { data: creds });
    if (!res.ok()) throw new Error(`login failed for ${label}`);
  }
  for (const [path, name] of pages) {
    if (creds && (path === "/" || path === "/auth" || path === "/privacy")) continue;
    await page.goto(base + path, { waitUntil: "networkidle" });
    await page.waitForTimeout(700);
    await page.screenshot({ path: `artifacts/after/${name}-${label}.png`, fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    console.log(`${label} ${path} overflow=${overflow}`);
  }
  await context.close();
}

const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const adminPage = await adminContext.newPage();
await adminPage.request.post(`${base}/api/auth/login`, { data: admin });
await adminPage.request.post(`${base}/api/auth/security-check`, { data: { password: admin.password } });
for (const [path, name] of [["/admin", "admin"], ["/admin/deposits", "admin-deposits"], ["/admin/withdrawals", "admin-withdrawals"], ["/admin/users", "admin-users"]]) {
  await adminPage.goto(base + path, { waitUntil: "networkidle" });
  await adminPage.waitForTimeout(700);
  await adminPage.screenshot({ path: `artifacts/after/${name}-desktop.png`, fullPage: true });
}
await adminContext.close();

const mobileAdmin = await browser.newContext({ viewport: { width: 390, height: 844 } });
const mobilePage = await mobileAdmin.newPage();
await mobilePage.request.post(`${base}/api/auth/login`, { data: admin });
await mobilePage.request.post(`${base}/api/auth/security-check`, { data: { password: admin.password } });
for (const [path, name] of [["/admin", "admin"], ["/admin/deposits", "admin-deposits"], ["/admin/withdrawals", "admin-withdrawals"]]) {
  await mobilePage.goto(base + path, { waitUntil: "networkidle" });
  await mobilePage.waitForTimeout(700);
  await mobilePage.screenshot({ path: `artifacts/after/${name}-mobile.png`, fullPage: true });
  const overflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(`mobile-admin ${path} overflow=${overflow}`);
}
await mobileAdmin.close();
await browser.close();
