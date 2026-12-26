// The component examples the docs embed, each opened as the page its frame shows: the contracts
// of the segmented tabs and the toggle group, and the geometry of every example.
import { expect, it } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { toggleGroup, segmentedTabs } from "@kutur-kit/ui/audit";
import { Effect } from "effect";
import { chromium, firefox, webkit } from "playwright";
import { vi } from "vitest";

import { entries } from "../../effect-ui-gallery/src/catalog.ts";
import { useDocs } from "./docs.ts";

const { open } = useDocs();

// A group's audit puts each member through every state, one after another. The segmented tabs'
// took 27 s on a GitHub runner while the suite was one file with nothing beside it, and this
// file now shares the runner's four cores with two others.
vi.setConfig({ testTimeout: 60_000 });

it.effect("offers the dialog outside its frame and draws a single picker edge", () =>
  Effect.gen(function* () {
    const { page } = yield* open(Audit.variation("light"), "/docs/effect-ui/components/overlays");
    const example = page.frameLocator('iframe[title="Dialog examples"]');
    yield* Effect.promise(async () => {
      await example.getByRole("button", { name: "Delete project…" }).click();
      await example.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
      const picker = example.locator("#example");
      expect(
        await picker.evaluate((node) => [
          getComputedStyle(node).borderTopWidth,
          getComputedStyle(node).boxShadow,
        ]),
      ).toEqual(["1px", "none"]);
      const link = page.getByRole("link", { name: "Open Dialog in a full page", exact: true });
      expect(await link.getAttribute("href", { timeout: 2000 })).toBe("/examples/?page=dialog");
      await link.click();
      await page.getByRole("button", { name: "Delete project…" }).click();
      const modal = page.getByRole("dialog");
      await modal.getByRole("button", { name: "Cancel" }).waitFor();
      expect(
        await modal.evaluate(
          (node) =>
            node.scrollHeight <= node.clientHeight && node.ownerDocument.defaultView === window.top,
        ),
      ).toBe(true);
    });
  }),
);

it.effect("separates the hovered and selected segments in the ToggleGroup example", () =>
  Effect.gen(function* () {
    const { page, host } = yield* open(Audit.variation("dark"), "/examples/?page=toggle-group");
    yield* Effect.promise(() =>
      page.getByRole("button", { name: "Centre", exact: true }).waitFor(),
    );

    yield* Audit.checkGroup({
      ...toggleGroup,
      root: "#demo [role=group]",
      inset: 4,
      labels: "text",
      selectionContrast: 1.1,
      preserve: ["#example", "#demo"],
      baseline: true,
      sequence: [
        { click: "button:nth-of-type(2)", expect: { "aria-pressed": true } },
        { hover: "button:first-of-type" },
        { hover: "button:last-of-type" },
        { click: "button:nth-of-type(2)", expect: { "aria-pressed": false } },
        { hover: "button:first-of-type" },
      ],
    }).pipe(Effect.provide(host));
  }),
);

it.effect("checks segmented tabs through the Kutur UI contract", () =>
  Effect.gen(function* () {
    const { page, host } = yield* open(Audit.variation("light"), "/examples/?page=tabs");
    yield* Effect.promise(() => page.locator("#demo [role=tablist]").waitFor());

    const report = yield* Audit.auditGroup({
      ...segmentedTabs,
      count: 4,
      labels: "text",
      labelContrast: 4.5,
      panelContrast: 4.5,
      panelText: ["128 deployments", "41,200 visitors", "No errors", ""],
      root: "#demo [role=tablist]",
      preserve: ["#example", "#demo"],
      baseline: true,
      sequence: [{ click: "[role=tab]:nth-of-type(2)", expect: { "aria-selected": true } }],
    }).pipe(Effect.provide(host));

    expect(report.measurements.filter((entry) => entry.status === "unmeasurable")).toEqual([]);
    expect(
      report.measurements.some(
        (entry) => entry.check === "panelContrast" && entry.status === "checked",
      ),
    ).toBe(true);
  }),
);

