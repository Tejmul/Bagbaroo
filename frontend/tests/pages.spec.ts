import { expect, test } from "@playwright/test";
import {
  button,
  closeAll,
  complaints,
  heading,
  LAPTOP,
  open,
  PHONE,
  shot,
  signInAdmin,
  signInUser,
  signInVendor,
} from "./helpers";

test.beforeEach(() => void (complaints.length = 0));
test.afterEach(async () => {
  await closeAll();
  expect(complaints).toEqual([]);
});

const PUBLIC = {
  welcome: "/",
  partners: "/partners/apply",
  terms: "/terms",
  "sign-in": "/sign-in",
  "partner-sign-in": "/sign-in?as=partner",
};
for (const [size, viewport] of Object.entries({ phone: PHONE, laptop: LAPTOP }))
  test(`public pages on a ${size}`, async ({ browser }) => {
    const page = await open(browser, viewport, "visitor");
    for (const [name, path] of Object.entries(PUBLIC)) {
      const res = await page.goto(path);
      expect(res!.status(), path).toBe(200);
      await shot(page, `p-${name}-${size}`);
    }
    // The welcome page shows where we go, and none of the offers or prices.
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Goa/ }).first()).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/₹|Two nights more/);
    await page.getByRole("link", { name: "Sign in" }).first().click();
    await page.waitForURL("**/sign-in**");
    // Nothing answers where an admin sign-in page might be looked for.
    for (const path of ["/no-such-page", "/admin/sign-in"]) expect((await page.goto(path))!.status(), path).toBe(404);
    await shot(page, `p-missing-${size}`);
  });

test("a visitor cannot open anyone's area, and one role cannot open another's", async ({ browser }) => {
  const page = await open(browser, PHONE, "visitor");
  for (const [path, where] of [
    ["/trips", "/sign-in"],
    ["/vendor/requests", "/sign-in"],
    ["/admin", "/sign-in"],
    ["/home", "/sign-in"],
    ["/packages/goa-north-and-south", "/sign-in"],
  ]) {
    await page.goto(path);
    await page.waitForURL((u) => u.pathname === where);
  }
  await signInUser(page, "9123450001", "Role Test");
  for (const path of ["/admin", "/admin/users", "/vendor/requests"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: /^(Today|Users|Requests)/ })).toHaveCount(0);
    await page.waitForURL((u) => u.pathname !== path);
  }
});

test("the traveller's and the vendor's other pages", async ({ browser }) => {
  const user = await open(browser, PHONE, "user");
  await signInUser(user, "9123450002", "Page Test");
  await heading(user, "Where to next, Page?");
  await expect(user.getByText("Two nights more in Goa")).toBeVisible();
  for (const path of ["home", "destinations", "destinations/goa", "packages/goa-north-and-south"]) {
    await user.goto(`/${path}`);
    await shot(user, `u-${path.replace("/", "-")}`);
    await user.setViewportSize(LAPTOP);
    await shot(user, `u-${path.replace("/", "-")}-laptop`);
    await user.setViewportSize(PHONE);
  }
  for (const path of ["trips", "messages", "notifications", "account"]) {
    await user.goto(`/${path}`);
    await shot(user, `u-${path}`);
  }
  await user.goto("/account");
  await button(user, "Sign out").click();
  await user.waitForURL("**/");
  await user.goto("/trips");
  await user.waitForURL("**/sign-in**");

  const vendor = await open(browser, PHONE, "vendor");
  await signInVendor(vendor, "vendor2@travel.local");
  for (const path of [
    "requests",
    "trips",
    "messages",
    "packages",
    "packages/goa-north-and-south",
    "profile",
    "notifications",
  ]) {
    await vendor.goto(`/vendor/${path}`);
    await shot(vendor, `v-${path.replace("/", "-")}-phone`);
  }
});

test("the admin runs the catalogue and the settings", async ({ browser }) => {
  const admin = await open(browser, LAPTOP, "admin");
  await signInAdmin(admin);
  const both = async (name: string) => {
    await shot(admin, `a-${name}`);
    await admin.setViewportSize(PHONE);
    await shot(admin, `a-${name}-phone`);
    await admin.setViewportSize(LAPTOP);
  };
  for (const page of [
    "Requests",
    "Bookings",
    "Messages",
    "Packages",
    "Destinations",
    "Promotions",
    "Users",
    "Vendors",
    "Template",
    "Settings",
    "Activity",
    "Notifications",
  ]) {
    await admin
      .getByRole("link", { name: new RegExp(`^${page}`) })
      .first()
      .click();
    await admin.waitForURL(`**/admin/${page.toLowerCase()}`);
    await heading(admin, page === "Template" ? "Quotation template" : page);
    await both(page.toLowerCase());
    if (page !== "Settings") continue;
    for (const tab of ["Policies", "Sign-in and security"]) {
      await admin.getByRole("link", { name: tab }).click();
      await heading(admin, tab === "Policies" ? "Cancellation policy" : "Where you are signed in");
      await both(`settings-${tab.slice(0, 4).toLowerCase()}`);
    }
  }

  await admin.goto("/admin/destinations");
  await admin.getByRole("link", { name: "Availability of Goa" }).click();
  await button(admin, "Next month").click();
  const day = admin.locator("button[aria-label*=', available']:enabled").nth(9);
  const name = (await day.getAttribute("aria-label"))!.split(",")[0];
  await day.click();
  await both("calendar");
  await button(admin, "Save changes").click();
  await expect(admin.getByText("Saved", { exact: true })).toBeVisible();
  const visitor = await open(browser, PHONE, "user");
  await signInUser(visitor, "9123450003", "Date Test");
  await visitor.goto("/plan/1");
  for (const choice of ["Domestic", "Goa"]) {
    await visitor.locator("label").filter({ hasText: choice }).first().click();
    await button(visitor, "Continue").click();
  }
  await heading(visitor, "When does your trip start?");
  await button(visitor, "Next month").click();
  await expect(visitor.locator(`button[aria-label^="${name},"]`)).toBeDisabled();

  await admin.goto("/admin/packages");
  await button(admin, "New package").click();
  await admin.getByLabel("Title").fill("Dubai in a week");
  await admin.getByLabel("Destination").selectOption({ label: "Dubai, United Arab Emirates" });
  await button(admin, "Create draft").click();
  await admin.waitForURL(/packages\/[0-9a-f-]{36}/);
  await heading(admin, "Dubai in a week");
  await button(admin, "Publish").click();
  await expect(admin.getByRole("alert").first()).toBeVisible();
  await both("package");
  await admin.getByLabel("Places").fill("Marina, Old Dubai");
  for (const label of [
    "Adult, 3-star",
    "Adult, 4-star",
    "Adult, 5-star",
    "Child",
    "Breakfast, per person",
    "Lunch, per person",
    "Dinner, per person",
  ])
    await admin.getByLabel(label, { exact: true }).fill("4000");
  for (const n of [0, 1]) {
    await admin.locator(".ProseMirror").nth(n).click();
    await admin.keyboard.type("Seven days with a driver");
  }
  await button(admin, "Publish").click();
  await expect(admin.getByText("Package published")).toBeVisible();
  await visitor.goto("/destinations/dubai");
  await expect(visitor.getByText("Dubai in a week").first()).toBeVisible();
});
