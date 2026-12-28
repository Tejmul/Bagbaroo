import { expect, test } from "@playwright/test";
import { closeAll, complaints, heading, LAPTOP, open, shot } from "./helpers";

test.beforeEach(() => void (complaints.length = 0));
test.afterEach(async () => {
  await closeAll();
  expect(complaints).toEqual([]);
});

/** The demo page: one press each for the traveller, the trip partner and the admin. */
test("the demo opens all three areas without a code", async ({ browser }) => {
  const page = await open(browser, LAPTOP, "demo");
  const res = await page.goto("/demo");
  test.skip(res!.status() === 404, "this build was made without NEXT_PUBLIC_DEMO");
  await shot(page, "d-demo");
  for (const [who, path, title] of [
    ["Traveller", "/home", /Where to next, Priya/],
    ["Trip partner", "/vendor/requests", "Requests"],
    ["Admin", "/admin", /^Today/],
  ] as const) {
    await page.goto("/demo");
    await page.getByRole("button", { name: new RegExp(who) }).click();
    await page.waitForURL(`**${path}`);
    await heading(page, title);
  }
  // The same three buttons are on the sign-in page, which only someone who is not signed in sees.
  const visitor = await open(browser, LAPTOP, "visitor");
  await visitor.goto("/sign-in");
  const row = visitor.getByRole("region", { name: "Demo" });
  for (const who of ["Traveller", "Trip partner", "Admin"])
    await expect(row.getByRole("button", { name: who, exact: true })).toBeVisible();
});
