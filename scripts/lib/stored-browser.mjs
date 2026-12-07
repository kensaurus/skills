/**
 * FILE: stored-browser.mjs
 * PURPOSE: The browser the render scripts draw with. It reuses a stored,
 * persistent profile and shows its window; it never starts a throwaway one.
 *
 *   KENJI_BROWSER_PROFILE  the profile folder to reuse (required)
 *   KENJI_BROWSER_CHANNEL  the browser to drive, "chrome" by default
 *
 * Close any other browser that uses the same profile first: two browsers on
 * one profile can sign it out of its sites.
 */
import { chromium } from "playwright";
import { existsSync } from "node:fs";

export async function openStoredBrowser() {
  const dir = process.env.KENJI_BROWSER_PROFILE;
  if (!dir || !existsSync(dir)) {
    throw new Error("Set KENJI_BROWSER_PROFILE to an existing browser profile folder. It is reused, never created.");
  }
  const context = await chromium.launchPersistentContext(dir, {
    channel: process.env.KENJI_BROWSER_CHANNEL || "chrome",
    headless: false,
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  return {
    async newPage(viewport) {
      const page = await context.newPage();
      await page.setViewportSize(viewport);
      return page;
    },
    close: () => context.close(),
  };
}