it.effect("catches a clipped panel and faint tab text in the built example", () =>
  Effect.gen(function* () {
    const { page, host } = yield* open(Audit.variation("light"), "/examples/?page=tabs");
    const root = "#demo [role=tablist]";
    yield* Effect.promise(() => page.locator(root).waitFor());

    const check = Audit.checkGroup({
      ...segmentedTabs,
      root,
      states: "rest",
      labelContrast: 4.5,
      report: false,
    }).pipe(Effect.provide(host));

    yield* check;

    for (const [css, rule] of [
      ["#demo [role=tabpanel]{clip-path:inset(50%)}", "PanelRelationship"],
      ["#demo [role=tab][aria-selected=true]{opacity:0!important}", "LabelVisibility"],
      [
        "#demo [role=tab][aria-selected=false]{background:linear-gradient(90deg,black,white)!important;color:rgba(0,0,0,.01)!important;transition:none!important}",
        "LabelContrast",
      ],
    ] as const) {
      const style = yield* Effect.promise(() => page.addStyleTag({ content: css }));
      const failure = yield* Effect.flip(check);
      expect(failure.message).toContain(rule);
      yield* Effect.promise(() =>
        style.evaluate((node) => {
          node.parentNode?.removeChild(node);
        }),
      );
    }

    yield* check;
  }),
);

for (const scheme of ["forced-colors-light", "forced-colors-dark"] as const) {
  for (const [slug, contract] of [
    ["tabs", segmentedTabs],
    ["toggle-group", toggleGroup],
  ] as const) {
    it.effect(`checks visible ${slug} labels under ${scheme}`, () =>
      Effect.gen(function* () {
        const { page, host } = yield* open(Audit.variation(scheme), "/examples/?page=" + slug);
        const root = slug === "tabs" ? "#demo [role=tablist]" : "#demo [role=group]";
        yield* Effect.promise(() => page.locator(root).waitFor());

        const check = Audit.checkGroup({
          ...contract,
          root,
          states: "rest",
          labelContrast: 4.5,
          report: false,
        }).pipe(Effect.provide(host));

        yield* check;
        const state = Audit.run({ root, rules: ["State"] }).pipe(Effect.provide(host));
        expect(yield* state).toEqual([]);
        expect(
          yield* Effect.promise(() =>
            page
              .locator(root + " :is([aria-selected=true],[aria-pressed=true])")
              .first()
              .evaluate((control) => {
                const child = document.createElement("input");
                control.append(child);

                const paint = [
                  getComputedStyle(control).boxShadow,
                  getComputedStyle(child).forcedColorAdjust,
                ];

                child.remove();

                return paint;
              }),
          ),
        ).toEqual(["none", "auto"]);
        yield* Effect.promise(() =>
          page
            .locator(root + " :is([aria-selected=true],[aria-pressed=true])")
            .first()
            .evaluate((control) => {
              const label = document.createElement("span");
              label.style.display = "flex";
              label.append(...control.childNodes);
              control.append(label);
            }),
        );
        yield* check;
        yield* Effect.promise(() =>
          page.addStyleTag({
            content:
              "#demo button[aria-selected=true], #demo button[aria-pressed=true]{color:Highlight!important;background:Highlight!important;forced-color-adjust:none!important}",
          }),
        );
        expect((yield* Effect.flip(check)).message).toContain("LabelContrast");
        yield* Effect.promise(() =>
          page.addStyleTag({
            content:
              "#demo button[aria-selected=true], #demo button[aria-pressed=true]{color:HighlightText!important;forced-color-adjust:auto!important}",
          }),
        );
        expect(yield* state).toContainEqual(
          expect.objectContaining({ reason: Audit.StateReason.cases.InvisibleLabel.make({}) }),
        );
      }),
    );
  }
}

