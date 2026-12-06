import { test, expect, type Page } from "@playwright/test";

const TESTER = { email: "tester@vortek.test", password: "VortekTester!2026" };
const ADMIN = { email: "admin@vortek.test", password: "VortekAdmin!2026" };

async function login(page: Page) {
  const response = await page.request.post("/api/auth/login", { data: TESTER });
  expect(response.ok(), "tester login failed").toBeTruthy();
}

async function adminLogin(page: Page) {
  const response = await page.request.post("/api/auth/login", { data: ADMIN });
  expect(response.ok(), "admin login failed").toBeTruthy();
}

test("dashboard switches to the professional view and remembers it", async ({ page }) => {
  await login(page);
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Professional" }).click();
  await expect(page.getByText("Utilisation")).toBeVisible();
  await expect(page.getByText("Allocation", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Utilisation")).toBeVisible();
  await page.getByRole("button", { name: "Widgets" }).click();
  await page.getByRole("checkbox", { name: "Watchlist" }).uncheck();
  await expect(page.getByRole("heading", { name: "Watchlist" })).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Watchlist" }).check();
  await page.getByRole("button", { name: "Standard" }).click();
  await expect(page.getByText("Utilisation")).toHaveCount(0);
});

test("wallet summarises demo balances and funding links", async ({ page }) => {
  await login(page);
  await page.goto("/wallet");
  await expect(page.getByText("Available to use")).toBeVisible();
  await expect(page.getByRole("link", { name: "Deposit" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Withdraw" }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent movements" })).toBeVisible();
  await expect(page.getByText(/Pending deposits are excluded from available funds/)).toBeVisible();
});

test("trading chart opens fullscreen and closes with Escape", async ({ page }) => {
  await login(page);
  await page.goto("/binary-trading?symbol=BTC");
  await page.getByRole("button", { name: "Open fullscreen chart" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId("trade-up")).toBeVisible();
});

test("support topics open a private conversation composer", async ({ page }) => {
  await login(page);
  await page.goto("/support");
  await expect(page.getByRole("heading", { name: "Choose a topic" })).toBeVisible();
  await page.getByRole("button", { name: /PIN setup/ }).first().click();
  await expect(page.getByText("Start a conversation")).toBeVisible();
  await expect(page.getByText(/Never share your withdrawal PIN/)).toBeVisible();
});

test("activity search filters and clears safely", async ({ page }) => {
  await login(page);
  await page.goto("/transactions");
  await page.getByLabel("Search activity").fill("no-such-record-zzz");
  await expect(page.getByText("Nothing here yet")).toBeVisible();
  await page.getByLabel("Search activity").fill("");
  await expect(page.getByRole("tab", { name: /All/ })).toBeVisible();
});

test("theme toggle persists the light theme", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Switch to light theme/i }).first().click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: /Switch to dark theme/i }).first().click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("mobile More sheet exposes secondary destinations", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "More" }).click();
  const sheet = page.getByRole("dialog", { name: "More navigation" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("link", { name: /Deposit/ })).toBeVisible();
  await expect(sheet.getByRole("link", { name: /Get help/ })).toBeVisible();
  await sheet.getByRole("button", { name: "Close menu" }).click();
  await expect(sheet).toHaveCount(0);
});

test("public quotes endpoint returns labelled crypto data", async ({ request }) => {
  const response = await request.get("/api/market/quotes?symbols=BTC,ETH");
  expect(response.ok()).toBeTruthy();
  const payload = await response.json();
  expect(Array.isArray(payload.quotes)).toBeTruthy();
  for (const quote of payload.quotes) {
    expect(quote).toHaveProperty("symbol");
    expect(quote).toHaveProperty("source");
    expect(quote).toHaveProperty("fetchedAt");
  }
});


test("public pages fit the mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/", "/auth", "/privacy", "/terms", "/risk"]) {
    await page.goto(path);
    await expect(page.getByRole("heading").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${path} overflows horizontally`).toBeLessThanOrEqual(1);
  }
});

test("admin vouchers fit the mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await adminLogin(page);
  await page.goto("/admin/vouchers");
  await expect(page.getByRole("heading", { name: "Vouchers" }).first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test("admin overview fits mobile and shows readiness", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await adminLogin(page);
  await page.goto("/admin");
  await expect(page.getByText("Real-money readiness")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test("web app manifest and icons are served", async ({ request }) => {
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBeTruthy();
  const data = await manifest.json();
  expect(data.name).toContain("Vortek");
  expect(data.start_url).toBe("/dashboard");
  for (const icon of data.icons) {
    const asset = await request.get(icon.src);
    expect(asset.ok(), `${icon.src} missing`).toBeTruthy();
  }
});
