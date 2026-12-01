// The checks from Playwright, which runs them in the page with `page.evaluate`.

import type { Page } from "playwright";

import { audit, recordMotion, type Finding } from "@kutur-kit/effect-ui-stylex/testing";

/** Call it before the page's first navigation: an init script runs again on every one. */
export const watchMotion = (page: Page) => page.addInitScript(recordMotion);

/** What `audit` finds on the page as it is, outside a frame the app does not draw. */
export const findings = (page: Page): Promise<ReadonlyArray<Finding>> =>
  page.evaluate(audit, { exclude: "#payment-frame" });
