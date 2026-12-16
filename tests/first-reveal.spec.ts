import { expect, test, type Page } from "@playwright/test";
import {
  countNeighborMines,
  isMine,
  positionKey,
  type Position,
} from "../src/lib/world";

async function openSettings(page: Page) {
  const settingsToggle = page.getByRole("button", {
    name: /Einstellungen|Settings/,
  });
  if ((await settingsToggle.getAttribute("aria-expanded")) !== "true") {
    await settingsToggle.click();
  }
  await expect(
    page.getByRole("dialog", { name: /Einstellungen|Settings/ }),
  ).toBeVisible();
}

async function panCamera(page: Page, xOffset: number, yOffset: number) {
  const positionLabel = page.getByLabel("Sektorposition");
  const [currentX, currentY] = (await positionLabel.innerText())
    .split(",")
    .map(Number);

  if (xOffset !== 0) {
    const edgeX = xOffset > 0
      ? currentX * 10 + 9
      : currentX * 10;
    await page.locator(
      `[data-world-x="${edgeX}"][data-world-y="${currentY * 10}"]`,
    ).focus();
    await page.keyboard.press(xOffset > 0 ? "ArrowRight" : "ArrowLeft");
  }

  if (yOffset !== 0) {
    const edgeY = yOffset > 0
      ? currentY * 10 + 9
      : currentY * 10;
    await page.locator(
      `[data-world-x="${currentX * 10}"][data-world-y="${edgeY}"]`,
    ).focus();
    await page.keyboard.press(yOffset > 0 ? "ArrowDown" : "ArrowUp");
  }
}

async function navigateToSector(page: Page, target: Position) {
  const positionLabel = page.getByLabel("Sektorposition");
  const [currentX, currentY] = (await positionLabel.innerText())
    .split(",")
    .map(Number);

  for (let x = currentX; x !== target.x; x += Math.sign(target.x - x)) {
    await panCamera(page, target.x > x ? 1 : -1, 0);
  }
  for (let y = currentY; y !== target.y; y += Math.sign(target.y - y)) {
    await panCamera(page, 0, target.y > y ? 1 : -1);
  }

  await expect(positionLabel).toHaveText(`${target.x}, ${target.y}`);
}

async function revealSafeCells(
  page: Page,
  seed: number,
  sector: Position,
  safeStart: Position,
) {
  for (let localY = 0; localY < 10; localY += 1) {
    for (let localX = 0; localX < 10; localX += 1) {
      const position = {
        x: sector.x * 10 + localX,
        y: sector.y * 10 + localY,
      };
      if (isMine(seed, position, safeStart)) continue;

      const cell = page.locator(
        `[data-world-x="${position.x}"][data-world-y="${position.y}"]`,
      );
      if ((await cell.getAttribute("aria-pressed")) !== "true") {
        await cell.focus();
        await page.keyboard.press("Enter");
      }
    }
  }
}

test("the optional tutorial appears once and can be reopened from settings", async ({
  page,
}) => {
  await page.goto("/");

  const tutorial = page.getByRole("dialog", { name: "Sweepless-Tutorial" });
  await expect(tutorial).toBeVisible();
  await expect(tutorial).toContainText("Panning & Zoom");
  await expect(tutorial).toContainText("Desktop:");
  await expect(tutorial).toContainText("Touch:");

  await tutorial.getByRole("button", { name: "Weiter" }).click();
  await expect(tutorial).toContainText("Felder aufdecken");
  await tutorial.getByRole("button", { name: "Weiter" }).click();
  await expect(tutorial).toContainText("Zellen markieren");
  await tutorial.getByRole("button", { name: "Weiter" }).click();
  await expect(tutorial).toContainText("6/6-Freischaltung");

  await tutorial.getByRole("button", { name: "Fertig" }).click();
  await expect(tutorial).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("dialog", { name: "Sweepless-Tutorial" })).toHaveCount(0);

  const settingsToggle = page.getByRole("button", { name: "Einstellungen" });
  await settingsToggle.click();
  await page.getByRole("button", { name: "Tutorial erneut öffnen" }).click();
  await expect(tutorial).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(tutorial).toHaveCount(0);
  await expect(settingsToggle).toBeFocused();

  await settingsToggle.click();
  await page.getByRole("button", { name: "Tutorial erneut öffnen" }).click();
  await expect(tutorial).toBeVisible();
  await tutorial.getByRole("button", { name: "Schließen" }).click();
  await expect(tutorial).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("dialog", { name: "Sweepless-Tutorial" })).toHaveCount(0);
});

