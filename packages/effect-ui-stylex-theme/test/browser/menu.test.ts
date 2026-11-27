// Runs in Chromium: the themed Menu's look by state, as the browser computes it: the trigger and
// its chevron, the popup's transitions and the changes that skip them, the items and their marks,
// a filter with its clear button, a detached trigger and a context menu.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Actions, Commands, FileRow } from "../app/actions.ts";
import { colorOf, container, isClear, media, transitions } from "./page.ts";

const edit = page.getByRole("button", { name: "Edit" });

// An item by its value, which @effect/ui-kit writes on it. A role query does not always reach
// into an open modal menu, which hides the page around it from assistive technology.
const item = (value: string) =>
  document.querySelector<HTMLElement>(`[data-menu-item="${value}"]`) ?? document.body;

// The popup of the menu an item is in.
const popupOf = (value: string) => item(value).closest<HTMLElement>("[role=menu]");

// A popup at rest: the first frame's look is gone, and the fade and the scale have run.
const settled = (popup: () => Element | null | undefined) =>
  Effect.promise(() =>
    expect
      .poll(() => {
        const { opacity, scale } = getComputedStyle(popup() ?? document.body);

        return `${opacity} ${scale}`;
      })
      .toBe("1 none"),
  );

const mounted = (props: Readonly<{ disabled: boolean; detachedOpen: boolean }>) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Actions, props, root);

    return root;
  });

const plain = { disabled: false, detachedOpen: false };

// Opened with the pointer, so nothing is highlighted yet.
const opened = Effect.gen(function* () {
  const root = yield* mounted(plain);

  yield* Effect.promise(() => edit.click());
  yield* Effect.promise(() => expect.poll(() => item("copy").checkVisibility()).toBe(true));
  yield* settled(() => popupOf("copy"));

  return root;
});

const fade = (duration: string) =>
  media.reducedMotion ? [`opacity ${duration}`] : [`opacity ${duration}`, `scale ${duration}`];

const chevronOf = (button: Element) => button.querySelector("span:has(> svg)") ?? button;

it.live("draws the trigger as a button whose chevron turns while the menu is open for it", () =>
  Effect.gen(function* () {
    yield* mounted(plain);

    const trigger = edit.element();

    expect(getComputedStyle(trigger).borderTopWidth).toBe("1px");
    expect(isClear(getComputedStyle(trigger).backgroundColor)).toBe(false);
    expect(getComputedStyle(chevronOf(trigger)).rotate).toBe("none");

    yield* Effect.promise(() => edit.click());
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(chevronOf(trigger)).rotate).toBe("180deg"),
    );
  }),
);

for (const detachedOpen of [false, true]) {
  it.live(
    `gives a detached trigger the look of the menu's own, ${detachedOpen ? "open" : "closed"}`,
    () =>
      Effect.gen(function* () {
        yield* mounted({ ...plain, detachedOpen });

        const own = getComputedStyle(edit.element());
        const more = page.getByRole("button", { name: "More" }).element();
        const detached = getComputedStyle(more);

        expect(detached.borderTopWidth).toBe("1px");
        expect(detached.backgroundColor).toBe(own.backgroundColor);
        expect(detached.blockSize).toBe(own.blockSize);
        expect(getComputedStyle(chevronOf(more)).rotate).toBe(detachedOpen ? "180deg" : "none");
      }),
  );
}

it.live("dims the trigger of a disabled menu, which takes no pointer", () =>
  Effect.gen(function* () {
    yield* mounted({ ...plain, disabled: true });

    const computed = getComputedStyle(edit.element());

    expect(computed.opacity).toBe("0.5");
    expect(computed.pointerEvents).toBe("none");
  }),
);

it.live(
  "fades and scales the popup in under the trigger, 12rem wide at least, and out faster",
  () =>
    Effect.gen(function* () {
      const { drain } = yield* transitions;

      yield* opened;

      const popup = popupOf("copy");
      const box = popup?.getBoundingClientRect();
      const anchor = edit.element().getBoundingClientRect();

      expect(drain()(popup)).toEqual(fade("0.15s"));
      expect(box?.width).toBe(192);
      expect(box?.left).toBe(anchor.left);
      // The `sideOffset` the page asks for.
      expect((box?.top ?? 0) - anchor.bottom).toBe(4);

      // A press outside, beside and below the popup in every viewport, closes the menu with its
      // exit; Escape would skip it.
      yield* Effect.promise(() => userEvent.click(document.body, { position: { x: 300, y: 600 } }));
      yield* Effect.promise(() =>
        expect.poll(() => popup?.isConnected && popup.checkVisibility()).toBe(false),
      );
      expect(drain()(popup)).toEqual(fade("0.1s"));
    }),
);

