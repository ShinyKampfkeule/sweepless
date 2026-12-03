import { expect, test } from "@playwright/test";

test("the first revealed cell in a new world is safe", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Der erste Schritt ist sicher." }),
  ).toBeVisible();
  await expect(page.getByRole("group", { name: "Minenwelt" })).toBeVisible();

  const pageWidth = await page.evaluate(
    () => document.documentElement.clientWidth,
  );
  const contentWidth = await page.evaluate(
    () => document.documentElement.scrollWidth,
  );
  expect(contentWidth).toBeLessThanOrEqual(pageWidth);

  const firstCell = page.getByRole("button", { name: /^Zelle A1,/ });
  await firstCell.click();

  await expect(firstCell).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status")).toHaveText("Erste Zelle sicher aufgedeckt.");
  await expect(page.getByText("Minentreffer")).toHaveCount(0);
});