for (const engine of [chromium, firefox, webkit]) {
  it.effect(`keeps long and disabled tabs visible at 320px in ${engine.name()}`, () =>
    Effect.gen(function* () {
      const instance = yield* Effect.acquireRelease(
        Effect.promise(() => engine.launch()),
        (current) => Effect.promise(() => current.close()),
      );

      const root = "#demo [role=tablist]";
      const narrow = open(Audit.variation("narrow"), "/examples/?page=tabs", "normal", instance);

      // Right-to-left has a page of its own, which stays so. The kit reads a new direction in
      // a task of its own: on one page turned back to left-to-right, an arrow key pressed next
      // still moved the other way in 3 of 300 runs, from the first tab to the last.
      const { page: mirrored } = yield* narrow;
      yield* Effect.promise(async () => {
        await mirrored.locator(root).getByRole("tab").first().waitFor();
        await mirrored.evaluate(() => document.fonts.ready);
        await mirrored.evaluate(() => {
          document.documentElement.dir = "rtl";
        });
        await mirrored.waitForFunction(
          () => {
            const tab = document.querySelector("#demo [role=tab][aria-selected=true]");
            const marker = document.querySelector("#demo [role=tablist] > span");

            return (
              tab &&
              marker &&
              Math.abs(tab.getBoundingClientRect().left - marker.getBoundingClientRect().left) <
                0.01
            );
          },
          undefined,
          { timeout: 2000 },
        );
      });

      const { page, host } = yield* narrow;
      const tabs = page.locator(root).getByRole("tab");
      yield* Effect.promise(async () => {
        await tabs.first().waitFor();
        await page.evaluate(() => document.fonts.ready);
        await tabs.evaluateAll((nodes) => {
          nodes.forEach((node, index) => {
            node.textContent =
              ["Einstellungen", "Auswertungen", "Protokolle", "Abrechnung"][index] ?? "";
          });
          window.dispatchEvent(new Event("resize"));
        });
        await tabs.first().focus();

        for (const label of ["Auswertungen", "Protokolle", "Abrechnung", "Einstellungen"]) {
          await page.keyboard.press("ArrowRight");
          await page.waitForFunction(
            (expected) => {
              const item = document.activeElement;
              const list = item?.closest("[role=tablist]");

              if (!item || !list || item.textContent !== expected) return false;
              const box = item.getBoundingClientRect();
              const parent = list.getBoundingClientRect();
              const start = list.scrollLeft > 0 ? 24 : 0;
              const end = list.scrollLeft + list.clientWidth < list.scrollWidth - 1 ? 24 : 0;

              return (
                box.left >= parent.left + start &&
                box.right <= parent.right - end &&
                getComputedStyle(item).opacity === "1"
              );
            },
            label,
            { timeout: 2500 },
          );
        }
      });
      yield* Audit.checkGroup({ ...segmentedTabs, root, count: 4, states: "rest" }).pipe(
        Effect.provide(host),
      );
      yield* Effect.promise(async () => {
        const list = page.locator(root);
        await tabs.first().focus();
        await list.evaluate((node) => node.scrollTo({ left: 0, behavior: "instant" }));
        await list.hover();
        await page.mouse.wheel(80, 0);
        await expect.poll(() => list.evaluate((node) => node.scrollLeft)).toBeGreaterThan(40);
        expect(await tabs.first().evaluate((tab) => tab === document.activeElement)).toBe(true);
      });
    }),
  );
}

it.effect("operates the segmented tabs by touch at 320px", () =>
  Effect.gen(function* () {
    const touch = Audit.variation("touch");

    const { page, host } = yield* open(
      { ...touch, context: { ...touch.context, viewport: { width: 320, height: 720 } } },
      "/examples/?page=tabs",
    );

    const root = "#demo [role=tablist]";
    yield* Effect.promise(() => page.locator(root).waitFor());

    const report = yield* Audit.auditGroup({
      ...segmentedTabs,
      root,
      pointer: "touch",
      count: 4,
      panelText: ["128 deployments", "41,200 visitors", "No errors", ""],
    }).pipe(Effect.provide(host));

    expect(
      report.observations.filter((event) => event.input === "tap" && event.status === "checked")
        .length,
    ).toBeGreaterThanOrEqual(3);
  }),
);

it.effect("operates each toggle by touch and reports each observed tap", () =>
  Effect.gen(function* () {
    const { page, host } = yield* open(Audit.variation("touch"), "/examples/?page=toggle-group");
    const root = "#demo [role=group]";
    yield* Effect.promise(() => page.locator(root).waitFor());

    const report = yield* Audit.auditGroup({
      ...toggleGroup,
      root,
      count: 3,
      pointer: "touch",
    }).pipe(Effect.provide(host));

    expect(
      report.observations
        .filter((event) => event.input === "tap" && event.status === "checked")
        .map((event) => event.target)
        .sort(),
    ).toEqual(report.members.flatMap((member) => [member, member]).sort());
  }),
);