it.live("shows the popup at once when the keyboard opens the menu", () =>
  Effect.gen(function* () {
    const { drain } = yield* transitions;

    yield* mounted(plain);
    edit.element().focus();
    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* Effect.promise(() => expect.poll(() => document.activeElement).toBe(item("copy")));
    yield* settled(() => popupOf("copy"));

    expect(drain()(popupOf("copy"))).toEqual([]);
  }),
);

it.live(
  "fills the highlighted item, rings it from the keyboard only, and dims a disabled one",
  () =>
    Effect.gen(function* () {
      yield* opened;

      const fillOf = (value: string) => getComputedStyle(item(value)).backgroundColor;

      expect(isClear(fillOf("copy"))).toBe(true);
      expect(getComputedStyle(item("paste")).opacity).toBe("0.5");
      expect(getComputedStyle(item("copy")).opacity).toBe("1");

      // The pointer highlights the item under it, which takes focus without a ring.
      yield* Effect.promise(() => page.elementLocator(item("copy")).hover());
      yield* Effect.promise(() => expect.poll(() => isClear(fillOf("copy"))).toBe(false));
      expect(getComputedStyle(item("copy")).outlineStyle).toBe("none");

      yield* Effect.promise(() => userEvent.keyboard("{End}"));
      yield* Effect.promise(() => expect.poll(() => document.activeElement).toBe(item("share")));
      expect(isClear(fillOf("share"))).toBe(false);
      expect(getComputedStyle(item("share")).outlineStyle).toBe("solid");
    }),
);

it.live("draws a link item as the items beside it, and a group's label muted above them", () =>
  Effect.gen(function* () {
    yield* opened;

    const link = getComputedStyle(item("help"));
    const action = getComputedStyle(item("copy"));
    const label = page.getByText("Clipboard").element();

    expect(link.textDecorationLine).toBe("none");
    expect(link.blockSize).toBe(action.blockSize);

    // Forced colors draw a link in the system's link color, and every other text in one color.
    if (!media.forcedColors) {
      expect(link.color).toBe(action.color);
      expect(getComputedStyle(label).color).toBe(colorOf("muted"));
    }

    expect(label.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      item("copy").getBoundingClientRect().top,
    );
  }),
);

it.live("runs a separator across the popup, edge to edge", () =>
  Effect.gen(function* () {
    yield* opened;

    const popup = popupOf("copy");
    const separator = popup?.querySelector("[role=separator]")?.getBoundingClientRect();

    expect(separator?.height).toBe(1);
    expect(separator?.width).toBe(popup?.clientWidth);
  }),
);

// One host a test: two of one component would share the ids @effect/ui-kit finds its elements by.
for (const dir of ["ltr", "rtl"] as const) {
  it.live(
    `ends a checked item in its mark: a tick for a checkbox, a dot for the chosen radio, in ${dir}`,
    () =>
      Effect.gen(function* () {
        const root = yield* container(dir);

        yield* BrowserHost.mountEffect(Actions, plain, root);
        yield* Effect.promise(() => edit.click());
        yield* Effect.promise(() => expect.poll(() => item("wrap").checkVisibility()).toBe(true));
        yield* settled(() => popupOf("copy"));

        const wrap = item("wrap");
        const around = wrap.getBoundingClientRect();
        const tick = wrap.querySelector("svg")?.getBoundingClientRect();

        const fromEnd =
          dir === "ltr" ? around.right - (tick?.right ?? 0) : (tick?.left ?? 0) - around.left;

        // The indicator of a radio item, which the page keeps drawn while the item is unchecked.
        const dotOf = (value: string) => item(value).querySelector("span") ?? root;

        expect(fromEnd).toBeGreaterThan(0);
        expect(fromEnd).toBeLessThan(16);
        expect(getComputedStyle(dotOf("left")).visibility).toBe("visible");
        expect(getComputedStyle(dotOf("left"), "::before").borderTopWidth).toBe("3px");
        expect(getComputedStyle(dotOf("right")).visibility).toBe("hidden");

        // Unchecked, the checkbox item draws no indicator, and the radio group moves its dot.
        yield* Effect.promise(() => page.elementLocator(item("wrap")).click());
        yield* Effect.promise(() =>
          expect.poll(() => item("wrap").querySelector("svg")).toBeNull(),
        );
        yield* Effect.promise(() => page.elementLocator(item("right")).click());
        yield* Effect.promise(() =>
          expect.poll(() => getComputedStyle(dotOf("right")).visibility).toBe("visible"),
        );
        expect(getComputedStyle(dotOf("left")).visibility).toBe("hidden");
      }),
  );
}

