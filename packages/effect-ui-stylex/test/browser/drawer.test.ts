// What DrawerStyle's docs say @effect/ui-kit's mounts write while a drawer is swiped, which only
// a browser shows: a Scene runs no mount. The keyboard inset on the viewport needs a software
// keyboard, which no test here has.
import { Drawer, DrawerProvider } from "@effect/ui-kit";
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { expect } from "vitest";

import { DrawerStyle } from "../../src/index.ts";

const s = stylex.create({
  // A sheet at the bottom edge, moved by the swipe as the popup's docs say.
  viewport: { display: "grid", alignItems: "end" },
  popup: {
    blockSize: 300,
    backgroundColor: "Canvas",
    translate: "0 var(--drawer-swipe-movement-y)",
    transitionProperty: "translate",
    transitionDuration: "150ms",
  },
});

const look = { viewport: s.viewport, popup: s.popup } satisfies DrawerStyle.Styles;

const Sheet = DrawerStyle.styled(Drawer, look);

const Shell = DrawerStyle.styledProvider(DrawerProvider, look);

const Page = Html.component({
  name: "Page",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Shell(h, {
      props: {},
      view: (provider) =>
        provider.indent(h.div.attr("data-testid", "indent")).children(
          Sheet(h, {
            props: { open: true },
            onEmit: {
              RequestedOpen: () => undefined,
              RequestedClose: () => undefined,
              Settled: () => undefined,
              Snapped: () => undefined,
            },
            view: (drawer) =>
              h.div(
                drawer
                  .portal(h.dialog)
                  ?.children(
                    drawer.backdrop(h.div.attr("data-testid", "backdrop")),
                    drawer
                      .viewport(h.div)
                      .children(
                        drawer
                          .popup(h.div.attr("data-testid", "popup"))
                          .children(
                            drawer.title(h.h2.attr("data-testid", "title")).children("Filters"),
                          ),
                      ),
                  ),
              ),
          }),
        ),
    }),
});

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

const part = (id: string) => document.querySelector<HTMLElement>(`[data-testid=${id}]`);

// A mouse held down, as the swipe's mount reads one: pressed on the title, moved over the page.
const pointer = (target: EventTarget | null, type: string, y: number) =>
  target?.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: 7,
      pointerType: "mouse",
      isPrimary: true,
      button: type === "pointermove" ? -1 : 0,
      buttons: type === "pointerup" ? 0 : 1,
      clientX: 20,
      clientY: y,
    }),
  );

// The custom properties of an element's inline style, by name.
const customOf = (element: HTMLElement | null) =>
  Object.fromEntries(
    [...(element?.style ?? [])].flatMap((name) =>
      name.startsWith("--") ? [[name, element?.style.getPropertyValue(name)]] : [],
    ),
  );

it.live("@effect/ui-kit's mounts write what DrawerStyle's docs say while a drawer is swiped", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Page, {}, yield* container);

    const popup = part("popup");

    yield* Effect.promise(() => expect.poll(() => popup?.matches(":popover-open *")).toBe(true));

    // At rest the popup's transition is the app's, and nothing says how tall the drawer is.
    expect(popup?.style.transition).toBe("");
    expect(customOf(part("indent"))).not.toHaveProperty("--drawer-height");
    expect(customOf(part("backdrop"))).not.toHaveProperty("--drawer-height");

    const top = part("title")?.getBoundingClientRect().top ?? 0;

    pointer(part("title"), "pointerdown", top + 5);
    pointer(document, "pointermove", top + 20);
    pointer(document, "pointermove", top + 35);

    yield* Effect.promise(() =>
      expect.poll(() => popup?.style.getPropertyValue("--drawer-swipe-movement-y")).toBe("30px"),
    );

    // The popup follows the pointer at once.
    expect(popup?.style.transition).toBe("none");

    // 30 of the sheet's 300 pixels swiped away.
    const swiped = { "--drawer-height": "300px", "--drawer-swipe-progress": "0.1" };

    expect(customOf(part("backdrop"))).toEqual(swiped);

    // The provider learns its indent's id from a mount of its own, and the drawer from the
    // provider on its next render, so the pointer keeps moving, by nothing, until the swipe
    // writes on the indent too.
    yield* Effect.promise(() =>
      expect
        .poll(() => {
          pointer(document, "pointermove", top + 35);

          return customOf(part("indent"));
        })
        .toEqual(swiped),
    );

    pointer(document, "pointerup", top + 35);

    // Let go short of a dismissal, the drawer settles back with the app's transition.
    yield* Effect.promise(() => expect.poll(() => popup?.style.transition).toBe(""));
  }),
);
