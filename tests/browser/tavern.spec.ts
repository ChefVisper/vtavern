import { test, expect, type Page } from "@playwright/test";
import { expectEditor, setEditorText } from "./editor";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function clickTile(page: Page, x: number, y: number) {
  const board = page.locator("canvas");
  const rect = await board.boundingBox();
  await board.click({
    position: { x: rect!.width / 2 + x * 40, y: rect!.height / 2 + y * 40 },
  });
}
test("mobile creates templates, plays, builds, resumes, and copies a transcript to a new story", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 });
  const click = (name: string) => button(page, name).click();
  await page.goto("/");
  await click("Create");
  await click("Create world");
  await page.getByLabel("World name").fill("Hearth");
  await page.getByLabel("Width", { exact: true }).fill("24");
  await click("Resize");
  await click("Walls");
  await click("Stone wall");
  await clickTile(page, 0, -1);
  await click("Save world");
  await click("Create character");
  await page.getByLabel("Character name").fill("Sage");
  await click("Mage");
  await click("Save character");
  await click("Main menu");
  await click("Start");
  await expect(page.locator(".chosen")).toHaveCount(2);
  await click("Start game");
  await expect(page.locator(".map-name")).toContainText("Hearth");
  await clickTile(page, 0, -1);
  await expect(page.getByRole("alert")).toContainText("blocked");
  await click("Dismiss");
  await click("Build");
  await expect(page.getByLabel("Message", { exact: true })).toHaveCount(0);
  await click("Erase");
  await clickTile(page, 0, -1);
  await click("Finish building");
  await clickTile(page, 0, -1);
  await expect(page.locator(".log")).toContainText("moves to (15,15)");
  await page.getByLabel("Message", { exact: true }).fill('"Merhaba"');
  await click("Send");
  await expect(page.locator(".map-name")).toContainText("Turn 3");
  await page.reload();
  await expect(page.locator(".log")).toContainText("Merhaba");
  await click("Leave map");
  await click("Continue");
  await page.locator(".choose").filter({ hasText: "Hearth · Sage" }).click();
  await expect(page.locator(".map-name")).toContainText("Turn 3");
  await click("Copy game to writing desk");
  await expectEditor(page, /Sage: "Merhaba"/);
  await click("My stories");
  await expect(page.locator(".story-card")).toHaveCount(2);
});
test("a manuscript opens a separate scene, with shared connection, cancelled AI and validated model moves", async ({
  page,
}) => {
  const click = (name: string) => button(page, name).click();
  await page.goto("/#write");
  await setEditorText(page, "The bell tolls twice.");
  await click("Play this scene");
  await click("Start game");
  await page.locator(".log summary").click();
  await expect(page.locator(".log")).toContainText("The bell tolls twice.");
  await click("Settings");
  await page.getByLabel("Provider", { exact: true }).selectOption("openrouter");
  await page.getByLabel("Model", { exact: true }).fill("test/example");
  await page.getByLabel(/API key ·/).fill("test-key");
  await page.getByLabel(/AI companion/).check();
  await click("Close settings");
  const requests: any[] = [];
  await page.route(
    "https://openrouter.ai/api/v1/chat/completions",
    async (route) => {
      requests.push(route.request().postDataJSON());
      const content =
        requests.length === 1
          ? "oops"
          : JSON.stringify({ reply: '"Just the wind."', move: "100,100" });
      await route.fulfill({ json: { choices: [{ message: { content } }] } });
    },
  );
  await click("Wait");
  await expect(page.getByRole("alert")).toContainText("invalid turn");
  await expect(page.locator(".map-name")).toContainText("Turn 1");
  await click("Wait");
  await expect(page.locator(".log")).toContainText("Just the wind.");
  expect(requests[0].messages[1].content).toContain("The bell tolls twice.");
  expect(requests[0].model).toBe("test/example");
  await click("Wave");
  await expect(page.locator(".map-name")).toContainText("Turn 3");
  expect(requests[2].messages[1].content).toContain('"companionTile":"17,16"');
  await page.unrouteAll();
  await page.route(
    "https://openrouter.ai/api/v1/chat/completions",
    async (route) => {
      await button(page, "Stop turn").click();
      await route.abort().catch(() => {});
    },
  );
  await click("Wait");
  await expect(button(page, "Wait")).toBeEnabled();
  await expect(page.locator(".map-name")).toContainText("Turn 3");
  await click("Leave map");
  await click("Writing desk");
  await expectEditor(page, "The bell tolls twice.");
  await click("Connection");
  await expect(page.getByLabel("Model", { exact: true })).toHaveValue(
    "test/example",
  );
});
test("recent log stays bounded, older turns survive reload, game deletion is independent", async ({
  page,
}) => {
  const click = (name: string) => button(page, name).click();
  await page.goto("/#start");
  await click("Start game");
  for (let i = 0; i < 42; i++) {
    await click("Wait");
    await expect(page.locator(".map-name")).toContainText(
      "Turn " + (i + 2) + " ·",
    );
  }
  await page.reload();
  await expect(page.locator(".log .you")).toHaveCount(40);
  await click("Earlier turns");
  await expect(page.locator(".log .you")).toHaveCount(42);
  await click("Leave map");
  await click("Continue");
  page.once("dialog", (d) => d.accept());
  await click("Delete save Greenway Inn");
  await expect(page.getByText("No saved games yet")).toBeVisible();
  await click("Start");
  await expect(page.getByText("Greenway Inn")).toBeVisible();
});
