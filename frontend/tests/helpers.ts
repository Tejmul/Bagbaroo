import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";

/**
 * What the seed wrote down: the admin's authenticator secret and recovery codes, the sample partners' passwords and
 * the travellers' code. Locally that is two files of the test backend; for a test server it is the one file named by
 * E2E_ACCOUNTS, which holds the same lines and the admin's password.
 */
const live = process.env.E2E_ACCOUNTS ? readFileSync(process.env.E2E_ACCOUNTS, "utf8") : null;
const made = (file: string) => live ?? readFileSync(`../backend/.data/e2e/.data/${file}`, "utf8");
const admin = live
  ? { email: /Email: (\S+)/.exec(live)![1], password: /First password:\s+(\S+)/.exec(live)![1] }
  : { email: "admin@travel.local", password: "quiet-harbour-lantern-42" };
const travellerCode = () => /code (\d{6})\s*$/m.exec(made("dev-accounts.txt"))![1];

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
  if (live) return;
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
    // Some movement never ends and some pictures are never shown at this size, so this waits a moment and no longer.
    await Promise.race([
      new Promise((done) => setTimeout(done, 2500)),
      Promise.all([
        ...document.getAnimations().map((a) => a.finished.catch(() => undefined)),
        ...[...document.images].map((i) => i.decode().catch(() => undefined)),
      ]),
    ]);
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
  await page.locator("input[autocomplete=one-time-code]").fill(travellerCode());
  await page
    .locator("form button[type=submit]")
    .click()
    .catch(() => {});
  // Someone new is asked for a name; a number that has signed in before goes straight on.
  const asked = await Promise.race([
    page
      .getByLabel("Your name")
      .waitFor()
      .then(() => true),
    page.waitForURL((u) => u.pathname !== "/sign-in").then(() => false),
  ]);
  if (!asked) return;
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

/**
 * An authenticator code works once, so a second sign-in within half a minute uses a recovery code (1 for the last on
 * the list, and so on). A test server's recovery codes are real and each works once ever, so there the authenticator
 * is always used, after waiting for a new code if this one has been spent.
 */
let spent = 0;
async function codeFor(recoveryCode: number) {
  if (!live && recoveryCode)
    return made("admin-setup.txt")
      .match(/^[ \t]*[A-Z0-9]{5}-[A-Z0-9]{5}[ \t]*$/gm)!
      .at(-recoveryCode)!
      .trim();
  const window = () => Math.floor(Date.now() / 30_000);
  if (live && window() === spent) await new Promise((done) => setTimeout(done, 30_500 - (Date.now() % 30_000)));
  spent = window();
  return authenticatorCode();
}

export async function signInAdmin(page: Page, recoveryCode = 0) {
  // The admin has no page of their own: the same form as a trip partner, then the code.
  await page.goto("/sign-in?as=partner");
  await page.getByLabel("Email").fill(admin.email);
  await page.getByLabel("Password", { exact: true }).fill(admin.password);
  await page.locator("form button[type=submit]").click();
  await heading(page, "Enter your authenticator code");
  await page.getByLabel("Code").fill(await codeFor(recoveryCode));
  await page.locator("form button[type=submit]").click();
  await page.waitForURL("**/admin");
}
