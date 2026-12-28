import { expect, test, type Page } from "@playwright/test";
import { button, closeAll, complaints, heading, open, PHONE, shot, signInUser } from "./helpers";

test.beforeEach(() => void (complaints.length = 0));
test.afterEach(closeAll);

const next = (page: Page) => button(page, "Continue").click();
const tile = (page: Page, name: string) => page.locator("label").filter({ hasText: name }).first().click();

/** What testers ran into: answers that cannot be right, messages that stay too long, drafts nobody can remove. */
test("the wizard refuses what cannot be right, and a draft can be deleted", async ({ browser }) => {
  const user = await open(browser, PHONE, "user");
  await signInUser(user, "9123450011", "Wizard Test");
  await user.goto("/plan/1");
  await tile(user, "Domestic");
  await next(user);
  await tile(user, "Kerala");
  await next(user);
  await heading(user, "When does your trip start?");

  // The first day the calendar offers works at its earliest hour.
  const days = user.locator('button[aria-label$=", available"]:enabled');
  await expect(user.locator("table[aria-busy]")).toHaveCount(0);
  if (!(await days.count())) await button(user, "Next month").click();
  await days.first().click();
  await tile(user, "Early morning");
  await user.getByLabel(/^Exact time/).fill("00:05");

  const city = user.getByLabel("Which city do you leave from?");
  await city.fill("12345 @@@");
  await city.blur();
  await expect(user.getByRole("alert").filter({ hasText: "name of a city" })).toBeVisible();
  await expect(button(user, "Continue")).toBeDisabled();
  await shot(user, "w-city");
  await city.fill("Mumbai");

  // A refusal is said once, and goes away as soon as the answer is changed.
  const refused = user.getByText("That date is not available. Please choose another one.");
  await user.route("**/me/trip-requests/*", async (route) => {
    if (route.request().method() !== "PATCH") return route.fallback();
    await route.fulfill({
      status: 409,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "http://localhost:3100", "access-control-allow-credentials": "true" },
      body: JSON.stringify({
        error: {
          code: "DATE_UNAVAILABLE",
          message: "That date is not available. Please choose another one.",
          fields: { departAt: "Choose another date." },
          requestId: "test",
        },
      }),
    });
  });
  await next(user);
  await expect(refused).toBeVisible();
  await user.unroute("**/me/trip-requests/*");
  await tile(user, "Morning");
  await expect(refused).toBeHidden();
  await expect(user.getByText("Choose another date.")).toBeHidden();
  await user.getByLabel(/^Exact time/).fill("00:05");
  await next(user);

  await heading(user, "How many nights?");
  await next(user);
  await tile(user, "3-star");
  await next(user);
  await heading(user, "Which meals");
  await next(user);
  await tile(user, "Family");
  await next(user);
  await heading(user, "How many people?");
  await expect(user.getByText("A group is at least two people.")).toBeVisible();
  await expect(button(user, "Continue")).toBeDisabled();
  await shot(user, "w-family-of-one");
  await button(user, "More: Adults").click();
  await next(user);

  await heading(user, "Who is travelling?");
  await user.getByLabel("Full name").fill("12345");
  await user.locator("input[type=tel]").fill("1234567890");
  await user.locator("input[type=tel]").blur();
  await expect(user.getByText("Use letters only, as on their ID")).toBeVisible();
  await expect(user.getByText("Enter a full mobile number")).toBeVisible();
  await shot(user, "w-traveller");

  await user.goto("/trips");
  await shot(user, "w-trips");
  await button(user, "Delete draft: Kerala").click();
  await shot(user, "w-delete");
  await user.getByRole("dialog").getByRole("button", { name: "Delete draft" }).click();
  await expect(user.getByText("Draft deleted")).toBeVisible();
  await expect(user.getByText("You have not planned a trip yet.")).toBeVisible();
  expect(complaints).toEqual([]);
});
