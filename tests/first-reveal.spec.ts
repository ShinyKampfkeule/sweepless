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

  const firstCell = page.locator('[aria-label^="Zelle A1,"]');
  await firstCell.click();

  await expect(firstCell).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status")).toHaveText("Erste Zelle sicher aufgedeckt.");
  await expect(page.getByText("Minentreffer")).toHaveCount(0);
});

test("an empty cell starts a batched cross-sector cascade", async ({ page }) => {
  await page.goto("/");

  const seedInput = page.getByRole("textbox", { name: "Seed" });
  await seedInput.fill("4");
  await page.getByRole("button", { name: "Seed übernehmen" }).click();
  await page.getByRole("button", { name: /^Zelle A1,/ }).click();

  await expect(
    page.getByRole("button", { name: "Kaskade fortsetzen" }),
  ).toBeVisible();
  const revealedBeforeContinuation = await page
    .locator('[aria-pressed="true"]')
    .count();
  expect(revealedBeforeContinuation).toBeGreaterThan(0);
  expect(revealedBeforeContinuation).toBeLessThan(100);

  await page.getByRole("button", { name: "Kaskade fortsetzen" }).click();

  const revealedAfterContinuation = await page
    .locator('[aria-pressed="true"]')
    .count();
  expect(revealedAfterContinuation).toBeGreaterThan(revealedBeforeContinuation);

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const continueButton = page.getByRole("button", {
      name: "Kaskade fortsetzen",
    });
    if (!(await continueButton.isVisible())) break;
    await continueButton.click();
  }

  await page.getByRole("button", { name: "Sektor nach Osten" }).click();
  await expect(
    page.getByRole("button", { name: /^Zelle A1,/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Minentreffer")).toHaveCount(0);
  await expect(
    page.locator('[aria-label*="Mine"][aria-pressed="true"]'),
  ).toHaveCount(0);
});

test("a loaded seed is repeatable across a sector boundary", async ({ page }) => {
  await page.goto("/");

  const seedInput = page.getByRole("textbox", { name: "Seed" });
  await seedInput.fill("123456");
  await page.getByRole("button", { name: "Seed übernehmen" }).click();

  await page.getByRole("button", { name: /^Zelle J10,/ }).click();
  await page.getByRole("button", { name: "Sektor nach Osten" }).click();
  await page.getByRole("button", { name: /^Zelle A1,/ }).click();

  await expect(page.getByRole("button", { name: /^Zelle A1,/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Sektor nach Westen" }).click();
  await expect(page.getByRole("button", { name: /^Zelle J10,/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.reload();
  await seedInput.fill("123456");
  await page.getByRole("button", { name: "Seed übernehmen" }).click();
  await page.getByRole("button", { name: /^Zelle J10,/ }).click();

  await expect(page.getByRole("button", { name: /^Zelle J10,/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("a cell can be marked with the right mouse button", async ({ page }) => {
  await page.goto("/");

  const cell = page.getByRole("button", { name: /^Zelle B1,/ });
  await cell.click({ button: "right" });

  await expect(cell).toHaveAccessibleName("Zelle B1, markiert, verdeckt");
  await expect(page.getByText("Zelle B1 markiert.", { exact: true })).toBeVisible();
  await cell.click({ button: "right" });
  await expect(cell).toHaveAccessibleName("Zelle B1, verdeckt");
});

test("keyboard users can reveal, navigate, and mark cells", async ({ page }) => {
  await page.goto("/");

  const seedInput = page.getByRole("textbox", { name: "Seed" });
  await seedInput.fill("2");
  await page.getByRole("button", { name: "Seed übernehmen" }).click();

  const firstCell = page.getByRole("button", { name: /^Zelle A1,/ });
  await firstCell.focus();
  await page.keyboard.press("Enter");
  await expect(firstCell).toHaveAttribute("aria-pressed", "true");

  const nextCell = page.getByRole("button", { name: "Zelle B1, verdeckt" });
  await page.keyboard.press("ArrowRight");
  await expect(nextCell).toBeFocused();
  await page.keyboard.press("f");

  await expect(
    page.getByRole("button", { name: "Zelle B1, markiert, verdeckt" }),
  ).toBeVisible();
});

test("keyboard navigation continues across a sector boundary", async ({ page }) => {
  await page.goto("/");

  const lastCell = page.getByRole("button", { name: "Zelle J1, verdeckt" });
  await lastCell.focus();
  await page.keyboard.press("ArrowRight");

  await expect(page.getByLabel("Sektorposition")).toHaveText("1, 0");
  await expect(
    page.getByRole("button", { name: "Zelle A1, verdeckt" }),
  ).toBeFocused();
});

test("dragging moves the world and the mouse wheel zooms", async ({ page }) => {
  await page.goto("/");

  const board = page.getByRole("group", { name: "Minenwelt" });
  const bounds = await board.boundingBox();
  expect(bounds).not.toBeNull();

  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + 40);
  await page.mouse.down();
  await page.mouse.move(bounds!.x + bounds!.width / 2 - 140, bounds!.y + 40, {
    steps: 5,
  });
  await page.mouse.up();

  await expect(page.getByLabel("Sektorposition")).toHaveText("1, 0");
  await expect(board.locator('[aria-pressed="true"]')).toHaveCount(0);
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + 40);
  await page.mouse.wheel(0, -100);
  await expect(page.getByLabel("Zoomstufe")).not.toHaveText("100 %");
});

test("a long touch marks a cell and a pinch zooms the world", async ({ page }) => {
  await page.goto("/");

  const board = page.getByRole("group", { name: "Minenwelt" });
  const cell = page.getByRole("button", { name: "Zelle B1, verdeckt" });
  await cell.dispatchEvent("pointerdown", {
    bubbles: true,
    button: 0,
    clientX: 20,
    clientY: 20,
    pointerId: 1,
    pointerType: "touch",
  });
  await cell.dispatchEvent("contextmenu", {
    bubbles: true,
    button: 2,
  });
  await expect(page.getByText("Zelle B1 markiert.", { exact: true })).toBeVisible();
  await page.waitForTimeout(600);
  await board.dispatchEvent("pointerup", {
    bubbles: true,
    button: 0,
    clientX: 20,
    clientY: 20,
    pointerId: 1,
    pointerType: "touch",
  });
  await expect(
    page.getByRole("button", { name: "Zelle B1, markiert, verdeckt" }),
  ).toBeVisible();

  const bounds = await board.boundingBox();
  expect(bounds).not.toBeNull();
  const startX = bounds!.x + bounds!.width / 2;
  const startY = bounds!.y + 40;

  await board.dispatchEvent("pointerdown", {
    bubbles: true,
    button: 0,
    clientX: startX,
    clientY: startY,
    pointerId: 4,
    pointerType: "touch",
  });
  await board.dispatchEvent("pointermove", {
    bubbles: true,
    button: 0,
    clientX: startX - bounds!.width * 0.25,
    clientY: startY,
    pointerId: 4,
    pointerType: "touch",
  });
  await board.dispatchEvent("pointerup", {
    bubbles: true,
    button: 0,
    clientX: startX - bounds!.width * 0.25,
    clientY: startY,
    pointerId: 4,
    pointerType: "touch",
  });
  await expect(page.getByLabel("Sektorposition")).toHaveText("1, 0");

  await board.dispatchEvent("pointerdown", {
    bubbles: true,
    button: 0,
    clientX: startX,
    clientY: startY,
    pointerId: 2,
    pointerType: "touch",
  });
  await board.dispatchEvent("pointerdown", {
    bubbles: true,
    button: 0,
    clientX: startX + 100,
    clientY: startY,
    pointerId: 3,
    pointerType: "touch",
  });
  await board.dispatchEvent("pointermove", {
    bubbles: true,
    button: 0,
    clientX: startX + 160,
    clientY: startY,
    pointerId: 3,
    pointerType: "touch",
  });
  await expect(page.getByLabel("Zoomstufe")).toHaveText("150 %");
});

test("a touch tap reveals a cell", async ({ page }) => {
  test.skip(
    !test.info().project.name.startsWith("mobile"),
    "Touch tap is covered by the mobile browser project.",
  );
  await page.goto("/");

  const seedInput = page.getByRole("textbox", { name: "Seed" });
  await seedInput.fill("2");
  await page.getByRole("button", { name: "Seed übernehmen" }).click();

  const firstCell = page.getByRole("button", { name: /^Zelle A1,/ });
  await firstCell.tap();

  await expect(firstCell).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status")).toHaveText("Erste Zelle sicher aufgedeckt.");
});
