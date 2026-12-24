import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("test-results", { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({
  viewport: { width: 1366, height: 768 },
  colorScheme: "dark",
});
const click = (name) => p.getByRole("button", { name, exact: true }).click();
const theme = async (name) =>
  p.locator("html[data-theme=" + name + "]").waitFor();
async function snap(name, width, height) {
  await p.setViewportSize({ width, height });
  await p.waitForTimeout(500);
  const dims = await p.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.scrollHeight,
  ]);
  console.log(name, width, height, dims);
  await p.screenshot({ path: "test-results/" + name + ".png", fullPage: true });
  assert.ok(dims[0] <= width && dims[1] <= height);
}
p.setDefaultTimeout(15000);
try {
  await p.goto(process.env.TEST_URL || "http://127.0.0.1:5173");
  await theme("dark");
  await click("Play Solo");
  await p.locator(".solo .matrix").waitFor();
  const timer = p.locator(".soloStatus > span").last();
  await p.waitForTimeout(1200);
  assert.equal(await timer.innerText(), "00:00");
  assert.equal(await p.locator(".matrix .tile").count(), 30);
  await p.evaluate(() => {
    document.addEventListener(
      "keydown",
      (event) => {
        if (["KeyA", "KeyS", "KeyD"].includes(event.code))
          event.stopPropagation();
      },
      true,
    );
  });
  for (const key of ["KeyA", "KeyS", "KeyD"]) await p.keyboard.press(key);
  assert.equal(await p.locator(".focusRow").textContent(), "ASD");
  for (let i = 0; i < 3; i++) await p.keyboard.press("Backspace");
  await p.keyboard.type("zzzzz");
  await p.keyboard.press("Enter");
  await p.getByText("Word not in dictionary.").waitFor();
  for (let i = 0; i < 5; i++) await p.keyboard.press("Backspace");
  for (const c of "QUILT") await click(c);
  await click("Enter");
  await p.getByText(/Attempts.*1\/6/).waitFor();
  await click("Switch theme");
  await theme("light");
  await p.keyboard.type("jumpy");
  // Reproduce a browser restoring keyboard focus to the theme control.
  const toggle = p.getByRole("button", { name: "Switch theme" });
  await toggle.focus();
  assert.ok(await toggle.evaluate((el) => el.matches(":focus-visible")));
  await p.keyboard.press("Enter");
  await p.getByText(/Attempts.*2\/6/).waitFor();
  await theme("light");
  await click("Settings");
  await p.locator(".themes button").nth(2).click();
  await click("Done");
  await theme("dark");
  await p.waitForTimeout(1400);
  const seconds = async () =>
    (await timer.innerText())
      .split(":")
      .reduce((n, s) => n * 60 + Number(s), 0);
  const before = await seconds();
  assert.ok(before > 0);
  await click("Back");
  await p.clock.setFixedTime(new Date(Date.now() + 7200000));
  await click("Play Solo");
  await p.getByText(/Attempts.*2\/6/).waitFor();
  assert.ok(Math.abs((await seconds()) - before) <= 1);
  await snap("solo-dark", 1366, 768);
  await p.emulateMedia({ colorScheme: "light" });
  await theme("light");
  await snap("solo-light", 1366, 768);
  await p.reload();
  await p.getByText(/Attempts.*2\/6/).waitFor();
  await snap("solo-mobile", 390, 844);
  await snap("solo-small", 320, 568);
  await p.emulateMedia({ colorScheme: "dark" });
  await theme("dark");
  await snap("solo-night", 390, 844);
  await click("How to play");
  await click("Got it");
  await click("Give up");
  await click("Keep playing");
  await click("Give up");
  await click("Reveal word");
  await p.getByRole("dialog", { name: "Word revealed" }).waitFor();
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "Play again" })
    .click();
  await p.getByText(/Attempts.*0\/6/).waitFor();
  assert.equal(await timer.innerText(), "00:00");
  await click("Statistics");
  await p.getByText("Solo statistics").waitFor();
  await click("Done");
  await click("Back");
  await click("Settings");
  await p.locator(".themes button").nth(0).click();
  await theme("light");
  await p.locator(".themes button").nth(2).click();
  await theme("dark");
  await click("Done");
  console.log("Solo browser checks passed");
} finally {
  await browser.close();
}