it.effect("keeps ToggleGroup labels visible at intermediate widths and text sizes", () =>
  Effect.gen(function* () {
    const { page, host } = yield* open(Audit.variation("light"), "/examples/?page=toggle-group");
    yield* Effect.promise(() => page.locator("#demo [role=group]").waitFor());

    const root = "#demo [role=group]";

    yield* Audit.checkWidths(
      [
        320,
        375,
        479,
        480,
        481,
        767,
        768,
        769,
        1024,
        ...(yield* Audit.breakpoints().pipe(Effect.provide(host))),
      ],
      Audit.checkGroup({
        ...toggleGroup,
        root,
        states: "rest",
        paint: "bounds",
      }),
    ).pipe(Effect.provide(host));
    yield* Audit.checkContainerWidths(
      "#demo",
      [280, 320, 480],
      Audit.checkGroup({ ...toggleGroup, root, states: "rest", paint: "bounds" }),
    ).pipe(Effect.provide(host));
    yield* Audit.checkWidths(
      [320, 375, 768],
      Audit.checkContent({
        root,
        items: toggleGroup.items,
        cases: [
          { text: "" },
          { text: "123456789" },
          { text: "Rechtsbündig" },
          { text: "Left", textScale: 2 },
          { text: "Rechtsbündig", textScale: 2 },
        ],
      }),
    ).pipe(Effect.provide(host));
  }),
);

it.effect("checks ToggleGroup geometry with combined content and device settings", () =>
  Audit.checkScenarios({
    widths: [320, 375, 768],
    schemes: ["light", "dark"],
    directions: ["ltr", "rtl"],
    pointer: ["fine", "coarse"],
    content: ["default", "Rechtsbündig", ""],
    textScales: [1, 2],
    check: (scenario) =>
      Effect.gen(function* () {
        const variation = Audit.variation(scenario.scheme);

        const { page, host } = yield* open(
          {
            ...variation,
            context: {
              ...variation.context,
              hasTouch: scenario.pointer === "coarse",
              viewport: { width: scenario.width, height: 720 },
            },
          },
          "/examples/?page=toggle-group",
        );

        const root = "#demo [role=group]";
        yield* Effect.promise(async () => {
          await page.locator(root).waitFor();
          await page.locator(root).evaluate((node, { direction, content, textScale }) => {
            document.documentElement.dir = direction;

            for (const button of node.querySelectorAll("button")) {
              if (content !== "default") button.textContent = content;
              button.style.fontSize =
                parseFloat(getComputedStyle(button).fontSize) * textScale + "px";
            }
          }, scenario);
          await page.evaluate(() => document.fonts.ready);
        });
        const text = scenario.content;
        yield* Audit.verifyScenario(scenario, {
          root,
          items: toggleGroup.items,
          baseFontSize: 14,
          labels: text === "default" ? ["Left", "Centre", "Right"] : [text, text, text],
        }).pipe(Effect.provide(host));
        yield* Audit.checkGroup({
          ...toggleGroup,
          root,
          states: "rest",
          paint: "bounds",
          inset: scenario.pointer === "coarse" ? 0 : 4,
        }).pipe(Effect.provide(host));
        expect(
          yield* Effect.promise(() =>
            page
              .locator(root)
              .evaluate((node) =>
                [...node.querySelectorAll("button")].every(
                  (button) =>
                    parseFloat(getComputedStyle(button).paddingInlineStart) >= 4 &&
                    parseFloat(getComputedStyle(button).paddingBlockStart) >= 2 &&
                    button.scrollWidth <= button.clientWidth &&
                    button.scrollHeight <= button.clientHeight,
                ),
              ),
          ),
        ).toBe(true);
      }),
  }),
);

const controls =
  "button, input:not([type=hidden], [aria-hidden=true]), select, a[href], textarea, [role=slider], [role=tab], [role=menuitem]";

it.effect.each(entries)("checks the geometry of the $title example", ({ page: slug }) =>
  Effect.gen(function* () {
    const { page, host } = yield* open(Audit.variation("light"), "/examples/?page=" + slug);
    yield* Effect.promise(() => page.locator("section:visible figcaption code").waitFor());
    const passive = slug === "avatar" || slug === "separator" || slug === "scroll-area";
    const field = slug === "date-picker" || slug === "number-field";

    yield* Audit.checkGeometry({
      root: "#root",
      items: passive ? "section:not([hidden]) > *" : controls,
      allowOverlap: field
        ? {
            selector: "input",
            because: "The field reserves its input caps for the stepper or calendar button.",
          }
        : undefined,
    }).pipe(Effect.provide(host));
  }),
);