test("the header exposes default-open statistics and a settings menu", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("data-hydrated", "true");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);

  const header = page.getByRole("banner");
  await expect(header).toBeVisible();
  await expect(header).toHaveCSS("position", "fixed");

  const statisticsToggle = page.getByRole("button", { name: "Statistik" });
  await expect(statisticsToggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByLabel("Erkundungsstatistik")).toBeVisible();
  await expect(page.getByLabel("Erkundungsstatistik")).toContainText(
    "Gelöste Sektoren:",
  );
  await expect(page.getByLabel("Erkundungsstatistik")).toContainText(
    "Aufgedeckte Zellen:",
  );
  await expect(page.getByLabel("Erkundungsstatistik")).toContainText(
    "Minentreffer:",
  );
  await expect(page.getByLabel("Erkundungsstatistik")).toContainText(
    "Markierungen:",
  );
  await expect(page.getByLabel("Sektorposition")).toBeVisible();
  await expect(page.getByLabel("Zoomstufe")).toBeVisible();
  const tutorial = page
    .getByRole("heading", { name: "Der erste Schritt ist sicher." })
    .locator("..");
  const statisticsBox = await page
    .getByLabel("Erkundungsstatistik")
    .boundingBox();
  const tutorialBox = await tutorial.boundingBox();
  expect(statisticsBox).not.toBeNull();
  expect(tutorialBox).not.toBeNull();
  expect(statisticsBox!.y + statisticsBox!.height).toBeLessThanOrEqual(
    tutorialBox!.y,
  );

  await page.getByRole("button", { name: "Schließen" }).click();
  await expect(
    page.getByRole("dialog", { name: "Sweepless-Tutorial" }),
  ).toHaveCount(0);

  await statisticsToggle.click();
  await expect(statisticsToggle).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByLabel("Erkundungsstatistik")).toHaveCount(0);
  await statisticsToggle.click();
  await page.keyboard.press("Escape");
  await expect(statisticsToggle).toHaveAttribute("aria-expanded", "false");
  await expect(statisticsToggle).toBeFocused();

  const settingsToggle = page.getByRole("button", { name: "Einstellungen" });
  await expect(settingsToggle).toHaveAttribute("aria-expanded", "false");
  await settingsToggle.focus();
  await page.keyboard.press("Enter");
  await expect(settingsToggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("dialog", { name: "Einstellungen" })).toBeVisible();
  expect(
    await settingsToggle.evaluate((element) => element.matches(":focus-visible")),
  ).toBe(true);

  await page.getByRole("button", { name: "Seed kopieren" }).click();
  await expect(page.locator("p[role=status]")).toContainText(
    "Seed in die Zwischenablage kopiert.",
  );

  await page.keyboard.press("Escape");
  await expect(settingsToggle).toBeFocused();
  await expect(settingsToggle).toHaveAttribute("aria-expanded", "false");

  await settingsToggle.click();
  await page.getByRole("button", { name: "Tutorial erneut öffnen" }).click();
  await expect(
    page.getByRole("heading", { name: "Der erste Schritt ist sicher." }),
  ).toBeVisible();
});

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

  const firstCell = page.locator(
    '[data-world-x="0"][data-world-y="0"]',
  );
  await firstCell.click();

  await expect(firstCell).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("p[role=status]")).toHaveText(
    "Erste Zelle sicher aufgedeckt.",
  );
  await expect(page.getByLabel("Erkundungsstatistik")).toContainText(
    "Minentreffer: 0",
  );
});

test("a long left press toggles a covered cell and a short left click reveals it", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("group", { name: "Minenwelt" })).toBeVisible();

  const firstCell = page.locator(
    '[data-world-x="0"][data-world-y="0"]',
  );
  const bounds = await firstCell.boundingBox();
  expect(bounds).not.toBeNull();

  await page.mouse.move(
    bounds!.x + bounds!.width / 2,
    bounds!.y + bounds!.height / 2,
  );
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();

  await expect(firstCell).toHaveAttribute("aria-pressed", "true");
  await expect(firstCell).toHaveAttribute("aria-label", /markiert/);

  await firstCell.click({ button: "right" });
  await expect(firstCell).toHaveAttribute("aria-pressed", "false");
  await expect(firstCell).toHaveAttribute("aria-label", /verdeckt/);

  await firstCell.click();
  await expect(firstCell).toHaveAttribute("aria-pressed", "true");
  await expect(firstCell).toHaveAttribute("aria-label", /Mine|Nachbarminen/);

  const revealedLabel = await firstCell.getAttribute("aria-label");
  const revealedBounds = await firstCell.boundingBox();
  expect(revealedBounds).not.toBeNull();
  await page.mouse.move(
    revealedBounds!.x + revealedBounds!.width / 2,
    revealedBounds!.y + revealedBounds!.height / 2,
  );
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  await expect(firstCell).toHaveAttribute("aria-label", revealedLabel!);
});

test("touch long press toggles a covered cell", async ({ page }) => {
  await page.goto("/");
  const board = page.getByRole("group", { name: "Minenwelt" });
  await expect(board).toBeVisible();

  const firstCell = board.locator(
    '[data-world-x="0"][data-world-y="0"]',
  );
  await expect(firstCell).toBeVisible();
  const bounds = await firstCell.boundingBox();
  expect(bounds).not.toBeNull();

  const session = await page.context().newCDPSession(page);
  const touchX = bounds!.x + bounds!.width / 2;
  const touchY = bounds!.y + bounds!.height / 2;
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: touchX, y: touchY }],
  });
  await page.waitForTimeout(650);
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await session.detach();

  await expect(firstCell).toHaveAttribute("aria-label", /markiert/);
});

test("pointer movement cancels a left long press and pans instead", async ({
  page,
}) => {
  await page.goto("/");
  const board = page.getByRole("group", { name: "Minenwelt" });
  await expect(board).toBeVisible();

  const firstCell = board.locator(
    '[data-world-x="0"][data-world-y="0"]',
  );
  await expect(firstCell).toBeVisible();
  const bounds = await firstCell.boundingBox();
  expect(bounds).not.toBeNull();
  const startX = bounds!.x + bounds!.width / 2;
  const startY = bounds!.y + bounds!.height / 2;
  const initialCenterX = startX;

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 60, startY + 20);
  await page.waitForTimeout(650);
  await page.mouse.up();

  await expect(firstCell).toHaveAttribute("aria-label", /verdeckt/);
  await expect(firstCell).not.toHaveAttribute("aria-label", /markiert/);
  await expect.poll(async () => {
    const movedBounds = await firstCell.boundingBox();
    if (!movedBounds) return 0;
    return Math.abs(
      movedBounds.x + movedBounds.width / 2 - initialCenterX,
    );
  }).toBeGreaterThan(20);
});

