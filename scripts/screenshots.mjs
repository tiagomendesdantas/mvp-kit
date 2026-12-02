/**
 * Take the README screenshots from a running app with demo billing.
 *   BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/screenshots.mjs
 * It signs up one member, gives them an illustrated photo, redeems two perks and captures
 * the member screens on a phone-sized viewport and the admin overview on a desktop one.
 */
import { chromium } from "@playwright/test";
import sharp from "sharp";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = "docs/screenshots";
const member = { name: "Ines Carvalho", email: `ines.${Date.now()}@demo.invalid`, password: "screenshot-password" };
const admin = { email: process.env.ADMIN_EMAIL ?? "admin@example.com", password: process.env.ADMIN_PASSWORD ?? "" };

// An illustrated portrait, not a real person.
const portrait = await sharp(
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600">
    <rect width="600" height="600" fill="#e7c9a9"/>
    <circle cx="470" cy="120" r="150" fill="#dcb48b"/>
    <path d="M90 600c0-150 95-230 210-230s210 80 210 230z" fill="#b9472a"/>
    <circle cx="300" cy="250" r="118" fill="#8a5a3c"/>
    <path d="M175 250c0-95 55-150 125-150s125 55 125 150c-40-50-80-70-125-70s-85 20-125 70z" fill="#2b1d17"/>
    <circle cx="258" cy="262" r="9" fill="#2b1d17"/><circle cx="342" cy="262" r="9" fill="#2b1d17"/>
    <path d="M262 312q38 30 76 0" stroke="#2b1d17" stroke-width="8" fill="none" stroke-linecap="round"/>
  </svg>`),
).png().toBuffer();

const browser = await chromium.launch();
const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await phone.newPage();
const field = (name) => page.locator(`input[name="${name}"]:visible`);
const pin = async (digits) => {
  for (const d of digits) await page.getByRole("button", { name: `Digit ${d}` }).click();
  await page.getByRole("button", { name: "Confirm redemption" }).click();
};

await page.goto(`${BASE}/signup`);
await field("name").fill(member.name);
await field("email").fill(member.email);
await field("password").fill(member.password);
await page.getByRole("button", { name: "Create my account" }).click();
await page.waitForURL(/\/join$/);
await page.screenshot({ path: `${OUT}/join.png` });
await page.getByRole("button", { name: "Start my membership" }).click();
await page.getByRole("button", { name: "Start the demo membership" }).click();
await page.waitForURL(/\/app/);

await page.goto(`${BASE}/app/account`);
// Wait until the page's scripts are running: a file chosen before that fires no upload.
await page.waitForLoadState("networkidle");
await page.locator('input[type="file"]').setInputFiles({ name: "portrait.png", mimeType: "image/png", buffer: portrait });
await page.getByRole("img", { name: `Photo of ${member.name}` }).waitFor();

await page.goto(`${BASE}/app`);
await page.getByRole("link", { name: /Free flat white/ }).click();
await page.getByRole("button", { name: "I am at the counter" }).click();
await page.screenshot({ path: `${OUT}/redeem-pin.png` });
await pin("4821");
await page.getByText("Redeemed").waitFor();
await page.waitForTimeout(700);
await page.screenshot({ path: `${OUT}/redeem-stamp.png` });

await page.goto(`${BASE}/app`);
await page.getByRole("link", { name: /Drop-in class/ }).click();
await page.getByRole("button", { name: "I am at the counter" }).click();
await pin("7350");
await page.getByText("Redeemed").waitFor();
await page.goto(`${BASE}/app`);
await page.getByRole("heading", { name: "Your perks" }).waitFor();
await page.waitForTimeout(1200);
await page.screenshot({ path: `${OUT}/member-card.png`, fullPage: true });
await phone.close();

if (admin.password) {
  const desk = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 });
  const a = await desk.newPage();
  await a.goto(`${BASE}/login`);
  await a.locator('input[name="email"]:visible').fill(admin.email);
  await a.locator('input[name="password"]:visible').fill(admin.password);
  await a.getByRole("button", { name: "Log in" }).click();
  await a.waitForURL(/\/app/);
  for (const [path, file, heading] of [
    ["/admin", "admin-overview.png", "Overview"],
    ["/admin/members", "admin-members.png", "Members"],
    ["/admin/perks", "admin-perks.png", "Partners & perks"],
  ]) {
    await a.goto(`${BASE}${path}`);
    await a.getByRole("heading", { name: heading }).waitFor();
    await a.screenshot({ path: `${OUT}/${file}`, fullPage: path !== "/admin/perks" });
  }
  await desk.close();
}
await browser.close();
console.log("screenshots written to", OUT);
