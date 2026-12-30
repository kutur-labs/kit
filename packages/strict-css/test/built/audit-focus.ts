// Runs in Node: `Audit.focusKept` and `Audit.checkFocusKept` on the Playwright host, in Chromium,
// Firefox and WebKit. The pages are plain HTML whose buttons are pressed by real keys.

import type { Page } from "playwright";

import { describe, expect, it } from "@effect/vitest";
import { Cause, Deferred, Effect, Exit, Fiber, Layer } from "effect";

import * as Audit from "../../src/Audit.ts";
import { type Engine, hosted, html, opening, own, rejected, serving } from "./audit-driver.ts";

const origin = serving(new Map([["/own", { body: own, csp: undefined }]]));

const tests = (engine: Engine) => {
  const opened = opening(engine);

  describe.concurrent("focus after an action", () => {
    interface Fixture {
      readonly css?: string;
      readonly around?: (button: string) => string;
      readonly markup?: string;
      readonly press?: string;
    }

    const draw = (
      page: Page,
      { css = "", around = (button) => button, markup = "", press = "" }: Fixture,
    ) =>
      Effect.promise(() =>
        page.setContent(
          html(`<style>body{margin:0} ${css}</style>
          <main id="main"><h2 id="title" tabindex="-1">Members</h2>
          ${around('<button id="remove">Remove Ada</button>')}${markup}</main>
          <script>{
            const { main, title, remove } = window;
            const { dataset } = document.body;
            const onFrames = (step, count = 0) => {
              requestAnimationFrame(() => {
                step(count);
                onFrames(step, count + 1);
              });
            };
            remove.onclick = () => { ${press}; dataset.done = ""; };
            remove.focus();
          }</script>`),
        ),
      );

    const pressed = (page: Page) =>
      Effect.promise(async () => {
        await page.keyboard.press("Enter");
        await page.locator("[data-done]").waitFor();
      });

    const finding = (_tag: Audit.GeometryFinding["_tag"], at: string, property: string) => ({
      _tag,
      at,
      property: `the focus is on ${property}`,
      expected: 1,
      actual: 0,
      state: "keyboard",
    });

    const button = 'button#remove "Remove Ada"';

    const lost = (standing: string, at = button) => [
      finding(
        "KeyboardNavigation",
        at,
        `nothing after the action. This element was last seen with it and ${standing}`,
      ),
    ];

    const undrawn = (at: string) => [
      finding("KeyboardNavigation", at, "this element, which is not drawn, after the action"),
    ];

    const unseen = (at: string) => [
      finding(
        "FocusObscured",
        at,
        "this element, no part of which shows in the window, after the action",
      ),
    ];

    const title = 'h2#title "Members"';
    const land = "title.focus({ preventScroll: true })";

    const field = (size: string) => ({
      markup: `<label><input id="check" type="checkbox" style="appearance:none;border:0;margin:0;position:absolute;top:5000px;${size}">Wrap</label>`,
      press: "window.check.focus({ preventScroll: true })",
    });

    it.effect.each<Fixture & { readonly name: string; readonly findings: ReturnType<typeof lost> }>(
      [
        { name: "a visible heading", press: land, findings: [] },
        {
          name: "a visually hidden 1x1 native field out of the window",
          ...field("width:1px;height:1px"),
          findings: [],
        },
        {
          name: "a native field at opacity 0 in the window",
          markup:
            '<label><input id="check" type="checkbox" style="opacity:0;width:20px;height:20px">Wrap</label>',
          press: "window.check.focus({ preventScroll: true })",
          findings: [],
        },
        {
          name: "an endlessly turning button",
          css: "@keyframes turn{to{transform:rotate(1turn)}} .spin{animation:turn 400ms linear infinite}",
          press: "remove.classList.add('spin')",
          findings: [],
        },
        {
          name: "a removed button",
          press: "remove.remove()",
          findings: lost("is no longer on the page"),
        },
        {
          name: "a disabled button",
          press: "remove.disabled = true",
          findings: lost("is disabled"),
        },
        { name: "a hidden button", press: "remove.hidden = true", findings: lost("is not drawn") },
        { name: "an inert page", press: "main.inert = true", findings: lost("is inert") },
        {
          name: "a blurred button in a modal dialog inside an inert container",
          markup: '<div inert><dialog id="dialog"><button id="save">Save</button></dialog></div>',
          press: "window.dialog.showModal(); window.save.focus(); window.save.blur()",
          findings: lost("is still on the page", 'button#save "Save"'),
        },
        {
          name: "a button beside a modal dialog that takes no focus",
          markup: '<dialog id="dialog" inert>Wait</dialog>',
          press: "window.dialog.showModal(); remove.blur()",
          findings: lost("is inert"),
        },
        {
          name: "a landing at opacity 0",
          css: "#title{opacity:0}",
          press: land,
          findings: undrawn(title),
        },
        {
          name: "a landing of no size",
          markup: '<div id="flat" tabindex="-1" aria-label="Flat"></div>',
          press: "window.flat.focus({ preventScroll: true })",
          findings: undrawn('div#flat "Flat"'),
        },
        {
          name: "a landing below the window",
          css: "#title{position:absolute;top:3000px}",
          press: land,
          findings: unseen(title),
        },
        {
          name: "a landing that a scroller clips",
          css: "#list{height:50px;overflow:auto} #list p{height:300px}",
          markup: '<div id="list"><p></p><button id="next">Next</button></div>',
          press: "window.next.focus({ preventScroll: true })",
          findings: unseen('button#next "Next"'),
        },
        {
          name: "a landing that a fixed scroller clips",
          css: "#list{position:fixed;top:100px;height:50px;overflow:auto} #list p{height:300px}",
          markup: '<div id="list"><p></p><button id="next">Next</button></div>',
          press: "window.next.focus({ preventScroll: true })",
          findings: unseen('button#next "Next"'),
        },
        {
          name: "a field of 2x2px out of the window",
          ...field("width:2px;height:2px"),
          findings: unseen("input#check"),
        },
        {
          name: "a 1x1 heading below the window whose slotted child is larger",
          markup:
            '<div id="host"><span style="display:block;width:60px;height:20px">Details</span></div>',
          press: `
          const root = window.host.attachShadow({ mode: "open" });
          root.innerHTML = '<h2 id="slotted" tabindex="-1" aria-label="Details" style="position:absolute;top:3000px;width:1px;height:1px;overflow:visible;margin:0"><slot></slot></h2>';
          root.firstChild.focus({ preventScroll: true })`,
          findings: unseen('h2#slotted "Details"'),
        },
        {
          name: "a 1x1 heading whose fallback slot draws",
          markup: '<div id="host"></div>',
          press: `
          const root = window.host.attachShadow({ mode: "open" });
          root.innerHTML = '<h2 id="slotted" tabindex="-1" aria-label="Details" style="position:absolute;top:3000px;width:1px;height:1px;overflow:visible;margin:0"><slot name="outer"><slot name="inner" style="display:block;width:60px;height:20px">Details</slot></slot></h2>';
          root.firstChild.focus({ preventScroll: true })`,
          findings: unseen('h2#slotted "Details"'),
        },
        {
          // Exercises `restOf` stability: the field moves across 12 frames before resting out of view.
          name: "a field at opacity 0 that moves out of the window in twelve frames",
          css: "#label{position:absolute;top:0} #check{opacity:0}",
          markup: '<label id="label"><input id="check" type="checkbox">Wrap</label>',
          press: `
          const { label, check } = window;
          const at = (count) => { label.style.left = 1000 - 100 * Math.min(count, 12) + "px"; };
          at(0);
          check.focus();
          onFrames(at)`,
          findings: unseen("input#check"),
        },
      ],
    )("$name", ({ findings, ...fixture }) =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* draw(page, fixture);
        expect(yield* Audit.focusKept(pressed(page)).pipe(Effect.provide(hosted(page)))).toEqual(
          findings,
        );
      }),
    );

    // The field is off the page before a `focusin` could reach the window.
    // The button keeps the focus for the Tab: without one WebKit starts at the top of the document.
    it.effect("reports a field that Tab enters and that removes itself on its focus", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* draw(page, {
          markup: '<input id="gone" aria-label="Gone" onfocus="this.remove()">',
        });

        const entered = Effect.promise(async () => {
          await page.keyboard.press("Tab");
          await page.locator("#gone").waitFor({ state: "detached" });
        });

        expect(yield* Audit.focusKept(entered).pipe(Effect.provide(hosted(page)))).toEqual(
          lost("is no longer on the page", 'input#gone "Gone"'),
        );
      }),
    );

    // A move inside a shadow root fires no `focus` outside, so the key press tells of it.
    it.effect("reports a button in a shadow root that its own press removes", () =>
      Effect.gen(function* () {
        const page = yield* opened();

        yield* draw(page, {
          markup: '<div id="host"></div>',
          press: `
          const root = window.host.attachShadow({ mode: "open" });
          root.innerHTML = '<button id="one">One</button><button id="two">Two</button>';
          const [one, two] = root.children;
          two.onclick = () => two.remove();
          one.focus();
          two.focus()`,
        });

        const removed = Effect.promise(async () => {
          await page.keyboard.press("Enter");
          await page.locator("#two").waitFor({ state: "detached" });
        });

        expect(
          yield* Audit.focusKept(pressed(page).pipe(Effect.andThen(removed))).pipe(
            Effect.provide(hosted(page)),
          ),
        ).toEqual(lost("is no longer on the page", 'button#two "Two"'));
      }),
    );

    it.effect("takes the focus in a frame as on the frame", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* draw(page, {
          markup: `<iframe srcdoc="<button onclick='this.remove()'>Remove</button>"></iframe>`,
        });
        const inner = page.frameLocator("iframe").locator("button");
        yield* Effect.promise(() => inner.focus());

        const removed = Effect.promise(async () => {
          await inner.press("Enter");
          await inner.waitFor({ state: "detached" });
        });

        yield* Audit.checkFocusKept(removed).pipe(Effect.provide(hosted(page)));
      }),
    );

    it.effect("says in GeometryFailed where the focus is", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        const check = Audit.checkFocusKept(pressed(page)).pipe(Effect.provide(hosted(page)));

        yield* draw(page, { press: "remove.remove()" });
        const gone = yield* rejected(check, "a removed button");
        expect(gone).toBeInstanceOf(Audit.GeometryFailed);
        expect(gone.message).toBe(
          'KeyboardNavigation (keyboard) button#remove "Remove Ada": the focus is on nothing after the action. This element was last seen with it and is no longer on the page',
        );

        yield* draw(page, { css: "#title{position:absolute;top:3000px}", press: land });
        const below = yield* rejected(check, "a landing below the window");
        expect(below.message).toBe(
          'FocusObscured (keyboard) h2#title "Members": the focus is on this element, no part of which shows in the window, after the action',
        );
      }),
    );

    const refusal = Effect.fn(function* (page: Page, during: Effect.Effect<unknown>) {
      const refused = yield* rejected(
        Audit.checkFocusKept(during).pipe(Effect.provide(hosted(page))),
        "what makes the check impossible",
      );

      expect(refused).toBeInstanceOf(Audit.AuditError);

      return refused.message;
    });

    it.effect("refuses an action during which nothing had the focus", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* draw(page, {});
        yield* Effect.promise(() => page.locator("#remove").blur());
        expect(yield* refusal(page, Effect.void)).toBe(
          "Cannot check the focus. The check saw no focused element during the action. Clicking a button can leave nothing focused in WebKit. Press a key on a focused element.",
        );
      }),
    );

    it.effect("refuses a page that does not come to rest", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* draw(page, { press: "title.animate([{ opacity: 0.5 }, { opacity: 1 }], 60_000)" });
        expect(yield* refusal(page, pressed(page))).toBe(
          'Cannot check the focus. The page did not come to rest within 5 seconds after the action: h2#title "Members" is still animating',
        );
      }),
    );

    it.effect("refuses an action that has loaded another document", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* draw(page, {});
        const load = Effect.promise(() => page.goto(`${origin()}/own`));
        expect(yield* refusal(page, load)).toBe(
          "Cannot check the focus. The document changed during the focus check",
        );
      }),
    );

    it.effect("needs no driver and no page of its host, as the action presses the keys", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* draw(page, { press: "remove.remove()" });

        const undriven = Layer.effect(
          Audit.Host,
          Effect.map(Audit.Host, ({ run }) => Audit.Host.of({ name: "vitest", run })),
        ).pipe(Layer.provide(Audit.layerPlaywright(page)));

        expect(yield* Audit.focusKept(pressed(page)).pipe(Effect.provide(undriven))).toEqual(
          lost("is no longer on the page"),
        );
      }),
    );

    it.effect("fails as the action does", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* draw(page, {});

        const failure = yield* Audit.checkFocusKept(Effect.fail("stopped")).pipe(
          Effect.provide(hosted(page)),
          Effect.flip,
        );

        expect(failure).toBe("stopped");
      }),
    );

    it.effect("is interrupted with its action and can run again", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* draw(page, { press: "remove.remove()" });
        yield* Effect.gen(function* () {
          const started = yield* Deferred.make<void>();

          const fiber = yield* Audit.checkFocusKept(
            Deferred.succeed(started, undefined).pipe(Effect.andThen(Effect.never)),
          ).pipe(Effect.forkChild({ startImmediately: true }));

          yield* Deferred.await(started);
          yield* Fiber.interrupt(fiber);
          const exit = yield* Fiber.await(fiber);
          expect(Exit.isFailure(exit) && Cause.hasInterruptsOnly(exit.cause)).toBe(true);
          expect(yield* Audit.focusKept(pressed(page))).toEqual(lost("is no longer on the page"));
        }).pipe(Effect.provide(hosted(page)));
      }),
    );
  });
};

export const focuses = (engine: Engine) => {
  describe(engine, () => {
    tests(engine);
  });
};