test("the camera renders a centered viewport of cells and follows resize and pan", async ({
  page,
}) => {
  await page.setViewportSize({ width: 400, height: 600 });
  await page.goto("/");

  const board = page.getByRole("group", { name: "Minenwelt" });
  await expect(board).toBeVisible();
  await expect(page.getByLabel("Sektorposition")).toHaveText("0, 0");
  await expect(page.getByRole("button", { name: /^Sektor nach/ })).toHaveCount(0);
  await expect.poll(() => board.getByRole("button").count())
    .toBeGreaterThan(100);

  const viewportSize = await page.evaluate(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  const bounds = await board.boundingBox();
  expect(bounds).not.toBeNull();
  expect(Math.abs(bounds!.width - viewportSize.width)).toBeLessThan(2);
  expect(Math.abs(bounds!.height - viewportSize.height)).toBeLessThan(2);

  const initialCellCount = await board.getByRole("button").count();
  expect(initialCellCount).toBeGreaterThan(100);
  expect(initialCellCount).toBeLessThan(900);
  await expect.poll(async () => page.evaluate(() => {
    const board = document.querySelector<HTMLElement>('[aria-label="Minenwelt"]');
    const first = board?.querySelector<HTMLElement>(
      '[data-world-x="0"][data-world-y="0"]',
    )?.getBoundingClientRect();
    const last = board?.querySelector<HTMLElement>(
      '[data-world-x="9"][data-world-y="9"]',
    )?.getBoundingClientRect();
    if (!board || !first || !last) return Number.POSITIVE_INFINITY;
    const bounds = board.getBoundingClientRect();
    return Math.hypot(
      (first.left + last.right) / 2 - (bounds.left + bounds.right) / 2,
      (first.top + last.bottom) / 2 - (bounds.top + bounds.bottom) / 2,
    );
  })).toBeLessThan(6);

  await page.setViewportSize({ width: 1000, height: 800 });
  await expect.poll(() => board.getByRole("button").count())
    .toBeGreaterThan(initialCellCount);

  const expandedBounds = await board.boundingBox();
  expect(expandedBounds).not.toBeNull();
  await board.dispatchEvent("pointerdown", {
    bubbles: true,
    button: 0,
    clientX: expandedBounds!.x + expandedBounds!.width / 2,
    clientY: expandedBounds!.y + expandedBounds!.height / 2,
    pointerId: 1,
  });
  await board.dispatchEvent("pointermove", {
    bubbles: true,
    button: 0,
    clientX: expandedBounds!.x + expandedBounds!.width * 0.05,
    clientY: expandedBounds!.y + expandedBounds!.height / 2,
    pointerId: 1,
  });
  await board.dispatchEvent("pointerup", {
    bubbles: true,
    button: 0,
    clientX: expandedBounds!.x + expandedBounds!.width * 0.05,
    clientY: expandedBounds!.y + expandedBounds!.height / 2,
    pointerId: 1,
  });
  await expect(board.locator('[data-world-x="0"][data-world-y="0"]')).toHaveCount(0);
  await expect(board.locator('[data-world-x="25"][data-world-y="0"]')).toHaveCount(1);
});

test("mine, lock, unlock, and reveal feedback use visible timed states", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("data-hydrated", "true");
  await openSettings(page);
  const seedInput = page.getByRole("textbox", { name: "Seed" });
  await seedInput.fill("4");
  await page.getByRole("button", { name: "Seed übernehmen" }).click();

  const safeStart = { x: 0, y: 0 };
  await page.locator('[data-world-x="0"][data-world-y="0"]').click();
  await expect(
    page.locator('[data-world-x="0"][data-world-y="0"]'),
  ).toHaveAttribute("data-revealed", "true");
  await expect(
    page.locator('[data-world-x="0"][data-world-y="0"]'),
  ).toHaveCSS("animation-name", "cell-reveal");

  const mine = Array.from({ length: 100 }, (_, index) => ({
    x: index % 10,
    y: Math.floor(index / 10),
  })).find((position: Position) => isMine(4, position, safeStart));
  if (!mine) throw new Error("Expected seed 4 to contain a mine in sector 0, 0.");

  const mineCell = page.locator(
    `[data-world-x="${mine.x}"][data-world-y="${mine.y}"]`,
  );
  await mineCell.click();

  await expect(
    page.locator('[data-sector-lock="true"]').first(),
  ).toBeVisible();
  await expect(mineCell).toHaveCSS("animation-name", "mine-hit");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(mineCell).toHaveCSS("animation-name", "none");
});

