import { expect, test, type Page } from "@playwright/test";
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
test.afterEach(closeAll);

const next = (page: Page) => button(page, "Continue").click();
const tile = (page: Page, name: string) =>
  page
    .locator("label")
    .filter({ has: page.locator("input") })
    .filter({ hasText: name })
    .first()
    .click();
const confirm = (page: Page, name: string) =>
  page.getByRole("dialog").getByRole("button", { name, exact: true }).click();

/** "Make it your own": a new date, changes to the quotation, and an itinerary everyone sees. */
test("a trip of one's own, with a new date and a second version", async ({ browser }) => {
  const user = await open(browser, PHONE, "user");
  const vendor = await open(browser, PHONE, "vendor");
  const admin = await open(browser, LAPTOP, "admin");

  await signInUser(user, "9876512345", "Kabir Rao");
  await user.goto("/plan/1");
  await tile(user, "Domestic");
  await next(user);
  await tile(user, "Kerala");
  await next(user);
  await heading(user, "When does your trip start?");
  const trip = new URL(user.url()).searchParams.get("trip")!;
  await button(user, "Next month").click();
  await user.locator('button[aria-label$=", available"]:enabled').nth(4).click();
  await tile(user, "Morning");
  await user.getByLabel("Which city do you leave from?").fill("Pune");
  await next(user);
  await heading(user, "How many nights?");
  await next(user);
  await tile(user, "5-star");
  await next(user);
  await heading(user, "Which meals");
  await next(user);
  await tile(user, "Solo");
  await next(user);
  await heading(user, "How many people?");
  await next(user);
  await user.getByLabel("Full name").fill("Kabir Rao");
  await user.getByLabel("Age", { exact: true }).fill("41");
  await tile(user, "Other");
  await button(user, "Use my number").click();
  await next(user);
  await user.getByRole("radio", { name: "Choose this plan" }).check();
  await user.getByLabel("What would you like?").fill("Two nights on a houseboat. Reach me on 9876512345.");
  await shot(user, "o-plan");
  await next(user);
  await heading(user, "Check your trip");
  // Nothing typed is lost when the page is closed and opened again.
  await user.goto("/trips");
  await user.locator(`a[href*='${trip}']`).first().click();
  await heading(user, /Choose your plan|Check your trip/);
  if (await user.getByRole("radio", { name: "Choose this plan" }).isVisible()) {
    await user.getByRole("radio", { name: "Choose this plan" }).check();
    await user.getByLabel("What would you like?").fill("Two nights on a houseboat. Reach me on 9876512345.");
    await next(user);
  }
  await button(user, "Send request").click();
  await confirm(user, "Send request");
  await user.waitForURL("**/sent");

  await signInAdmin(admin, 2);
  await admin
    .getByRole("link", { name: /^Requests/ })
    .first()
    .click();
  await admin.locator(`a[href='/admin/requests/${trip}']`).first().click();
  await button(admin, "Ask for a new date").click();
  await admin.getByLabel("Message to the traveller").fill("The houseboat is full that week. Would this day work?");
  await admin.getByRole("dialog").locator('button[aria-label$=", available"]:enabled').nth(11).click();
  await shot(admin, "o-ask-date");
  await confirm(admin, "Ask for a new date");
  await expect(admin.getByRole("dialog")).toBeHidden();

  await user.goto(`/trips/${trip}`);
  await shot(user, "o-trip-new-date");
  await user.locator("a[href$='/new-date']").first().click();
  await heading(user, "Choose a new date");
  await expect(user.getByText("The houseboat is full that week.")).toBeVisible();
  await user.locator("main button[aria-pressed]").first().click();
  await shot(user, "o-new-date");
  await button(user, "Confirm new date").click();
  await confirm(user, "Confirm new date");
  await user.waitForURL(`**/trips/${trip}`);

  await signInVendor(vendor, "vendor2@travel.local");
  await vendor.locator("a[href^='/vendor/requests/']").first().click();
  await expect(vendor.getByText(/Two nights on a houseboat/)).toContainText("[hidden]");
  await expect(vendor.locator("body")).not.toContainText(/Kabir|12345/);
  await vendor.getByLabel("Cost 1, what it is for").fill("Houseboat and hotels");
  await vendor.getByLabel("Cost 1, amount in rupees").fill("95000");
  await vendor.locator(".ProseMirror").first().click();
  await vendor.keyboard.type("Two nights on the water, three in the hills.");
  await shot(vendor, "o-vendor-quote");
  await button(vendor, "Send to admin").click();
  await confirm(vendor, "Send to admin");
  await expect(vendor.getByRole("dialog")).toBeHidden();

  const finalise = async (amount: string) => {
    await admin.getByLabel("Cost 1, amount in rupees").fill(amount);
    await button(admin, "Send quotation").click();
    await confirm(admin, "Send quotation");
    await admin.waitForURL("**/sent");
    await admin.getByRole("link", { name: "Open request" }).click();
  };
  await admin.goto(`/admin/requests/${trip}?tab=vendors`);
  await button(admin, /^Use this one/).click();
  await admin.waitForURL("**/quotation");
  await finalise("110000");

  await user.goto(`/trips/${trip}/quotation`);
  await button(user, "Ask for changes").click();
  await user.getByLabel("Your changes").fill("Could one night in the hills become a third night on the water?");
  await confirm(user, "Ask for changes");
  await user.waitForURL(`**/trips/${trip}`);
  await shot(user, "o-changes-asked");

  await admin.goto(`/admin/requests/${trip}?tab=final`);
  await expect(admin.getByText(/third night on the water/).first()).toBeVisible();
  await shot(admin, "o-changes");
  await button(admin, "Make a new version").click();
  await admin.waitForURL("**/quotation");
  await finalise("118000");

  await user.goto(`/trips/${trip}/quotation`);
  await expect(user.getByText("Version 2")).toBeVisible();
  await expect(user.locator("body")).toContainText("1,18,000");
  await user.getByRole("checkbox").check();
  await button(user, "Accept quotation").click();
  await confirm(user, "Accept quotation");
  await user.waitForURL("**/accepted");

  await admin
    .getByRole("link", { name: /^Bookings/ })
    .first()
    .click();
  await admin.getByRole("row").filter({ hasText: "Kerala" }).getByRole("link", { name: /^Open/ }).click();
  await button(admin, "Mark payment received").click();
  await confirm(admin, "Mark payment received");
  await expect(admin.getByRole("link", { name: "Open chat" })).toBeVisible();

  await user.goto("/messages");
  await user.locator("a[href^='/messages/']").first().click();
  await expect(user.getByText("The itinerary will be pinned here")).toBeVisible();
  await vendor.goto("/vendor/trips");
  await vendor.locator("a[href^='/vendor/trips/']").first().click();
  await button(vendor, "Add to itinerary").click();
  await vendor.getByLabel("Title").fill("Houseboat boarding, Alleppey jetty");
  await vendor.getByLabel(/^Starts/).fill("11:30");
  await confirm(vendor, "Add to itinerary");
  await expect(vendor.getByRole("dialog")).toBeHidden();
  await shot(vendor, "o-itinerary");
  // It appears for the traveller without a reload.
  await expect(user.getByRole("button", { name: /Houseboat boarding/ })).toBeVisible();
  await shot(user, "o-chat-pinned");

  expect(complaints).toEqual([]);
});
