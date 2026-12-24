import assert from "node:assert/strict";
import { chromium } from "playwright";

const code = process.env.ROOM_CODE;
assert.match(code, /^[A-Z0-9]{6}$/);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(90000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("https://jagapathi8877.github.io/wordle-rivals/");
  await click("Join room");
  await page.locator("input.code").fill(code);
  await page.locator("input").last().fill("Remote guest");
  await click("Join room");
  await click("Ready");
  console.log("Guest joined and marked ready.");
  await page.locator(".boards").waitFor();
  assert.equal(await page.locator(".board").count(), 4);
  console.log("Host started match. All four grids loaded.");
  await page.waitForTimeout(3400);
  if ((await page.locator(".timer").innerText()).includes("Your turn")) {
    await page.keyboard.type("quilt");
    await page.keyboard.press("Enter");
  }
  await page.locator(".matrix .m0,.matrix .m1,.matrix .m2").first().waitFor();
  console.log("A submitted guess reached the guest.");
} finally {
  await browser.close();
}