test("a mine hit locks only its sector and preserves camera movement", async ({
  page,
}) => {
  await page.goto("/");

  await openSettings(page);
  const seedInput = page.getByRole("textbox", { name: "Seed" });
  await seedInput.fill("4");
  await page.getByRole("button", { name: "Seed übernehmen" }).click();
  await page.getByRole("button", { name: "Zelle A1, verdeckt", exact: true }).click();

  const safeStart = { x: 0, y: 0 };
  const mine = Array.from({ length: 100 }, (_, index) => ({
    x: index % 10,
    y: Math.floor(index / 10),
  })).find((position: Position) => isMine(4, position, safeStart));
  if (!mine) throw new Error("Expected seed 4 to contain a mine in sector 0, 0.");

  const mineCell = page.locator(
    `[data-world-x="${mine.x}"][data-world-y="${mine.y}"]`,
  );
  await mineCell.click();

  await expect(page.locator("p[role=status]")).toContainText("Minentreffer");
  await expect(page.getByText("Sektor gesperrt: 0/6")).toBeVisible();
  await expect(
    page.getByText(
      "Ein gesperrter Sektor bleibt gesperrt. Löse sechs seiner acht Nachbarsektoren (6/6), um ihn wieder freizuschalten.",
    ),
  ).toBeVisible();
  await expect(page.getByLabel("Erkundungsstatistik")).toContainText(
    "Minentreffer: 1",
  );
  const lockedBoard = page.getByRole("group", { name: "Minenwelt" });
  await expect(
    page.getByLabel("Nachbarsektoren").getByLabel(/^Nachbarsektor/),
  ).toHaveCount(8);
  await expect(
    lockedBoard.locator('button[aria-disabled="true"]').first(),
  ).toBeVisible();
  const lockedCell = lockedBoard.locator(
    'button[aria-disabled="true"][aria-label*="verdeckt"]',
  ).first();
  const lockedCellName = await lockedCell.getAttribute("aria-label");
  if (!lockedCellName) throw new Error("Expected a covered cell in the locked sector.");
  await lockedCell.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await page.keyboard.press("f");
  await expect(lockedCell).toHaveAttribute("aria-label", lockedCellName);
  await lockedCell.dispatchEvent("contextmenu");
  await expect(lockedCell).toHaveAttribute("aria-label", lockedCellName);
  await lockedCell.dispatchEvent("click");
  await expect(lockedCell).toHaveAttribute("aria-label", lockedCellName);
  const lockedBounds = await lockedCell.boundingBox();
  expect(lockedBounds).not.toBeNull();
  await page.mouse.move(
    lockedBounds!.x + lockedBounds!.width / 2,
    lockedBounds!.y + lockedBounds!.height / 2,
  );
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  await expect(lockedCell).toHaveAttribute("aria-label", lockedCellName);
  await panCamera(page, 1, 0);
  await expect(page.getByLabel("Sektorposition")).toHaveText("1, 0");
  await expect(
    page.getByRole("group", { name: "Minenwelt" }).getByRole("button").first(),
  ).not.toHaveAttribute("aria-disabled", "true");
  await panCamera(page, -1, 0);
  await expect(page.getByLabel("Sektorposition")).toHaveText("0, 0");
});

