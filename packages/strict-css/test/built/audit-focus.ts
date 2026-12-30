// Runs in Node: `Audit.focusKept` and `Audit.checkFocusKept` on the Playwright host, in Chromium,
// Firefox and WebKit. The pages are plain HTML whose buttons are pressed by real keys.

import type { Page } from "playwright";

import { describe, expect, it } from "@effect/vitest";
import { Cause, Deferred, Effect, Exit, Fiber, Layer } from "effect";

import * as Audit from "../../src/Audit.ts";
import { type Engine, hosted, html, opening, own, rejected, serving } from "./audit-driver.ts";
import { arriving, type Cell, decides, frames, leaving, observers, sweep } from "./audit-frames.ts";

const origin = serving(new Map([["/own", { body: own, csp: undefined }]]));

const tests = (engine: Engine) => {
  const opened = opening(engine);

  describe.concurrent("focus after an action", () => {
    interface Fixture {
      readonly css?: string;
      /** The page around the button. */
      readonly around?: (button: string) => string;
      readonly markup?: string;
      /** What a press of the button does. */
      readonly press?: string;
    }

    // A button with the focus above a heading that takes it by script. A press marks the page once
    // it is done.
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
            // Runs a step at the end of an animation, which keeps the page from its rest until then.
            const afterFade = (duration, step) => {
              title.animate([{ opacity: 0.5 }, { opacity: 1 }], duration).onfinish = step;
            };
            ${frames}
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

    // The heading in a box that clips it.
    const wrapped = {
      css: "#wrap{overflow:clip} #title{height:40px;margin:0}",
      script: `
          const wrap = document.createElement("div");
          wrap.id = "wrap";
          title.before(wrap);
          wrap.append(title);`,
    };

    // A native field of this size behind a mark, far from the window.
    const field = (size: string) => ({
      markup: `<label><input id="check" type="checkbox" style="appearance:none;border:0;margin:0;position:absolute;top:5000px;${size}">Wrap</label>`,
      press: "window.check.focus({ preventScroll: true })",
    });

    // The focus on a button of a modal dialog inside an inert element, and then a step.
    const dialog = (step: string) => ({
      markup: '<div inert><dialog id="dialog"><button id="save">Save</button></dialog></div>',
      press: `window.dialog.showModal(); window.save.focus(); ${step}`,
    });

    it.effect.each<Fixture & { readonly name: string; readonly findings: ReturnType<typeof lost> }>(
      [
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
        {
          // Re-enabled in frame 2 so the first frame's focus fixup has run while the button is
          // disabled.
          name: "a button disabled for a while",
          press: "remove.disabled = true; onFrame(2, () => { remove.disabled = false; })",
          findings: lost("is still on the page"),
        },
        {
          name: "a disabled fieldset",
          around: (inner) => `<fieldset id="fields">${inner}</fieldset>`,
          press: "window.fields.disabled = true",
          findings: lost("is disabled"),
        },
        { name: "a hidden button", press: "remove.hidden = true", findings: lost("is not drawn") },
        { name: "an inert page", press: "main.inert = true", findings: lost("is inert") },
        {
          name: "a blurred button in a modal dialog, which an inert element around it leaves alone",
          ...dialog("window.save.blur()"),
          findings: lost("is still on the page", 'button#save "Save"'),
        },
        {
          name: "a button in a modal dialog that is inert itself",
          ...dialog("window.dialog.inert = true"),
          findings: lost("is inert", 'button#save "Save"'),
        },
        {
          name: "a button beside a modal dialog that takes no focus",
          markup: '<dialog id="dialog" inert>Wait</dialog>',
          press: "window.dialog.showModal(); remove.blur()",
          findings: lost("is inert"),
        },
        {
          name: "a button beside a modal dialog in an open shadow root",
          markup: '<div id="host"></div>',
          press: `
          const root = window.host.attachShadow({ mode: "open" });
          root.innerHTML = "<dialog inert>Wait</dialog>";
          root.firstChild.showModal();
          remove.blur()`,
          findings: lost("is inert"),
        },
        {
          name: "a button beside two modal dialogs that take no focus",
          markup: '<dialog id="dialog" inert>Wait</dialog><dialog id="second" inert>Wait</dialog>',
          press: "window.dialog.showModal(); window.second.showModal(); remove.blur()",
          findings: lost("is inert"),
        },
        {
          // The second dialog makes it inert, but nothing tells the check which of the two is on top.
          name: "a button in a modal dialog under a second one",
          markup:
            '<dialog id="dialog"><button id="save">Save</button></dialog><dialog id="second" inert>Wait</dialog>',
          press:
            "window.dialog.showModal(); window.save.focus(); window.second.showModal(); window.save.blur()",
          findings: lost("is still on the page", 'button#save "Save"'),
        },
        {
          name: "a button put back",
          press: "main.append(remove)",
          findings: lost("is still on the page"),
        },
        {
          name: "a body that takes the focus",
          press: "document.body.tabIndex = 0; document.body.focus()",
          findings: lost("is still on the page"),
        },
        {
          name: "a second button that takes the focus and is removed",
          markup: '<button id="second">Remove Grace</button>',
          press: "window.second.focus(); window.second.remove()",
          findings: lost("is no longer on the page", 'button#second "Remove Grace"'),
        },
        {
          // No event tells the page of the move. The loss comes with the first frame of the wait.
          name: "a loss after a move in a shadow root",
          markup: '<div id="host"></div>',
          press: `
          const root = window.host.attachShadow({ mode: "open" });
          root.innerHTML = '<button id="one">One</button><button id="two">Two</button>';
          const [one, two] = root.children;
          one.focus();
          two.focus();
          onFrame(1, () => two.remove())`,
          findings: lost("is no longer on the page", 'button#two "Two"'),
        },
        {
          // Only the reading of one frame tells of the move, as the loss comes with the next.
          name: "a loss after a move in a shadow root during the wait",
          markup: '<div id="host"></div>',
          press: `
          const root = window.host.attachShadow({ mode: "open" });
          root.innerHTML = '<button id="one">One</button><button id="two">Two</button>';
          const [one, two] = root.children;
          one.focus();
          onFrame(4, () => two.focus());
          onFrame(5, () => two.remove())`,
          findings: lost("is no longer on the page", 'button#two "Two"'),
        },
        {
          // The seventh frame would be the last. An observer of the page starts the fade in it, after
          // the frame has begun, and the loss comes with its end.
          name: "a loss at the end of a fade that starts in the last frame",
          press: `${land}; onFrame(7, () => during.resize(() => afterFade(1200, () => title.blur())))`,
          findings: lost("is still on the page", title),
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
          // Six frames in which only its place changes are no rest.
          name: "a field at opacity 0 that a script moves out of the window in twelve frames",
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
          // The heading is 1x1px, so only the slotted light-DOM span makes FocusObscured apply.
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
          // Outer slot has no assigned nodes, so its fallback inner slot draws a 60x20px box.
          name: "a 1x1 heading whose fallback slot draws",
          markup: '<div id="host"></div>',
          press: `
          const root = window.host.attachShadow({ mode: "open" });
          root.innerHTML = '<h2 id="slotted" tabindex="-1" aria-label="Details" style="position:absolute;top:3000px;width:1px;height:1px;overflow:visible;margin:0"><slot name="outer"><slot name="inner" style="display:block;width:60px;height:20px">Details</slot></slot></h2>';
          root.firstChild.focus({ preventScroll: true })`,
          findings: unseen('h2#slotted "Details"'),
        },
        {
          // Slotted span created in a same-origin iframe keeps its foreign prototype after adoption.
          name: "a 1x1 heading with an adopted span",
          markup: '<div id="host"></div><iframe id="frame" style="display:none"></iframe>',
          press: `
          const span = window.frame.contentDocument.createElement("span");
          span.style.cssText = "display:block;width:60px;height:20px";
          span.textContent = "Details";
          window.host.append(span);
          const root = window.host.attachShadow({ mode: "open" });
          root.innerHTML = '<h2 id="slotted" tabindex="-1" aria-label="Details" style="position:absolute;top:3000px;width:1px;height:1px;overflow:visible;margin:0"><slot></slot></h2>';
          root.firstChild.focus({ preventScroll: true })`,
          findings: unseen('h2#slotted "Details"'),
        },
        {
          // Slot created in a same-origin iframe keeps its foreign prototype after adoption.
          name: "a 1x1 heading with an adopted slot",
          markup:
            '<div id="host"><span style="display:block;width:60px;height:20px">Details</span></div><iframe id="frame" style="display:none"></iframe>',
          press: `
          const slot = window.frame.contentDocument.createElement("slot");
          const root = window.host.attachShadow({ mode: "open" });
          root.innerHTML = '<h2 id="slotted" tabindex="-1" aria-label="Details" style="position:absolute;top:3000px;width:1px;height:1px;overflow:visible;margin:0"></h2>';
          root.firstChild.append(slot);
          root.firstChild.focus({ preventScroll: true })`,
          findings: unseen('h2#slotted "Details"'),
        },
        {
          // Shadow root attached before adoption keeps its foreign prototype in the main document.
          name: "a 1x1 heading in an adopted shadow host",
          markup: '<iframe id="frame" style="display:none"></iframe>',
          press: `
          const host = window.frame.contentDocument.createElement("div");
          const span = document.createElement("span");
          span.style.cssText = "display:block;width:60px;height:20px";
          span.textContent = "Details";
          host.append(span);
          const root = host.attachShadow({ mode: "open" });
          root.innerHTML = '<h2 id="slotted" tabindex="-1" aria-label="Details" style="position:absolute;top:3000px;width:1px;height:1px;overflow:visible;margin:0"><slot></slot></h2>';
          document.body.append(host);
          root.firstChild.focus({ preventScroll: true })`,
          findings: unseen('h2#slotted "Details"'),
        },
        {
          // An adopted form keeps its foreign prototype, so named fields shadow DOM members unless
          // unshadowed recognizes forms across realms.
          name: "a blur beside an adopted form",
          markup: '<iframe id="frame" style="display:none"></iframe>',
          press: `
          const form = window.frame.contentDocument.createElement("form");
          form.innerHTML = '<input name="children"><input name="localName">';
          document.body.append(form);
          remove.blur()`,
          findings: lost("is still on the page"),
        },
        {
          // Moving the button into a visible iframe keeps isConnected true in the other document.
          name: "a button moved to an iframe",
          markup: '<iframe id="frame"></iframe>',
          press: "window.frame.contentDocument.body.append(remove)",
          findings: lost("is no longer on the page"),
        },
      ],
    )("reports $name", ({ findings, ...fixture }) =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* draw(page, fixture);
        expect(yield* Audit.focusKept(pressed(page)).pipe(Effect.provide(hosted(page)))).toEqual(
          findings,
        );
      }),
    );

    it.effect.each<Fixture & { readonly name: string }>([
      { name: "a heading that takes the focus", press: `remove.remove(); ${land}` },
      {
        name: "a button that says it is disabled",
        css: "[aria-disabled]{pointer-events:none}",
        press: 'remove.setAttribute("aria-disabled", "true")',
      },
      {
        name: "a landing that shows in part",
        css: "#title{position:absolute;top:-20px;height:30px;margin:0}",
        press: land,
      },
      { name: "a field of 1x1px out of the window", ...field("width:1px;height:1px") },
      { name: "a field of 1x20px out of the window", ...field("width:1px;height:20px") },
      { name: "a field of 20x1px out of the window", ...field("width:20px;height:1px") },
      { name: "a field of no size out of the window", ...field("width:0;height:0") },
      {
        name: "a button in a shadow root",
        markup: '<div id="host"></div>',
        press: `
          const root = window.host.attachShadow({ mode: "open" });
          root.innerHTML = "<button>Next</button>";
          root.firstChild.focus()`,
      },
      {
        name: "a new address without a load",
        press: `history.pushState(null, "", "/next"); remove.remove(); ${land}`,
      },
      {
        name: "a landing late after a loss",
        press: `afterFade(400, () => { remove.remove(); setTimeout(() => ${land}, 300); })`,
      },
      {
        // The second frame of the wait finds the heading with the focus. An observer of the page
        // takes it away in the same frame, before the browser tells what shows of the heading.
        name: "a landing late after a focus that is gone before it is judged",
        press: `
          remove.remove();
          onFrame(2, () => {
            ${land};
            during.resize(() => title.blur());
          });
          onFrame(14, () => ${land})`,
      },
      {
        // The clip moves no box, so every frame reads the same. Two of them have shown the heading.
        name: "a landing that a clip hides for a while after it showed",
        css: wrapped.css,
        press: `
          ${wrapped.script}
          ${land};
          onFrame(3, () => { wrap.style.height = "0"; });
          onFrame(12, () => { wrap.style.height = ""; })`,
      },
      {
        // The seventh frame is the last of the wait. An observer of the page clips the heading away in
        // it, once the browser has judged what shows and before the check hears of it.
        name: "a landing clipped away in the last frame, for a while",
        css: wrapped.css,
        press: `
          ${wrapped.script}
          ${land};
          onFrame(7, () => during.intersection(() => {
            wrap.style.height = "0";
            setTimeout(() => { wrap.style.height = ""; }, 300);
          }))`,
      },
      {
        name: "a landing that a smooth scroll brings into the window",
        css: "#title{position:absolute;top:3000px}",
        press: `${land}; title.scrollIntoView({ behavior: "smooth" })`,
      },
      {
        // The panel stays where it is, so it rests although the bar in it never does.
        name: "a landing on a panel in which a script moves a bar in each frame",
        markup: '<div id="panel" tabindex="-1">Upload<div id="bar">Now</div></div>',
        press: `
          const { panel, bar } = window;
          panel.focus();
          onFrames((count) => { bar.style.width = 100 + (count % 100) + "px"; })`,
      },
      {
        name: "a landing behind another element, which it does not look for",
        css: "#cover{position:fixed;inset:0;background:#fff}",
        markup: '<div id="cover"></div>',
        press: land,
      },
    ])("passes $name", (fixture) =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.promise(() => page.goto(`${origin()}/own`));
        yield* draw(page, fixture);
        yield* Audit.checkFocusKept(pressed(page)).pipe(Effect.provide(hosted(page)));
      }),
    );

    // What the page of a sweep can be, and what the check reports of each. A box is a checkbox at
    // opacity 0 that shows by the label around it. A pixel is a field of that size. A child is all
    // that shows of a heading that a box clips away, as it is fixed. Its twin in the same place is
    // not fixed and never shows. A low button lies below a fixed box, which can clip it away.
    const reports = {
      heading: [],
      nothing: lost("is still on the page", title),
      clipped: unseen(title),
      button: [],
      left: lost("is still on the page"),
      disabled: lost("is disabled"),
      removed: lost("is no longer on the page"),
      box: [],
      "faded box": undrawn("input#box"),
      pixel: [],
      "left pixel": lost("is still on the page", "input#pixel"),
      "fresh pixel": [],
      "moving pixel": [],
      child: [],
      "swapped child": unseen('h3#far "Results"'),
      "moved child": unseen('h3#far "Results"'),
      low: [],
      "clipped low": unseen('button#below "Below"'),
      "side-clipped low": [],
      "y-clipped low": unseen('button#below "Below"'),
    };

    // The page that puts each of them.
    const swept = {
      css: `${wrapped.css}
        #label{display:block} #box{opacity:0;margin:0;width:20px;height:20px}
        #pixel{appearance:none;border:0;margin:0;position:absolute;width:1px;height:1px}
        #hold{position:absolute;top:200px;left:0;width:0;height:0;overflow:clip} #far{width:100px;height:40px;margin:0}
        #near,#twin{top:200px;left:0;width:60px;height:20px} #near{position:fixed} #twin{position:absolute;top:0;opacity:0}
        #bar{position:fixed;top:300px;left:0;width:200px;height:20px} #below{position:absolute;top:60px;left:0;width:100px;height:20px}`,
      markup: `<label id="label"><input id="box" type="checkbox">Wrap</label>
        <input id="pixel" type="checkbox">
        <div id="hold"><h3 id="far" tabindex="-1" aria-label="Results"><span id="near">One</span><span id="twin">Two</span></h3></div>
        <div id="bar"><button id="below">Below</button></div>`,
      script: `
        ${wrapped.script}
        const { label, box, far, near, twin, bar, below } = window;
        let { pixel } = window;
        // WebKit reads no text in a box without a height.
        title.ariaLabel = "Members";
        const take = (node) => node.focus({ preventScroll: true });
        const leave = (node) => { take(node); node.blur(); };
        const put = {
          heading: () => { wrap.style.height = ""; take(title); },
          nothing: () => leave(title),
          clipped: () => { wrap.style.height = "0"; take(title); },
          button: () => take(remove),
          left: () => leave(remove),
          disabled: () => {
            remove.disabled = false;
            main.append(remove);
            leave(remove);
            remove.disabled = true;
          },
          removed: () => remove.remove(),
          box: () => { label.style.opacity = ""; take(box); },
          "faded box": () => { take(box); label.style.opacity = "0"; },
          pixel: () => take(pixel),
          "left pixel": () => leave(pixel),
          "fresh pixel": () => {
            const old = pixel;
            pixel = old.cloneNode();
            old.replaceWith(pixel);
            take(pixel);
          },
          "moving pixel": () => { pixel.style.left = "40px"; },
          child: () => { near.style = twin.style = ""; take(far); },
          "swapped child": () => { take(far); near.style.opacity = "0"; twin.style.opacity = "1"; },
          "moved child": () => { take(far); near.style.left = "-5000px"; },
          low: () => { bar.style.overflow = ""; take(below); },
          "clipped low": () => { take(below); bar.style.overflow = "hidden"; },
          "side-clipped low": () => {
            bar.style.overflowX = "clip";
            bar.style.overflowY = "visible";
            take(below);
          },
          "y-clipped low": () => { take(below); bar.style.overflowY = "clip"; },
        };`,
    };

    const cells: ReadonlyArray<Cell<keyof typeof reports>> = [
      // The browser alone tells of the clip and the page of the focus, for each way a change can
      // end. An intersection clip starts after measurement, so the wait ends in that frame before
      // any recovery could run; keep one last-reading assertion per deciding frame.
      ...sweep({
        from: "heading",
        to: "clipped",
        isClip: true,
        at: ["callback", "resize"],
        frames: [decides.early],
        courses: ["within", "after", "stays"],
      }),
      // An animation has kept the page from its rest for the first second.
      ...sweep({
        from: "heading",
        to: "clipped",
        isClip: true,
        at: ["callback", "resize"],
        frames: [decides.late],
        courses: ["after", "stays"],
      }),
      ...sweep({
        from: "heading",
        to: "clipped",
        isClip: true,
        at: ["intersection"],
        frames: [decides.early, decides.late],
        courses: ["stays"],
      }),
      ...sweep({
        from: "heading",
        to: "nothing",
        at: observers,
        frames: [decides.early],
        courses: ["within", "after", "stays"],
      }),
      // The heading and the button are both fine, so the button is left in the next frame.
      ...leaving({ from: "heading", to: "button", next: "left", at: observers }),
      ...leaving({ from: "box", to: "faded box", at: observers }),
      ...leaving({ from: "pixel", to: "left pixel", at: observers }),
      ...leaving({ from: "child", to: "swapped child" }),
      ...leaving({ from: "child", to: "moved child" }),
      // Firefox is asked of the fixed box too, which the check has to find again, also where only
      // its clip margin changes.
      ...leaving({ from: "low", to: "clipped low" }),
      ...leaving({ from: "side-clipped low", to: "y-clipped low", at: ["intersection"] }),
      // Of a field of one pixel no part is measured, so only what has to stay in place tells of a new
      // field with the same name or of a move. The field is left in the next frame.
      ...leaving({ from: "pixel", to: "fresh pixel", next: "left pixel", at: observers }),
      ...leaving({ from: "pixel", to: "moving pixel", next: "left pixel", at: observers }),
      ...arriving({ from: "nothing", to: "heading", at: observers }),
      ...arriving({ from: "clipped", to: "heading", isClip: true }),
      // The focus stays on nothing, and the finding names another element or says something else of it.
      ...arriving({ from: "nothing", to: "left", at: observers }),
      ...arriving({ from: "disabled", to: "removed", at: observers }),
    ];

    describe("changes from", () => {
      for (const { name, truth, from, steps, isAnimated } of cells) {
        it.effect(truth.length > 1 ? `${name}, which is missed` : name, () =>
          Effect.gen(function* () {
            const page = yield* opened();
            yield* draw(page, {
              ...swept,
              press: `
                ${swept.script}
                put[${JSON.stringify(from)}]();
                play(${JSON.stringify({ from, steps, isAnimated })}, put)`,
            });
            const found = yield* Audit.focusKept(pressed(page)).pipe(Effect.provide(hosted(page)));

            if (truth.length === 1) return expect(found).toEqual(reports[truth[0]]);

            // Either answer is right. The change has to begin in the last frame that was read.
            expect(truth.map((state) => reports[state])).toContainEqual(found);

            const last = yield* Effect.promise(() =>
              page.evaluate(() => document.body.dataset["frames"]),
            );

            expect(last).toBe(String(steps[0]?.frame));
          }),
        );
      }
    });

    it.effect("reports a removed button that takes the focus only during the action", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* draw(page, { press: "remove.remove()" });
        const remove = page.locator("#remove");
        yield* Effect.promise(() => remove.blur());

        const removed = Effect.promise(async () => {
          await remove.press("Enter");
          await remove.waitFor({ state: "detached" });
        });

        expect(yield* Audit.focusKept(removed).pipe(Effect.provide(hosted(page)))).toEqual(
          lost("is no longer on the page"),
        );
      }),
    );

    // The field is off the page before a `focusin` could reach the window.
    // The button keeps the focus for the Tab: without one WebKit starts at the top of the document,
    // where on Linux it takes the button and on macOS skips it.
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

    // The move from one button to the other fires no `focus` outside the shadow root, so only the
    // key pressed on the second tells of it before the loss.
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

    it.effect("refuses an action that something takes the focus only after", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* draw(page, { press: `remove.blur(); onFrame(1, () => ${land})` });
        // The press takes the focus away before the check starts.
        yield* pressed(page);
        expect(yield* refusal(page, Effect.void)).toMatch(
          /The check saw no focused element during the action/,
        );

        // The heading does take the focus with the frame that a check would wait for.
        const landed = yield* Effect.promise(() =>
          page.evaluate(
            "new Promise((done) => requestAnimationFrame(() => done(document.activeElement.id)))",
          ),
        );

        expect(landed).toBe("title");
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

    it.effect("refuses a page with a finite animation from another window", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* draw(page, {
          markup: '<iframe id="frame" style="display:none"></iframe>',
          press: `
            const effect = new window.frame.contentWindow.KeyframeEffect(
              title,
              [{ opacity: 0.5 }, { opacity: 1 }],
              60_000,
            );
            // Keep the foreign wrapper alive so GC does not recreate it in the main realm.
            window.foreignEffect = effect;
            new Animation(effect, document.timeline).play();
            let now = Math.round(performance.now());
            performance.now = () => now;
            onFrames(() => { now += 250; });`,
        });
        expect(yield* refusal(page, pressed(page))).toBe(
          'Cannot check the focus. The page did not come to rest within 5 seconds after the action: h2#title "Members" is still animating',
        );
      }),
    );

    it.effect("passes a focused element with an endless animation from another window", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* draw(page, {
          markup:
            '<button id="moving">Moving</button><iframe id="frame" style="display:none"></iframe>',
          press: `
            window.moving.focus();
            const effect = new window.frame.contentWindow.KeyframeEffect(
              window.moving,
              [{ transform: "translateX(0px)" }, { transform: "translateX(200px)" }],
              { duration: 400, iterations: Infinity },
            );
            // Keep the foreign wrapper alive so GC does not recreate it in the main realm.
            window.foreignEffect = effect;
            new Animation(effect, document.timeline).play();
            let now = Math.round(performance.now());
            performance.now = () => now;
            onFrames(() => { now += 250; });`,
        });
        expect(yield* Audit.focusKept(pressed(page)).pipe(Effect.provide(hosted(page)))).toEqual(
          [],
        );
      }),
    );

    it.effect("refuses a focused element moved by an endlessly animated ancestor", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* draw(page, {
          css: "@keyframes sway{from{transform:translateX(0px)}to{transform:translateX(200px)}} #mover{display:inline-block;animation:sway 400ms linear infinite}",
          markup: '<div id="mover"><button id="moving">Moving</button></div>',
          press: `
            let now = Math.round(performance.now());
            performance.now = () => now;
            window.moving.focus();
            onFrames(() => { now += 250; });`,
        });

        const refused = yield* rejected(
          Audit.focusKept(pressed(page)).pipe(Effect.provide(hosted(page))),
          "a focused element moved by an endlessly animated ancestor",
        );

        expect(refused).toBeInstanceOf(Audit.AuditError);
        expect(refused.reason._tag).toBe("FocusCheckFailed");
        expect(refused.message).toBe(
          "Cannot check the focus. The page did not come to rest within 5 seconds after the action",
        );
      }),
    );

    it.effect(
      "refuses a focused zero-size element in a shadow root whose slotted child keeps moving",
      () =>
        Effect.gen(function* () {
          const page = yield* opened();
          yield* draw(page, {
            markup:
              '<div id="host"><span id="moving" style="display:block;position:relative;width:60px;height:20px">Moving</span></div>',
            press: `
            const root = window.host.attachShadow({ mode: "open" });
            root.innerHTML = '<div id="boxless" tabindex="-1" style="width:0;height:0;overflow:visible"><slot></slot></div>';
            let now = Math.round(performance.now());
            performance.now = () => now;
            root.firstChild.focus();
            onFrames((count) => {
              now += 250;
              window.moving.style.left = count % 2 === 0 ? "0px" : "80px";
            });`,
          });

          const refused = yield* rejected(
            Audit.focusKept(pressed(page)).pipe(Effect.provide(hosted(page))),
            "a focused zero-size element in a shadow root whose slotted child keeps moving",
          );

          expect(refused).toBeInstanceOf(Audit.AuditError);
          expect(refused.reason._tag).toBe("FocusCheckFailed");
          expect(refused.message).toBe(
            "Cannot check the focus. The page did not come to rest within 5 seconds after the action",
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

    it.effect("refuses an action that is still loading another document", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        // The animation keeps the check waiting until the other document is there.
        yield* draw(page, {
          press: `
            title.animate([{ opacity: 0.5 }, { opacity: 1 }], 60_000);
            location.href = "${origin()}/own"`,
        });
        const press = Effect.promise(() => page.keyboard.press("Enter"));
        expect(yield* refusal(page, press)).toMatch(/navigation|The document changed/);
      }),
    );

    // The host has the members of a Vitest one and comes without the driver.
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

    // No standard says that a fullscreen element makes the rest inert, so the engine is asked too.
    // One after the other: Firefox fills the screen with one page at a time.
    it.effect.each([
      { name: "a video", markup: '<video id="full"></video>' },
      { name: "a div", markup: '<div id="full">Full</div>' },
    ])(
      "reports as inert a button beside $name that fills the screen",
      ({ markup }) =>
        Effect.gen(function* () {
          const page = yield* opened();
          yield* draw(page, { markup, press: "remove.blur(); window.full.requestFullscreen()" });

          const filled = pressed(page).pipe(
            Effect.andThen(
              Effect.promise(() => page.locator("#full:fullscreen").waitFor({ state: "attached" })),
            ),
          );

          expect(yield* Audit.focusKept(filled).pipe(Effect.provide(hosted(page)))).toEqual(
            lost("is inert"),
          );

          const focused = yield* Effect.promise(() =>
            page.evaluate("window.remove.focus(); document.activeElement === window.remove"),
          );

          expect(focused).toBe(false);
        }),
      { concurrent: false },
    );
  });
};

// One engine's tests, under its name, called by a test file of each engine as those of the host.
export const focuses = (engine: Engine) => {
  describe(engine, () => {
    tests(engine);
  });
};