for (const dir of ["ltr", "rtl"] as const) {
  it.live(`opens a submenu past the end of its item, which ends in an arrow, in ${dir}`, () =>
    Effect.gen(function* () {
      const root = yield* container(dir);

      yield* BrowserHost.mountEffect(Actions, plain, root);
      yield* Effect.promise(() => edit.click());
      yield* Effect.promise(() => expect.poll(() => item("share").checkVisibility()).toBe(true));
      yield* settled(() => popupOf("share"));
      // Resting on the item opens its submenu.
      yield* Effect.promise(() => page.elementLocator(item("share")).hover());
      yield* Effect.promise(() => expect.poll(() => item("email").checkVisibility()).toBe(true));
      yield* settled(() => popupOf("email"));

      const share = item("share");
      const around = share.getBoundingClientRect();
      const arrow = share.querySelector("svg")?.getBoundingClientRect();
      const submenu = popupOf("email")?.getBoundingClientRect();

      const fromEnd =
        dir === "ltr" ? around.right - (arrow?.right ?? 0) : (arrow?.left ?? 0) - around.left;

      expect(fromEnd).toBeGreaterThan(0);
      expect(fromEnd).toBeLessThan(16);
      // The submenu stands past the item's end, where the arrow points.
      expect(
        dir === "ltr" ? (submenu?.right ?? 0) - around.right : around.left - (submenu?.left ?? 0),
      ).toBeGreaterThan(0);
      expect(submenu?.width).toBeGreaterThanOrEqual(192);
    }),
  );
}

const filtered = (props: Readonly<{ disabled: boolean; initialQuery: string }>) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Commands, { ...props, initialOpen: true }, root);

    const input = root.querySelector("input") ?? root;

    yield* Effect.promise(() => expect.poll(() => input.checkVisibility()).toBe(true));
    yield* settled(() => input.parentElement);

    return { root, input };
  });

it.live("lays the clear button of a filter over the input's end, which leaves it room", () =>
  Effect.gen(function* () {
    const { input, root } = yield* filtered({ disabled: false, initialQuery: "s" });
    const clear = root.querySelector("[role=menu]")?.parentElement?.querySelector("button") ?? root;
    const field = input.getBoundingClientRect();
    const button = clear.getBoundingClientRect();

    expect(field.right - button.right).toBe(0);
    expect(button.top).toBe(field.top);
    expect(Number.parseFloat(getComputedStyle(input).paddingInlineEnd)).toBe(button.width);
    expect(isClear(getComputedStyle(clear).backgroundColor)).toBe(true);
    expect(getComputedStyle(clear).opacity).toBe("1");
    // The items that match stand under the input, which keeps the field's edge.
    expect(getComputedStyle(input).borderTopWidth).toBe("1px");
    expect(item("save").getBoundingClientRect().top).toBeGreaterThan(field.bottom);
  }),
);

it.live("dims the clear button of a disabled menu, and shows the message for no match muted", () =>
  Effect.gen(function* () {
    const { root } = yield* filtered({ disabled: true, initialQuery: "zzz" });
    const clear = root.querySelector("[role=menu]")?.parentElement?.querySelector("button") ?? root;
    const empty = page.getByText("No command matches.").element();

    expect(getComputedStyle(clear).opacity).toBe("0.5");
    expect(getComputedStyle(clear).pointerEvents).toBe("none");
    expect(empty.getBoundingClientRect().height).toBeGreaterThan(0);

    // Forced colors draw every text in one color.
    if (!media.forcedColors) expect(getComputedStyle(empty).color).toBe(colorOf("muted"));
  }),
);

it.live(
  "opens a context menu at the pointer, 12rem wide, over an area that shows keyboard focus",
  () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(FileRow, {}, yield* container());

      const row = page.getByText("report.pdf");

      // The area is the page's first stop for the Tab key.
      yield* Effect.promise(() => userEvent.tab());
      yield* Effect.promise(() => expect.element(row).toHaveFocus());
      expect(getComputedStyle(row.element()).outlineStyle).toBe("solid");

      yield* Effect.promise(() => row.click({ button: "right" }));
      yield* Effect.promise(() => expect.poll(() => item("rename").checkVisibility()).toBe(true));
      yield* settled(() => popupOf("rename"));

      const popup = popupOf("rename")?.getBoundingClientRect();
      const area = row.element().getBoundingClientRect();

      expect(popup?.width).toBe(192);
      // At the pointer, which pressed the middle of the area, and not under the area's edge.
      expect(popup?.top).toBeLessThan(area.bottom);
      expect(popup?.left).toBeGreaterThan(area.left);
    }),
);