test("six solved neighbor sectors unlock the sector", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");

  await openSettings(page);
  const seedInput = page.getByRole("textbox", { name: "Seed" });
  await seedInput.fill("4");
  await page.getByRole("button", { name: "Seed übernehmen" }).click();
  await page.getByRole("button", { name: "Zelle A1, verdeckt", exact: true }).click();

  const safeStart = { x: 0, y: 0 };
  let flaggedPosition: Position | undefined;
  for (let index = 0; index < 100; index += 1) {
    const position = { x: index % 10, y: Math.floor(index / 10) };
    if (isMine(4, position, safeStart)) continue;
    const cell = page.locator(
      `[data-world-x="${position.x}"][data-world-y="${position.y}"]`,
    );
    if ((await cell.getAttribute("aria-pressed")) !== "true") {
      flaggedPosition = position;
      break;
    }
  }
  if (!flaggedPosition) throw new Error("Expected an unrevealed safe cell to mark.");
  const flagCellName = `${"ABCDEFGHIJ"[flaggedPosition.x]}${flaggedPosition.y + 1}`;
  const flagCell = page.locator(
    `[data-world-x="${flaggedPosition.x}"][data-world-y="${flaggedPosition.y}"]`,
  );
  await flagCell.click({ button: "right" });
  await expect(flagCell).toHaveAttribute(
    "aria-label",
    `Zelle ${flagCellName}, markiert, verdeckt`,
  );

  const mine = Array.from({ length: 100 }, (_, index) => ({
    x: index % 10,
    y: Math.floor(index / 10),
  })).find((position: Position) => isMine(4, position, safeStart));
  if (!mine) throw new Error("Expected seed 4 to contain a mine in sector 0, 0.");
  await page.locator(
    `[data-world-x="${mine.x}"][data-world-y="${mine.y}"]`,
  ).click();

  const neighbors = [
    { x: 1, y: 0 },
    { x: 1, y: -1 },
    { x: 0, y: -1 },
    { x: -1, y: -1 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
  ];
  for (const neighbor of neighbors.slice(0, 5)) {
    await navigateToSector(page, neighbor);
    await revealSafeCells(page, 4, neighbor, safeStart);
  }

  await navigateToSector(page, { x: 0, y: 0 });
  await expect(page.getByText("Sektor gesperrt: 5/6")).toBeVisible();
  await expect(
    page
      .getByLabel("Nachbarsektoren")
      .getByLabel("Nachbarsektor 1, -1, gelöst"),
  ).toBeVisible();
  await expect(
    page
      .getByLabel("Nachbarsektoren")
      .getByLabel("Nachbarsektor -1, -1, gelöst"),
  ).toBeVisible();

  await navigateToSector(page, neighbors[5]);
  await revealSafeCells(page, 4, neighbors[5], safeStart);
  await expect(
    page.getByText("Sektor automatisch freigeschaltet: 6/6"),
  ).toBeVisible();
  await navigateToSector(page, { x: 0, y: 0 });
  await expect(
    page.getByRole("button", { name: "Zelle A1, 0 Nachbarminen", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.locator(
      `[data-world-x="${mine.x}"][data-world-y="${mine.y}"]`,
    ),
  ).toHaveAttribute(
    "aria-label",
    `Zelle ${"ABCDEFGHIJ"[mine.x]}${mine.y + 1}, Mine`,
  );
  await expect(
    page.getByRole("button", {
      name: `Zelle ${flagCellName}, markiert, verdeckt`,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Minenwelt" }).getByRole("button").first(),
  ).not.toHaveAttribute("aria-disabled", "true");

  const nextMine = Array.from({ length: 100 }, (_, index) => ({
    x: index % 10,
    y: Math.floor(index / 10),
  })).find(
    (position: Position) =>
      isMine(4, position, safeStart) &&
      positionKey(position) !== positionKey(mine),
  );
  if (!nextMine) throw new Error("Expected a second mine in sector 0, 0.");
  await page.locator(
    `[data-world-x="${nextMine.x}"][data-world-y="${nextMine.y}"]`,
  ).click();
  await expect(page.locator("p[role=status]")).toHaveText(
    "Sektor automatisch freigeschaltet: 6/6",
  );
  await expect(page.getByLabel("Erkundungsstatistik")).toContainText(
    "Minentreffer: 2",
  );
  const statistics = await page.getByLabel("Erkundungsstatistik").innerText();
  const solvedSectorCount = statistics.match(/Gelöste Sektoren: (\d+)/);
  expect(solvedSectorCount).not.toBeNull();
  expect(Number(solvedSectorCount?.[1])).toBeGreaterThanOrEqual(6);
});

test("an empty cell starts one bounded local cascade", async ({ page }) => {
  await page.goto("/");

  await openSettings(page);
  const seedInput = page.getByRole("textbox", { name: "Seed" });
  await seedInput.fill("4");
  await page.getByRole("button", { name: "Seed übernehmen" }).click();
  const markedNeighbor = page.locator(
    '[data-world-x="1"][data-world-y="0"]',
  );
  if (
    !isMine(4, { x: 1, y: 0 }, { x: 0, y: 0 }) &&
    countNeighborMines(4, { x: 1, y: 0 }, { x: 0, y: 0 }) === 0
  ) {
    await markedNeighbor.click({ button: "right" });
  }
  await page.getByRole("button", { name: /^Zelle A1,/ }).click();

  await expect(
    page.getByRole("button", { name: "Kaskade fortsetzen" }),
  ).toHaveCount(0);
  await expect.poll(async () =>
    page.locator('[aria-pressed="true"][aria-label*="0 Nachbarminen"]').count(),
  ).toBeLessThanOrEqual(100);

  const revealedEmptyCount = await page
    .locator('[aria-pressed="true"][aria-label*="0 Nachbarminen"]')
    .count();
  expect(revealedEmptyCount).toBeGreaterThan(0);
  expect(revealedEmptyCount).toBeLessThanOrEqual(100);
  expect(await page.locator('[aria-pressed="true"][aria-label*="Nachbarminen"]').count())
    .toBeGreaterThan(revealedEmptyCount);

  let secondEmpty: Position | undefined;
  for (let index = 0; index < 100; index += 1) {
    const position = { x: index % 10, y: Math.floor(index / 10) };
    if (isMine(4, position, { x: 0, y: 0 })) continue;
    if (countNeighborMines(4, position, { x: 0, y: 0 }) !== 0) continue;
    const cell = page.locator(
      `[data-world-x="${position.x}"][data-world-y="${position.y}"]`,
    );
    if ((await cell.getAttribute("aria-pressed")) !== "true") {
      secondEmpty = position;
      break;
    }
  }
  if (!secondEmpty) throw new Error("Expected another suitable empty cell.");
  await page.locator(
    `[data-world-x="${secondEmpty.x}"][data-world-y="${secondEmpty.y}"]`,
  ).click();
  await expect(
    page.getByRole("button", { name: "Kaskade fortsetzen" }),
  ).toHaveCount(0);
  expect(await page
    .locator('[aria-pressed="true"][aria-label*="0 Nachbarminen"]')
    .count())
    .toBeGreaterThan(revealedEmptyCount);

  await panCamera(page, 1, 0);
  await panCamera(page, -1, 0);
  await expect(
    page.getByRole("button", { name: /^Zelle A1,/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Erkundungsstatistik")).toContainText(
    "Minentreffer: 0",
  );
  await expect(
    page.locator('[aria-label*="Mine"][aria-pressed="true"]'),
  ).toHaveCount(0);
});

test("a loaded seed is repeatable across a sector boundary", async ({ page }) => {
  await page.goto("/");

  await openSettings(page);
  const seedInput = page.getByRole("textbox", { name: "Seed" });
  await seedInput.fill("123456");
  await page.getByRole("button", { name: "Seed übernehmen" }).click();

  await page.getByRole("button", { name: /^Zelle J10,/ }).click();
  await panCamera(page, 1, 0);
  const firstCellInNextSector = page.locator(
    '[data-world-x="10"][data-world-y="0"]',
  );
  await firstCellInNextSector.focus();
  await page.keyboard.press("Enter");

  await expect(firstCellInNextSector).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await panCamera(page, -1, 0);
  await expect(page.getByRole("button", { name: /^Zelle J10,/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.reload();
  await openSettings(page);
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

  const cell = page.locator('[data-world-x="1"][data-world-y="0"]');
  await cell.click({ button: "right" });

  await expect(cell).toHaveAccessibleName("Zelle B1, markiert, verdeckt");
  await expect(page.getByText("Zelle B1 markiert.", { exact: true })).toBeVisible();
  await cell.click({ button: "right" });
  await expect(cell).toHaveAccessibleName("Zelle B1, verdeckt");
});

test("keyboard users can reveal, navigate, and mark cells", async ({ page }) => {
  await page.goto("/");

  await openSettings(page);
  const seedInput = page.getByRole("textbox", { name: "Seed" });
  await seedInput.fill("2");
  await page.getByRole("button", { name: "Seed übernehmen" }).click();

  const firstCell = page.locator('[data-world-x="0"][data-world-y="0"]');
  await firstCell.focus();
  await page.keyboard.press("Enter");
  await expect(firstCell).toHaveAttribute("aria-pressed", "true");

  const nextCell = page.locator('[data-world-x="1"][data-world-y="0"]');
  await page.keyboard.press("ArrowRight");
  await expect(nextCell).toBeFocused();
  await page.keyboard.press("f");

  await expect(
    page.getByRole("button", { name: "Zelle B1, markiert, verdeckt", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("f");
  await expect(
    page.getByRole("button", { name: "Zelle B1, verdeckt", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Space");
  await expect(nextCell).toHaveAttribute("aria-pressed", "true");
});

test("keyboard navigation continues across a sector boundary", async ({ page }) => {
  await page.goto("/");

  const lastCell = page.locator('[data-world-x="9"][data-world-y="0"]');
  await lastCell.focus();
  await page.keyboard.press("ArrowRight");

  await expect(page.getByLabel("Sektorposition")).toHaveText("1, 0");
  await expect(
    page.locator('[data-world-x="10"][data-world-y="0"]'),
  ).toBeFocused();
});

test("keyboard navigation follows the camera inside a sector", async ({
  page,
}) => {
  await page.setViewportSize({ width: 400, height: 600 });
  await page.goto("/");

  await panCamera(page, 1, 0);
  const board = page.getByRole("group", { name: "Minenwelt" });
  await page.locator('[data-world-x="10"][data-world-y="0"]').focus();

  for (let step = 0; step < 8; step += 1) {
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => {
      const boardBounds = await board.boundingBox();
      const activeBounds = await page.evaluate(() =>
        document.activeElement?.getBoundingClientRect().toJSON(),
      );
      if (!boardBounds || !activeBounds) return false;
      return activeBounds.right <= boardBounds.x + boardBounds.width &&
        activeBounds.left >= boardBounds.x;
    }).toBe(true);
  }
});

test("dragging moves the world and the mouse wheel zooms", async ({ page }) => {
  await page.goto("/");

  const board = page.getByRole("group", { name: "Minenwelt" });
  const bounds = await board.boundingBox();
  expect(bounds).not.toBeNull();

  await page.mouse.move(
    bounds!.x + bounds!.width * 0.9,
    bounds!.y + bounds!.height * 0.8,
  );
  await page.mouse.down();
  await page.mouse.move(
    bounds!.x + bounds!.width * 0.1,
    bounds!.y + bounds!.height * 0.8,
    { steps: 5 },
  );
  await page.mouse.up();

  await expect(page.getByLabel("Sektorposition")).not.toHaveText("0, 0");
  await expect(board.locator('[aria-pressed="true"]')).toHaveCount(0);
  await page.mouse.move(
    bounds!.x + bounds!.width / 2,
    bounds!.y + bounds!.height / 2,
  );
  await page.mouse.wheel(0, -100);
  await expect(page.getByLabel("Zoomstufe")).not.toHaveText("100 %");
});

test("mouse wheel zoom keeps the world point under the pointer stable", async ({
  page,
}) => {
  test.skip(
    !test.info().project.name.startsWith("chromium"),
    "Stable mouse-wheel anchors are covered by the desktop browser project.",
  );
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("data-hydrated", "true");

  const board = page.getByRole("group", { name: "Minenwelt" });
  await expect(board).toBeVisible();
  const bounds = await board.boundingBox();
  expect(bounds).not.toBeNull();

  const pointer = {
    x: bounds!.x + bounds!.width * 0.9,
    y: bounds!.y + bounds!.height * 0.5,
  };
  await page.mouse.move(pointer.x, pointer.y);

  const worldPointBefore = await page.evaluate(({ x, y }) => {
    const element = (document.elementFromPoint(x, y) as HTMLElement | null)
      ?.closest<HTMLElement>("button[data-world-x][data-world-y]");
    return element
      ? `${element.dataset.worldX ?? ""},${element.dataset.worldY ?? ""}`
      : "";
  }, pointer);
  expect(worldPointBefore).not.toBe(",");

  await page.mouse.wheel(0, -100);
  await expect(page.getByLabel("Zoomstufe")).not.toHaveText("100 %");

  await expect.poll(() => page.evaluate(({ x, y }) => {
    const element = (document.elementFromPoint(x, y) as HTMLElement | null)
      ?.closest<HTMLElement>("button[data-world-x][data-world-y]");
    return element
      ? `${element.dataset.worldX ?? ""},${element.dataset.worldY ?? ""}`
      : "";
  }, pointer)).toBe(worldPointBefore);
});

test("mouse wheel zoom clamps cell size and updates visible cells", async ({
  page,
}) => {
  test.skip(
    !test.info().project.name.startsWith("chromium"),
    "Mouse-wheel zoom is covered by the desktop browser project.",
  );
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("data-hydrated", "true");

  const board = page.getByRole("group", { name: "Minenwelt" });
  const bounds = await board.boundingBox();
  expect(bounds).not.toBeNull();
  await page.mouse.move(
    bounds!.x + bounds!.width * 0.5,
    bounds!.y + bounds!.height * 0.5,
  );

  for (let index = 0; index < 30; index += 1) {
    await page.mouse.wheel(0, -100);
  }
  await expect(page.getByLabel("Zoomstufe")).toHaveText("178 %");
  await expect.poll(async () => page.evaluate(() => {
    const board = document.querySelector<HTMLElement>('[aria-label="Minenwelt"]');
    return [...(board?.querySelectorAll<HTMLElement>("button") ?? [])]
      .some((cell) => Math.abs(cell.getBoundingClientRect().width - 64) < 0.5);
  })).toBe(true);

  const maximumCellCount = await board.getByRole("button").count();
  for (let index = 0; index < 30; index += 1) {
    await page.mouse.wheel(0, 100);
  }
  await expect(page.getByLabel("Zoomstufe")).toHaveText("33 %");
  await expect.poll(async () => page.evaluate(() => {
    const board = document.querySelector<HTMLElement>('[aria-label="Minenwelt"]');
    return [...(board?.querySelectorAll<HTMLElement>("button") ?? [])]
      .some((cell) => Math.abs(cell.getBoundingClientRect().width - 12) < 0.5);
  })).toBe(true);

  await expect.poll(() => board.getByRole("button").count())
    .toBeGreaterThan(maximumCellCount);
});

test("mouse dragging on a cell pans continuously and suppresses the click", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("data-hydrated", "true");

  const board = page.getByRole("group", { name: "Minenwelt" });
  const cell = board.locator('[data-world-x="1"][data-world-y="0"]');
  const initialBounds = await cell.boundingBox();
  expect(initialBounds).not.toBeNull();

  await page.mouse.move(
    initialBounds!.x + initialBounds!.width / 2,
    initialBounds!.y + initialBounds!.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    initialBounds!.x + initialBounds!.width / 2 + 12,
    initialBounds!.y + initialBounds!.height / 2,
  );

  await expect.poll(async () => {
    const movedBounds = await cell.boundingBox();
    return movedBounds?.x ?? 0;
  }).not.toBe(initialBounds!.x);

  await page.mouse.up();
  await expect(cell).toHaveAttribute("aria-pressed", "false");
});

test("a long touch marks a cell and a pinch zooms the world", async ({ page }) => {
  await page.goto("/");

  const board = page.getByRole("group", { name: "Minenwelt" });
  const cell = page.locator('[data-world-x="1"][data-world-y="0"]');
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
    page.getByRole("button", { name: "Zelle B1, markiert, verdeckt", exact: true }),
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
    clientX: startX - bounds!.width * 0.8,
    clientY: startY,
    pointerId: 4,
    pointerType: "touch",
  });
  await board.dispatchEvent("pointerup", {
    bubbles: true,
    button: 0,
    clientX: startX - bounds!.width * 0.8,
    clientY: startY,
    pointerId: 4,
    pointerType: "touch",
  });
  await expect(page.getByLabel("Sektorposition")).not.toHaveText("0, 0");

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
  await expect(page.getByLabel("Zoomstufe")).toHaveText("160 %");
});

test("a touch pinch keeps the world point under its center stable", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("data-hydrated", "true");

  const board = page.getByRole("group", { name: "Minenwelt" });
  const cell = page.locator('[data-world-x="2"][data-world-y="4"]');
  const initialCellBounds = await cell.boundingBox();
  expect(initialCellBounds).not.toBeNull();
  const anchorX = initialCellBounds!.x + initialCellBounds!.width / 2;
  const anchorY = initialCellBounds!.y + initialCellBounds!.height / 2;

  await board.dispatchEvent("pointerdown", {
    bubbles: true,
    button: 0,
    clientX: anchorX - 50,
    clientY: anchorY,
    pointerId: 1,
    pointerType: "touch",
  });
  await board.dispatchEvent("pointerdown", {
    bubbles: true,
    button: 0,
    clientX: anchorX + 50,
    clientY: anchorY,
    pointerId: 2,
    pointerType: "touch",
  });
  await board.dispatchEvent("pointermove", {
    bubbles: true,
    button: 0,
    clientX: anchorX - 80,
    clientY: anchorY,
    pointerId: 1,
    pointerType: "touch",
  });
  await board.dispatchEvent("pointermove", {
    bubbles: true,
    button: 0,
    clientX: anchorX + 80,
    clientY: anchorY,
    pointerId: 2,
    pointerType: "touch",
  });

  await expect(page.getByLabel("Zoomstufe")).toHaveText("160 %");
  await expect.poll(async () => {
    const bounds = await cell.boundingBox();
    return bounds
      ? Math.abs(
          bounds.x +
            bounds.width / 2 -
            (initialCellBounds!.x + initialCellBounds!.width / 2),
        )
      : Number.POSITIVE_INFINITY;
  }).toBeLessThan(2);
  await expect.poll(async () => {
    const bounds = await cell.boundingBox();
    return bounds
      ? Math.abs(
          bounds.y +
            bounds.height / 2 -
            (initialCellBounds!.y + initialCellBounds!.height / 2),
        )
      : Number.POSITIVE_INFINITY;
  }).toBeLessThan(2);
});

test("touch-dragging pans the world without revealing or marking a cell", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("data-hydrated", "true");

  const board = page.getByRole("group", { name: "Minenwelt" });
  const cell = page.locator('[data-world-x="1"][data-world-y="0"]');
  const initialBounds = await cell.boundingBox();
  expect(initialBounds).not.toBeNull();
  const startX = initialBounds!.x + initialBounds!.width / 2;
  const startY = initialBounds!.y + initialBounds!.height / 2;

  await cell.dispatchEvent("pointerdown", {
    bubbles: true,
    button: 0,
    clientX: startX,
    clientY: startY,
    pointerId: 7,
    pointerType: "touch",
  });
  await board.dispatchEvent("pointermove", {
    bubbles: true,
    button: 0,
    clientX: startX + 20,
    clientY: startY + 10,
    pointerId: 7,
    pointerType: "touch",
  });

  await expect.poll(async () => {
    const movedBounds = await cell.boundingBox();
    return movedBounds?.x ?? initialBounds!.x;
  }).not.toBe(initialBounds!.x);

  await board.evaluate((element, { pointerId, clientX, clientY }) => {
    element.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        button: 0,
        clientX,
        clientY,
        pointerId,
        pointerType: "touch",
      }),
    );
    document
      .querySelector<HTMLButtonElement>('[data-world-x="1"][data-world-y="0"]')
      ?.click();
  }, { pointerId: 7, clientX: startX + 20, clientY: startY + 10 });

  await page.waitForTimeout(600);
  await expect(cell).toHaveAttribute("aria-pressed", "false");
});

test("a touch tap reveals a cell", async ({ page }) => {
  test.skip(
    !test.info().project.name.startsWith("mobile"),
    "Touch tap is covered by the mobile browser project.",
  );
  await page.goto("/");

  await openSettings(page);
  const seedInput = page.getByRole("textbox", { name: "Seed" });
  await seedInput.fill("2");
  await page.getByRole("button", { name: "Seed übernehmen" }).click();

  const firstCell = page.locator('[data-world-x="0"][data-world-y="0"]');
  await firstCell.tap();

  await expect(firstCell).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("p[role=status]")).toHaveText(
    "Erste Zelle sicher aufgedeckt.",
  );
});

test("reload restores the saved seed, progress, and sector", async ({ page }) => {
  await page.goto("/");

  await openSettings(page);
  const seedInput = page.getByRole("textbox", { name: "Seed" });
  await seedInput.fill("123456");
  await page.getByRole("button", { name: "Seed übernehmen" }).click();
  await page.getByRole("button", { name: /^Zelle J10,/ }).click();
  await panCamera(page, 1, 0);

  await expect(page.getByLabel("Sektorposition")).toHaveText("1, 0");
  const boardBounds = await page
    .getByRole("group", { name: "Minenwelt" })
    .boundingBox();
  expect(boardBounds).not.toBeNull();
  await page.mouse.move(
    boardBounds!.x + boardBounds!.width / 2,
    boardBounds!.y + boardBounds!.height / 2,
  );
  await page.mouse.wheel(0, -100);
  await expect(page.getByLabel("Zoomstufe")).not.toHaveText("100 %");
  const savedZoom = await page.getByLabel("Zoomstufe").textContent();
  await page.reload();

  await openSettings(page);
  await expect(seedInput).toHaveValue("123456");
  await expect(page.getByLabel("Sektorposition")).toHaveText("1, 0");
  await expect(page.getByLabel("Zoomstufe")).toHaveText(savedZoom ?? "");
  await panCamera(page, -1, 0);
  await expect(page.getByRole("button", { name: /^Zelle J10,/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("replacing an active world requires confirmation", async ({ page }) => {
  await page.goto("/");

  await openSettings(page);
  const seedInput = page.getByRole("textbox", { name: "Seed" });
  await seedInput.fill("4");
  await page.getByRole("button", { name: "Seed übernehmen" }).click();
  await page.getByRole("button", { name: /^Zelle A1,/ }).click();
  await expect(page.getByRole("button", { name: /^Zelle A1,/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await openSettings(page);
  await seedInput.fill("123456");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Seed übernehmen" }).click();
  await expect(seedInput).toHaveValue("4");
  await expect(page.getByRole("button", { name: /^Zelle A1,/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await seedInput.fill("123456");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Seed übernehmen" }).click();
  await expect(page.getByRole("button", { name: /^Zelle A1,/ })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});

test("panning within a sector still requires confirmation before replacing the world", async ({
  page,
}) => {
  await page.goto("/");

  await openSettings(page);
  const seedInput = page.getByRole("textbox", { name: "Seed" });
  await expect(seedInput).toBeEnabled();
  const activeSeed = await seedInput.inputValue();
  const nextSeed = activeSeed === "0" ? "1" : "0";
  const board = page.getByRole("group", { name: "Minenwelt" });
  const bounds = await board.boundingBox();
  expect(bounds).not.toBeNull();

  await page.mouse.move(
    bounds!.x + bounds!.width * 0.75,
    bounds!.y + bounds!.height * 0.8,
  );
  await page.mouse.down();
  await page.mouse.move(
    bounds!.x + bounds!.width * 0.65,
    bounds!.y + bounds!.height * 0.8,
    { steps: 4 },
  );
  await page.mouse.up();
  await expect(page.getByLabel("Sektorposition")).toHaveText("0, 0");

  let dialogMessage: string | undefined;
  page.once("dialog", async (dialog) => {
    dialogMessage = dialog.message();
    await dialog.dismiss();
  });
  await seedInput.fill(nextSeed);
  await page.getByRole("button", { name: "Seed übernehmen" }).click();

  expect(dialogMessage).toContain("ersetzt den aktiven lokalen Spielstand");
  await expect(seedInput).toHaveValue(activeSeed);
});

test("language and theme can be changed and persist", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    window.localStorage.removeItem("sweepless-language");
    window.localStorage.removeItem("sweepless-theme");
  });
  await page.reload();
  await expect(page.getByRole("main")).toHaveAttribute("data-hydrated", "true");
  await openSettings(page);

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(
    page.getByRole("button", { name: "Sprache: Deutsch" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Sprache: Deutsch" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", { name: "The first step is safe." }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Theme: Dark" })).toBeVisible();

  await page.getByRole("button", { name: "Theme: Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("button", { name: "Theme: Light" })).toBeVisible();
  expect(
    await page.evaluate(() => ({
      language: window.localStorage.getItem("sweepless-language"),
      theme: window.localStorage.getItem("sweepless-theme"),
    })),
  ).toEqual({ language: "en", theme: "light" });

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(
    page.getByRole("heading", { name: "The first step is safe." }),
  ).toBeVisible();
  await openSettings(page);
  await expect(
    page.getByRole("button", { name: "Theme: Light" }),
  ).toBeVisible();
});

test("browser language preselects English", async ({ browser }) => {
  const context = await browser.newContext({ locale: "en-US" });
  const page = await context.newPage();
  await page.goto("/");

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", { name: "The first step is safe." }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await openSettings(page);
  await expect(
    page.getByRole("button", { name: "Language: English" }),
  ).toBeVisible();

  await context.close();
});
