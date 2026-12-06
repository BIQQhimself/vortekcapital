import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

const ADMIN = { email: "admin@vortek.test", password: "VortekAdmin!2026" };
const TESTER = { email: "tester@vortek.test", password: "VortekTester!2026" };

mkdirSync("artifacts", { recursive: true });

async function login(page: Page, credentials: { email: string; password: string }) {
  const response = await page.request.post("/api/auth/login", { data: credentials });
  expect(response.ok(), `login failed for ${credentials.email}`).toBeTruthy();
}

async function adminLogin(page: Page) {
  await login(page, ADMIN);
  const check = await page.request.post("/api/auth/security-check", { data: { password: ADMIN.password } });
  expect(check.ok(), "admin security check failed").toBeTruthy();
}

test("landing page explains the demo build and signs a member in", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Clarity for every market decision");
  await expect(page.getByText("Open demo environment")).toBeVisible();
  await expect(page.getByText("Demo credits only").first()).toBeVisible();

  await page.getByRole("link", { name: /Open demo/i }).first().click();
  await expect(page).toHaveURL(/\/auth/);
  await page.getByTestId("login-email").fill(TESTER.email);
  await page.getByTestId("login-password").fill(TESTER.password);
  await page.getByTestId("login-submit").click();

  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByText("Total value")).toBeVisible();
  await expect(page.locator("#main").getByRole("link", { name: "Deposit" })).toBeVisible();
  await expect(page.getByText("Practice Trade")).toHaveCount(0);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "dashboard should not overflow horizontally").toBeLessThanOrEqual(1);

  await page.screenshot({ path: `artifacts/dashboard-${testInfo.project.name}.png`, fullPage: true });
});

test("a new member can create an account without an invite", async ({ page }) => {
  await page.goto("/auth");
  await page.getByRole("tab", { name: "Create account" }).click();
  await page.getByLabel("Full name").fill("New Member");
  await page.getByTestId("register-email").fill(`new-${Date.now()}@vortek.test`);
  await page.getByTestId("register-password").fill("StrongPass!2026");
  await page.getByTestId("register-submit").click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByText("Total value")).toBeVisible();
});

test("member creates a testnet deposit and sees it pending", async ({ page }, testInfo) => {
  await login(page, TESTER);
  await page.goto("/deposit");

  await expect(page.getByText("Testnet only")).toBeVisible();
  await page.getByTestId("coin-BTC").click();
  await expect(page.getByAltText(/QR code for/)).toBeVisible();
  await expect(page.getByText("Network", { exact: true })).toBeVisible();
  await expect(page.getByText("Awaiting payment").first()).toBeVisible();

  await page.getByLabel(/Amount in BTC/).fill("0.002");
  await page.getByTestId("simulate-payment").click();

  await expect(page.getByText("Pending", { exact: true }).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/not part of your available balance/)).toBeVisible();

  await page.screenshot({ path: `artifacts/deposit-${testInfo.project.name}.png`, fullPage: true });
});

test("member places a five-second replay trade and it settles server-side", async ({ page }, testInfo) => {
  await login(page, TESTER);
  await page.goto("/binary-trading?symbol=BTC-R");

  await expect(page.locator("#main").getByRole("heading", { name: "Binary trading" })).toBeVisible();
  await expect(page.getByText("Replay", { exact: true }).first()).toBeVisible();
  await page.getByTestId("expiry-5").click();
  await page.getByLabel("Stake (USD)").fill("10");
  await expect(page.getByText("You could lose")).toBeVisible();

  await page.getByTestId("trade-up").click();
  await expect(page.getByRole("heading", { name: "Open trades" })).toBeVisible();
  await expect(page.getByText("BTC-R").first()).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "trading should not overflow horizontally").toBeLessThanOrEqual(1);

  await page.waitForTimeout(9_000);
  const settled = page.locator("#main").getByText(/Won|Lost|Voided/).filter({ visible: true }).first();
  await expect(settled).toBeVisible({ timeout: 20_000 });

  await page.screenshot({ path: `artifacts/trading-${testInfo.project.name}.png`, fullPage: true });
});

test("tester compares all 17 plans and opens the plan dialog", async ({ page }, testInfo) => {
  await login(page, TESTER);
  await page.goto("/plans");

  await expect(page.getByText("17 themed concepts")).toBeVisible();
  await expect(page.locator('[data-testid^="open-plan-"]')).toHaveCount(17);
  const firstImage = page.locator("article img").first();
  await expect(firstImage).toBeVisible();
  await expect
    .poll(() => firstImage.evaluate((image: HTMLImageElement) => image.naturalWidth), { timeout: 20_000 })
    .toBeGreaterThan(0);
  await page.screenshot({ path: `artifacts/plans-cards-${testInfo.project.name}.png`, fullPage: true });

  await page.getByTestId("open-plan-1").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Minimum", { exact: true })).toBeVisible();
  await expect(dialog.getByText(/No fixed yield/)).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "Compare" }).click();
  await expect(page.getByRole("columnheader", { name: "Exit rule" })).toBeVisible();

  await page.screenshot({ path: `artifacts/plans-${testInfo.project.name}.png`, fullPage: true });
});

test("tester opens a support conversation", async ({ page }) => {
  await login(page, TESTER);
  await page.goto("/support");

  await page.getByRole("button", { name: "New conversation" }).click();
  await page.getByRole("button", { name: /Deposit/ }).first().click();
  await page.getByLabel("Subject").fill("Demo deposit question");
  await page.getByLabel("Message").fill("I sent a demo payment and want to confirm it is pending.");
  await page.getByRole("button", { name: "Send message" }).click();

  await expect(page.getByText("Demo deposit question").first()).toBeVisible();
  await expect(page.getByText(/Never share your withdrawal PIN/)).toBeVisible();
});

