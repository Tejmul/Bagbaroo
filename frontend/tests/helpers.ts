import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";

const made = (file: string) => readFileSync(`../backend/.data/e2e/.data/${file}`, "utf8");

/** The six digits an authenticator app would show (RFC 6238). */
function authenticatorCode() {
  const secret = /Secret: (\S+)/.exec(made("admin-setup.txt"))![1];
  const bits = [...secret]
    .map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0"))
    .join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac("sha1", key).update(counter).digest();
  return String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

export const PHONE = { width: 375, height: 812 };
export const LAPTOP = { width: 1366, height: 820 };

/** Everything the browser complained about. A blocked script or style counts as a failure. */
export const complaints: string[] = [];

const contexts: BrowserContext[] = [];
/** After each test. All tests share one admin, so the requests-per-minute counters start again too. */
export async function closeAll() {
  await Promise.all(contexts.splice(0).map((c) => c.close()));
  execFileSync(process.execPath, ["test/e2e/clear-limits.mjs"], { cwd: "../backend" });
}

export async function open(browser: Browser, viewport: { width: number; height: number }, who: string) {
  const context = await browser.newContext({ viewport, acceptDownloads: true, reducedMotion: "reduce" });
  contexts.push(context);
  const page = await context.newPage();
  page.on("pageerror", (e) => complaints.push(`${who} ${page.url()}: ${e.message}`));
  page.on("console", (m) => {
    // Refused requests are logged by the browser too; the tests that expect them check the page instead.
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource"))
      complaints.push(`${who} ${page.url()}: ${m.text()}`);
  });
  return page;
}

/** No page may be wider than the screen (DESIGN.md section 11). */
export async function noSidewaysScroll(page: Page) {
  const [wide, screen] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(wide, `${page.url()} is wider than the screen`).toBeLessThanOrEqual(screen);
}

/** Set SHOTS to a folder to keep a picture of every page the tests pass. */
export async function shot(page: Page, name: string) {
  await page.locator("h1, [role=log]").first().waitFor();
  await expect(page.locator(".animate-pulse")).toHaveCount(0);
  await noSidewaysScroll(page);
  if (!process.env.SHOTS) return;
  // Pictures further down load when they come near, and the opening lines take a moment to arrive.
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
      scrollTo(0, y);
      await new Promise((done) => setTimeout(done, 60));
    }
    scrollTo(0, 0);
    await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined)));
    await Promise.all([...document.images].map((i) => i.decode().catch(() => undefined)));
  });
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
}

export const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
export const heading = (page: Page, name: string | RegExp) =>
  expect(page.getByRole("heading", { name }).first()).toBeVisible();

export async function signInUser(page: Page, phone: string, name: string) {
  await page.goto("/sign-in");
  await page.locator("input[type=tel]").fill(phone);
  await page.locator("form button[type=submit]").click();
  await heading(page, "Enter the code");
  await page.locator("input[autocomplete=one-time-code]").fill("123456");
  await page
    .locator("form button[type=submit]")
    .click()
    .catch(() => {});
  await page.getByLabel("Your name").fill(name);
  await page.locator("form button[type=submit]").click();
  await page.waitForURL((u) => u.pathname !== "/sign-in");
}

export async function signInVendor(page: Page, email: string) {
  const password = new RegExp(`${email}\\s+(\\S+)`).exec(made("dev-accounts.txt"))![1];
  await page.goto("/sign-in?as=partner");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.locator("form button[type=submit]").click();
  await page.waitForURL("**/vendor/requests");
}

/** An authenticator code works once, so a second sign-in within half a minute uses a recovery code (1 for the last on the list, and so on). */
export async function signInAdmin(page: Page, recoveryCode = 0) {
  // The admin has no page of their own: the same form as a trip partner, then the code.
  await page.goto("/sign-in?as=partner");
  await page.getByLabel("Email").fill("admin@travel.local");
  await page.getByLabel("Password", { exact: true }).fill("quiet-harbour-lantern-42");
  await page.locator("form button[type=submit]").click();
  await heading(page, "Enter your authenticator code");
  await page
    .getByLabel("Code")
    .fill(recoveryCode ? made("admin-setup.txt").trim().split("\n").at(-recoveryCode)!.trim() : authenticatorCode());
  await page.locator("form button[type=submit]").click();
  await page.waitForURL("**/admin");
}
