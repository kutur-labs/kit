# @kutur-kit/effect-ui-stylex

[StyleX](https://stylexjs.com) for [Effect UI](https://github.com/Effect-TS/effect/tree/main/packages/effect/src/ui) apps: the layer under `@kutur-kit/effect-ui`, and under drawn elements of your own. It has no look. It holds what every such app needs whatever it draws:

| Module       | Holds                                                                                                      |
| ------------ | ---------------------------------------------------------------------------------------------------------- |
| `/vite`      | `effectUiStylex()`, the Vite preset: StyleX in dev, build, server rendering and Vitest                     |
| `/reset.css` | The two rules StyleX cannot express, which keep a hidden element and a closed popover hidden               |
| `/style`     | The types of a drawn element's `style` option                                                              |
| `/compiled`  | The guard a library imports first, which names the fix when no plugin compiled its styles                  |
| `/testing`   | `audit`, `recordMotion`, `inlineOverrides` and `variations`: checks that need a browser's layout and focus |

Most apps install it beside `@kutur-kit/effect-ui`, whose README has the whole setup. On its own:

```sh
pnpm add @kutur-kit/effect-ui-stylex@alpha '@stylexjs/stylex@~0.19.1' 'effect@^4.2.0'
pnpm add -D '@stylexjs/unplugin@~0.19.1' 'unplugin@^2.3.11' vite
```

The ranges are the peer ranges: pnpm otherwise installs the latest release, which strict peers reject once it falls outside them. `unplugin` is a peer of `@stylexjs/unplugin`; installs with strict peers fail without it.

## Setup

Put `effectUiStylex()` in `vite.config.ts` and in `vitest.config.ts`, in place of any other StyleX plugin. It takes StyleX's plugin options except `styleResolution`:

<!-- demo: packages/effect-ui-stylex/test/guide/vite.config.ts -->

```ts
// The preset in `vite.config.ts`, and the same in `vitest.config.ts`, in place of any other StyleX
// plugin.

import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [effectUiStylex()] });
```

- It compiles the app, this package and `@kutur-kit/effect-ui`. Name another library that ships StyleX in `externalPackages`.
- It keeps `light-dark()` and `:dir()` as written, which Lightningcss would rewrite into forms that follow neither `color-scheme` nor `dir`.
- In dev, a document that passes through Vite's `transformIndexHtml` links the stylesheets its scripts import, so a server-rendered page paints styled before its scripts run.
- Under Vitest it turns on `runtimeInjection`, so browser tests measure the styles.
- A build whose client entry reaches no CSS file fails with a message that says so: StyleX appends its rules to that file.

Import the reset from the CSS file your client entry imports:

```css
@import "@kutur-kit/effect-ui-stylex/reset.css";
```

A class that sets `display` beats the user agent's rule for `hidden` and for a closed popover, so either would show. The reset's two rules are important, so no class does.

## Draw an element

A drawn element is created with Effect UI's builder and gets its class from one `stylex.attrs` call, in the function that creates it. State is a value the view already has, passed as `state && style` after the resting style, so the order of the arguments is the only precedence rule. A function that draws an element for others takes a `style` option and applies it last:

<!-- demo: packages/effect-ui-stylex/test/app/dialog.ts -->

```ts
// An app's own elements over effect/ui/kit's Dialog, with no component library: each is drawn
// with Effect UI's builder and one `stylex.attrs` call, and its state is a value the view gets.

import type { Styled } from "@kutur-kit/effect-ui-stylex/style";
import type * as Component from "effect/ui/Component";

import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { Dialog } from "effect/ui/kit/Dialog";

type DialogParts = Component.Headless.Parts<typeof Dialog>;

export const styles = stylex.create({
  page: { padding: 16 },
  button: {
    minBlockSize: 44,
    paddingInline: 16,
    borderWidth: 2,
    borderStyle: "solid",
    borderColor: "currentColor",
    backgroundColor: "transparent",
    color: "inherit",
    font: "inherit",
  },
  pressed: { backgroundColor: "Highlight", color: "HighlightText" },
  // effect/ui/kit resets the portal to a box with no height along the viewport's top, so the layers
  // inside it position themselves.
  backdrop: {
    position: "fixed",
    inset: 0,
    backgroundColor: "rgb(0 0 0 / 0.5)",
    transitionProperty: "opacity",
    transitionDuration: "150ms",
  },
  viewport: { position: "fixed", inset: 0, display: "grid", placeItems: "center", padding: 16 },
  popup: {
    boxSizing: "border-box",
    inlineSize: "100%",
    maxInlineSize: 288,
    padding: 24,
    borderWidth: 2,
    borderStyle: "solid",
    borderColor: "CanvasText",
    backgroundColor: "Canvas",
    color: "CanvasText",
    transitionProperty: "opacity, scale",
    transitionDuration: "150ms",
  },
  // The first frame and the exit, and the first frame alone.
  away: { opacity: 0 },
  small: { scale: "0.95" },
  title: { margin: 0, fontSize: 20 },
  roomy: { paddingBlock: 32 },
});

/**
 * The panel. `style` is the caller's, applied after the look in the same call, so it wins
 * property by property; its type rejects what StyleX would not apply.
 */
const Popup = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "popup" | "transitionStatus">,
  options: Styled = {},
) =>
  dialog.popup(
    h.div.attrs(
      stylex.attrs(
        styles.popup,
        dialog.transitionStatus !== null && styles.away,
        dialog.transitionStatus === "starting" && styles.small,
        options.style,
      ),
    ),
  );

const ProjectMessage = UiSchema.TaggedEnum({ RequestedOpen: {}, RequestedClose: {} });

export const Project = Html.component({
  name: "Project",
  model: Schema.Struct({ confirming: Schema.Boolean }),
  message: ProjectMessage,
}).make({
  init: () => ({ confirming: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ confirming: true }),
    RequestedClose: ($) => $.evolve({ confirming: false }),
  },
  view: (h, model) =>
    Dialog(h, {
      props: { open: model.confirming },
      onEmit: {
        RequestedOpen: () => ProjectMessage.RequestedOpen(),
        RequestedClose: () => ProjectMessage.RequestedClose(),
        Settled: () => undefined,
      },
      view: (dialog) =>
        h.main
          .attrs(stylex.attrs(styles.page))
          .children(
            dialog
              .trigger(h.button.attrs(stylex.attrs(styles.button, dialog.open && styles.pressed)))
              .children("Delete project"),
            dialog
              .portal(h.div)
              ?.children(
                dialog.backdrop(
                  h.div.attrs(
                    stylex.attrs(styles.backdrop, dialog.transitionStatus !== null && styles.away),
                  ),
                ),
                dialog
                  .viewport(h.div.attrs(stylex.attrs(styles.viewport)))
                  .children(
                    Popup(h, dialog, { style: styles.roomy }).children(
                      dialog
                        .title(h.h2.attrs(stylex.attrs(styles.title)))
                        .children("Delete the project?"),
                      dialog.description(h.p).children("This cannot be undone."),
                      dialog.close(h.button.attrs(stylex.attrs(styles.button))).children("Cancel"),
                    ),
                  ),
              ),
          ),
    }),
});
```

`Styled` types the option: `stylex.create` entries, dynamic styles, themes, falsy conditions and lists of them.

| Type              | For                                                                                                       |
| ----------------- | --------------------------------------------------------------------------------------------------------- |
| `Styled<W>`       | The options of a drawn function: `{ style?: Style<W> }`                                                   |
| `Style<W>`        | The styles themselves, without the properties `W` names                                                   |
| `Not<"a" \| "b">` | Names properties an element cannot take, as `Styled<Not<"overflow">>` for one whose look sets `overflowY` |
| `Hideable`        | An element effect/ui/kit hides with a rule any `display` beats: a popover while it is closed              |
| `Placed`          | An element effect/ui/kit places inline: no `position`, inset or margin                                    |

Every `Style` excludes StyleX's shorthands of shorthands, such as `padding`, `margin`, `inset`, `border` and `background`: StyleX applies every other property over them whatever the order, so one passed as an override could lose without a word. Write the level below, `paddingInline` or `borderColor`. Where a look sets one side or one physical axis, exclude the level above from that function's `style`, since the look's `paddingInlineEnd` would beat a caller's `paddingInline` the same way.

A library that ships `stylex.create` calls imports `@kutur-kit/effect-ui-stylex/compiled` first in the module every style of its own reaches. Uncompiled, it throws a message that names `effectUiStylex()`, where StyleX's own error does not say that a package in `node_modules` was missed.

## Check a page in a browser

happy-dom computes no styles or layout, so these checks run in Chromium. `audit` checks the page as it is, and `recordMotion` logs what moves for it. axe-core checks the rest: text contrast, names, roles and ARIA.

| Rule         | Checks                                                                                                                                                                            | Cannot see                                                                                                                                                        |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `edge`       | A control's most contrasting border, resting outline, ring of its shadow, fill or shown mark, and an icon button's mark, reach 3:1 (WCAG 1.4.11); a `hairline` field shows a fill | Image and gradient backdrops, reported as `unmeasured`; positioned siblings behind                                                                                |
| `focus`      | Keyboard focus shows, uncovered, as an outline or box-shadow ring of 3:1, at `kit` a 2px outline (2.4.7, 1.4.11, 2.4.11)                                                          | The same backdrops                                                                                                                                                |
| `target`     | 24px targets, or at `AA` smaller ones whose 24px circles meet no other target; at `kit` 44px under a coarse pointer (2.5.8, 2.5.5); links in a line of text are exempt            | A control clipped to a pixel that takes no focus, which is there for screen readers alone                                                                         |
| `reflow`     | No sideways scrolling, and no fixed box or its content past the viewport's edge (1.4.10)                                                                                          | Content that an `overflow: hidden` ancestor cuts at the edge; text past the edge in a fixed box that holds it directly, such as a `nowrap` banner                 |
| `clipped`    | No cut-off text, with or without 1.4.12's spacing                                                                                                                                 |                                                                                                                                                                   |
| `motion`     | No CSS transition or animation longer than a frame moves anything under reduced motion (2.3.3)                                                                                    | `element.animate()` and smooth scrolling                                                                                                                          |
| `state`      | States stay visible under forced colors (1.4.1)                                                                                                                                   | A label that vanishes under forced colors once the browser replaces its fill, such as a label on an accent fill in an element without `forcedColorAdjust: "none"` |
| `unmeasured` | An edge, mark or focus ring over an image or gradient backdrop, which `audit` cannot measure: check its 3:1 by eye                                                                |                                                                                                                                                                   |

No rule checks an input that is clipped to a pixel, out of the tab order and hidden from screen readers: it holds a form's value and nothing else, as the one effect/ui/kit adds to a NumberField or an OTPField.

`inlineOverrides` returns the class declarations that can never apply because the element's `style` attribute declares the same property: effect/ui/kit places and sizes some parts inline, and an inline declaration beats every class. Call it with every state of the page drawn. `sometimes` names the properties an element's attribute declares in some states only.

`variations` holds one browser context per axis: light, dark, reduced motion, forced colors in each scheme, 320px wide and touch, a 320px phone whose coarse pointer raises the `target` rule to 44px. With `@vitest/browser-playwright`, make each a browser instance:

<!-- demo: packages/effect-ui-stylex/test/guide/vitest.browser.config.ts -->

```ts
// Vitest's browser mode with `@vitest/browser-playwright`: each variation is a browser instance,
// so every test runs once in each.

import { variations } from "@kutur-kit/effect-ui-stylex/testing";
import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [effectUiStylex()],
  test: {
    include: ["test/browser/**/*.test.ts"],
    browser: {
      enabled: true,
      headless: true,
      instances: variations.map(({ name, viewport, ...contextOptions }) => ({
        browser: "chromium",
        name,
        viewport,
        provider: playwright({ contextOptions }),
      })),
    },
  },
});
```

Call `recordMotion` before the app renders. Under Vitest, `effectUiStylex()` makes the compiled modules insert their CSS, so `audit` measures the app's look. The dialog above passes at WCAG 2.2 AA; `root` keeps `audit` to the dialog, because a modal dialog covers the page behind it:

<!-- demo: packages/effect-ui-stylex/test/app/dialog-audit.ts -->

```ts
import { it } from "@effect/vitest";
import { audit, inlineOverrides, recordMotion } from "@kutur-kit/effect-ui-stylex/testing";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page } from "vitest/browser";

import "@kutur-kit/effect-ui-stylex/reset.css";

import { Project, styles } from "./dialog.ts";

recordMotion();

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

// Every class the popup had while it was in the page, in order and without repeats.
const popupClasses = Effect.acquireRelease(
  Effect.sync(() => {
    const seen: Array<string> = [];

    const observer = new MutationObserver(() => {
      const popup = document.querySelector("[data-dialog-portal] h2")?.parentElement;

      if (popup != null && seen.at(-1) !== popup.className) seen.push(popup.className);
    });

    observer.observe(document.body, { subtree: true, childList: true, attributeFilter: ["class"] });

    return { seen, observer };
  }),
  ({ observer }) => Effect.sync(() => observer.disconnect()),
);

it.live("the delete dialog", () =>
  Effect.gen(function* () {
    const { seen } = yield* popupClasses;
    yield* BrowserHost.mountEffect(Project, {}, yield* container);

    // The portal itself is an empty box: effect/ui/kit draws the popup over it.
    const title = page.getByRole("heading", { name: "Delete the project?" });
    // Found before the dialog opens, which hides the page behind it from role queries.
    const trigger = page.getByRole("button", { name: "Delete project" }).element();

    yield* Effect.promise(() => page.elementLocator(trigger).click());
    yield* Effect.promise(() => expect.element(title).toBeVisible());

    // The look the app ships has loaded, so audit measures it rather than bare markup, and it
    // waits for the dialog's transition to end.
    expect(
      yield* Effect.promise(() => audit({ root: "[data-dialog-portal]", level: "AA" })),
    ).toEqual([]);
    // No class sets a property that effect/ui/kit declares inline on the same element.
    expect(inlineOverrides()).toEqual([]);
    expect(trigger.getAttribute("class")).toBe(stylex.attrs(styles.button, styles.pressed).class);

    yield* Effect.promise(() => page.getByRole("button", { name: "Cancel" }).click());
    yield* Effect.promise(() => expect.element(title).not.toBeInTheDocument());

    // The popup entered from its first frame, rested, and left through its exit.
    expect(seen).toEqual([
      stylex.attrs(styles.popup, styles.away, styles.small, styles.roomy).class,
      stylex.attrs(styles.popup, styles.roomy).class,
      stylex.attrs(styles.popup, styles.away, styles.roomy).class,
    ]);
    expect(trigger.getAttribute("class")).toBe(stylex.attrs(styles.button).class);
  }),
);
```

In Playwright, add `recordMotion` as an init script, which runs again on every navigation, and evaluate `audit` in the page. `page.setContent` drops an init script: call `page.evaluate(recordMotion)` after it. In Playwright Test, each variation is a project: `projects: variations.map(({ name, ...use }) => ({ name, use }))`.

<!-- demo: packages/effect-ui-stylex/test/guide/playwright.ts -->

```ts
// The checks from Playwright, which runs them in the page with `page.evaluate`.

import type { Page } from "playwright";

import { audit, recordMotion, type Finding } from "@kutur-kit/effect-ui-stylex/testing";

/** Call it before the page's first navigation: an init script runs again on every one. */
export const watchMotion = (page: Page) => page.addInitScript(recordMotion);

/** What `audit` finds on the page as it is, outside a frame the app does not draw. */
export const findings = (page: Page): Promise<ReadonlyArray<Finding>> =>
  page.evaluate(audit, { exclude: "#payment-frame" });
```

`audit` waits for animations and effect/ui/kit's transitions to end, so call it before axe. A closed panel that is hidden until found counts as at rest. It hides the focus events it causes from the app and restores focus and scroll. Options:

- `root`: what to check, plus the panels it names in `aria-controls` or `aria-owns`. Default `body`.
- `exclude`: subtrees to skip. They still cover what lies under them.
- `level`: `"kit"` (default) adds 2px outlines, `motion`, a focus change other than an outline or box-shadow ring, which `audit` cannot measure, and 24px targets without 2.5.8's spacing exception, 44px under a finger (2.5.5); `"AA"` checks WCAG 2.2 AA.
- `hairline`: a selector of text fields that rest at a faint edge on a fill of their own and turn the edge to 3:1 on hover, with a focus outline on focus, as many design systems draw text fields; it may also name read-only wells, which take no input and so no hover edge, marked by their fill alone, and a box that frames an input drawn without a box of its own, such as a field with chips beside its input, which every rule then measures in the input's place. Below 3:1, `edge` then asks them only for a fill of at least 1.05:1 against what is behind it, since the fill is what marks them at rest. Under forced colors the fill turns to the background, so there they need a 3:1 edge again. `audit` cannot hover, so check the hover edge's color where you set it. Pass it only for such fields: it is a design exception, not a fix.

A finding holds its `rule`, the element it is `at` and a `message` saying what to change; filter by `rule` to drop one. Filtering by `edge` or `focus` keeps the `unmeasured` findings, which name what `audit` could not check: check those by eye before you drop them.

Each check returns its findings as data, and an empty array when it finds none.

## Requirements

- Effect 4.2.0 or a later 4.x release: Effect UI ships in it as `effect/ui`, `effect/ui/html` and `effect/ui/kit`.
- StyleX 0.19.1 or a later 0.19 release, and Vite 8.3.6 or later below 9.
- `effectUiStylex()` in every Vite and Vitest config that loads a package drawn with StyleX.
- StyleX's default `styleResolution`. The `style` types follow its precedence, so `effectUiStylex()` does not take the option.

## Limitations

- The `style` types reject a forbidden property with StyleX's own error, `not assignable to type 'never'`. The alias in its first line, such as `Style<Placed>`, names the group.
- A style replaces a property with all its conditions: a plain `backgroundColor` in `style` removes the look's hover with it.
- Nothing ties `Placed` and `Hideable` to an element: the function that draws one chooses them, and `inlineOverrides` finds a look that sets what effect/ui/kit writes inline.
- Vitest started with a mode other than `test` loads StyleX's Vite plugin, whose dev server keeps Vitest from exiting.
- `light-dark()` colors stay as written for browsers without it, which then show no color for them. A `:dir()` condition stays as written too, so that it follows `dir` and not the language: a browser without the selector never applies it.
