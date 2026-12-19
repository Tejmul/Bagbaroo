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

const go = (page: Page) => button(page, "Continue").click();
const tile = (page: Page, name: string) =>
  page
    .locator("label")
    .filter({ has: page.locator("input") })
    .filter({ hasText: name })
    .first()
    .click();

test.beforeEach(() => void (complaints.length = 0));
test.afterEach(closeAll);

/** The whole journey: a request, a vendor's quotation, the final quotation, payment, and the chat. */
test("a trip from request to chat", async ({ browser }) => {
  const user = await open(browser, PHONE, "user");
  const vendor = await open(browser, LAPTOP, "vendor");
  const admin = await open(browser, LAPTOP, "admin");
  let trip = "";

  await test.step("the traveller signs in and describes the trip on a phone", async () => {
    await signInUser(user, "9876501234", "Priya Nair");
    await user.goto("/plan/1");
    await heading(user, "Is it a domestic");
    await shot(user, "u-step-01");
    await tile(user, "Domestic");
    await go(user);
    await heading(user, "Where would you like to go?");
    await tile(user, "Goa");
    await shot(user, "u-step-02");
    await go(user);

    await heading(user, "When does your trip start?");
    trip = new URL(user.url()).searchParams.get("trip")!;
    await button(user, "Next month").click();
    await user.locator('button[aria-label$=", available"]:enabled').nth(14).click();
    await tile(user, "Afternoon");
    await user.getByLabel("Which city do you leave from?").fill("Mumbai");
    await shot(user, "u-step-03");
    await go(user);

    await heading(user, "How many nights?");
    await shot(user, "u-step-04");
    await go(user);
    await heading(user, "Which hotel category?");
    await tile(user, "4-star");
    await shot(user, "u-step-05");
    await go(user);
    await heading(user, "Which meals");
    await tile(user, "Breakfast");
    await shot(user, "u-step-06");
    await go(user);
    await heading(user, "Who is going?");
    await tile(user, "Family");
    await shot(user, "u-step-07");
    await go(user);
    await heading(user, "How many people?");
    await button(user, "More: Adults").click();
    await button(user, "More: Children").click();
    await shot(user, "u-step-08");
    await go(user);

    await heading(user, "Who is travelling?");
    await shot(user, "u-step-09");
    for (const [i, name] of ["Priya Nair", "Arun Nair", "Meera Nair"].entries()) {
      await user.getByLabel("Full name").fill(name);
      await tile(user, i === 1 ? "Male" : "Female");
      if (i < 2) {
        await user.getByLabel("Age", { exact: true }).fill(String(36 + i));
        await user.locator("input[type=tel]").fill(`987650123${4 + i}`);
        await button(user, "Next traveller").click();
      }
    }
    await go(user);

    await heading(user, "Choose your plan");
    await shot(user, "u-step-10");
    await user.getByRole("radio", { name: "Choose basic plan" }).check();
    await go(user);
    await heading(user, "Check your trip");
    await shot(user, "u-step-11");
    await button(user, "Send request").click();
    await user.getByRole("dialog").getByRole("button", { name: "Send request" }).click();
    await user.waitForURL("**/sent");
    await shot(user, "u-sent");
    await user.goto(`/trips/${trip}`);
    await heading(user, /Goa/);
    await shot(user, "u-trip-waiting");
  });

  await test.step("the vendor quotes without learning who travels", async () => {
    await signInVendor(vendor, "vendor1@travel.local");
    await shot(vendor, "v-requests");
    await vendor.locator("a[href^='/vendor/requests/']").first().click();
    await heading(vendor, /Goa/);
    await expect(vendor.locator("body")).not.toContainText(/Priya|Arun|Meera|98765/);
    await vendor.getByLabel("Cost 1, amount in rupees").fill("60000");
    await vendor.locator(".ProseMirror").first().click();
    await vendor.keyboard.type("Three days in the north, two in the south. <script>alert(1)</script>");
    await shot(vendor, "v-request");
    await button(vendor, "Confirm and send to admin").click();
    await vendor.getByRole("dialog").getByRole("button", { name: "Confirm and send to admin" }).click();
    await expect(vendor.getByRole("dialog")).toBeHidden();
    await shot(vendor, "v-request-sent");
  });

  await test.step("the admin sends the final quotation", async () => {
    await signInAdmin(admin, 1);
    await shot(admin, "a-today");
    await admin.goto(`/admin/requests/${trip}`);
    await heading(admin, /Goa|TR/);
    await shot(admin, "a-request-trip");
    await admin.goto(`/admin/requests/${trip}?tab=vendors`);
    await button(admin, /^Use this one/).click();
    await admin.waitForURL("**/quotation");
    await expect(admin.getByLabel("Cost 1, amount in rupees")).toHaveValue(/60,?000/);
    await admin.getByLabel("Cost 1, amount in rupees").fill("72000");
    await shot(admin, "a-quotation");
    await button(admin, "Send quotation").click();
    await admin.getByRole("dialog").getByRole("button", { name: /Send/ }).click();
    await admin.waitForURL("**/sent");
    await shot(admin, "a-quotation-sent");
  });

  await test.step("the traveller reads it, takes the PDF and accepts", async () => {
    await user.goto(`/trips/${trip}`);
    await shot(user, "u-trip-ready");
    await user.goto(`/trips/${trip}/quotation`);
    await expect(user.locator("body")).toContainText("72,000");
    await expect(user.locator("body")).toContainText("<script>alert(1)</script>");
    await expect(user.locator("body")).not.toContainText(/Sea Breeze|Anita|60,000/);
    await shot(user, "u-quotation");
    const pdf = user.waitForEvent("download");
    await button(user, "Download PDF").click();
    expect((await pdf).suggestedFilename()).toMatch(/\.pdf$/);
    await user.getByRole("checkbox").check();
    await button(user, "Accept quotation").click();
    await user.getByRole("dialog").getByRole("button", { name: "Accept quotation" }).click();
    await user.waitForURL("**/accepted");
    await shot(user, "u-accepted");
  });

  await test.step("the admin records the payment, which opens the chat", async () => {
    await admin.goto("/admin/bookings");
    await shot(admin, "a-bookings");
    await admin
      .getByRole("link", { name: /^Open / })
      .first()
      .click();
    await heading(admin, /Goa|BK|TR/);
    await shot(admin, "a-booking");
    await button(admin, "Mark payment received").click();
    await shot(admin, "a-booking-pay");
    await admin.getByRole("dialog").getByRole("button", { name: "Mark payment received" }).click();
    await expect(admin.getByRole("link", { name: "Open chat" })).toBeVisible();
  });

  await test.step("three people talk, and phone numbers stay hidden between two of them", async () => {
    await user.goto("/messages");
    await user.locator("a[href^='/messages/']").first().click();
    await vendor.goto("/vendor/messages");
    await vendor.locator("a[href^='/vendor/messages/']").first().click();
    await admin.getByRole("link", { name: "Open chat" }).click();
    const write = async (page: Page, text: string) => {
      await page.getByRole("textbox", { name: /message/i }).fill(text);
      await button(page, "Send").click();
    };
    const log = (page: Page) => page.getByRole("log");
    await expect(log(vendor)).toBeVisible();
    await expect(log(admin)).toBeVisible();
    await write(user, "We land at noon. Call me on 98765 01234");
    await expect(log(vendor)).toContainText("We land at noon");
    await expect(log(vendor)).toContainText("[hidden]");
    await expect(log(vendor)).not.toContainText("01234");
    await expect(log(admin)).toContainText("We land at noon");
    await button(admin, "Show what was hidden").click();
    await expect(log(admin)).toContainText("98765 01234");
    await write(vendor, "A driver will wait with a sign.");
    await expect(log(user)).toContainText("A driver will wait");
    await expect(user.locator("body")).not.toContainText(/Sea Breeze|Anita/);
    await expect(vendor.locator("body")).not.toContainText(/Priya|Nair/);
    await shot(user, "u-chat");
    await shot(vendor, "v-chat");
    await shot(admin, "a-chat");
  });

  await test.step("another traveller cannot open any of it", async () => {
    const other = await open(browser, PHONE, "other");
    await signInUser(other, "9123456780", "Someone Else");
    for (const path of [
      `/trips/${trip}`,
      `/trips/${trip}/quotation`,
      `/plan/3?trip=${trip}`,
      `/messages/${new URL(user.url()).pathname.split("/").pop()}`,
    ]) {
      await other.goto(path);
      await expect(other.locator("body")).toContainText("We could not find that page.");
      await expect(other.locator("body")).not.toContainText(/Goa|Priya|72,000/);
    }
    await shot(other, "u-not-found");
  });

  expect(complaints).toEqual([]);
});