test("tester redeems a one-time voucher", async ({ page }) => {
  await adminLogin(page);
  const created = await page.request.post("/api/admin/vouchers", { data: { amountUsd: 25, note: "e2e voucher" } });
  expect(created.ok()).toBeTruthy();
  const { voucher } = await created.json();
  const code = voucher.code as string;

  await login(page, TESTER);
  await page.goto("/settings");
  await page.getByLabel("Voucher code").fill(code);
  await page.getByRole("button", { name: "Redeem code" }).click();
  await expect(page.getByText("Voucher redeemed").first()).toBeVisible({ timeout: 15_000 });

  await page.getByLabel("Voucher code").fill(code);
  await page.getByRole("button", { name: "Redeem code" }).click();
  await expect(page.getByText(/already redeemed/i).first()).toBeVisible({ timeout: 15_000 });
});

test("tester withdraws and the Super Admin approves and confirms payout", async ({ page }) => {
  await login(page, TESTER);
  await page.goto("/withdrawal");
  await expect(page.getByRole("heading", { name: "Request a withdrawal" })).toBeVisible();

  if (!(await page.getByText("PIN set").isVisible())) {
    await page.getByLabel("Account password").fill(TESTER.password);
    await page.getByLabel("New PIN").fill("135790");
    await page.getByLabel("Confirm PIN").fill("135790");
    await page.getByRole("button", { name: "Save PIN" }).click();
    await expect(page.getByText("PIN set")).toBeVisible();
  }

  await page.getByLabel("Amount (USD)").fill("20");
  await page.getByLabel("Destination address").fill(`T${"1".repeat(33)}`);
  await page.getByRole("textbox", { name: "Withdrawal PIN" }).fill("135790");
  const requestButton = page.getByRole("button", { name: "Request withdrawal", exact: true });
  await requestButton.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await requestButton.click();
  await expect(page.getByText(/expected after the network fee/i).first()).toBeVisible({ timeout: 15_000 });

  const list = await (await page.request.get("/api/withdrawals")).json();
  const created = list.withdrawals.find((item: { status: string }) => item.status === "pending");
  expect(created).toBeTruthy();

  await adminLogin(page);
  expect((await page.request.post(`/api/admin/withdrawals/${created.id}/approve`)).ok()).toBeTruthy();
  expect(
    (await page.request.post(`/api/admin/withdrawals/${created.id}/payout`, { data: { txHash: "TEST-TX-0001" } })).ok(),
  ).toBeTruthy();

  await login(page, TESTER);
  await page.goto("/withdrawal");
  await expect(page.getByText("Paid", { exact: true }).first()).toBeVisible({ timeout: 15_000 });

  await page.getByLabel("Amount (USD)").fill("20");
  await page.getByLabel("Destination address").fill(`T${"1".repeat(33)}`);
  await page.getByRole("textbox", { name: "Withdrawal PIN" }).fill("135790");
  const requestButton2 = page.getByRole("button", { name: "Request withdrawal", exact: true });
  await requestButton2.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await requestButton2.click();
  await expect(page.getByText(/expected after the network fee/i).first()).toBeVisible({ timeout: 15_000 });
  const list2 = await (await page.request.get("/api/withdrawals")).json();
  const second = list2.withdrawals.find((item: { status: string }) => item.status === "pending");
  expect(second).toBeTruthy();

  await adminLogin(page);
  expect(
    (await page.request.post(`/api/admin/withdrawals/${second.id}/decline`, { data: { reason: "E2E decline check" } })).ok(),
  ).toBeTruthy();

  await login(page, TESTER);
  await page.goto("/withdrawal");
  await expect(page.getByText("Declined").first()).toBeVisible({ timeout: 15_000 });
});

test("tester cannot open the admin area", async ({ page }) => {
  await login(page, TESTER);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByText("Admin command centre")).toHaveCount(0);
});

test("super admin reviews a deposit, manages a user and sees market settings", async ({ page }, testInfo) => {
  await adminLogin(page);
  await page.goto("/admin");

  await expect(page.getByText("Admin command centre")).toBeVisible();
  await expect(page.getByText("Pending deposits")).toBeVisible();
  await expect(page.getByText("User management")).toBeVisible();
  await expect(page.getByText("Real-money readiness")).toBeVisible();
  await expect(page.getByText("Blocked", { exact: true })).toBeVisible();
  await page.screenshot({ path: `artifacts/admin-${testInfo.project.name}.png`, fullPage: true });

  await page.goto("/admin/deposits");
  const approve = page.getByRole("button", { name: "Approve" }).first();
  if (await approve.isVisible().catch(() => false)) {
    await approve.click();
    await expect(page.getByText("Deposit credited")).toBeVisible({ timeout: 15_000 });
  }

  await page.goto("/admin/users");
  await page.getByPlaceholder("Search name or email").fill("tester");
  await page.getByRole("button", { name: /Demo Member/ }).first().click();
  await expect(page.getByRole("button", { name: "Adjust balance" })).toBeVisible();
  await expect(page.getByText("Support history", { exact: true })).toBeVisible();

  await page.goto("/admin/vouchers");
  await page.getByLabel("Amount (USD)").fill("25");
  await page.getByRole("button", { name: "Create voucher" }).click();
  await expect(page.getByText("Voucher created")).toBeVisible();

  await page.goto("/admin/market");
  await expect(page.getByText("CoinGecko", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Symbol mapping")).toBeVisible();
  await expect(page.getByText("Deposit coins and deposit address pools")).toBeVisible();
  await expect(page.getByText(/deposit addresses available/).first()).toBeVisible();

  await page.goto("/admin/outbox");
  await expect(page.getByRole("heading", { name: "Email outbox" })).toBeVisible();
});
