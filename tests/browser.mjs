import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("test-results", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const url = process.env.TEST_URL || "http://127.0.0.1:5173";
const a = await browser.newPage({ viewport: { width: 1366, height: 768 } });
const b = await browser.newPage({ viewport: { width: 390, height: 844 } });
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
async function snap(p, name) {
  await p.waitForTimeout(750);
  console.log(
    name,
    await p.evaluate(() => [
      innerWidth,
      innerHeight,
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ]),
  );
  await p.screenshot({ path: "test-results/" + name + ".png", fullPage: true });
}
for (const p of [a, b]) {
  p.setDefaultTimeout(20000);
  p.on("pageerror", (err) => console.error(err));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
}
try {
  await a.goto(url);
  await snap(a, "home");
  await b.goto(url);
  await snap(b, "home-phone");
  await click(a, "Settings");
  await click(a, "Done");
  await click(a, "Create room");
  await a.locator("input").fill("Jagapathi");
  await snap(a, "create");
  await click(a, "Create room");
  await a.waitForURL("**/room/*");
  assert.equal(await a.locator(".inviteQR").count(), 0);
  await click(a, "Show QR");
  const dialog = a.getByRole("dialog", { name: "Scan to join" });
  await dialog.waitFor();
  assert.ok(!(await dialog.innerText()).includes("http"));
  assert.ok((await dialog.locator(".inviteQR").boundingBox()).width >= 400);
  await a.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await b.goto(a.url());
  await b.locator("input").last().fill("Durga");
  await snap(b, "join");
  await click(b, "Join room");
  await click(b, "Ready");
  await snap(a, "lobby");
  await click(a, "Start match");
  await a.locator(".boards").waitFor();
  await b.locator(".boards").waitFor();
  for (const width of [320, 360, 375, 390]) {
    await b.setViewportSize({ width, height: 844 });
    const title = b.locator(".wordmark");
    assert.equal(await title.innerText(), "WORDLE RIVALS");
    assert.ok(await title.locator("span").isVisible());
    assert.ok(
      await b.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await a.waitForTimeout(3200);
  for (const key of ["KeyA", "KeyS", "KeyD"]) await a.keyboard.press(key);
  assert.equal(await a.locator(".focusRow").textContent(), "ASD");
  for (let i = 0; i < 3; i++) await a.keyboard.press("Backspace");
  // Draft in two different grids, with no server round-trip between switches.
  for (const [i, key] of [
    [0, "x"],
    [1, "y"],
  ]) {
    await a.locator(".board").nth(i).click();
    await a.keyboard.type(key);
  }
  for (const [i, key] of [
    [0, "X"],
    [1, "Y"],
  ]) {
    const board = a.locator(".board").nth(i);
    await board.click();
    assert.equal(await board.getAttribute("aria-pressed"), "true");
    assert.equal(
      await board.locator(".focusRow .tile").first().textContent(),
      key,
    );
    await a.keyboard.press("Backspace");
  }
  await a.emulateMedia({ reducedMotion: "reduce" });
  await a.locator(".board").last().click();
  assert.equal(
    await a
      .locator(".chosen .tab")
      .evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  await a.emulateMedia({ reducedMotion: "no-preference" });

  let [p, q] = (await a.locator(".timer").innerText()).includes("Your turn")
    ? [a, b]
    : [b, a];
  for (const [i, w] of [
    [0, "HORSE"],
    [1, "QUILT"],
    [2, "SIGHT"],
    [1, "JUMPY"],
  ]) {
    if (
      await p
        .locator(".board")
        .nth(i)
        .evaluate((el) => el.classList.contains("locked"))
    )
      continue;
    await p.locator(".board").nth(i).click();
    if (i === 0) await click(p, "Switch theme");
    await p.keyboard.type(w);
    const theme = await p.locator("html").getAttribute("data-theme");
    if (i === 0) await p.getByRole("button", { name: "Switch theme" }).focus();
    await p.keyboard.press("Enter");
    await q.waitForFunction(() =>
      document.querySelector(".timer")?.innerText.includes("Your turn"),
    );
    assert.equal(await p.locator("html").getAttribute("data-theme"), theme);
    [p, q] = [q, p];
  }
  await a.locator(".board").nth(1).click();
  await b.locator(".board").nth(1).click();
  await snap(a, "game");
  await snap(b, "phone");
  await click(b, "Switch theme");
  await snap(b, "dark");
  await b.reload();
  await b.locator(".boards").waitFor();
  assert.equal(await b.locator(".matrix .tile").count(), 120);
  for (const i of [0, 1, 2, 3]) {
    if (
      !(await a
        .locator(".board")
        .nth(i)
        .evaluate((el) => el.classList.contains("locked")))
    ) {
      await a.locator(".board").nth(i).click();
      await click(a, "Give up 0/2");
      await click(a, "Start vote");
      await click(b, "Agree");
    }
  }
  await a.locator(".results").waitFor();
  await snap(a, "results");
  await a.getByText(/Rematch/).click();
  await b.getByText(/Rematch/).click();
  await b.locator(".boards").waitFor();
  await click(b, "Leave room");
  await click(b, "Leave room");
  await a.locator(".results").waitFor();
  console.log("browser passed");
} catch (e) {
  console.error(e);
  console.log(
    (await a.locator("body").innerText()).slice(0, 400),
    (await b.locator("body").innerText()).slice(0, 400),
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
