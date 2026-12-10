import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { expect, test, type Page } from "@playwright/test";

function fixture(name: string): string {
  return fileURLToPath(
    new URL(`../test-fixtures/${name}/${name}.ics`, import.meta.url),
  );
}

/** Fail the test on any console error or uncaught exception in the page. */
function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

async function uploadAndParse(
  page: Page,
  icsPath: string,
  project: string,
): Promise<void> {
  await page.goto("/");
  await page.getByRole("tab", { name: /upload/i }).click();
  await page.locator("#ics-file").setInputFiles(icsPath);
  await page.locator("#project").fill(project);
  await page.getByRole("button", { name: /parse calendar events/i }).click();
  await expect(page.getByText("Summarized hours:")).toBeVisible();
}

const rows = (page: Page) => page.locator("table tbody tr");
const total = (page: Page) => page.locator("table tfoot td").last();

test("about tab renders with all instruction images", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto("/");
  await expect(page).toHaveTitle("Invoice Hours Counter");
  await expect(page.getByText("About this tool:")).toBeVisible();

  const images = page.locator("img");
  await expect(images).toHaveCount(5);
  for (const img of await images.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBeGreaterThan(0);
  }
  expect(errors).toEqual([]);
});

test("summarizes hours for a project and applies date filters", async ({
  page,
}) => {
  const errors = collectPageErrors(page);
  await uploadAndParse(page, fixture("Events_On_MWF_At_Noon"), "ExampleProj1");

  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).locator("td:nth-child(2)")).toHaveText([
    "Project Kickoff",
    "Work on example project 1 a bit",
    "Finish example project 1",
  ]);
  await expect(total(page)).toHaveText("3.00");

  // Filters re-summarize the already-parsed calendar without re-parsing.
  await page.locator("#after").fill("2025-11-18T00:00");
  await expect(rows(page)).toHaveCount(2);
  await expect(total(page)).toHaveText("2.00");

  await page.locator("#before").fill("2025-11-20T00:00");
  await expect(rows(page)).toHaveCount(1);
  await expect(total(page)).toHaveText("1.00");

  expect(errors).toEqual([]);
});

test("counts an all-day event as 0 hours", async ({ page }) => {
  const errors = collectPageErrors(page);
  await uploadAndParse(page, fixture("ExampleProjectWithAllDayEvent"), "");

  await expect(rows(page)).toHaveCount(6);
  await expect(
    rows(page).filter({ hasText: "Project Deadline" }).locator("td").last(),
  ).toHaveText("0.00");
  await expect(total(page)).toHaveText("6.00");
  expect(errors).toEqual([]);
});

test("downloads the summary table as CSV", async ({ page }) => {
  const errors = collectPageErrors(page);
  await uploadAndParse(page, fixture("Events_On_MWF_At_Noon"), "ExampleProj1");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /download table as csv/i }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("invoice_hours.csv");
  const csv: string = readFileSync(await download.path(), "utf-8");
  const lines: string[] = csv.split("\n");
  expect(lines[0]).toBe('"Date","Description","Hours"');
  expect(lines.slice(1).map((line) => line.split(",").slice(1))).toEqual([
    ['"Project Kickoff"', "1"],
    ['"Work on example project 1 a bit"', "1"],
    ['"Finish example project 1"', "1"],
  ]);
  expect(errors).toEqual([]);
});
