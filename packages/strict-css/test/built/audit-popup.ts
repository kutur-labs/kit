// Runs in Node: `Audit.popup` and `Audit.checkPopup` on the Playwright host, in Chromium, Firefox
// and WebKit. The pages are plain HTML whose scripts open, place and close a popup by real keys.

import type { Page } from "playwright";

import { describe, expect, it } from "@effect/vitest";
import { Cause, Deferred, Effect, Exit, Fiber, Layer, Scope } from "effect";

import * as Audit from "../../src/Audit.ts";
import {
  driven,
  type Engine,
  hosted,
  html,
  opening,
  own,
  rejected,
  serving,
} from "./audit-driver.ts";
import { arriving, type Cell, frames, leaving, observers } from "./audit-frames.ts";

// Where a key that leaves the document goes.
const origin = serving(new Map([["/own", { body: own, csp: undefined }]]));

const tests = (engine: Engine) => {
  const opened = opening(engine);

  describe.concurrent("popup of a trigger", () => {
    const options = { trigger: "#actions", popup: "#menu" } as const;

    const inMain = (trigger: string) => `<main>${trigger}</main>`;

    // A menu button in plain HTML on a page that scrolls. Its script places the menu, moves the
    // focus and closes the menu on an Escape that the button or the menu hears. A case replaces
    // one of those steps. The body keeps how often the menu opened and how many keys were pressed.
    const menuPage = (
      page: Page,
      { css = "", around = inMain, markup = "", script = "" }: Partial<Fixture>,
    ) =>
      Effect.promise(() =>
        page.setContent(
          html(`<style>body{margin:0} main{height:300vh} #menu{position:fixed;inset:0 auto auto 0;margin:0} ${css}</style>
          ${around('<button id="actions">Actions</button>')}${markup}
          <div id="menu" role="menu" popover="manual"><div id="item" role="menuitem" tabindex="-1">Rename</div></div>
          <script>{
            const { actions, menu, item } = window;
            const { dataset } = document.body;
            const below = () => actions.getBoundingClientRect().bottom;
            const at = (top) => { menu.style.top = top + "px"; };
            const count = (name = "opened") => { dataset[name] = Number(dataset[name] ?? 0) + 1; };
            let place = () => at(Math.min(Math.max(0, below()), innerHeight - menu.offsetHeight));
            let opened = () => {};
            let closed = () => actions.focus({ preventScroll: true });
            const show = () => {
              count();
              menu.showPopover();
              place();
              item.focus({ preventScroll: true });
              opened();
            };
            const hide = () => {
              menu.hidePopover();
              closed();
              count("closed");
            };
            let escape = hide;
            actions.onclick = () => (menu.matches(":popover-open") ? hide() : show());
            for (const node of [actions, menu])
              node.addEventListener("keydown", ({ key }) => {
                if (key === "Escape" && menu.matches(":popover-open")) escape();
              });
            ${script}
            document.addEventListener("keydown", () => count("keys"), true);
          }</script>`),
        ),
      );

    interface Fixture {
      readonly css: string;
      /** The page around the trigger. */
      readonly around: (trigger: string) => string;
      readonly markup: string;
      readonly script: string;
    }

    const follows = "place = () => at(below());";

    // Hides the menu some frames after it was placed, as a component does that observes its trigger.
    const hidesWithTrigger = `
      const hides = (frames) => requestAnimationFrame(() => {
        if (frames > 0) hides(frames - 1);
        else if (below() <= 0) menu.style.display = "none";
        else menu.style.display = "";
      });
      opened = () => { menu.style.display = ""; hides(4); };`;

    // A text field that keeps the focus and names its active option in a list.
    const combobox = {
      markup: `<div id="list" role="listbox" hidden><div id="option" role="option">Plum</div></div>`,
      around: () =>
        inMain(
          `<button id="actions" hidden>Actions</button><input id="field" role="combobox" aria-controls="list" aria-activedescendant="option" aria-label="Fruit">`,
        ),
      script: `
        const { field, list } = window;
        field.onkeydown = ({ key }) => {
          if (key === "ArrowDown") count();
          if (key === "ArrowDown" || key === "Escape") list.hidden = key === "Escape";
        };`,
    };

    const listed = { trigger: "#field", popup: "#list" };

    // The menu in a layer over the window, beside something that shows.
    const portal = {
      markup: `<div id="portal"><p>Beside</p></div>`,
      script: "window.portal.append(menu);",
    };

    // A menu item that is a native checkbox behind a mark drawn in its place.
    const checkbox = `
      item.outerHTML = '<label id="label"><input id="check" type="checkbox"><span>Wrap</span></label>';
      opened = () => window.check.focus({ preventScroll: true });`;

    const scrolledOut = ", with the trigger scrolled out";

    const hidden = (after: string, popup = "#menu") =>
      `PopupVisibility: no part of ${popup} shows in the window after ${after}`;

    const lost = (after: string, on = "nothing") =>
      `KeyboardNavigation: the focus is on ${on} after ${after}`;

    const undrawn = (node: string) => `${node}, which is not drawn,`;

    // A panel beside the trigger, in no top layer.
    const panel = {
      around: (trigger: string) =>
        `<main>${trigger}<div id="box"><div id="list" tabindex="-1" hidden>Plum</div></div></main>`,
      script: `
        const { list } = window;
        actions.onclick = () => { count(); list.hidden = false; list.focus({ preventScroll: true }); };
        list.onkeydown = () => { list.hidden = true; actions.focus(); };`,
      options: { popup: "#list" },
    };

    // A menu that CSS places by its trigger, in the window however far the trigger is scrolled.
    const anchored = "#actions{anchor-name:--a} #menu{position-anchor:--a;left:anchor(left)}";

    const anchoredList =
      "#field{anchor-name:--a} #list{position:fixed;margin:0;top:0;position-anchor:--a;left:anchor(left)}";

    // A field in a dialog, whose list opens in the top layer beside it.
    const modal = {
      css: anchoredList,
      around: () =>
        `<main><button id="actions" hidden>Actions</button><dialog id="sheet"><input id="field" role="combobox" aria-label="Fruit"></dialog></main>`,
      markup: `<div id="list" popover="manual">Plum</div>`,
      script: `
        const { field, list, sheet } = window;
        field.onkeydown = (event) => {
          if (event.key === "ArrowDown") { count(); list.showPopover(); }
          if (event.key === "Escape") { event.preventDefault(); list.hidePopover(); }
        };`,
    };

    const scrolledBox =
      "main{height:100px;overflow:auto} main::after{content:'';display:block;height:300vh}";

    // Boxes that only some engines hide or clip away. Firefox 162 hides neither with its anchor nor
    // where it does not fit what is in the top layer, and does so elsewhere in the page.
    const drawn = (css: string, around = (box: string) => box) =>
      `<style>#box{position:fixed;inset:60px auto auto 0;width:50px;height:50px;margin:0;border:0;background:#000;${css}}
        #scroller{height:50px;overflow:auto} #anchor{anchor-name:--a;height:20px} #scroller p{height:500px}</style>
      ${around('<div id="box" popover="manual"></div>')}
      <div id="scroller"><button id="anchor"></button><p></p></div>
      <script>{
        const { anchor, box, scroller } = window;
        if (box.popover) box.showPopover({ source: anchor });
        scroller.scrollTo(0, 400);
      }</script>`;

    const engineHides = {
      withAnchor: drawn("position-anchor:--a;left:anchor(left)"),
      withSource: drawn("position-area:bottom;align-self:end"),
      whereCut: drawn("height:3000px;position-visibility:no-overflow"),
      withoutAnchor: drawn("left:anchor(--absent left,0px);position-visibility:anchors-valid"),
      inClipMargin: drawn(
        "position:absolute;top:20px",
        (box) =>
          `<div style="position:fixed;width:80px;height:10px;overflow:clip;overflow-clip-margin:80px">${box.replace(' popover="manual"', "")}</div>`,
      ),
      inOffsetBox: drawn(
        "",
        (box) =>
          `<div style="position:fixed;width:80px;height:10px;overflow:auto;will-change:offset">${box.replace(' popover="manual"', "")}</div>`,
      ),
    } as const;

    // Whether the engine paints such a box, by its pixels.
    const isPainted = (page: Page, box: string) =>
      Effect.promise(async () => {
        await page.setContent(html(box));
        const shown = await page.screenshot();
        await page.evaluate(() => document.querySelector("#box")?.remove());

        return !shown.equals(await page.screenshot());
      });

    // A wrapper without a box, in which a script draws a list at the trigger.
    const wrapped = {
      markup: `<div id="wrap"></div>`,
      around: () =>
        inMain(
          `<button id="actions" hidden>Actions</button><input id="field" role="combobox" aria-label="Fruit">`,
        ),
      script: `
        const { field, wrap } = window;
        field.onkeydown = (event) => {
          const { key } = event;
          if (key === "Escape") {
            wrap.replaceChildren();
            count("closed");
          }
          if (key !== "ArrowDown") return;
          // The caret keeps the field where the audit scrolled it.
          event.preventDefault();
          count();
          wrap.innerHTML = '<div style="position:fixed">Plum</div>';
          wrap.firstChild.style.top = field.getBoundingClientRect().bottom + "px";
        };`,
      own: { trigger: "#field", popup: "#wrap", key: "ArrowDown" },
    };

    // A list in a fixed box, beside the trigger.
    const boxed = {
      around: (trigger: string) =>
        `<main>${trigger}</main><div id="box"><div id="list" tabindex="-1" hidden>Plum</div></div>`,
      script: panel.script,
      options: { popup: "#list" },
    };

    const fixedBox = "#box{position:fixed;top:200px;left:0;width:400px;height:100px}";

    // A popup that takes no focus, shown and hidden by its attribute.
    const toggled = `
        const { list } = window;
        actions.onclick = () => { count(); list.hidden = false; };
        actions.onkeydown = ({ key }) => { if (key === "Escape") list.hidden = true; };`;

    const tall =
      "#list{position:fixed;inset:0 auto auto 0;width:50px;height:3000px;position-visibility:no-overflow}";

    const tallMark =
      "#mark{position:fixed;top:0;left:0;width:50px;height:3000px;pointer-events:auto;position-visibility:no-overflow}";

    // A trigger whose shadow root hands the focus to the button in it.
    const delegating = (mode: "open" | "closed") => ({
      around: () => inMain('<x-button id="actions"></x-button>'),
      script: `
        customElements.define("x-button", class extends HTMLElement {
          constructor() {
            super();
            this.attachShadow({ mode: "${mode}", delegatesFocus: true }).innerHTML =
              '<button style="display:block;height:40px">Actions</button>';
          }
        });
        actions.focus();
        scrollTo(0, 900);`,
    });

    const shadowList = (css: string) => `
      list.attachShadow({ mode: "open" }).innerHTML =
        '<div style="position:fixed;top:0;position-visibility:no-overflow;${css}">Plum</div>';`;

    const sticky = "header{position:sticky;top:0}";

    const headed = (trigger: string) => `<header>${trigger}</header><main></main>`;

    const button = "#actions{display:block;height:40px}";

    // A trigger without a height, which shows by what it holds.
    const flat = {
      css: "#actions{all:unset;display:block;height:0} #label{display:block;height:40px}",
      label: '<button id="actions"><span id="label">Actions</span></button>',
    };

    // Adds rows at the end of a list once a reader comes near it.
    const grows = `
      const grow = () => {
        for (let index = 0; index < 3; index++) {
          const row = document.createElement("p");
          row.style.cssText = "height:200px;margin:0";
          rows.append(row);
        }
      };`;

    // Firefox 162 does not scroll a locked page to a trigger that shows in part.
    const atTop = "scrollTo(0, 0);";

    // Where a trigger 40px high is that no scroll takes out of the window, and how far below the top
    // of the window it then shows.
    const pinned: ReadonlyArray<
      Partial<Fixture> & { readonly name: string; readonly edge?: number }
    > = [
      { name: "in a sticky header", css: sticky, around: headed },
      {
        name: "in a sticky header above a short page",
        css: `${sticky} main{height:200px}`,
        around: headed,
      },
      {
        name: "in a sticky header in a box taller than the page",
        css: `${sticky} main{height:200px} #app{min-height:600px}`,
        around: (trigger) => `<div id="app">${headed(trigger)}</div>`,
      },
      {
        name: "in a sticky header on a page that starts scrolled",
        css: sticky,
        around: headed,
        script: "scrollTo(0, 400);",
      },
      {
        name: "in a fixed toolbar",
        css: "header{position:fixed;inset:0 0 auto}",
        around: headed,
      },
      { name: "on a page that body locks", css: "body{overflow:hidden}", script: atTop },
      { name: "on a page that html locks", css: "html{overflow:hidden}", script: atTop },
      {
        // WebKit scrolls this window. The audit takes it as locked, as Chromium and Firefox do.
        name: "on a page that html clips",
        css: "html{overflow-y:clip}",
        script: atTop,
      },
      {
        name: "on a page that body locks beside html's own overflow",
        css: "html{overflow-x:hidden} body{overflow:hidden;height:100vh}",
      },
      {
        name: "in the header of an app that fills the window",
        css: "#app{position:absolute;inset:0;display:grid;grid-template-rows:auto 1fr} main{height:auto;overflow:auto}",
        around: (trigger) =>
          `<div id="app"><header>${trigger}</header><main><p>Mail</p></main></div>`,
      },
      {
        name: "in a scroller 30px too short under the header of an app",
        css: "body{overflow:hidden} header{height:50px} main{height:calc(100vh - 50px);overflow:auto} main::after{content:'';display:block;height:calc(100vh - 80px)}",
        around: (trigger) => `<header>Mail</header>${inMain(trigger)}`,
        edge: 80,
      },
      {
        name: "without a height in a sticky header, which shows by its label",
        css: `${sticky} ${flat.css}`,
        around: () => headed(flat.label),
      },
      {
        name: "without a height on a page 30px too short for its label",
        css: `main{height:calc(100vh + 10px)} ${flat.css}`,
        around: () => inMain(flat.label),
        edge: 30,
      },
      {
        name: "that clips a tall mark on a page 30px too short",
        css: "main{height:calc(100vh + 10px)} #actions{overflow:hidden} #label{display:block;height:90px}",
        around: () => inMain(flat.label),
        edge: 30,
      },
      {
        name: "in a sticky sidebar that scrolls it by 10px on a locked page",
        css: "body{overflow:hidden} main{position:sticky;top:20px;height:100px;overflow:auto} main::after{content:'';display:block;height:70px}",
        edge: 30,
      },
      {
        name: "that a script keeps in place",
        script: `addEventListener("scroll", () => { actions.style.translate = "0 " + scrollY + "px"; });`,
      },
      {
        name: "that a script scrolls back to",
        script: `addEventListener("scroll", () => { if (scrollY > 10) scrollTo(0, 0); });`,
      },
      {
        name: "that the page snaps back to",
        css: "html{scroll-snap-type:y mandatory} main{height:300px;scroll-snap-align:start} body{padding-bottom:3000px}",
      },
      {
        name: "in a fixed toolbar on a page that does not scroll",
        css: "header{position:fixed;inset:0 0 auto} main{height:200px}",
        around: headed,
      },
      {
        name: "in a box that is sticky sideways on a page 30px too short",
        css: "main{height:calc(100vh + 10px)} aside{position:sticky;left:0}",
        around: (trigger) => inMain(`<aside>${trigger}</aside>`),
        edge: 30,
      },
      {
        name: "in a fixed header of a transformed app 20px too short",
        css: "#app{transform:translate(0)} header{position:fixed;inset:0 0 auto} main{height:calc(100vh + 20px)}",
        around: (trigger) => `<div id="app">${headed(trigger)}</div>`,
        edge: 20,
      },
      {
        name: "in a fixed scroller 30px too short on a long page",
        css: "header{position:fixed;inset:0 0 auto;height:100px;overflow:auto} header::after{content:'';display:block;height:70px}",
        around: headed,
        edge: 30,
      },
      {
        name: "in a sticky header that would leave with its box on a longer page",
        css: `${sticky} #app{height:300px} main{height:0} body{padding-bottom:calc(100vh - 20px)}`,
        around: (trigger) => `<div id="app">${headed(trigger)}</div>`,
        edge: 20,
      },
      {
        name: "that a box around it scrolls past without moving",
        css: "body{overflow:hidden} main{height:100px;overflow:auto} main::after{content:'';display:block;height:200px} #actions{position:absolute;top:10px}",
        edge: 50,
      },
    ];

    const inWindow = { canScrollOut: false } as const;

    // A scroller that adds content whenever a scroll comes near its end, and never lets go of the
    // trigger in it, on a page that scrolls.
    const growing = {
      css: "body{height:300vh} main{height:100px;overflow:auto} section{position:sticky;top:0} #rest{height:200vh}",
      around: (trigger: string) => inMain(`<section>${trigger}</section><div id="rest"></div>`),
      script: `
        const { rest } = window;
        const main = rest.parentNode;
        main.onscroll = () => {
          if (main.scrollTop + main.clientHeight > main.scrollHeight - 20)
            rest.style.height = rest.offsetHeight + 600 + "px";
        };`,
    };

    // A trigger that a sticky header keeps in the window and a scroll makes transparent there.
    const vanishing = {
      css: `${sticky} .away{opacity:0}`,
      around: headed,
      script: `addEventListener("scroll", () => actions.classList.toggle("away", scrollY > 20));`,
    };

    // A fixed scroller that takes its trigger out, on a page that scrolls behind it.
    const bar = {
      css: "header{position:fixed;top:200px;width:400px;height:100px;overflow:auto} header::after{content:'';display:block;height:120px}",
      around: headed,
    };

    // Shows a list only while its trigger does.
    const showsWithTrigger = `
      const { list } = window;
      const header = actions.parentNode;
      actions.onclick = () => {
        count();
        list.hidden = below() <= header.getBoundingClientRect().top;
      };
      actions.onkeydown = ({ key }) => { if (key === "Escape") list.hidden = true; };`;

    const beside = `<div id="list" style="position:fixed;top:0" hidden>Plum</div>`;

    const turn =
      "@keyframes turn{to{transform:rotate(1turn)}} #mark{animation:turn 1s linear infinite}";

    const cases: ReadonlyArray<
      Partial<Fixture> & {
        readonly name: string;
        readonly options?: Partial<Audit.PopupOptions>;
        readonly findings?: ReadonlyArray<string>;
        /** How often the key opened the popup: twice where the audit makes both visits. */
        readonly opened?: number;
        /** What the engine has to hide for the findings. It passes both visits where it does not. */
        readonly where?: keyof typeof engineHides;
      }
    > = [
      ...pinned.flatMap(({ name, script = "", ...fixture }) => [
        {
          ...fixture,
          name: `a menu that follows a trigger ${name}`,
          script: follows + script,
          options: inWindow,
          opened: 1,
        },
        {
          ...fixture,
          name: `a menu above the window, from a trigger ${name}`,
          script: `place = () => at(-500); ${script}`,
          options: inWindow,
          opened: 1,
          findings: [hidden("Enter")],
        },
      ]),
      { name: "a menu kept in the window" },
      {
        name: "a menu that follows its trigger out of the window",
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu hidden with its trigger, and the focus it held",
        script: hidesWithTrigger,
        findings: [hidden(`Enter${scrolledOut}`), lost(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that opens with the focus on nothing",
        script: "opened = () => item.blur();",
        opened: 1,
        findings: [lost("Enter")],
      },
      ...["body", "documentElement"].map((root) => ({
        name: `a menu that opens with the focus on document.${root}, which counts as on nothing`,
        script: `
          document.${root}.tabIndex = 0;
          opened = () => document.${root}.focus();
          document.addEventListener("keydown", ({ key }) => {
            if (key === "Escape" && !document.activeElement.closest("#actions, #menu")) hide();
          });`,
        opened: 1,
        findings: [lost("Enter")],
      })),
      {
        name: "a menu that opens with the focus on nothing beside a form named body",
        markup: '<form name="body"></form>',
        script: "opened = () => item.blur();",
        opened: 1,
        findings: [lost("Enter")],
      },
      {
        name: "a menu that follows a trigger on a page that body locks beside a form named body",
        css: "body{overflow:hidden}",
        markup: '<form name="body"></form>',
        script: follows,
        options: inWindow,
        opened: 1,
      },
      {
        name: "a menu that closes with the focus on nothing",
        script: "closed = () => document.activeElement.blur();",
        opened: 1,
        findings: [lost("Escape")],
      },
      {
        name: "a menu that opens, takes the focus and gives it back late",
        script: `
          actions.onclick = () => setTimeout(show, 200);
          closed = () => setTimeout(() => actions.focus({ preventScroll: true }), 200);`,
      },
      {
        // The fade keeps the page from its rest until the item goes.
        name: "a menu that draws its focused item anew and gives it the focus late",
        script: `
          opened = () => {
            menu.animate([{ opacity: 0.5 }, { opacity: 1 }], 400).onfinish = () => {
              const fresh = item.cloneNode(true);
              menu.replaceChildren(fresh);
              setTimeout(() => fresh.focus({ preventScroll: true }), 300);
            };
          };`,
      },
      {
        // The fade keeps the page from its rest. In the frame it ends in, an observer of the page
        // hides the menu again while the check waits to hear what shows of it.
        name: "a menu that shows late after it was hidden before it was judged",
        script: `
          opened = () => {
            actions.focus({ preventScroll: true });
            const draws = (display) => { menu.style.display = display; };
            draws("none");
            actions.animate([{ opacity: 0.5 }, { opacity: 1 }], 400).onfinish = () => {
              draws("");
              new IntersectionObserver((_, observer) => {
                observer.disconnect();
                draws("none");
                setTimeout(() => draws(""), 300);
              }).observe(menu);
            };
          };`,
      },
      {
        // The clip moves no box, so every frame reads the same. Two of them have shown the panel.
        name: "a panel that a clip hides for a while after it showed",
        ...panel,
        css: "#box{position:fixed;top:0;overflow:clip} #list{height:40px}",
        script: `
          ${frames}
          const { box, list } = window;
          actions.onclick = () => {
            count();
            onFrame(3, () => { box.style.height = "0"; });
            onFrame(12, () => { box.style.height = ""; });
            list.hidden = false;
            list.focus({ preventScroll: true });
          };
          list.onkeydown = () => { list.hidden = true; actions.focus(); };`,
      },
      {
        // The seventh frame is the last of the wait. An observer of the page clips the panel away in
        // it, once the browser has judged what shows and before the check hears of it.
        name: "a panel clipped away in the last frame, for a while",
        ...panel,
        css: "#box{position:fixed;top:0;overflow:clip} #list{height:40px}",
        script: `
          ${frames}
          const { box, list } = window;
          actions.onclick = () => {
            count();
            onFrame(7, () => during.intersection(() => {
              box.style.height = "0";
              setTimeout(() => { box.style.height = ""; }, 300);
            }));
            list.hidden = false;
            list.focus({ preventScroll: true });
          };
          list.onkeydown = () => { list.hidden = true; actions.focus(); };`,
      },
      {
        name: "a menu whose fade a script leaves running once it has closed",
        script: `
          opened = () => menu.getAnimations().forEach((fade) => fade.cancel());
          closed = () => {
            menu.animate([{ opacity: 1 }, { opacity: 0 }], 60_000);
            actions.focus();
          };`,
      },
      {
        name: "a panel hidden by its visibility while a script's fade of it runs on",
        ...panel,
        css: "#list{position:fixed;top:0;visibility:hidden}",
        script: `
          const { list } = window;
          list.hidden = false;
          actions.onclick = () => { count(); list.style.visibility = "visible"; list.focus(); for (const fade of list.getAnimations()) fade.cancel(); };
          list.onkeydown = () => {
            list.style.visibility = "hidden";
            list.animate([{ opacity: 1 }, { opacity: 0 }], 60_000);
            actions.focus();
          };`,
      },
      {
        name: "a menu that Escape does not close",
        script: "escape = () => {};",
        opened: 1,
        findings: ["PopupVisibility: #menu still shows after Escape"],
      },
      {
        name: "a menu that Escape replaces with an open clone",
        script: `escape = () => {
          const clone = menu.cloneNode(true);
          menu.replaceWith(clone);
          clone.showPopover();
          actions.focus();
        };`,
        opened: 1,
        findings: ["PopupVisibility: #menu still shows after Escape"],
      },
      {
        name: "a list drawn anew at each opening",
        options: { popup: "#fresh" },
        script: `actions.onclick = () => {
          count();
          const list = document.createElement("div");
          list.id = "fresh";
          list.tabIndex = -1;
          list.textContent = "Plum";
          list.style.cssText = "position:fixed;top:0";
          list.onkeydown = ({ key }) => {
            if (key !== "Escape") return;
            list.remove();
            actions.focus();
          };
          document.body.append(list);
          list.focus();
        };`,
      },
      {
        name: "a combobox that shows its list",
        ...combobox,
        css: "#list{position:fixed;top:0}",
        options: { ...listed, key: "ArrowDown" },
      },
      {
        name: "a combobox whose field is at opacity 0",
        ...combobox,
        css: "#field{opacity:0} #list{position:fixed;top:0}",
        options: { ...listed, key: "ArrowDown" },
      },
      {
        name: "a combobox whose list is not drawn",
        ...combobox,
        css: "#list{position:fixed;top:0;visibility:hidden}",
        options: { ...listed, key: "ArrowDown" },
        opened: 1,
        findings: [hidden("ArrowDown", "#list")],
      },
      {
        name: "a combobox that keeps its text after Escape, so that a key adds to it at each visit",
        ...combobox,
        css: "#list{position:fixed;top:0}",
        script: `
          const { field, list, option } = window;
          field.oninput = () => {
            count();
            list.hidden = false;
            option.hidden = !"apple".includes(field.value);
          };
          field.onkeydown = ({ key }) => { if (key === "Escape") list.hidden = true; };`,
        options: { ...listed, key: "a" },
        findings: [hidden(`a${scrolledOut}`, "#list")],
      },
      {
        name: "a listbox button that opens with ArrowDown",
        script: `
          actions.onclick = () => {};
          actions.addEventListener("keydown", ({ key }) => { if (key === "ArrowDown") show(); });`,
        options: { key: "ArrowDown" },
      },
      {
        name: "a listbox button that does not open with Enter",
        script: "actions.onclick = () => {};",
        opened: 0,
        findings: [hidden("Enter")],
      },
      {
        name: "a menu in a layer over the window",
        ...portal,
        css: "#portal{position:fixed;inset:0}",
      },
      {
        name: "a menu scaled to nothing in a layer that shows something else",
        ...portal,
        css: "#portal{position:fixed;inset:0} #menu{transform:scale(0)}",
        opened: 1,
        findings: [hidden("Enter"), lost("Enter", undrawn('div#item "Rename"'))],
      },
      {
        name: "a panel in a transparent layer",
        ...panel,
        css: "#box{position:fixed;inset:0;opacity:0}",
        opened: 1,
        findings: [hidden("Enter", "#list"), lost("Enter", undrawn('div#list "Plum"'))],
      },
      {
        name: "a menu in the top layer, which a transparent box around it does not hide",
        ...portal,
        css: "#portal{position:fixed;inset:0;opacity:0}",
      },
      {
        name: "a transparent menu in the top layer",
        css: "#menu{opacity:0}",
        opened: 1,
        findings: [hidden("Enter"), lost("Enter", undrawn('div#item "Rename"'))],
      },
      {
        name: "a modal dialog, which a transparent box around it does not hide",
        around: (trigger) =>
          `<main>${trigger}<div style="opacity:0"><dialog id="sheet"><button>Close</button></dialog></div></main>`,
        script: "actions.onclick = () => { count(); window.sheet.showModal(); };",
        options: { popup: "#sheet" },
      },
      {
        name: "a menu of which half a pixel shows",
        css: "#menu{width:0.5px;border:0;padding:0;overflow:hidden}",
        opened: 1,
        findings: [hidden("Enter"), lost("Enter", undrawn('div#item "Rename"'))],
      },
      {
        name: "a menu of which a pixel shows",
        css: "#menu{width:1px;border:0;padding:0;overflow:hidden}",
      },
      {
        name: "a panel that a box in the window clips away",
        ...panel,
        css: "#box{position:relative;height:30px;overflow:hidden} #list{position:absolute;top:40px}",
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      {
        name: "a panel that a fixed scroller clips away",
        ...boxed,
        css: `${fixedBox} #box{overflow:auto} #list{position:absolute;top:150px}`,
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      {
        name: "a fixed panel that a transformed fixed scroller clips away",
        ...boxed,
        css: `${fixedBox} #box{overflow:auto;translate:10px} #list{position:fixed;top:150px}`,
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      ...[
        "contain:layout",
        "content-visibility:auto",
        "transform-style:preserve-3d",
        "offset-path:path('M0 0L10 10')",
        "will-change:opacity,transform",
        "will-change:contain",
        "will-change:transform-style",
        "will-change:-webkit-transform",
      ].map((css) => ({
        ...boxed,
        name: `a fixed panel that a fixed scroller with ${css} clips away`,
        css: `${fixedBox} #box{overflow:auto;${css}} #list{position:fixed;top:150px}`,
        opened: 1,
        findings: [hidden("Enter", "#list")],
      })),
      {
        ...boxed,
        name: "a panel that a fixed body clips away where html keeps its own overflow",
        css: "html{overflow:hidden} body{position:fixed;top:200px;width:400px;height:100px;overflow:auto} main{height:100px} #list{position:absolute;top:150px}",
        options: { ...boxed.options, canScrollOut: false },
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      {
        name: "a fixed panel out of a fixed scroller that will only fade, which does not clip it",
        ...boxed,
        css: `${fixedBox} #box{overflow:auto;contain:size;will-change:opacity} #list{position:fixed;top:400px}`,
      },
      {
        name: "a fixed panel out of the fixed scroller that holds it, which does not clip it",
        ...boxed,
        css: `${fixedBox} #box{overflow:auto} #list{position:fixed;top:400px}`,
      },
      {
        name: "a fixed panel that a fixed scroller with will-change:offset may clip away",
        ...boxed,
        css: `${fixedBox} #box{overflow:auto;will-change:offset} #list{position:fixed;top:150px}`,
        where: "inOffsetBox",
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      ...["display:inline", "display:contents"].map((css) => ({
        ...boxed,
        name: `a fixed panel out of a fixed scroller, in a box with ${css} that no transform applies to`,
        around: (trigger: string) =>
          `<main>${trigger}</main><div id="box"><span style="${css};transform:translate(10px);will-change:transform"><div id="list" tabindex="-1" hidden>Plum</div></span></div>`,
        css: `${fixedBox} #box{overflow:auto} #list{position:fixed;top:400px}`,
      })),
      {
        name: "a panel below a fixed box that clips sideways only",
        ...boxed,
        css: `${fixedBox} #box{overflow-x:clip} #list{position:absolute;top:150px}`,
      },
      {
        name: "a panel in the margin that a fixed box leaves around what it clips",
        ...boxed,
        css: `${fixedBox} #box{overflow:clip;overflow-clip-margin:80px} #list{position:absolute;top:120px}`,
        where: "inClipMargin",
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      {
        name: "a panel that a fixed box clips away without scrolling",
        ...boxed,
        css: `${fixedBox} #box{overflow:clip} #list{position:absolute;top:150px}`,
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      ...[
        { tag: "div", attribute: ' popover="manual"', open: "showPopover" },
        { tag: "dialog", attribute: "", open: "showModal" },
      ].map(({ tag, attribute, open }) => ({
        name: `a list that an open ${tag} of the top layer clips away`,
        around: (trigger: string) =>
          `${inMain(trigger)}<${tag} id="sheet"${attribute}><div id="list">Plum</div></${tag}>`,
        css: "#sheet{position:absolute;inset:200px auto auto 0;margin:0;width:400px;height:100px;overflow:auto} #list{position:absolute;top:150px}",
        script: `actions.onclick = () => { count(); window.sheet.${open}(); };`,
        options: { popup: "#list" },
        opened: 1,
        findings: [hidden("Enter", "#list")],
      })),
      {
        name: "a menu in the top layer, which a fixed scroller around it does not clip",
        ...portal,
        css: "#portal{position:fixed;inset:0 auto auto 0;width:400px;height:20px;overflow:auto} #menu{top:400px}",
        script: `${portal.script} place = () => at(400);`,
      },
      {
        name: "a panel out of the window in a layer that fills it",
        script: `menu.innerHTML = '<div id="panel" tabindex="-1">Rename</div>';
          opened = () => window.panel.focus({ preventScroll: true });`,
        css: "#menu{width:100vw;height:100vh;border:0;background:none} #panel{position:fixed;top:-500px}",
        options: { popup: "#panel" },
        opened: 1,
        findings: [hidden("Enter", "#panel")],
      },
      {
        name: "a layer that fills the window, named in place of the panel out of it",
        script: `menu.innerHTML = '<div id="panel" tabindex="-1">Rename</div>';
          opened = () => window.panel.focus({ preventScroll: true });`,
        css: "#menu{width:100vw;height:100vh;border:0;background:none} #panel{position:fixed;top:-500px}",
      },
      {
        name: "a menu whose box has no area around an item that shows",
        css: "#menu{width:0;height:0;border:0;padding:0;overflow:visible} #item{width:80px}",
      },
      {
        name: "text directly in a wrapper that has no box, which does not count",
        ...wrapped,
        script: `${wrapped.script}
          field.addEventListener("keydown", ({ key }) => {
            if (key === "ArrowDown") wrap.replaceChildren("Plum");
          });`,
        css: "#wrap{display:contents}",
        options: wrapped.own,
        opened: 1,
        findings: [hidden("ArrowDown", "#wrap")],
      },
      {
        name: "text directly in a panel that has no height, which does not count",
        ...panel,
        css: "#list{position:fixed;top:0;height:0}",
        opened: 1,
        findings: [hidden("Enter", "#list"), lost("Enter", undrawn('div#list "Plum"'))],
      },
      {
        name: "a menu named with a sheet that stays closed",
        markup: `<div id="sheet" popover>Sheet</div>`,
        options: { popup: "#sheet, #menu" },
      },
      {
        name: "a popup that is nowhere on the page",
        options: { popup: "#absent" },
        opened: 1,
        findings: [hidden("Enter", "#absent")],
      },
      {
        name: "a focused menu item at opacity 0",
        css: "#item{opacity:0}",
        opened: 1,
        findings: [lost("Enter", undrawn('div#item "Rename"'))],
      },
      {
        name: "a focused menu item scaled to nothing",
        css: "#item{transform:scale(0)}",
        opened: 1,
        findings: [lost("Enter", undrawn('div#item "Rename"'))],
      },
      {
        name: "a focused menu item of no size that hides its label",
        css: "#item{width:0;height:0;overflow:hidden}",
        script: `item.innerHTML = "<span>Rename</span>"; item.ariaLabel = "Rename";`,
        opened: 1,
        findings: [lost("Enter", undrawn('div#item "Rename"'))],
      },
      ...["overflow-x:clip", "contain:paint", "content-visibility:auto"].map((css) => ({
        name: `a focused menu item of no width with ${css}, which hides its label`,
        css: `#item{width:0;height:40px;${css}}`,
        script: `item.innerHTML = "<span>Rename</span>"; item.ariaLabel = "Rename";`,
        opened: 1,
        findings: [lost("Enter", undrawn('div#item "Rename"'))],
      })),
      {
        // The audit does not follow a child out of a box that clips.
        name: "a focused menu item that clips and holds a fixed label outside of it",
        css: "#item{width:0;height:0;overflow:hidden} #label{position:fixed;top:200px}",
        script: `item.innerHTML = '<span id="label">Rename</span>'; item.ariaLabel = "Rename";`,
        opened: 1,
        findings: [lost("Enter", undrawn('div#item "Rename"'))],
      },
      {
        name: "a focused inline button of no size that hides its label",
        script: `item.outerHTML = '<button id="button" aria-label="Rename" style="display:inline;width:0;height:0;padding:0;border:0;overflow:hidden;outline:none"><span>Rename</span></button>';
          opened = () => window.button.focus({ preventScroll: true });`,
        css: "#menu{width:80px;height:40px}",
        opened: 1,
        findings: [lost("Enter", undrawn('button#button "Rename"'))],
      },
      {
        name: "a focused drawing of no size that hides its shape",
        script: `item.outerHTML = '<svg id="drawing" aria-label="Rename" tabindex="-1" width="0" height="0"><rect width="50" height="50"/></svg>';
          opened = () => window.drawing.focus({ preventScroll: true });`,
        css: "#menu{width:80px;height:40px}",
        opened: 1,
        findings: [lost("Enter", undrawn('svg#drawing "Rename"'))],
      },
      {
        // The audit reads the focused element's own box, not what clips it.
        name: "a focused menu item that a box of no size around it hides",
        css: "#menu{width:80px;height:40px} #wrap{width:0;height:0;overflow:hidden} #item{width:60px;height:20px}",
        script: `item.outerHTML = '<div id="wrap">' + item.outerHTML + "</div>";
          opened = () => window.item.focus({ preventScroll: true });`,
      },
      // The audit does not follow a child out of a box that clips: this trigger still shows.
      ...["block", "inline"].map((display) => ({
        name: `a menu whose trigger, a button with display:${display}, clips and holds a fixed label that stays in the window`,
        css: `#actions{display:${display};overflow:hidden} #label{position:fixed;top:100px}`,
        around: () => inMain(flat.label),
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      })),
      ...[
        { css: "overflow:hidden", mark: "float:left" },
        { css: "overflow:clip", mark: "position:absolute" },
        { css: "contain:paint", mark: "float:left" },
      ].map(({ css, mark }) => ({
        name: `a focused inline menu item, whose ${css} clips nothing, around a mark with ${mark}`,
        css: `#item{display:inline;${css}} #menu{width:80px;height:40px} #mark{${mark};width:60px;height:30px}`,
        script: `item.innerHTML = '<b id="mark"></b>'; item.ariaLabel = "Rename";`,
      })),
      {
        name: "a focused menu item of no size, whose label is in a wrapper without a box to clip it",
        css: "#item{width:0;height:0} #wrap{display:contents;overflow:hidden}",
        script: `item.innerHTML = '<div id="wrap"><span>Rename</span></div>';`,
      },
      {
        name: "a focused menu item of no size around a label that shows",
        css: "#item{width:0;height:0}",
        script: `item.innerHTML = "<span>Rename</span>";`,
      },
      {
        name: "a native checkbox scaled to nothing behind its drawn mark",
        css: "#check{transform:scale(0)}",
        script: checkbox,
      },
      {
        name: "a native checkbox at opacity 0 behind its drawn mark",
        css: "#check{opacity:0}",
        script: checkbox,
      },
      {
        name: "a native checkbox at opacity 0 whose mark is transparent too",
        css: "#check,#label{opacity:0}",
        script: checkbox,
        opened: 1,
        findings: [lost("Enter", undrawn("input#check"))],
      },
      {
        name: "a menu whose trigger holds a transparent tip that stays in the window",
        css: "#label{position:fixed;top:100px;opacity:0}",
        around: () => inMain(flat.label),
      },
      {
        name: "a menu under a trigger below the fold",
        css: "main{padding-top:1500px}",
      },
      {
        name: "a menu that follows a trigger that had the focus out of the window",
        script: `${follows}
          actions.focus();
          scrollTo(0, 900);`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      ...(["open", "closed"] as const).map((mode) => {
        const { around, script } = delegating(mode);

        return {
          name: `a menu that follows a trigger that had the focus in its ${mode} shadow root out of the window`,
          around,
          script: `${follows} ${script}`,
          findings: [hidden(`Enter${scrolledOut}`)],
        };
      }),
      {
        name: "a menu hidden with a trigger that a page scrolls out by its last pixel",
        css: "main{height:calc(100vh + 40px)}",
        script: hidesWithTrigger,
        findings: [hidden(`Enter${scrolledOut}`), lost(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows its trigger at the end of a page that adds rows below it",
        css: "main{height:auto;padding-top:100vh}",
        markup: `<div id="rows"></div><p id="end">More</p>`,
        script: `${follows}
          const { rows, end } = window;
          ${grows}
          new IntersectionObserver(([{ isIntersecting }]) => {
            if (isIntersecting && rows.childElementCount < 60) setTimeout(grow, 300);
          }).observe(end);`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows its trigger out of a scroller that grows once the page scrolls",
        css: "body{height:calc(100vh + 30px)} main{height:100px;overflow:auto} #rest{height:60px}",
        around: (trigger) => inMain(`${trigger}<div id="rest"></div>`),
        script: `${follows}
          const { rest } = window;
          addEventListener("scroll", () => { if (scrollY > 0) rest.style.height = "2000px"; });`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows its trigger out of a full scroller that adds rows after the focus",
        css: "body{overflow:hidden} main{height:100px;overflow:auto} #rest{height:60px}",
        around: (trigger) => inMain(`${trigger}<div id="rest"></div>`),
        script: `${follows}
          const { rest } = window;
          actions.addEventListener("focus", () => setTimeout(() => { rest.style.height = "2000px"; }, 500));`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows a trigger fixed in an app that a sticky section carries away",
        css: "body{height:300vh} #tall{height:1500px} section{position:sticky;top:0;height:400px} #app{transform:translate(0);height:400px} header{position:fixed;top:0}",
        around: (trigger) =>
          `<div id="tall"><section><div id="app"><header>${trigger}</header></div></section></div>`,
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows a trigger fixed in an app whose page adds rows after the focus",
        css: "#app{transform:translate(0);height:400px} header{position:fixed;top:0}",
        around: (trigger) => `<div id="app"><header>${trigger}</header></div><div id="rest"></div>`,
        script: `${follows}
          const { rest } = window;
          actions.addEventListener("focus", () => setTimeout(() => { rest.style.height = "3000px"; }, 500));`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows a trigger which a scroll moves to another scroller",
        css: "body{overflow:hidden}",
        around: (trigger) => `<x-shell id="shell">${trigger}</x-shell>`,
        script: `${follows}
          const root = window.shell.attachShadow({ mode: "open" });
          root.innerHTML = \`
            <style>div{height:100px;overflow:auto} p{height:80px;margin:0} div + div p{height:2000px}</style>
            <div><slot></slot><p></p></div>
            <div><slot name="long"></slot><p></p></div>\`;
          root.querySelector("div").onscroll = () => { actions.slot = "long"; };`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu kept in the window, whose trigger leaves its scroller by one pixel",
        css: "body{overflow:hidden} main{height:100px;overflow:auto} main::after{content:'';display:block;height:100px} #actions{margin-top:-39px}",
      },
      {
        name: "a menu that follows a trigger in the sticky header of a list without end",
        css: `${sticky} main{height:200vh}`,
        around: headed,
        markup: `<div id="rows"></div>`,
        script: `${follows}
          const { rows } = window;
          ${grows}
          addEventListener("scroll", () => {
            if (scrollY + innerHeight > document.documentElement.scrollHeight - 100) grow();
          });`,
        options: inWindow,
        opened: 1,
      },
      {
        name: "a menu that follows its trigger out of a scroller drawn at a third of its size",
        css: "body{overflow:hidden} main{height:100vh;overflow:auto;transform:scale(.3);transform-origin:0 0} main::after{content:'';display:block;height:9000px} #item{height:300px}",
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that scrolls away with the page, which stays while the box in it takes the trigger out",
        css: "body{padding-bottom:300vh} main{height:100px;overflow:auto} main::after{content:'';display:block;height:300vh} #menu{position:absolute}",
      },
      {
        name: "a menu that follows a sticky header that leaves with a box of a hundred windows",
        css: `${sticky} main{height:10000vh} #app{margin-bottom:300vh}`,
        around: (trigger) => `<div id="app">${headed(trigger)}</div>`,
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        // Chromium and Firefox scroll this window. The audit takes it as locked, as WebKit does.
        name: "a menu that follows its trigger in a contained body that hides its overflow",
        css: "body{overflow:hidden;contain:layout}",
        script: follows,
        options: inWindow,
        opened: 1,
      },
      {
        name: "a menu that follows a sticky header that leaves with its box",
        css: `${sticky} main{height:200px} #app{margin-bottom:300vh}`,
        around: (trigger) => `<div id="app">${headed(trigger)}</div>`,
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows its trigger out of a page that body scrolls",
        css: "html,body{height:100%} html{overflow:hidden} body{overflow:auto}",
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows its trigger out of a page that html clips sideways, where body locks nothing",
        css: "html{overflow-x:clip} body{overflow:hidden}",
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows its trigger out of an app's own scroller",
        css: "body{overflow:hidden;height:100vh} main{height:100vh;overflow:auto} main::after{content:'';display:block;height:300vh}",
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu kept in the window of an app's own scroller",
        css: "body{overflow:hidden;height:100vh} main{height:100vh;overflow:auto} main::after{content:'';display:block;height:300vh}",
      },
      {
        name: "a menu hidden with a trigger that a short scroller moves by 60px",
        css: "body{overflow:hidden;height:100vh} main{height:40px;overflow:auto} main::after{content:'';display:block;height:60px} #actions{display:block;height:40px}",
        script: hidesWithTrigger,
        findings: [hidden(`Enter${scrolledOut}`), lost(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu of which a part shows, as far as a short scroller moves its trigger",
        css: "body{overflow:hidden;height:100vh} main{height:40px;overflow:auto} main::after{content:'';display:block;height:60px} #actions{display:block;height:40px} #item{height:200px}",
        script: follows,
      },
      {
        name: "a menu that stays while a fixed scroller takes its trigger out",
        css: "body{overflow:hidden} main{position:fixed;top:200px;width:400px;height:100px;overflow:auto} main::after{content:'';display:block;height:120px}",
      },
      {
        name: "a menu that follows its trigger out of a scroller on a long page that both scroll smoothly",
        css: "html,main{scroll-behavior:smooth} body{padding-bottom:300vh} main{height:100px;overflow:auto} main::after{content:'';display:block;height:300vh}",
        script: follows,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that the browser hides once a scroller clips its anchor away",
        css: `${anchored} ${scrolledBox}`,
        where: "withAnchor",
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu hidden with its anchor whose item takes no pointer",
        css: `${anchored} ${scrolledBox} #item{pointer-events:none}`,
        where: "withAnchor",
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that stays in the window without its anchor",
        css: `${anchored} ${scrolledBox} #menu{position-visibility:always}`,
      },
      {
        name: "a menu that the browser hides because it does not fit",
        css: "#menu{height:3000px;position-visibility:no-overflow}",
        script: "place = () => {};",
        where: "whereCut",
        opened: 1,
        findings: [hidden("Enter")],
      },
      {
        name: "a menu that the browser hides once a scroller clips away the trigger that opened it",
        css: `${scrolledBox} #menu{inset:auto;position-area:bottom;align-self:end}`,
        script: `
          place = () => {};
          menu.showPopover = () => HTMLElement.prototype.showPopover.call(menu, { source: actions });`,
        where: "withSource",
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a panel in the page that the browser hides once a scroller clips its anchor away",
        ...boxed,
        css: `${scrolledBox} #actions{anchor-name:--a} #list{position:fixed;top:200px;position-anchor:--a;left:anchor(left)}`,
        findings: [hidden(`Enter${scrolledOut}`, "#list")],
      },
      {
        name: "a menu that the browser hides because the anchor it names is missing",
        css: "#menu{left:anchor(--absent left,0px);position-visibility:anchors-valid}",
        where: "withoutAnchor",
        opened: 1,
        findings: [hidden("Enter")],
      },
      {
        name: "a menu that stays in the window though the anchor it names is missing",
        css: "#menu{left:anchor(--absent left,0px);position-visibility:always}",
      },
      {
        name: "an anchored menu under a layer",
        css: `${anchored} #layer{width:100vw;height:100vh}`,
        markup: `<div id="layer" popover="manual">Saved</div>`,
        script: "opened = () => { window.layer.hidePopover(); window.layer.showPopover(); };",
      },
      {
        name: "an anchored menu that takes no pointer",
        css: `${anchored} #menu{pointer-events:none}`,
      },
      {
        name: "an anchored menu cut to its corner",
        css: `${anchored} #menu{width:100px;height:100px;clip-path:polygon(0 0,20px 0,20px 20px,0 20px)}`,
      },
      {
        name: "an anchored text whose middle line is short",
        around: (trigger) =>
          `${inMain(trigger)}<div id="list" hidden><span id="text">A<br>B<br>Wide bottom line here</span></div>`,
        css: "#actions{anchor-name:--a} #list{position:fixed;top:0;left:0;width:200px;line-height:60px} #text{position-anchor:--a;background:yellow}",
        script: toggled,
        options: { popup: "#text" },
      },
      {
        name: "a drawing of a ring that the browser would hide where it does not fit",
        around: (trigger) =>
          `${inMain(trigger)}<div id="list" hidden><svg id="ring" width="100" height="100"><path fill="blue" fill-rule="evenodd" d="M0,0 H100 V100 H0 Z M20,20 V80 H80 V20 Z"/></svg></div>`,
        css: "#ring{position:fixed;top:0;left:0;position-visibility:no-overflow;pointer-events:none} path{pointer-events:visiblePainted}",
        script: toggled,
        options: { popup: "#ring" },
      },
      {
        name: "an anchored list that is inert",
        ...combobox,
        css: anchoredList,
        script: `${combobox.script} list.inert = true;`,
        options: { ...listed, key: "ArrowDown" },
      },
      {
        ...modal,
        name: "an anchored list above the modal dialog of its trigger",
        script: `${modal.script} sheet.showModal();`,
        options: { ...listed, ...inWindow, key: "ArrowDown" },
        opened: 1,
      },
      {
        name: "a list that the browser hides in the upper one of two modal dialogs",
        css: tall,
        around: (trigger) =>
          `<main><dialog id="below">Below</dialog><dialog id="sheet">${trigger}<div id="list" hidden>Plum</div></dialog></main>`,
        script: `${toggled}
          actions.addEventListener("keydown", (event) => {
            if (event.key === "Escape") event.preventDefault();
          });
          window.below.showModal();
          window.sheet.showModal();`,
        options: { popup: "#list", ...inWindow },
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      {
        name: "a list that the browser hides in a modal dialog opened from another",
        css: tall,
        around: (trigger) =>
          `<main><dialog id="sheet">${trigger}</dialog><dialog id="above"><div id="list">Plum</div></dialog></main>`,
        script: `
          actions.onclick = () => { count(); window.above.showModal(); };
          window.sheet.showModal();`,
        options: { popup: "#list", ...inWindow },
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      {
        ...modal,
        name: "an anchored list above a modal dialog in a shadow root",
        script: `${modal.script}
          const host = document.createElement("div");
          const root = host.attachShadow({ mode: "open" });
          sheet.replaceWith(host);
          host.append(field);
          root.innerHTML = "<dialog><slot></slot></dialog>";
          root.firstChild.showModal();`,
        options: { ...listed, ...inWindow, key: "ArrowDown" },
        opened: 1,
      },
      {
        name: "a list in a shadow root that the browser would hide where it does not fit",
        ...combobox,
        css: "",
        script: `${combobox.script} ${shadowList("")}`,
        options: { ...listed, key: "ArrowDown" },
      },
      {
        name: "a list in a shadow root that the browser hides because it does not fit",
        ...combobox,
        css: "",
        script: `${combobox.script} ${shadowList("height:3000px")}`,
        options: { ...listed, key: "ArrowDown" },
        opened: 1,
        findings: [hidden("ArrowDown", "#list")],
      },
      {
        // The dialog makes the list inert, so that no hit test tells whether the browser hides it.
        ...modal,
        name: "a list beside the modal dialog of its trigger, whether the browser hides it or not",
        css: "#list{position:fixed;margin:0;top:0;height:3000px;position-visibility:no-overflow}",
        script: `${modal.script} sheet.showModal();`,
        options: { ...listed, ...inWindow, key: "ArrowDown" },
        opened: 1,
      },
      {
        name: "a list that the browser hides in a modal dialog of an inert page",
        css: tall,
        around: (trigger) =>
          `<main inert><dialog id="sheet">${trigger}<div id="list" hidden>Plum</div></dialog></main>`,
        script: `${toggled}
          actions.addEventListener("keydown", (event) => {
            if (event.key === "Escape") event.preventDefault();
          });
          window.sheet.showModal();`,
        options: { popup: "#list", ...inWindow },
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      {
        name: "a list beside the modal dialog that its key opens with the focus on nothing",
        css: "#list{position:fixed;inset:0 auto auto 0;position-visibility:no-overflow}",
        around: (trigger) =>
          `${inMain(trigger)}<dialog id="sheet">Sheet</dialog><div id="list" hidden>Plum</div>`,
        script: `
          const { list, sheet } = window;
          actions.onclick = () => {
            count();
            list.hidden = false;
            sheet.showModal();
            document.activeElement.blur();
          };
          sheet.onclose = () => { list.hidden = true; };`,
        options: { popup: "#list" },
        opened: 1,
        findings: [lost("Enter")],
      },
      {
        name: "a list that takes no pointer around a mark that the browser hides for its own reason",
        css: `#list{position:fixed;inset:50px auto auto 100px;width:100px;height:60px;pointer-events:none;position-visibility:no-overflow} ${tallMark}`,
        around: (trigger) =>
          `${inMain(trigger)}<div id="list" hidden>Plum<div id="mark">New</div></div>`,
        script: toggled,
        options: { popup: "#list" },
      },
      {
        name: "a wrapper without a box around a list that takes no pointer and a mark that the browser hides",
        css: `#wrap{position:fixed;top:50px;left:100px;pointer-events:none;position-visibility:no-overflow} #list:not([hidden]){display:contents} ${tallMark}`,
        around: (trigger) =>
          `${inMain(trigger)}<div id="list" hidden><div id="wrap">Plum</div><div id="mark">New</div></div>`,
        script: toggled,
        options: { popup: "#list" },
      },
      {
        name: "a list that the browser hides and that takes no pointer, by an item that takes it",
        css: `${tall} #list{pointer-events:none} #option{pointer-events:auto}`,
        around: (trigger) =>
          `${inMain(trigger)}<div id="list" hidden><div id="option">Plum</div></div>`,
        script: toggled,
        options: { popup: "#list" },
        opened: 1,
        findings: [hidden("Enter", "#list")],
      },
      {
        // Its box reaches 10px into the window, and none of what it paints does.
        name: "a turned menu whose box crosses the corner of the window",
        css: "#menu{box-sizing:border-box;width:100px;height:100px;left:-110px;rotate:45deg}",
        script: "place = () => at(-110);",
      },
      {
        name: "a focused menu item at opacity 0 in a shadow root",
        script: `
          const root = item.attachShadow({ mode: "open" });
          root.innerHTML = '<div id="inner" tabindex="-1" style="opacity:0">Rename</div>';
          opened = () => root.firstChild.focus({ preventScroll: true });`,
        opened: 1,
        findings: [lost("Enter", undrawn('div#inner "Rename"'))],
      },
      {
        name: "a menu that follows its trigger, a drawing, out of the window",
        around: () =>
          inMain(
            '<svg id="actions" role="button" aria-label="Actions" tabindex="0" height="40"><rect width="40" height="40"/></svg>',
          ),
        script: `${follows}
          actions.addEventListener("keydown", ({ key }) => { if (key === "Enter") show(); });`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu on a page whose progress bar the scroll drives",
        css: "@keyframes fill{from{scale:0 1}} #bar{position:fixed;inset:auto 0 0;height:4px;background:blue;animation:fill 1s linear;animation-timeline:scroll()}",
        markup: `<div id="bar"></div>`,
      },
      {
        // The audit scrolls by script, as no reader can here.
        name: "a menu that follows its trigger on a page that takes no wheel",
        script: `${follows}
          addEventListener("wheel", (event) => event.preventDefault(), { passive: false });`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu button that opens a new window",
        script: `actions.onclick = () => { count(); open("about:blank"); };`,
        opened: 1,
        findings: [hidden("Enter")],
      },
      {
        name: "a panel in a transparent wrapper that has no box",
        ...panel,
        css: "#box{display:contents;opacity:0} #list{position:fixed;top:0}",
      },
      {
        name: "a list that a script moves out of the window in a wrapper that has no box",
        ...wrapped,
        script: `${wrapped.script}
          field.addEventListener("keydown", ({ key }) => {
            const { firstChild } = wrap;
            const move = (top) => {
              firstChild.style.top = top + "px";
              if (top > -50) requestAnimationFrame(() => move(top - 20));
            };
            if (key === "ArrowDown") move(150);
          });`,
        options: wrapped.own,
        opened: 1,
        findings: [hidden("ArrowDown", "#wrap")],
      },
      {
        name: "a menu with a mark that turns for ever",
        css: "@keyframes turn{to{transform:rotate(1turn)}} #mark{width:20px;height:10px;animation:turn 1s linear infinite}",
        script: `item.innerHTML = '<div id="mark"></div>';`,
      },
      {
        ...wrapped,
        name: "a list beside a mark that turns for ever, in a wrapper that has no box",
        css: `${turn} #mark{position:fixed;top:80px;width:40px;height:10px}`,
        script: `${wrapped.script}
          field.addEventListener("keydown", ({ key }) => {
            if (key !== "ArrowDown") return;
            wrap.insertAdjacentHTML("afterbegin", '<div id="mark"></div>');
            wrap.lastChild.style.top = "0px";
          });`,
        options: wrapped.own,
      },
      {
        name: "a menu whose trigger has no height and holds a mark that turns for ever",
        css: `${turn} ${flat.css} #mark{display:block;width:40px;height:10px}`,
        around: () =>
          inMain('<button id="actions"><span id="label">Actions</span><i id="mark"></i></button>'),
      },
      {
        name: "a menu whose color changes for ever while a script moves it out of the window",
        css: "@keyframes glow{to{background-color:#def}} #menu{animation:glow 1s linear infinite}",
        script: `
          const move = (top) => {
            at(top);
            if (top > -60) requestAnimationFrame(() => move(top - 10));
          };
          place = () => move(150);`,
        opened: 1,
        findings: [hidden("Enter")],
      },
      {
        name: "a menu that an animation ends at opacity 0, beside a form named timeline",
        markup: '<form name="timeline"></form>',
        script: `opened = () => menu.animate(
          [{ opacity: 1 }, { opacity: 0 }],
          { duration: 600, easing: "steps(1)", fill: "forwards" },
        );`,
        opened: 1,
        findings: [hidden("Enter"), lost("Enter", undrawn('div#item "Rename"'))],
      },
      {
        name: "a menu that opens with Escape and closes with it",
        script: `actions.addEventListener("keydown", ({ key }) => {
          if (key === "Escape") show();
        });`,
        options: { key: "Escape" },
      },
      {
        name: "a menu button that does not open with Escape",
        options: { key: "Escape" },
        opened: 0,
        findings: [hidden("Escape")],
      },
      ...[
        { when: "at each scroll", on: "scroll" },
        { when: "when it takes the focus", on: "focusin" },
      ].map(({ when, on }) => ({
        ...boxed,
        name: `a list that follows its trigger, which the page draws anew ${when}, out of the window`,
        css: "#list{position:fixed}",
        script: `
          const { list } = window;
          let isDrawing = false;
          addEventListener("${on}", () => {
            const old = document.querySelector("#actions:focus");
            if (!old || isDrawing) return;
            isDrawing = true;
            old.replaceWith(old.cloneNode(true));
            document.querySelector("#actions").focus({ preventScroll: true });
            isDrawing = false;
          });
          addEventListener("click", ({ target }) => {
            count();
            list.hidden = false;
            list.style.top = target.getBoundingClientRect().bottom + "px";
          });
          addEventListener("keydown", ({ key }) => { if (key === "Escape") list.hidden = true; });`,
        findings: [hidden(`Enter${scrolledOut}`, "#list")],
      })),
      {
        name: "a menu that follows its trigger on a page that takes back its first scroll only",
        script: `${follows}
          addEventListener("scroll", () => scrollTo(0, 0), { once: true });`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu that follows its trigger out of a page, in a box that takes each scroll back",
        css: `${scrolledBox} body{padding-bottom:300vh}`,
        script: `${follows}
          const main = actions.parentNode;
          main.onscroll = () => main.scrollTo(0, 0);`,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu on a page that draws a scrolled list anew",
        markup: `<div id="wrap"><div id="box" style="height:50px;overflow:auto"><p style="height:500px"></p></div></div>`,
        script: `
          const { box, wrap } = window;
          box.scrollTo(0, 100);
          closed = () => {
            actions.focus({ preventScroll: true });
            wrap.innerHTML = wrap.innerHTML;
          };`,
      },
      {
        // Chromium and Firefox paint nothing of it.
        name: "a menu that turns its back to the reader",
        css: "#menu{transform:rotateY(180deg);backface-visibility:hidden}",
      },
      ...[
        {
          css: "display:none",
          open: 'list.style.display = "inline";',
          close: "list.style = null;",
        },
        {
          css: "",
          open: 'list.removeAttribute("display");',
          close: 'list.setAttribute("display", "none");',
        },
      ].map(({ css, open, close }) => ({
        name: `a group of a drawing that is closed by its ${css === "" ? "attribute" : "style"}`,
        css: `#drawing{position:fixed;top:0;left:0} #list{${css}}`,
        around: (trigger: string) =>
          `${inMain(trigger)}<svg id="drawing"><g id="list" display="none"><rect width="100" height="50"/></g></svg>`,
        script: `
          const { list } = window;
          actions.onclick = () => { count(); ${open} };
          actions.onkeydown = ({ key }) => { if (key === "Escape") { ${close} } };`,
        options: { popup: "#list" },
      })),
      {
        ...growing,
        name: "a menu that follows its trigger, which a scroller that grows without end holds, out of the page",
        script: follows + growing.script,
        findings: [hidden(`Enter${scrolledOut}`)],
      },
      {
        ...vanishing,
        name: "a menu that does not open from a trigger that a scroll makes transparent in place",
        script: `${vanishing.script}
          actions.onclick = () => { if (scrollY > 20) count(); else show(); };`,
        findings: [
          hidden(`Enter${scrolledOut}`),
          lost(`Enter${scrolledOut}`, undrawn('button#actions "Actions"')),
        ],
      },
      {
        ...bar,
        name: "a list hidden with a trigger that a fixed scroller takes out, on a page whose scroll takes the focus",
        markup: beside,
        script: `${showsWithTrigger} addEventListener("scroll", () => actions.blur());`,
        options: { popup: "#list" },
        findings: [hidden(`Enter${scrolledOut}`, "#list")],
      },
      {
        ...bar,
        name: "a list hidden with a trigger that a fixed scroller takes out and a scroll of the page brings back",
        markup: beside,
        script: `${showsWithTrigger}
          addEventListener("scroll", () => header.scrollTo(0, scrollY > 0 ? 0 : 60));`,
        options: { popup: "#list" },
        findings: [hidden(`Enter${scrolledOut}`, "#list")],
      },
      {
        // The first scroll of the window does not move the trigger, so the check goes no further.
        name: "a menu beside a scroller that takes its trigger out and sticks for longer than a window",
        css: `article{height:400vh} header{position:sticky;top:0;height:100px;overflow:auto} header::after{content:'';display:block;height:120px}`,
        around: (trigger) => `<article><header>${trigger}</header></article><main></main>`,
        script: "place = () => at(actions.parentNode.getBoundingClientRect().bottom);",
      },
      {
        name: "a menu hidden with a trigger that keeps the focus out of the window, but no further away",
        script: `${hidesWithTrigger}
          addEventListener("scroll", () => { if (scrollY > 200) actions.blur(); });`,
        findings: [hidden(`Enter${scrolledOut}`), lost(`Enter${scrolledOut}`)],
      },
      {
        name: "a menu whose trigger loses the focus when the page scrolls",
        script: `${follows} addEventListener("scroll", () => actions.blur());`,
        options: inWindow,
        opened: 1,
      },
      {
        // The wait for the focus takes seven frames and the one for rows 26, the last ones of which
        // are after its second. The page gets longer in its last frame, once that has begun.
        name: "a menu on a page that gets longer in the last frame of the wait for rows",
        css: "main{height:50px}",
        script: `
          ${frames}
          const main = document.querySelector("main");
          const put = { short: () => {}, long: () => { main.style.height = "300vh"; } };
          play({ from: "short", steps: [{ frame: 33, moment: "resize", state: "long" }] }, put);`,
      },
    ];

    it.effect.each(cases)(
      "reads $name",
      ({ options: own, findings = [], opened: times = 2, where, ...fixture }) =>
        Effect.gen(function* () {
          const page = yield* opened();
          const isShown = where !== undefined && (yield* isPainted(page, engineHides[where]));
          const { css = "" } = fixture;
          yield* menuPage(page, { ...fixture, css: `${button} ${css}` });

          const found = yield* Audit.popup({ ...options, ...own }).pipe(
            Effect.provide(hosted(page)),
          );

          expect(found.map(({ _tag, property }) => `${_tag}: ${property}`)).toEqual(
            isShown ? [] : findings,
          );

          const seen = yield* Effect.promise(() =>
            page.evaluate(() => ({
              opened: Number(document.body.dataset["opened"] ?? 0),
              keys: Number(document.body.dataset["keys"] ?? 0),
            })),
          );

          expect(seen.opened).toBe(isShown ? 2 : times);
          expect(seen.keys).toBeGreaterThan(0);
        }),
    );

    it.effect("refuses a stationary menu whose focused item keeps moving", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          css: "main{height:auto} #menu{width:120px;height:60px;overflow:hidden} #item{position:relative}",
          script: `
            ${frames}
            opened = () => {
              let now = Math.round(performance.now());
              performance.now = () => now;
              onFrames((count) => {
                if (!menu.matches(":popover-open")) {
                  now += 50;
                  return;
                }
                now += 250;
                item.style.top = count % 2 === 0 ? "0px" : "4px";
              });
            };`,
        });

        const refused = yield* rejected(
          Audit.popup({ ...options, ...inWindow }).pipe(Effect.provide(hosted(page))),
          "a focused item that keeps moving inside a stationary menu",
        );

        expect(refused).toBeInstanceOf(Audit.AuditError);
        expect(refused.reason._tag).toBe("PopupCheckFailed");
        expect(refused.message).toBe(
          "Cannot check the popup. The page did not come to rest within 5 seconds after Enter",
        );
      }),
    );

    // What the page of a sweep can be, and what the check reports of each. The box around the list
    // cuts it away.
    const reports = {
      shown: [],
      nothing: [lost("Enter")],
      beside: [],
      closed: [hidden("Enter", "#list")],
      "cut and nothing": [hidden("Enter", "#list"), lost("Enter")],
      gone: [],
      "gone and nothing": [lost("Escape")],
      "gone and beside": [],
      reopened: ["PopupVisibility: #list still shows after Escape"],
    };

    type State = keyof typeof reports;

    const swept: ReadonlyArray<{
      readonly key: "Enter" | "Escape";
      readonly cells: ReadonlyArray<Cell<State>>;
    }> = [
      {
        key: "Enter",
        cells: [
          ...leaving({ from: "shown", to: "nothing", at: observers }),
          ...leaving({ from: "shown", to: "closed", at: observers }),
          // The list and the button beside it are both fine, so the button is left in the next frame.
          ...leaving({ from: "shown", to: "beside", next: "nothing", at: observers }),
          ...arriving({ from: "nothing", to: "shown", at: observers }),
          ...arriving({ from: "closed", to: "shown", at: observers }),
          // Two faults, of which one is over in this frame and the other in the next. Where the last
          // reading of the wait still finds the first of them, both are reported.
          ...arriving({
            from: "cut and nothing",
            to: "nothing",
            next: "shown",
            at: ["callback", "resize"],
          }),
        ],
      },
      {
        key: "Escape",
        cells: [
          ...leaving({ from: "gone", to: "gone and nothing", at: observers }),
          ...leaving({ from: "gone", to: "reopened", at: observers }),
          ...leaving({
            from: "gone",
            to: "gone and beside",
            next: "gone and nothing",
            at: observers,
          }),
          ...arriving({ from: "gone and nothing", to: "gone", at: observers }),
          ...arriving({ from: "reopened", to: "gone", at: observers }),
        ],
      },
    ];

    // The check waits as the one of the focus does, which audit-focus.ts sweeps. These are the cells
    // in which it decides from something else: whether the popup is drawn and shows, also once
    // Escape has closed it.
    describe.each(swept)("changes after $key from", ({ key, cells }) => {
      for (const { name, from, steps, isAnimated, truth } of cells)
        it.effect(name, () =>
          Effect.gen(function* () {
            const page = yield* opened();
            yield* menuPage(page, {
              ...panel,
              css: "main{height:auto} #box{position:fixed;top:0;overflow:clip} #list{height:40px}",
              markup: '<button id="other">Other</button>',
              script: `
                ${frames}
                const { box, list } = window;
                const opens = (isOpen) => {
                  box.style.height = "";
                  list.hidden = !isOpen;
                  (isOpen ? list : actions).focus({ preventScroll: true });
                };
                const leave = () => document.activeElement.blur();
                const put = {
                  shown: () => opens(true),
                  nothing: () => { opens(true); leave(); },
                  beside: () => { opens(true); window.other.focus({ preventScroll: true }); },
                  closed: () => opens(false),
                  "cut and nothing": () => { put.nothing(); box.style.height = "0"; },
                  gone: () => opens(false),
                  "gone and nothing": () => { opens(false); leave(); },
                  "gone and beside": () => { opens(false); window.other.focus({ preventScroll: true }); },
                  reopened: () => { opens(true); actions.focus({ preventScroll: true }); },
                };
                const swept = () => play(${JSON.stringify({ from, steps, isAnimated })}, put);
                actions.onclick = ${key === "Enter" ? "swept" : "put.shown"};
                document.addEventListener("keydown", ({ key }) => {
                  if (key === "Escape") ${key === "Escape" ? "swept" : "put.closed"}();
                });`,
            });

            const found = yield* Audit.popup({ ...options, ...panel.options, ...inWindow }).pipe(
              Effect.provide(hosted(page)),
            );

            expect(found.map(({ _tag, property }) => `${_tag}: ${property}`)).toEqual(
              reports[truth[0]],
            );
          }),
        );
    });

    it.effect("says in GeometryFailed what the window did not show", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        const check = Audit.checkPopup(options).pipe(Effect.provide(hosted(page)));
        yield* menuPage(page, {});
        yield* check;

        yield* menuPage(page, { script: hidesWithTrigger });
        const away = yield* rejected(check, "a menu hidden with its trigger");
        expect(away.message).toBe(
          [
            'PopupVisibility (keyboard) button#actions "Actions": no part of #menu shows in the window after Enter, with the trigger scrolled out',
            'KeyboardNavigation (keyboard) button#actions "Actions": the focus is on nothing after Enter, with the trigger scrolled out',
          ].join("\n"),
        );

        yield* menuPage(page, { script: "escape = () => {};" });
        const stuck = yield* rejected(check, "a menu that Escape does not close");
        expect(stuck.message).toBe(
          'PopupVisibility (keyboard) button#actions "Actions": #menu still shows after Escape',
        );
      }),
    );

    // What an audit could leave behind.
    const left = (page: Page) =>
      Effect.promise(() =>
        page.evaluate(() => ({
          open: [...document.querySelectorAll(":popover-open, dialog[open]")].map(({ id }) => id),
          beside: [...document.documentElement.children].map((node) => node.localName),
          height: document.documentElement.scrollHeight - innerHeight,
          scrolled: [...document.querySelectorAll("*")].flatMap((node) => {
            // A field of a form may be named scrollTop.
            const member = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop");
            const top = Number(member?.get?.call(node));

            return top === 0 ? [] : [`${node.nodeName.toLowerCase()} ${top}`];
          }),
          focus: document.activeElement?.id,
        })),
      );

    // Interrupts a check that a press of a key holds: the page hears the key after the interruption.
    const interruptedAt = Effect.fn(function* (
      page: Page,
      { own, key, times = 1 }: { own?: Partial<Audit.PopupOptions>; key: string; times?: number },
    ) {
      const pressing = yield* Deferred.make<void>();
      let release = () => {};

      const released = new Promise<void>((resolve) => {
        release = resolve;
      });

      let presses = 0;

      const watched = driven(page, {
        keyboard: {
          up: page.keyboard.up.bind(page.keyboard),
          press: async (name) => {
            if (name === key) presses++;

            if (name === key && presses === times) {
              Deferred.doneUnsafe(pressing, Effect.void);
              await released;
            }

            await page.keyboard.press(name);
          },
        },
      });

      const fiber = yield* Audit.popup({ ...options, ...own }).pipe(
        Effect.provide(hosted(watched)),
        Effect.forkChild,
      );

      yield* Deferred.await(pressing);

      const interruption = yield* Effect.forkChild(Fiber.interrupt(fiber), {
        startImmediately: true,
      });

      release();
      yield* Fiber.join(interruption);
      const exit = yield* Fiber.await(fiber);
      expect(Exit.isFailure(exit) && Cause.hasInterruptsOnly(exit.cause)).toBe(true);
    });

    // A scroller that holds what had the focus.
    const scroller = {
      markup: `<div id="box" style="height:100px;overflow:auto"><input id="before" aria-label="Name"><div style="height:300px"></div></div>`,
      script: `
        window.before.focus({ preventScroll: true });
        window.box.scrollTo(0, 7);
        scrollTo({ top: 120, behavior: "instant" });`,
    };

    it.effect("puts back what it changed on a page that scrolls smoothly", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        const check = Audit.checkPopup(options).pipe(Effect.provide(hosted(page)));

        const render = Effect.fn(function* (script: string) {
          yield* menuPage(page, {
            ...scroller,
            css: "html{scroll-behavior:smooth} main{height:100px;padding-top:300px} #box{margin-bottom:300vh}",
            script: scroller.script + script,
          });
          const before = yield* left(page);
          expect(before).toMatchObject({
            open: [],
            scrolled: ["html 120", "div 7"],
            focus: "before",
          });

          return before;
        });

        const passing = yield* render("");
        yield* check;
        expect(yield* left(page)).toEqual(passing);

        const failing = yield* render(follows);
        yield* rejected(check, "a menu that follows its trigger");
        expect(yield* left(page)).toEqual(failing);

        const interrupted = yield* render("");
        yield* interruptedAt(page, { key: "Enter", times: 2 });
        expect(yield* left(page)).toEqual(interrupted);
      }),
    );

    // Fields named as the members of the DOM that would read or scroll their form.
    const fields =
      "assignedSlot checkVisibility children clientHeight clientTop focus getAnimations getAttribute getBoundingClientRect getClientRects getRootNode id innerText isConnected localName matches parentElement scrollBy scrollHeight scrollLeft scrollTo scrollTop shadowRoot tagName"
        .split(" ")
        .map((name) => `<input type="hidden" name="${name}">`)
        .join("");

    it.effect("reads and puts back forms whose fields have the names of DOM members", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        const own = { ...options, popup: "#list" };

        const render = Effect.fn(function* (script: string) {
          yield* menuPage(page, {
            css: `body{overflow:hidden} ${button} #around{height:100px;overflow:auto} #around::after{content:'';display:block;height:300vh} #list{position:fixed;top:0;position-visibility:no-overflow}`,
            around: (trigger) =>
              `<form id="around">${fields}${trigger}</form><form id="list" tabindex="-1" hidden>${fields}Plum</form>`,
            script: `
              const { around, list } = window;
              const focus = () => HTMLElement.prototype.focus.call(list, { preventScroll: true });
              actions.type = "button";
              actions.onclick = () => { count(); list.hidden = false; focus(); };
              list.onkeydown = () => { list.hidden = true; actions.focus({ preventScroll: true }); };
              Element.prototype.scrollTo.call(around, 0, 7);
              ${script}`,
          });
          const before = yield* left(page);
          expect(before.scrolled).toEqual(["form 7"]);

          return before;
        });

        const passing = yield* render("");
        yield* Audit.checkPopup(own).pipe(Effect.provide(hosted(page)));
        expect(yield* left(page)).toEqual(passing);

        const failing = yield* render('list.style.cssText = "opacity:0";');

        const failed = yield* rejected(
          Audit.checkPopup(own).pipe(Effect.provide(hosted(page))),
          "a transparent form",
        );

        expect(failed.name).toContain("GeometryFailed");
        expect(yield* left(page)).toEqual(failing);
      }),
    );

    it.effect("reads and puts back a document whose forms have the names of its members", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          markup:
            "activeElement body documentElement elementsFromPoint getAnimations getRootNode querySelector querySelectorAll scrollingElement timeline"
              .split(" ")
              .map((name) => `<form name="${name}"></form>`)
              .join(""),
          css: `${button} ${anchored} #menu{position-visibility:no-overflow}`,
          script: "actions.focus(); scrollTo(0, 300);",
        });

        const seen = Effect.promise(() =>
          page.evaluate(() => ({
            top: scrollY,
            isFocused: document.getElementById("actions")?.matches(":focus"),
          })),
        );

        expect(yield* seen).toEqual({ top: 300, isFocused: true });

        const check = (own: Partial<Audit.PopupOptions>) =>
          Audit.checkPopup({ ...options, ...own }).pipe(Effect.provide(hosted(page)));

        yield* check({});
        expect(yield* seen).toEqual({ top: 300, isFocused: true });

        const refused = yield* rejected(check(inWindow), "a trigger that leaves the window");
        expect(refused.message).toContain("can be scrolled out of sight");
        expect(yield* seen).toEqual({ top: 300, isFocused: true });
      }),
    );

    // The box around the trigger no longer scrolls back once the menu has opened twice.
    const frozen = `actions.addEventListener("click", () => {
      if (dataset.opened === "2") main.scrollTo = () => { throw new Error("Frozen"); };
    });`;

    it.effect.each<{
      readonly name: string;
      readonly script: string;
      readonly result: string;
      readonly message: RegExp;
      readonly left?: { readonly scrolled: ReadonlyArray<string>; readonly focus: string };
    }>([
      {
        name: "refuses a page that throws",
        script: frozen,
        result: "AuditError",
        message:
          /^Cannot check the popup\. The page could not be put back: main "Actions" is scrolled to 0, [1-9]\d* instead of 0, 0$/,
      },
      {
        name: "refuses a page that says it was put back",
        script: "main.scrollTo = () => {};",
        result: "AuditError",
        message: /main "Actions" is scrolled to 0, [1-9]\d* instead of 0, 0$/,
      },
      {
        name: "refuses a page that turned off what had the focus",
        script: `closed = () => { actions.focus(); if (dataset.opened === "2") window.before.disabled = true; };`,
        result: "AuditError",
        message:
          /^Cannot check the popup\. The page could not be put back: the focus is on .* instead of input#before "Name"$/,
        left: { scrolled: ["html 120", "div 7"], focus: "actions" },
      },
      {
        name: "refuses a page that sends the focus back to the trigger",
        script: `window.before.addEventListener("focus", () => actions.focus());`,
        result: "AuditError",
        message: /the focus is on button#actions "Actions" instead of input#before "Name"$/,
        left: { scrolled: ["html 120", "div 7"], focus: "actions" },
      },
      {
        name: "refuses a page that moves the focus once it hears of it",
        script: `closed = () => {
          actions.focus({ preventScroll: true });
          if (dataset.opened === "2")
            window.before.onfocus = () => queueMicrotask(() => actions.focus({ preventScroll: true }));
        };`,
        result: "AuditError",
        message: /the focus is on button#actions "Actions" instead of input#before "Name"$/,
        left: { scrolled: ["html 120", "div 7"], focus: "actions" },
      },
      {
        name: "refuses a page that scrolls once it hears of the scroll",
        script: `closed = () => {
          actions.focus({ preventScroll: true });
          if (dataset.opened === "2") addEventListener("scroll", () => scrollTo(0, 100), { once: true });
        };`,
        result: "AuditError",
        message: /: html.* is scrolled to 0, 100 instead of 0, 120$/,
        left: { scrolled: ["html 100", "div 7"], focus: "before" },
      },
      {
        name: "refuses a page that became shorter",
        script: `closed = () => {
          actions.focus({ preventScroll: true });
          if (dataset.opened === "2") window.box.lastElementChild.remove();
        };`,
        result: "AuditError",
        message: /: div#box is scrolled to 0, 0 instead of 0, 7$/,
        left: { scrolled: ["html 120"], focus: "before" },
      },
      {
        name: "gives the finding of a page",
        script: `${frozen} opened = () => { if (dataset.opened === "2") at(-500); };`,
        result: "GeometryFailed",
        message: /no part of #menu shows/,
      },
    ])("$name where a part cannot be put back, and puts back the rest", ({ script, ...expected }) =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          markup: scroller.markup,
          css: `${button} main{height:100px;overflow:auto} main::after{content:'';display:block;height:300vh} #box{margin-bottom:300vh}`,
          script: `${scroller.script}
            const main = document.querySelector("main");
            ${script}`,
        });

        const refused = yield* rejected(
          Audit.checkPopup(options).pipe(Effect.provide(hosted(page))),
          "a box that stays scrolled",
        );

        expect(refused.name).toContain(expected.result);
        expect(refused.message).toMatch(expected.message);
        const { scrolled, focus } = yield* left(page);
        expect({ scrolled, focus }).toEqual(
          expected.left ?? {
            scrolled: ["html 120", expect.stringMatching(/^main [1-9]/), "div 7"],
            focus: "before",
          },
        );
      }),
    );

    it.effect(
      "scrolls for five seconds under a fixed header of a list without end, whose rows stay",
      () =>
        Effect.gen(function* () {
          const page = yield* opened();
          yield* menuPage(page, {
            css: "header{position:fixed;inset:0 0 auto} main{height:200vh}",
            around: headed,
            markup: `<div id="rows"></div>`,
            script: `
            const { rows } = window;
            ${grows}
            addEventListener("scroll", () => {
              if (scrollY + innerHeight > document.documentElement.scrollHeight - 100) grow();
            });`,
          });
          const started = performance.now();
          yield* Audit.checkPopup({ ...options, ...inWindow }).pipe(Effect.provide(hosted(page)));
          expect(performance.now() - started).toBeGreaterThan(5000);
          expect(
            yield* Effect.promise(() => page.evaluate(() => document.querySelectorAll("p").length)),
          ).toBeGreaterThan(3);
        }),
    );

    it.effect(
      "tries a page without end once behind a fixed scroller that takes the trigger out",
      () =>
        Effect.gen(function* () {
          const page = yield* opened();
          yield* menuPage(page, {
            ...bar,
            css: `${button} ${bar.css} main{height:200vh}`,
            markup: `<div id="rows"></div>`,
            script: `
            const { rows } = window;
            ${grows}
            addEventListener("scroll", () => {
              if (scrollY + innerHeight > document.documentElement.scrollHeight - 100) grow();
              if (scrollY > 0) dataset.windows = Number(dataset.windows ?? 0) + 1;
            });`,
          });
          yield* Audit.checkPopup(options).pipe(Effect.provide(hosted(page)));
          // Once for each visit and once to try it.
          expect(
            yield* Effect.promise(() => page.evaluate(() => document.body.dataset["windows"])),
          ).toBe("2");
        }),
    );

    // Containment keeps the overflow of body from the window. The observer of Firefox 162 does not
    // tell, as the reference states.
    it.effect("reads a list that a fixed and contained body clips away, but in Firefox", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          ...boxed,
          css: "body{position:fixed;top:200px;width:400px;height:100px;overflow:auto;contain:layout} main{height:100px} #list{position:absolute;top:150px}",
        });

        const found = yield* Audit.popup({ ...options, ...boxed.options, ...inWindow }).pipe(
          Effect.provide(hosted(page)),
        );

        expect(found.map(({ _tag }) => _tag)).toEqual(
          engine === "firefox" ? [] : ["PopupVisibility"],
        );
      }),
    );

    const late = "escape = () => setTimeout(hide, 200);";

    it.effect.each<{
      readonly name: string;
      readonly css?: string;
      readonly script: string;
      readonly markup?: string;
      readonly around?: Fixture["around"];
      readonly own?: Partial<Audit.PopupOptions>;
      readonly findings?: number;
      /** The key at whose press the test interrupts the check. */
      readonly interrupted?: string;
    }>([
      {
        name: "a finding, from a menu that closes late",
        script: follows + late,
        findings: 1,
      },
      {
        name: "a finding, from a menu that closes late, is not drawn and lost the focus",
        script: hidesWithTrigger + late,
        findings: 2,
      },
      {
        name: "a finding, from a menu that opens with the focus on nothing",
        script: "opened = () => item.blur();",
        findings: 1,
      },
      { name: "a finding, from a wrapper that has no box", ...wrapped, findings: 1 },
      {
        name: "a finding, from a list that opens at no size",
        ...combobox,
        script: `${combobox.script}
          list.style.cssText = "position:fixed;transform:scale(0)";
          field.addEventListener("keydown", ({ key }) => { if (key === "Escape") count("closed"); });`,
        own: { ...listed, key: "ArrowDown" },
        findings: 1,
      },
      {
        name: "a finding, from a transparent menu that leaves the focus on its trigger",
        css: "#menu{opacity:0}",
        script: "opened = () => actions.focus({ preventScroll: true });",
        findings: 1,
      },
      {
        name: "a finding, from a menu that opens hidden by its visibility",
        css: "#menu{visibility:hidden}",
        script: "",
        findings: 1,
      },
      {
        name: "a finding, from a transparent menu that is laid out also while it is closed",
        css: "#menu{display:block;opacity:0}",
        script: "opened = () => actions.focus({ preventScroll: true });",
        findings: 1,
      },
      ...[
        {
          name: "in a box that skips its content",
          css: "#holder{content-visibility:hidden} #list{position:fixed;top:80px}",
          open: "list.hidden = false;",
          close: "list.hidden = true;",
        },
        {
          name: "whose rule outweighs its hidden attribute, at opacity 0",
          css: "#list{display:block;position:fixed;top:80px;opacity:0}",
          open: "list.hidden = false;",
          close: "list.hidden = true;",
        },
        {
          name: "of which only ARIA tells that it is open",
          css: "#list{display:block;position:fixed;top:80px;opacity:0}",
          open: 'list.ariaHidden = "false"; actions.ariaExpanded = "true";',
          close: 'list.ariaHidden = "true"; actions.ariaExpanded = "false";',
        },
        {
          name: "of which only its trigger tells that it is open",
          css: "#list{display:block;position:fixed;top:80px;opacity:0}",
          open: 'actions.ariaExpanded = "true";',
          close: "actions.ariaExpanded = null;",
        },
        {
          name: "whose sheet gives it a size at opacity 0",
          css: "#list{display:block;position:fixed;top:80px;opacity:0;scale:0} .open #list{scale:1}",
          open: 'holder.className = "open";',
          close: 'holder.className = "";',
        },
        {
          name: "whose sheet makes it visible at opacity 0",
          css: "#list{display:block;position:fixed;top:80px;visibility:hidden} .open #list{visibility:visible;opacity:0}",
          open: 'holder.className = "open";',
          close: 'holder.className = "";',
        },
        {
          name: "whose sheet makes it visible at no size",
          css: "#list{display:block;position:fixed;top:80px;visibility:hidden} .open #list{visibility:visible;scale:0}",
          open: 'holder.className = "open";',
          close: 'holder.className = "";',
        },
      ].map(({ name, css, open, close }) => ({
        name: `a finding, from a list ${name}`,
        css,
        around: (trigger: string) =>
          `<main>${trigger}</main><div id="holder"><div id="list" hidden>Plum</div></div>`,
        script: `
          const { list, holder } = window;
          actions.onclick = () => { count(); ${open} };
          actions.addEventListener("keydown", ({ key }) => {
            if (key !== "Escape") return;
            ${close}
            count("closed");
          });`,
        own: boxed.options,
        findings: 1,
      })),
      {
        name: "a finding, from a dialog that opens at opacity 0 without the focus",
        css: "#sheet{opacity:0}",
        around: (trigger: string) => inMain(`${trigger}<dialog id="sheet">Plum</dialog>`),
        script: `
          const { sheet } = window;
          actions.onclick = () => { count(); sheet.open = true; };
          actions.addEventListener("keydown", ({ key }) => {
            if (key !== "Escape") return;
            sheet.open = false;
            count("closed");
          });`,
        own: { popup: "#sheet" },
        findings: 1,
      },
      {
        name: "a finding, from a menu that opens with Escape",
        script: `${follows} actions.addEventListener("keydown", ({ key }) => {
          if (key === "Escape") show();
        });`,
        own: { key: "Escape" },
        findings: 1,
      },
      {
        name: "an interruption at the opening of a menu that closes late",
        script: late,
        interrupted: "Enter",
      },
      {
        name: "an interruption before a menu opens",
        script: "actions.onclick = () => setTimeout(show, 300);",
        interrupted: "Enter",
      },
      {
        name: "an interruption while a menu closes",
        script: late,
        interrupted: "Escape",
      },
    ])("leaves nothing to come after $name", ({ findings = 0, interrupted, own, ...fixture }) =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          ...fixture,
          markup: `${scroller.markup}${fixture.markup ?? ""}`,
          script: scroller.script + fixture.script,
        });
        const before = yield* left(page);

        yield* interrupted === undefined
          ? Audit.popup({ ...options, ...own }).pipe(
              Effect.provide(hosted(page)),
              Effect.map((found) => expect(found).toHaveLength(findings)),
            )
          : interruptedAt(page, { ...(own && { own }), key: interrupted });

        // Once all that the page still had to do is done.
        yield* Effect.promise(() =>
          page.waitForFunction(() => {
            const { opened, closed } = document.body.dataset;

            return opened !== undefined && opened === closed;
          }),
        );
        yield* Effect.promise(() =>
          page.evaluate(async () => {
            await Promise.allSettled(document.getAnimations().map(({ finished }) => finished));

            for (let index = 0; index < 20; index++)
              await new Promise((resolve) => requestAnimationFrame(resolve));
          }),
        );
        expect(yield* left(page)).toEqual(before);
      }),
    );

    it.effect.each([
      { name: "a key that opens nothing", own: {}, result: "GeometryFailed" },
      { name: "a key that no keyboard has", own: { key: "Enterr" }, result: "AuditError" },
    ])("leaves the dialog around the trigger open after $name", ({ own, result }) =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          around: (trigger) => inMain(`<dialog id="sheet">${trigger}</dialog>`),
          script: "actions.onclick = () => {}; window.sheet.showModal(); actions.focus();",
        });
        const before = yield* left(page);
        expect(before).toMatchObject({ open: ["sheet"], focus: "actions" });

        const refused = yield* rejected(
          Audit.checkPopup({ ...options, ...inWindow, ...own }).pipe(Effect.provide(hosted(page))),
          "a menu that does not open",
        );

        expect(refused.name).toContain(result);
        expect(yield* left(page)).toEqual(before);
      }),
    );

    it.effect("leaves the focus on nothing where it was on nothing", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {});
        yield* Audit.checkPopup(options).pipe(Effect.provide(hosted(page)));
        expect(yield* left(page)).toMatchObject({ open: [], scrolled: [], focus: "" });
      }),
    );

    it.effect.each([
      { direction: "ltr", start: 300, focusVisible: true },
      { direction: "rtl", start: -300, focusVisible: false },
    ])(
      "puts back the sideways offset of a page set $direction and a focus that shows: $focusVisible",
      ({ direction, start, focusVisible }) =>
        Effect.gen(function* () {
          const page = yield* opened();
          yield* menuPage(page, {
            css: `html{direction:${direction}} body{width:300vw}`,
            markup: `<button id="before">Name</button>`,
            script: `
              window.before.focus({ preventScroll: true, focusVisible: ${focusVisible} });
              scrollTo(${start}, 0);`,
          });

          const seen = Effect.promise(() =>
            page.evaluate(() => ({
              left: scrollX,
              isFocusVisible: document.querySelector("#before")?.matches(":focus-visible"),
            })),
          );

          expect(yield* seen).toEqual({ left: start, isFocusVisible: focusVisible });
          yield* Audit.checkPopup(options).pipe(Effect.provide(hosted(page)));
          expect(yield* seen).toEqual({ left: start, isFocusVisible: focusVisible });
        }),
    );

    it.effect("puts back the focus on a frame, and not on what had it in the frame", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, { markup: `<iframe id="frame" srcdoc="<input>"></iframe>` });
        const frame = page.frameLocator("#frame");
        const field = frame.locator("input");
        yield* Effect.promise(() => field.focus());
        const isFocused = Effect.promise(() => frame.locator("input:focus").count());
        expect(yield* isFocused).toBe(1);
        yield* Audit.checkPopup(options).pipe(Effect.provide(hosted(page)));
        expect(yield* left(page)).toMatchObject({ focus: "frame" });
        expect(yield* isFocused).toBe(0);
      }),
    );

    // Which root has the focus, and not one that stands for no focus.
    const focusedRoot = (page: Page) =>
      Effect.promise(() =>
        page.evaluate(() => document.querySelector("html:focus, body:focus")?.localName),
      );

    it.effect.each([
      { root: "body", member: "body" },
      { root: "html", member: "documentElement" },
    ])("gives the focus back to $root where it had it, and only there", ({ root, member }) =>
      Effect.gen(function* () {
        const page = yield* opened();
        const check = Audit.popup(options).pipe(Effect.provide(hosted(page)));
        yield* menuPage(page, {
          script: `document.${member}.tabIndex = 0; document.${member}.focus();`,
        });
        const before = yield* focusedRoot(page);
        // Firefox 162 takes the focus on html as on nothing.
        expect(root === "html" ? [root, undefined] : [root]).toContain(before);
        expect(yield* check).toEqual([]);
        expect(yield* focusedRoot(page)).toBe(before);

        yield* menuPage(page, {
          script: `document.${member}.tabIndex = 0; closed = () => document.${member}.focus();`,
        });
        expect(yield* focusedRoot(page)).toBeUndefined();
        expect((yield* check).map(({ property }) => property)).toEqual([
          "the focus is on nothing after Escape",
        ]);
        expect(yield* focusedRoot(page)).toBeUndefined();
      }),
    );

    it.effect("waits as long as the page's clock is paused", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* Effect.promise(() => page.clock.install({ time: 0 }));
        yield* menuPage(page, {});
        yield* Effect.promise(() => page.clock.pauseAt(60_000));

        const fiber = yield* Audit.popup(options).pipe(
          Effect.provide(hosted(page)),
          Effect.forkChild({ startImmediately: true }),
        );

        yield* Effect.promise(() => page.waitForTimeout(500));
        expect(
          yield* Effect.promise(() => page.evaluate(() => document.body.dataset["keys"])),
        ).toBeUndefined();
        yield* Effect.promise(() => page.clock.resume());
        expect(yield* Fiber.join(fiber)).toEqual([]);
      }),
    );

    it.effect("misses a focus that the page moves once the check has ended", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          markup: scroller.markup,
          script: `${scroller.script}
            closed = () => {
              actions.focus();
              addEventListener("late", () => actions.focus());
            };`,
        });
        yield* Audit.checkPopup(options).pipe(Effect.provide(hosted(page)));
        expect(yield* left(page)).toMatchObject({ focus: "before" });
        yield* Effect.promise(() => page.evaluate(() => dispatchEvent(new Event("late"))));
        expect(yield* left(page)).toMatchObject({ focus: "actions" });
      }),
    );

    it.effect("leaves no key down where the last of a combination is unknown", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          script: `document.addEventListener("keydown", ({ key, shiftKey, altKey, repeat }) => {
            dataset.last = [key, shiftKey, altKey, repeat].join(" ");
          });`,
        });
        yield* rejected(
          Audit.checkPopup({ ...options, key: "Alt+Shift+Enterr" }).pipe(
            Effect.provide(hosted(page)),
          ),
          "a key that no keyboard has",
        );
        yield* Effect.promise(() => page.keyboard.press("b"));
        expect(
          yield* Effect.promise(() => page.evaluate(() => document.body.dataset["last"])),
        ).toBe("b false false false");
      }),
    );

    it.effect("refuses a document whose window it can neither read nor put back", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        // Without a doctype, body scrolls here beside the window.
        yield* Effect.promise(() =>
          page.setContent(`<style>html{overflow:hidden} body{height:3000px;overflow:auto}</style>
            <button id="actions">Actions</button><div id="menu" popover>Rename</div>
            <script>scrollTo(0, 250);</script>`),
        );

        const seen = Effect.promise(() =>
          page.evaluate(() => ({
            root: document.scrollingElement,
            top: scrollY,
            focus: document.activeElement?.localName,
          })),
        );

        const before = yield* seen;
        expect(before).toEqual({ root: null, top: 250, focus: "body" });

        const refused = yield* rejected(
          Audit.checkPopup(options).pipe(Effect.provide(hosted(page))),
          "a document without a scrolling element",
        );

        expect(refused).toBeInstanceOf(Audit.AuditError);
        expect(refused.message).toBe(
          "Cannot check the popup. The document has no scrolling element. Start it with <!doctype html>.",
        );
        expect(yield* seen).toEqual(before);
      }),
    );

    it.effect("leaves a finished check nothing to put back when its host closes", () =>
      Effect.gen(function* () {
        const page = yield* opened();
        const scope = yield* Scope.make();
        const host = yield* Layer.buildWithScope(Audit.layerPlaywright(page), scope);
        yield* menuPage(page, {
          around: (trigger) => `<main>${trigger}<div id="plain">Plain</div></main>`,
        });

        const refused = yield* rejected(
          Audit.checkPopup({ ...options, trigger: "#plain" }).pipe(Effect.provide(host)),
          "a trigger that takes no focus",
        );

        expect(refused).toBeInstanceOf(Audit.AuditError);

        yield* Effect.promise(() =>
          page.evaluate(() => {
            scrollTo(0, 250);
            document.querySelector<HTMLElement>("#actions")?.focus({ preventScroll: true });
          }),
        );
        const changed = yield* left(page);
        expect(changed).toMatchObject({ scrolled: ["html 250"], focus: "actions" });
        yield* Scope.close(scope, Exit.void);
        expect(yield* left(page)).toEqual(changed);
      }),
    );

    it.effect.each<{
      readonly name: string;
      readonly own?: Partial<Audit.PopupOptions>;
      readonly around?: Fixture["around"];
      readonly script?: string;
      readonly message: RegExp;
    }>([
      {
        name: "a trigger that is nowhere",
        own: { trigger: "#absent" },
        message: /Expected one #absent, found 0/,
      },
      {
        name: "a trigger that is two elements",
        own: { trigger: "button" },
        around: (trigger) => inMain(`${trigger}<button>Other</button>`),
        message: /Expected one button, found 2/,
      },
      {
        name: "a trigger that takes no focus",
        around: (trigger) => inMain(`${trigger}<div id="plain">Plain</div>`),
        own: { trigger: "#plain" },
        message: /div#plain "Plain" did not take the focus/,
      },
      {
        name: "a popup that is no selector",
        own: { popup: "#menu[" },
        message: /selector/,
      },
      {
        name: "a key that no keyboard has",
        own: { key: "Enterr" },
        message: /Unknown key: "Enterr"/,
      },
      {
        name: "a menu that fades for longer than the audit waits",
        script: "opened = () => menu.animate([{ opacity: 0.5 }, { opacity: 1 }], 60_000);",
        message: /come to rest within 5 seconds after Enter: div#menu\[?.* is still animating/,
      },
      {
        name: "a menu that locks the page once it has closed",
        script: `closed = () => { document.body.style.overflow = "hidden"; actions.focus(); };`,
        message:
          /cannot be scrolled out of the window: after the scroll it still shows, down to \d+px below the top of the window\. The first visit changed that\.$/,
      },
      {
        name: "a menu that takes the focus off its trigger at each scroll once it has closed",
        script: `closed = () => {
          actions.focus();
          addEventListener("scroll", () => actions.blur());
        };`,
        message:
          /loses the focus when it is scrolled out of the window\. The first visit changed that\.$/,
      },
      {
        name: "a key that leaves the document",
        around: (trigger) => inMain(`${trigger}<a id="link" href="ORIGIN/own">Next</a>`),
        own: { trigger: "#link" },
        message: /navigation|The document changed/,
      },
    ])("refuses $name", ({ own, around, script = "", message }) =>
      Effect.gen(function* () {
        const page = yield* opened();
        yield* menuPage(page, {
          ...scroller,
          around: (trigger) => (around ?? inMain)(trigger).replace("ORIGIN", origin()),
          script: scroller.script + script,
        });
        const before = yield* left(page);
        expect(before).toMatchObject({ scrolled: ["html 120", "div 7"], focus: "before" });

        const refused = yield* rejected(
          Audit.checkPopup({ ...options, ...own }).pipe(Effect.provide(hosted(page))),
          "what makes the check impossible",
        );

        expect(refused).toBeInstanceOf(Audit.AuditError);
        expect(refused.message).toMatch(message);

        const after = yield* left(page);
        // Another page has nothing to put back.
        expect(page.url() === `${origin()}/own` ? before : after).toEqual(before);
      }),
    );

    const kept = (edge = 40, trigger = 'button#actions "Actions"') =>
      `Cannot check the popup. ${trigger} cannot be scrolled out of the window: after the scroll it still shows, down to ${edge}px below the top of the window. Put content below it if the page is too short, or pass "canScrollOut: false" if the layout keeps it in the window.`;

    const leaves =
      'Cannot check the popup. button#actions "Actions" can be scrolled out of sight, where a reader can still press the key. Remove "canScrollOut: false".';

    const further = (what: string) =>
      `Cannot check the popup. button#actions "Actions" can be scrolled out of sight, but ${what} when it is scrolled further, and the check could not take that back. Keep it out of sight and the focus on it.`;

    // A trigger that only assistive technology reads, in a header that keeps it in the window.
    const unseen = {
      css: `${sticky} #actions{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0,0,0,0)}`,
      around: headed,
      message:
        'Cannot check the popup. button#actions "Actions" shows no part of 1x1 pixel in the window when it has the focus, so the check cannot tell whether it can be scrolled out. Draw a box of that size for it or in it.',
    };

    it.effect.each<
      Partial<Fixture> & {
        readonly name: string;
        readonly canScrollOut?: boolean;
        readonly message: string;
      }
    >([
      ...pinned.map(({ edge, ...fixture }) => ({ ...fixture, message: kept(edge) })),
      {
        name: "on a page that does not scroll",
        css: "main{height:200px}",
        message: kept(),
      },
      {
        name: "on a page that ends a pixel too early",
        css: "main{height:calc(100vh + 39px)}",
        message: kept(1),
      },
      {
        name: "whose own text is at its end on a locked page",
        css: "body{overflow:hidden} #actions{box-sizing:border-box}",
        around: () =>
          inMain(`<textarea id="actions" aria-label="Notes">${"Plum\n".repeat(50)}</textarea>`),
        script: "actions.setSelectionRange(250, 250); actions.scrollTo(0, 5000);" + atTop,
        message: kept(40, 'textarea#actions "Notes"'),
      },
      {
        name: "on a page 30px too short, with an empty mark that stays in the window",
        css: "main{height:calc(100vh + 10px)} #mark{position:fixed;bottom:0}",
        around: () => inMain('<button id="actions">Actions<i id="mark"></i></button>'),
        message: kept(30),
      },
      {
        name: "that is an inline link, whose overflow clips nothing, around a fixed mark",
        css: "#actions{display:inline;overflow:hidden} #mark{position:fixed;top:50px;width:20px;height:20px}",
        around: () =>
          inMain('<a id="actions" href="#main" aria-label="Actions">Actions<b id="mark"></b></a>'),
        message: kept(70, 'a#actions "Actions"'),
      },
      { ...unseen, name: "that is visually hidden" },
      { ...unseen, name: "that is visually hidden and said to stay", canScrollOut: false },
      { ...unseen, name: "at opacity 0", css: "#actions{opacity:0}", around: inMain },
      {
        ...unseen,
        name: "in a transparent box and said to stay",
        css: "main{opacity:0}",
        around: inMain,
        canScrollOut: false,
      },
      {
        name: "that loses the focus when the page scrolls",
        css: "main{padding-top:50px}",
        script: `addEventListener("scroll", () => actions.blur());`,
        message:
          'Cannot check the popup. button#actions "Actions" loses the focus when it is scrolled out of the window. Keep the focus on it, or pass "canScrollOut: false".',
      },
      {
        // The waits for the focus and for the scroll take seven frames each. The focus goes in the
        // last one, once that has begun.
        name: "that loses the focus in the last frame of the wait for the scroll",
        css: "main{padding-top:50px}",
        script: `
          ${frames}
          const put = { held: () => {}, left: () => actions.blur() };
          play({ from: "held", steps: [{ frame: 14, moment: "resize", state: "left" }] }, put);`,
        message:
          'Cannot check the popup. button#actions "Actions" loses the focus when it is scrolled out of the window. Keep the focus on it, or pass "canScrollOut: false".',
      },
      {
        ...unseen,
        name: "that is a drawing of no size",
        css: "#actions{display:inline;height:0}",
        around: () =>
          inMain(
            '<svg id="actions" aria-label="Actions" tabindex="0" width="0" height="0"><rect width="50" height="50"/></svg>',
          ),
        message: unseen.message.replace("button#", "svg#"),
      },
      {
        ...bar,
        name: "that a fixed scroller takes out on a page whose scroll takes the focus for good",
        script: `addEventListener("scroll", () => {
          if (scrollY < 50) return;
          actions.blur();
          actions.onfocus = () => actions.blur();
        });`,
        message: further("loses the focus"),
      },
      {
        ...bar,
        name: "that a fixed scroller takes out on a page whose scroll brings it back for good",
        script: `addEventListener("scroll", () => {
          if (scrollY > 50) actions.parentNode.scrollTo(0, 0);
        });`,
        message: further("shows again"),
      },
      {
        ...vanishing,
        name: "that loses the focus as a scroll hides it in place by its visibility",
        css: `${sticky} .away{visibility:hidden}`,
        message:
          'Cannot check the popup. button#actions "Actions" loses the focus when it is scrolled out of the window. Keep the focus on it, or pass "canScrollOut: false".',
      },
      { name: "said to stay on a long page", canScrollOut: false, message: leaves },
      {
        ...growing,
        name: "said to stay in a scroller that grows without end on a page that scrolls",
        canScrollOut: false,
        message: leaves,
      },
      {
        ...vanishing,
        name: "said to stay where a scroll makes it transparent",
        canScrollOut: false,
        message: leaves,
      },
      {
        ...bar,
        name: "said to stay in a fixed scroller that takes it out, on a page whose scroll takes the focus",
        script: `addEventListener("scroll", () => actions.blur());`,
        canScrollOut: false,
        message: leaves,
      },
      {
        name: "said to stay on a page that scrolls it out by its last pixel",
        css: "main{height:calc(100vh + 40px)}",
        canScrollOut: false,
        message: leaves,
      },
      {
        name: "said to stay in a scroller that adds rows soon after its end",
        css: "body{overflow:hidden} main{box-sizing:border-box;height:100vh;padding-top:300px;overflow:auto}",
        around: (trigger) => inMain(`${trigger}<div id="rows"></div>`),
        script: `
          const { rows } = window;
          const main = rows.parentNode;
          ${grows}
          grow();
          main.addEventListener("scroll", () => {
            if (main.scrollTop + main.clientHeight > main.scrollHeight - 10 && rows.childElementCount < 60) setTimeout(grow, 300);
          });`,
        canScrollOut: false,
        message: leaves,
      },
      {
        // The audit takes the page as at rest long before that. The delay outlasts the test, so
        // that a slow runner reads the page before the scroll back and not after it.
        name: "said to stay on a page that scrolls back to it a minute after the last scroll",
        script: `
          let timer;
          addEventListener("scroll", () => {
            clearTimeout(timer);
            timer = setTimeout(() => scrollTo(0, 0), 60_000);
          });`,
        canScrollOut: false,
        message: leaves,
      },
      {
        name: "said to stay on a page that html clips sideways, where body locks nothing",
        css: "html{overflow-x:clip} body{overflow:hidden}",
        canScrollOut: false,
        message: leaves,
      },
      {
        name: "said to stay in a scroller that takes it out",
        css: `body{overflow:hidden} ${scrolledBox}`,
        canScrollOut: false,
        message: leaves,
      },
    ])(
      "refuses a trigger $name before it presses a key",
      ({ css = "", script = "", canScrollOut, message, ...fixture }) =>
        Effect.gen(function* () {
          const page = yield* opened();
          yield* menuPage(page, {
            ...fixture,
            css: `${button} #box{position:fixed;bottom:0} ${css}`,
            markup: scroller.markup,
            script: `${scroller.script} scrollTo(0, 5); ${script}`,
          });
          const before = yield* left(page);
          expect(before.focus).toBe("before");
          expect(before.scrolled).toContain("div 7");

          const refused = yield* rejected(
            Audit.checkPopup({ ...options, canScrollOut }).pipe(Effect.provide(hosted(page))),
            "a trigger that does not move as it was told",
          );

          expect(refused).toBeInstanceOf(Audit.AuditError);
          expect(refused.message).toBe(message);
          expect(yield* left(page)).toEqual(before);
          expect(
            yield* Effect.promise(() => page.evaluate(() => document.body.dataset["keys"])),
          ).toBeUndefined();
        }),
    );
  });
};

// One engine's tests, under its name, called by a test file of each engine as those of the host.
export const popups = (engine: Engine) => {
  describe(engine, () => {
    tests(engine);
  });
};
