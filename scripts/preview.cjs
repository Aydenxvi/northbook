const { mkdir } = require("node:fs/promises");
const { chromium } = require("playwright");

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      baseURL: "http://localhost:3000",
      viewport: { width: 1440, height: 960 },
      reducedMotion: "reduce",
      locale: "en-US",
    });
    const save = async (name) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      await page.screenshot({ path: `preview/${name}.png`, animations: "disabled" });
    };

    await mkdir("preview", { recursive: true });
    await page.goto("/login");
    await page.fill("#email", "demo@financetracker.app");
    await page.fill("#password", "DemoPass123");
    await page.click('button[type="submit"]');
    await page.waitForURL("**/dashboard");
    await page.getByRole("heading", { name: /Welcome back, Demo/i }).waitFor();
    await page.locator(".nb-hero-number").first().waitFor();
    await save("dashboard");

    await page.goto("/budgets");
    await page.getByRole("heading", { name: "Monthly budgets", exact: true }).waitFor();
    await page.locator(".nb-budget-summary-tile").first().waitFor();
    await save("budgets");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard");
    await page.getByRole("heading", { name: /Welcome back, Demo/i }).waitFor();
    await page.locator(".nb-hero-number").first().waitFor();
    await save("mobile");
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
