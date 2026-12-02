// Collapsible against the production build: what a user does on their pages.
import type { Page } from "playwright";

import { describe, expect, it } from "vitest";

import { schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const isShown = (page: Page, text: string) => page.getByText(text, { exact: true }).isVisible();

describe.each(schemes)("Collapsible in the $colorScheme scheme", (scheme) => {
  const answers = {
    deploy: "Most builds finish in under a minute, with tracking in the dashboard.",
    rollback: "Promote any earlier deployment to production, with no rebuild.",
    found: "Yes, for thirty days after the build, searchable from the dashboard.",
  };

  it("opens and closes each question on its own, with a click and with Enter", async () => {
    const { page } = await open("/collapsible", scheme);
    const demo = page.locator("#demo");
    const deploy = demo.getByRole("button", { name: "How long does a deployment take?" });
    const rollback = demo.getByRole("button", { name: "Can I roll back a deployment?" });

    expect(await isShown(page, answers.deploy)).toBe(true);
    expect(await page.getByText(answers.rollback, { exact: true }).count()).toBe(0);

    await rollback.click();
    await expect.poll(() => isShown(page, answers.rollback)).toBe(true);
    expect(await deploy.getAttribute("aria-expanded")).toBe("true");

    await deploy.press("Enter");
    // @effect/ui-kit takes the panel out once its exit has played.
    await page.getByText(answers.deploy, { exact: true }).waitFor({ state: "detached" });
    expect(await isShown(page, answers.rollback)).toBe(true);
  });

  it("points each open question at its own panel", async () => {
    const { page } = await open("/collapsible", scheme);

    const deploy = page
      .locator("#demo")
      .getByRole("button", { name: "How long does a deployment take?" });

    const panel = await deploy.getAttribute("aria-controls");

    expect(await page.locator(`[id="${panel}"]`).textContent()).toBe(answers.deploy);
  });

  // The browser fires `beforematch` on a panel hidden until found when find-in-page reaches it.
  it("keeps a panel hidden until found, and opens it for the browser's match", async () => {
    const { page } = await open("/collapsible", scheme);
    const logs = page.locator("#found").getByRole("button", { name: "Do you keep build logs?" });
    const panel = page.getByText(answers.found, { exact: true }).locator("..");

    expect(await panel.getAttribute("hidden")).toBe("until-found");
    await panel.dispatchEvent("beforematch");
    await expect.poll(() => logs.getAttribute("aria-expanded")).toBe("true");
    await expect.poll(() => panel.getAttribute("hidden")).toBeNull();
  });

  it("opens the list of another anatomy from an icon button", async () => {
    const { page } = await open("/collapsible", scheme);
    const anatomy = page.locator("#anatomy");

    expect(await anatomy.getByText("fix/edge-cache").count()).toBe(0);
    await anatomy.getByRole("button", { name: "Show every branch" }).click();
    await expect.poll(() => anatomy.getByText("fix/edge-cache").isVisible()).toBe(true);
  });

  it("takes no press on a disabled question", async () => {
    const { page } = await open("/collapsible", scheme);

    const fork = page
      .locator("#disabled")
      .getByRole("button", { name: "Can I deploy from a fork?" });

    expect(await fork.isDisabled()).toBe(true);
    await fork.dispatchEvent("click");
    await page
      .locator("#demo")
      .getByRole("button", { name: "Can I roll back a deployment?" })
      .click();
    await expect.poll(() => isShown(page, answers.rollback)).toBe(true);
    expect(await fork.getAttribute("aria-expanded")).toBe("false");
  });
});
