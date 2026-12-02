import { expect, test, type Page } from "@playwright/test";

const stamp = Date.now();
const member = { name: "Marta Oliveira", email: `marta.${stamp}@example.com`, password: "a-long-test-password" };
const admin = {
  email: process.env.E2E_ADMIN_EMAIL ?? "admin@example.com",
  password: process.env.E2E_ADMIN_PASSWORD ?? "corner-club-admin-local",
};
// The yoga studio's PIN and its once-a-month perk come from scripts/seed.ts.
const YOGA_PIN = "7350";
const ONCE_A_MONTH = "Drop-in class";
const NEW_PARTNER = `Harbour Cycles ${stamp}`;
// Unique per run, so a database that already holds earlier runs does not confuse the locators.
const NEW_PERK = `Free puncture repair ${stamp}`;

// A 1x1 PNG: enough for the upload path, which re-encodes whatever it receives.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test.describe.configure({ mode: "serial" });

// Pages the router keeps alive stay in the DOM while hidden, so inputs are matched by visibility.
const field = (page: Page, name: string) => page.locator(`input[name="${name}"]:visible`);

async function logIn(page: Page, who: { email: string; password: string }) {
  await page.goto("/login");
  await field(page, "email").fill(who.email);
  await field(page, "password").fill(who.password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/app/);
}

async function typePin(page: Page, pin: string) {
  for (const digit of pin) await page.getByRole("button", { name: `Digit ${digit}` }).click();
  await page.getByRole("button", { name: "Confirm redemption" }).click();
}

test("a visitor joins, gets a card with their photo, and uses a perk at the counter", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Become a member/ }).click();
  await expect(page).toHaveURL(/\/signup/);
  await field(page, "name").fill(member.name);
  await field(page, "email").fill(member.email);
  await field(page, "password").fill(member.password);
  await page.getByRole("button", { name: "Create my account" }).click();

  // Step 2: the plan, then the stand-in checkout (this deployment has no Stripe keys).
  await expect(page).toHaveURL(/\/join$/);
  await page.getByRole("button", { name: "Start my membership" }).click();
  await expect(page).toHaveURL(/\/join\/demo/);
  await expect(page.getByText("No payment details are asked for")).toBeVisible();
  await page.getByRole("button", { name: "Start the demo membership" }).click();

  await expect(page).toHaveURL(/\/app\?joined=1/);
  await expect(page.getByText("Welcome to the club, Marta.")).toBeVisible();
  const card = page.locator(`[aria-label="Membership card for ${member.name}"]:visible`);
  await expect(card).toContainText("Active");
  await expect(card).toContainText(/\d{2}:\d{2}:\d{2}/); // the live clock is running

  // Photo.
  await page.getByRole("link", { name: /Add your photo/ }).click();
  await expect(page).toHaveURL(/\/app\/account/);
  await page.locator('input[type="file"]').setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG });
  const photo = page.getByRole("img", { name: `Photo of ${member.name}` });
  await expect(photo).toBeVisible();
  const photoResponse = await page.request.get((await photo.getAttribute("src"))!);
  expect(photoResponse.status()).toBe(200);
  expect(photoResponse.headers()["content-type"]).toBe("image/jpeg");
  expect(photoResponse.headers()["cache-control"]).toContain("private");

  // At the counter: a wrong PIN is refused, the right one stamps it.
  await page.getByRole("link", { name: "Card", exact: true }).click();
  await page.getByRole("link", { name: new RegExp(ONCE_A_MONTH) }).click();
  await expect(page.getByRole("heading", { name: ONCE_A_MONTH })).toBeVisible();
  await page.getByRole("button", { name: "I am at the counter" }).click();
  await typePin(page, "0000");
  await expect(page.getByText("That PIN is not right. 4 of 5 tries left.")).toBeVisible();
  await typePin(page, YOGA_PIN);
  await expect(page.getByText("Redeemed")).toBeVisible();
  await expect(page.getByText("That was the last one this month.")).toBeVisible();

  // Used up: the ticket is no longer a link, and going to it directly cannot redeem again.
  await page.getByRole("link", { name: "Back to my card", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your perks" })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(ONCE_A_MONTH) })).toHaveCount(0);
  await expect(page.getByText(/Back on \d+ \w+/)).toBeVisible();
});

test("pages and data are closed to the wrong people", async ({ page, browser }) => {
  // Signed out.
  for (const path of ["/app", "/app/account", "/join", "/admin", "/admin/members"]) {
    await page.goto(path);
    await expect(page, `${path} when signed out`).toHaveURL(/\/login/);
  }
  expect((await page.request.get("/api/avatar/00000000-0000-0000-0000-000000000000")).status()).toBe(401);

  // Signed in as an ordinary member.
  const context = await browser.newContext();
  const memberPage = await context.newPage();
  await logIn(memberPage, member);
  for (const path of ["/admin", "/admin/members", "/admin/perks", "/admin/redemptions"]) {
    await memberPage.goto(path);
    await expect(memberPage, `${path} as a member`).toHaveURL(/\/app$/);
  }
  expect((await memberPage.request.get("/api/avatar/00000000-0000-0000-0000-000000000000")).status()).toBe(403);
  await context.close();

  // No Stripe keys here, so the webhook endpoint does not accept anything.
  const hook = await page.request.post("/api/stripe/webhook", { data: "{}", headers: { "stripe-signature": "t=1,v1=bad" } });
  expect(hook.status()).toBe(404);
});

test("the admin sees the club, adds a partner and a perk, and renews a member", async ({ page }) => {
  await logIn(page, admin);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await expect(page.getByText("Billing: demo, no payments")).toBeVisible();

  await page.getByRole("link", { name: "Redemptions" }).click();
  await expect(page.getByRole("row", { name: new RegExp(`${member.name}.*${ONCE_A_MONTH}`) }).first()).toBeVisible();

  await page.getByRole("link", { name: "Partners & perks" }).click();
  await field(page, "name").fill(NEW_PARTNER);
  await field(page, "category").fill("Shops");
  await page.locator("#partner-pin").fill("9090");
  await page.getByRole("button", { name: "Add partner" }).click();
  await expect(page.getByRole("heading", { name: NEW_PARTNER })).toBeVisible();
  const addPerk = page.getByRole("form", { name: `Add a perk for ${NEW_PARTNER}` });
  await addPerk.locator('input[name="title"]').fill(NEW_PERK);
  await addPerk.locator('input[name="monthlyLimit"]').fill("1");
  await addPerk.getByRole("button", { name: "Add perk" }).click();
  await expect(page.getByText(NEW_PERK)).toBeVisible();

  // Renewal: the member's month moves on.
  await page.getByRole("link", { name: "Members" }).click();
  const row = page.getByRole("row", { name: new RegExp(member.email) });
  await expect(row).toContainText("Active");
  await expect(row.getByRole("cell").nth(5)).toHaveText("1"); // used this month
  await row.getByRole("button", { name: `Renew ${member.name} now` }).click();
  await expect(row.getByRole("cell").nth(5)).toHaveText("0");
});

test("after renewal the member's perk is back, and the new perk is on the list", async ({ page }) => {
  await logIn(page, member);
  await expect(page.getByRole("link", { name: new RegExp(ONCE_A_MONTH) })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(NEW_PERK) })).toBeVisible();

  await page.getByRole("link", { name: "Account", exact: true }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/app");
  await expect(page).toHaveURL(/\/login/);
});
