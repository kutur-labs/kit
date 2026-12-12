// Runs in Chromium, once per variation: the audit of @kutur-kit/strict-css on the components as
// pages draw them, from this package's preset, in light and dark, under reduced motion and forced
// colors, at 320px and under a finger. Each page also shows the library's focus ring on every tab
// stop.

import { layer, type Vitest } from "@effect/vitest";
import * as EffectUiAudit from "@kutur-kit/effect-ui/audit";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect, Layer, type Scope } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Account } from "../app/account.ts";
import { Actions } from "../app/actions.ts";
import { ChoiceMeasures } from "../app/choice-measures.ts";
import { City } from "../app/city.ts";
import { Code } from "../app/code.ts";
import { Discard } from "../app/discard.ts";
import { Document } from "../app/document.ts";
import { EditorBar } from "../app/editor-bar.ts";
import { Editor } from "../app/editor.ts";
import { Faq } from "../app/faq.ts";
import { Filters } from "../app/filters.ts";
import { Logs } from "../app/logs.ts";
import { Measures } from "../app/measures.ts";
import { Meeting } from "../app/meeting.ts";
import { Notices } from "../app/notices.ts";
import { People } from "../app/people.ts";
import { Preferences } from "../app/preferences.ts";
import { Profile } from "../app/profile.ts";
import { Project } from "../app/project.ts";
import { Region } from "../app/region.ts";
import { Seats } from "../app/seats.ts";
import { Sections } from "../app/sections.ts";
import { Settings } from "../app/settings.ts";
import { Share } from "../app/share.ts";
import { Signup } from "../app/signup.ts";
import { Stay } from "../app/stay.ts";
import { Tags } from "../app/tags.ts";
import { Tips } from "../app/tips.ts";
import { Trip } from "../app/trip.ts";
import { Upload } from "../app/upload.ts";
import { Usage } from "../app/usage.ts";
import { Visit } from "../app/visit.ts";
import { container, eventually, media, pairFillOf, unringed } from "./page.ts";

// Each test builds the host, and with it a recorder of motion, before it draws. Every run
// starts from the package's preset, and holds the page to what the components' looks state, as
// the plugin serves it.
const host = Layer.mergeAll(
  Audit.layerVitest(page, { defaults: [EffectUiAudit.preset] }),
  Audit.layerStatementsServer(),
);

// `root` keeps the audit to a modal surface, which covers the page behind it.
const passes = (root?: string) => Audit.check({ root });

// A popup at rest: past the first frame effect/ui/kit marks, and done fading in.
const shown = (popup: () => Element | null | undefined) =>
  eventually(() => {
    const element = popup();

    return element === null || element === undefined
      ? "absent"
      : `${element.hasAttribute("data-starting-style")} ${getComputedStyle(element).opacity}`;
  }, "false 1");

// A block's test, then the library's focus ring on every tab stop of the page it left.
const auditedIn =
  (it: Vitest.MethodsNonLive<Audit.Host | Audit.Statements>) =>
  <E>(
    name: string,
    test: () => Effect.Effect<void, E, Scope.Scope | Audit.Host | Audit.Statements>,
  ) =>
    it.effect(name, () =>
      Effect.gen(function* () {
        yield* test();
        expect(yield* unringed).toEqual([]);
      }),
    );

// The live clock: a test waits out what the page animates.
const options = { buildPerTest: true, excludeTestServices: true } as const;

layer(host, options)("the preset", (it) => {
  // Outside forced colors, a field rests at a hairline of shadow on a fill of its own: the core
  // asks it for a 3:1 edge, and the preset's `hairline` for the fill.
  it.effect.skipIf(media.forcedColors)("the preset passes a field the core alone reports", () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Account, { email: "" }, yield* container());

      const input = page.getByRole("textbox", { name: "Email" }).element();

      const core = yield* Audit.run({ rules: ["Edge"] }).pipe(
        Effect.provideService(Audit.Defaults, {}),
      );

      expect(core.map(({ _tag, at, reason }) => `${_tag} ${reason._tag} ${at}`)).toEqual([
        `Edge LowContrast input#${input.id}`,
      ]);
      expect(yield* Audit.run({ rules: ["Edge"] })).toEqual([]);
    }),
  );
});

// Each field of the preset beside the core alone, on what effect/ui/kit writes: a test fails
// when the preset loses the field.
layer(host, options)("the preset's fields", (it) => {
  const coreAlone = Effect.provideService(Audit.Defaults, {});

  // Parts drawn by hand, as effect/ui/kit marks them.
  const drawn = (html: string) =>
    Effect.map(container(), (root) => {
      // oxlint-disable-next-line kit/no-unsafe-html -- mounts the static HTML test fixture
      root.innerHTML = html;

      return root;
    });

  // A checkbox of a faint edge, in a box that keeps its colors under forced colors too.
  const faint = (attributes: string) =>
    `<div style="background: #fff; forced-color-adjust: none; padding: 8px"><div role="checkbox" aria-checked="false" aria-label="Terms" tabindex="0" ${attributes} style="width: 44px; height: 44px; border: 2px solid #eee"></div></div>`;

  it.effect("settling: the preset waits for a part that leaves, which the core measures", () =>
    Effect.gen(function* () {
      const root = yield* drawn(faint("data-ending-style"));
      const part = root.querySelector("[role=checkbox]");

      // The part leaves after five frames, as a closing popup does.
      const leave = () => part?.remove();

      const frames = (count: number): void => {
        requestAnimationFrame(() => (count === 0 ? leave() : frames(count - 1)));
      };

      const core = yield* Audit.run({ rules: ["Edge"] }).pipe(coreAlone);

      expect(core.map(({ _tag }) => _tag)).toEqual(["Edge"]);
      frames(5);
      root.append(Object.assign(document.createElement("p"), { textContent: "Saved" }));
      expect(yield* Audit.run({ rules: ["Edge"] })).toEqual([]);
    }),
  );

  it.effect("disabled: the preset leaves a part effect/ui/kit marks disabled", () =>
    Effect.gen(function* () {
      yield* drawn(faint("data-disabled"));

      expect(
        (yield* Audit.run({ rules: ["Edge"] }).pipe(coreAlone)).map(({ _tag }) => _tag),
      ).toEqual(["Edge"]);
      expect(yield* Audit.run({ rules: ["Edge"] })).toEqual([]);
    }),
  );

  // Today's date and another, which differ by their fill alone, which forced colors replace.
  it.effect.runIf(media.forcedColors)(
    "states: the preset holds data-today to a look of its own under forced colors",
    () =>
      Effect.gen(function* () {
        yield* drawn(
          `<div role="grid"><div role="row"><button role="gridcell" data-today style="border: 0; background: #000; color: #fff">11</button><button role="gridcell" style="border: 0; background: #fff; color: #000">12</button></div></div>`,
        );

        expect(yield* Audit.run({ rules: ["State"] }).pipe(coreAlone)).toEqual([]);
        expect(
          (yield* Audit.run({ rules: ["State"] })).map(({ _tag, at }) => `${_tag} ${at}`),
        ).toEqual(['State button[role=gridcell] "11"']);
      }),
  );
});

layer(host, options)("controls, fields and pickers", (it) => {
  const audited = auditedIn(it);

  audited("every variant, tone and size of Button passes the audit", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Actions, {}, root);

      // The looks have loaded, so the audit measures them and not bare markup.
      const solid = root.querySelector('[data-look="solid neutral md"]') ?? root;

      expect(getComputedStyle(solid).backgroundColor).toBe(pairFillOf("fg"));
      yield* passes();
    }),
  );

  for (const state of [
    { name: "empty", props: { email: "" } },
    { name: "filled, with its clear button", props: { email: "ada@example.com" } },
    { name: "invalid, with its error", props: { email: "ada", submitted: true } },
    { name: "large", props: { email: "ada@example.com", size: "lg" } },
  ] as const) {
    audited(`a Field with an Input passes the audit, ${state.name}`, () =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* BrowserHost.mountEffect(Account, state.props, root);

        const input = page.getByRole("textbox", { name: "Email" }).element();

        // The looks have loaded, so the audit measures them and not bare markup: a bare input
        // has a border.
        expect(getComputedStyle(input).borderTopWidth).toBe("0px");
        expect(root.querySelector("[role=alert]") !== null).toBe(state.name.startsWith("invalid"));
        yield* passes();
      }),
    );
  }

  audited("every size of control at every density passes the audit", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Measures, {}, root);
      expect(root.querySelectorAll("[data-case]")).toHaveLength(9);
      yield* passes();
    }),
  );

  for (const aligned of [false, true]) {
    audited(
      `a Select ${aligned ? "over" : "beside"} its trigger passes the audit, closed and open`,
      () =>
        Effect.gen(function* () {
          const root = yield* container();

          yield* BrowserHost.mountEffect(Region, { open: false, value: "fra1", aligned }, root);

          const trigger = page.getByRole("combobox", { name: "Region" }).element();

          // The looks have loaded, so the audit measures them and not bare markup: a bare button
          // has a border.
          expect(getComputedStyle(trigger).borderTopWidth).toBe("0px");
          yield* passes();

          // Over its trigger, the list covers it, and focus is in the list.
          yield* Effect.promise(() => page.elementLocator(trigger).click());
          yield* shown(() => root.querySelector("[role=listbox]"));
          yield* passes(aligned ? "[popover]" : undefined);

          yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
          yield* eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), false);
        }),
    );
  }

  audited("a Dialog passes the audit, closed and open", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Project, { open: false }, root);

      // Found before the dialog opens, which hides the page behind it from role queries.
      const trigger = page.getByRole("button", { name: "Delete project…" }).element();

      yield* passes();

      yield* Effect.promise(() => page.elementLocator(trigger).click());
      yield* shown(
        () => root.querySelector("[data-dialog-portal] h2")?.parentElement?.parentElement,
      );
      // The popup is drawn as the library's raised surface, not as a bare <div>.
      expect(
        getComputedStyle(root.querySelector("[data-dialog-portal] [id$=-popup]") ?? root)
          .boxShadow !== "none" || media.forcedColors,
      ).toBe(true);
      yield* passes("[data-dialog-portal]");

      yield* Effect.promise(() => page.getByRole("button", { name: "Cancel" }).click());
      yield* eventually(() => root.querySelector("[data-dialog-portal]"), null);
    }),
  );

  audited("a page with themed regions, a Select and a Dialog passes the audit", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Settings, {}, root);

      const region = page.getByRole("combobox", { name: "Region" }).element();
      const remove = page.getByRole("button", { name: "Delete project…" }).element();

      yield* passes();

      // A modal Select keeps the pointer from the page behind its list, as a dialog does.
      yield* Effect.promise(() => page.elementLocator(region).click());
      yield* shown(() => root.querySelector("[role=listbox]"));
      yield* passes("[popover]");
      yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
      yield* eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), false);

      yield* Effect.promise(() => page.elementLocator(remove).click());
      yield* shown(() => root.querySelector("[data-dialog-portal] [id$=-popup]"));
      yield* passes("[data-dialog-portal]");
    }),
  );

  audited("Avatars, alone, beside their names and stacked, pass the audit", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(People, {}, root);
      // The picture has loaded, so the audit measures it and the initials beside it.
      yield* eventually(() => root.querySelector("img")?.complete, true);
      yield* passes();
    }),
  );

  audited("Meters and Progress bars pass the audit, known and unknown", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Usage, { used: 4, uploaded: null }, root);
      expect(root.querySelectorAll("[role=meter], [role=progressbar]")).toHaveLength(4);
      yield* passes();
    }),
  );

  for (const props of [
    { value: "2026-11-13", closed: true },
    { value: null, min: "2026-11-08", max: "2026-12-18", tone: "neutral" },
    { value: "2026-11-20", disabled: true },
  ] as const) {
    audited(`a Calendar passes the audit: ${JSON.stringify(props)}`, () =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* BrowserHost.mountEffect(Visit, props, root);
        expect(root.querySelectorAll("td > button")).toHaveLength(42);
        yield* passes();
      }),
    );
  }

  audited("a RangeCalendar passes the audit, with a range and while another is picked", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(
        Stay,
        { value: { start: "2026-11-10", end: "2026-11-18" } },
        root,
      );
      yield* passes();

      // A first press starts another range, and the value's days keep a faint fill.
      yield* Effect.promise(() =>
        page.getByRole("button", { name: "Friday, 20 November 2026", exact: true }).click(),
      );
      yield* passes();
    }),
  );

  for (const props of [
    { back: "2026-11-18", due: null, open: false },
    { back: null, due: "2026-11-20", open: false, invalid: true, size: "lg" },
    { back: "2026-11-18", due: "2026-11-20", open: false, disabled: true },
  ] as const) {
    audited(`a DateField and a DatePicker pass the audit: ${JSON.stringify(props)}`, () =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* BrowserHost.mountEffect(Trip, props, root);

        // The looks have loaded: a bare input has a border.
        const input = page.getByRole("textbox", { name: "Return" }).element();

        expect(getComputedStyle(input).borderTopWidth).toBe("0px");
        yield* passes();
      }),
    );
  }

  for (const props of [
    { start: "14:30", clock: true },
    { start: null, invalid: true, size: "lg" },
    { start: "09:05", locale: "en-US", disabled: true },
  ] as const) {
    audited(`a TimeField passes the audit: ${JSON.stringify(props)}`, () =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* BrowserHost.mountEffect(Meeting, props, root);

        // The looks have loaded: a bare input has a border.
        const input = page.getByRole("textbox", { name: "Starts at" }).element();

        expect(getComputedStyle(input).borderTopWidth).toBe("0px");
        yield* passes();
      }),
    );
  }

  audited("a DatePicker passes the audit with its calendar open", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Trip, { back: null, due: "2026-11-20", open: false }, root);
      yield* Effect.promise(() =>
        page.getByRole("button", { name: "Choose the due date" }).click(),
      );
      yield* shown(() => root.querySelector("[role=dialog]"));
      yield* passes();

      yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
      yield* eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), false);
    }),
  );
});

layer(host, options)("disclosures, navigation, choices and forms", (it) => {
  const audited = auditedIn(it);

  for (const props of [
    { open: ["shipping"], gifts: true },
    { open: ["returns"], gifts: false, orientation: "horizontal", size: "sm" },
  ] as const) {
    audited(
      `an Accordion and a Collapsible pass the audit, ${props.orientation ?? "vertical"}`,
      () =>
        Effect.gen(function* () {
          const root = yield* container();

          yield* BrowserHost.mountEffect(Faq, props, root);
          // The open panels are done growing in.
          yield* eventually(
            () =>
              [...root.querySelectorAll("[role=region]")].every(
                (panel) => getComputedStyle(panel).opacity === "1",
              ),
            true,
          );
          yield* passes();
        }),
    );
  }

  for (const props of [
    { value: "activity", indicator: true },
    { value: "activity", variant: "line", indicator: true },
    { value: "overview", variant: "line", orientation: "vertical", size: "lg" },
  ] as const) {
    audited(`Tabs pass the audit, ${props.variant ?? "segment"} ${props.orientation ?? ""}`, () =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* BrowserHost.mountEffect(Sections, props, root);
        yield* eventually(
          () => getComputedStyle(root.querySelector("[role=tabpanel]") ?? root).opacity,
          "1",
        );
        yield* passes();
      }),
    );
  }

  for (const props of [
    { current: "#published" },
    { current: "#drafts", orientation: "vertical", disabled: true },
  ] as const) {
    audited(`a NavigationMenu, a Separator and a Toolbar pass the audit, ${props.current}`, () =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* BrowserHost.mountEffect(Editor, props, root);
        expect(root.querySelector("[role=toolbar]")).not.toBeNull();
        yield* passes();
      }),
    );
  }

  audited("ScrollAreas and a VirtualList pass the audit, measured", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Logs, {}, root);
      yield* eventually(
        () => root.querySelectorAll("[aria-hidden=true][data-orientation]").length,
        3,
      );
      yield* eventually(() => root.querySelector("output")?.textContent, "1 to 7");
      yield* passes();
    }),
  );

  for (const state of [
    { name: "at rest", props: {} },
    { name: "ticked and on", props: { checked: true } },
    { name: "invalid", props: { invalid: true } },
    { name: "disabled", props: { disabled: true } },
    { name: "read-only", props: { readOnly: true } },
    { name: "small", props: { size: "sm" } },
  ] as const) {
    audited(`checkboxes, radios, a switch, toggles and sliders pass the audit, ${state.name}`, () =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* BrowserHost.mountEffect(Preferences, state.props, root);

        // The looks have loaded, so the audit measures them and not bare markup: a bare button has
        // a border.
        const box = page.getByRole("checkbox", { name: "I accept the terms" }).element();

        expect(getComputedStyle(box).borderTopWidth).toBe("0px");
        yield* passes();
      }),
    );
  }

  audited("a Form around a Fieldset passes the audit, disabled", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Signup, { disabled: true }, root);
      expect(root.querySelector("fieldset")?.disabled).toBe(true);
      yield* passes();
    }),
  );

  audited("a Form around a Fieldset passes the audit, and with its errors", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Signup, {}, root);
      yield* passes();
      yield* Effect.promise(() => page.getByRole("button", { name: "Sign up" }).click());
      yield* eventually(() => root.querySelectorAll("[role=alert]").length, 2);
      // The form focused the first invalid field. Field marks each of its parts while its control
      // has focus, and draws no part of that mark but the control's ring, which the audit's state
      // rule would take for a state lost under forced colors.
      yield* eventually(() => document.activeElement?.getAttribute("name"), "name");
      page.getByRole("textbox", { name: "Name" }).element().blur();
      yield* eventually(() => root.querySelector("[data-focused]"), null);
      yield* passes();
    }),
  );

  for (const props of [
    { value: 3 },
    { value: 5, readOnly: true },
    { value: null, invalid: true },
    { value: 2, disabled: true },
    { value: 2, size: "lg" as const },
  ]) {
    audited(`a NumberField passes the audit, ${JSON.stringify(props)}`, () =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* BrowserHost.mountEffect(Seats, props, root);

        // The looks have loaded: a bare input has a border.
        expect(getComputedStyle(root.querySelector("[inputmode]") ?? root).borderTopWidth).toBe(
          "0px",
        );
        yield* passes();
      }),
    );
  }

  for (const props of [
    { value: "" },
    { value: "123", invalid: true },
    { value: "4821", readOnly: true },
    { value: "4821", disabled: true },
  ]) {
    audited(`an OTPField passes the audit, ${JSON.stringify(props)}`, () =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* BrowserHost.mountEffect(Code, props, root);
        expect(root.querySelectorAll("[role=group] > input:not([aria-hidden])")).toHaveLength(6);
        yield* passes();
      }),
    );
  }

  for (const props of [{}, { disabled: true }]) {
    audited(`a FileDrop passes the audit${props.disabled === true ? ", disabled" : ""}`, () =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* BrowserHost.mountEffect(Upload, props, root);
        expect(
          getComputedStyle(root.querySelector("button")?.parentElement ?? root).borderTopStyle,
        ).toBe("dashed");
        yield* passes();
      }),
    );
  }

  for (const props of [
    { values: [], text: "" },
    { values: ["poznan"], text: "Poznań", invalid: true },
    { values: ["gdansk", "krakow"], text: "", multiple: true },
    { values: ["poznan"], text: "Poznań", disabled: true },
  ]) {
    audited(`a Combobox passes the audit, closed and open, ${JSON.stringify(props)}`, () =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* BrowserHost.mountEffect(City, { open: false, ...props }, root);

        const group = root.querySelector("[data-combobox-group]") ?? root;

        // The looks have loaded: the field is the group, which a bare <div> is not.
        expect(getComputedStyle(group).minHeight).not.toBe("auto");
        yield* passes();

        // A disabled field opens no list.
        const opens = Effect.gen(function* () {
          yield* Effect.promise(() => page.getByRole("combobox").click());
          yield* shown(() => root.querySelector("[role=listbox]")?.parentElement);
          yield* passes();
          yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
          yield* eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), false);
        });

        yield* Effect.when(opens, Effect.succeed(props.disabled !== true));
      }),
    );
  }

  audited("an Autocomplete passes the audit, closed and with its suggestions", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Tags, { open: false, text: "" }, root);
      yield* passes();

      yield* Effect.promise(() => page.getByRole("combobox").click());
      yield* Effect.promise(() => userEvent.keyboard("pr"));
      yield* shown(() => root.querySelector("[role=listbox]")?.parentElement);
      yield* passes();
      yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
      yield* eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), false);
    }),
  );

  audited("every size of choice control at every density passes the audit", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(ChoiceMeasures, {}, root);
      expect(root.querySelectorAll("[role=switch]")).toHaveLength(9);
      yield* passes();
    }),
  );
});

// Each passes closed and open. A modal one keeps the audit to itself.
layer(host, options)("overlays", (it) => {
  const audited = auditedIn(it);

  audited("an AlertDialog passes the audit, closed and open", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Discard, { open: false }, root);
      yield* passes();
      yield* Effect.promise(() => page.getByRole("button", { name: "Discard draft…" }).click());
      yield* shown(() => root.querySelector("[data-dialog-portal] [id$=-popup]"));
      yield* passes("[data-dialog-portal]");
      // Audited whole, the controls behind the modal are out of reach on purpose: no target there
      // is reported.
      expect((yield* Audit.run()).filter(Audit.Finding.guards.Target)).toEqual([]);
      yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
      yield* eventually(() => root.querySelector("[data-dialog-portal]"), null);
    }),
  );

  for (const edge of ["down", "right"] as const) {
    audited(`a Drawer at the ${edge === "down" ? "bottom" : "side"} passes the audit, open`, () =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* BrowserHost.mountEffect(Filters, { open: null }, root);
        yield* passes();
        yield* Effect.promise(() =>
          page.getByRole("button", { name: edge === "down" ? "Filters" : "Outline" }).click(),
        );
        yield* eventually(
          () => getComputedStyle(root.querySelector("[data-drawer-popup]") ?? root).translate,
          "0px",
        );
        yield* passes("[data-dialog-portal]");
        yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
        yield* eventually(() => root.querySelector("[data-dialog-portal]"), null);
      }),
    );
  }

  audited("a Popover passes the audit, closed and open", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Share, { open: false }, root);
      yield* passes();
      yield* Effect.promise(() => page.getByRole("button", { name: "Share…" }).click());
      yield* shown(() => root.querySelector("[data-dialog-portal] [id$=-popup]"));
      yield* passes();
      yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
      yield* eventually(() => root.querySelector("[data-dialog-portal]"), null);
    }),
  );

  audited("Tooltips pass the audit, hidden and shown", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Tips, { open: null, arrow: true }, root);
      yield* passes();
      yield* Effect.promise(() => page.getByRole("button", { name: "Bold" }).hover());
      yield* shown(() =>
        root.querySelector("[role=tooltip]")?.parentElement?.matches(":popover-open") === true
          ? root.querySelector("[role=tooltip]")
          : null,
      );
      yield* passes();
      yield* Effect.promise(() =>
        userEvent.unhover(page.getByRole("button", { name: "Bold" }).element()),
      );
    }),
  );

  audited("a PreviewCard passes the audit, closed and open", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Profile, { open: false }, root);
      yield* passes();
      yield* Effect.promise(() => page.getByRole("link", { name: "Ada Lovelace" }).hover());
      yield* shown(() => root.querySelector("[popover] [id$=-popup]"));
      yield* passes();
      yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    }),
  );

  audited("Menus pass the audit, closed, open, with a submenu and with a filter", () =>
    Effect.gen(function* () {
      const root = yield* container();

      const visible = () =>
        [...root.querySelectorAll("[role=menu]")].find((menu) => menu.checkVisibility());

      yield* BrowserHost.mountEffect(Document, { open: null }, root);
      yield* passes();
      // An open menu is modal: the audit keeps to it.
      const menu = "[popover]:popover-open:has([role=menu])";

      yield* Effect.promise(() => page.getByRole("button", { name: "Actions" }).click());
      yield* shown(visible);
      yield* passes(menu);
      yield* Effect.promise(() => page.getByRole("menuitem", { name: /^Share/ }).hover());
      yield* Effect.promise(() =>
        expect.element(page.getByRole("menuitem", { name: "Email" })).toBeVisible(),
      );
      // The submenu, which a narrow screen lays over its menu.
      yield* passes(`${menu} ${menu}`);
      yield* Effect.promise(() => userEvent.keyboard("{Escape}{Escape}"));
      yield* eventually(() => visible(), undefined);

      yield* Effect.promise(() => page.getByRole("button", { name: "Commands" }).click());
      yield* Effect.promise(() =>
        page.getByRole("searchbox", { name: "Filter commands" }).fill("sav"),
      );
      yield* passes(menu);
      yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    }),
  );

  audited("a Menubar passes the audit, closed and with a menu open", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(EditorBar, { open: null }, root);
      yield* passes();
      yield* Effect.promise(() =>
        page.getByRole("menuitem", { name: "Edit", exact: true }).click(),
      );
      yield* shown(() =>
        [...root.querySelectorAll("[role=menu]")].find((menu) => menu.checkVisibility()),
      );
      yield* passes("[popover]:popover-open:has([role=menu])");
      yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    }),
  );

  // Stacked, the toasts behind the front one lie under it, which the audit's focus rule reports:
  // the keyboard's focus spreads the stack, a moment after it arrives. Spread, they pass.
  audited("Toasts pass the audit, spread", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Notices, { timeout: 0 }, root);
      yield* passes();
      yield* Effect.promise(() => page.getByRole("button", { name: "Save", exact: true }).click());
      yield* Effect.promise(() => page.getByRole("button", { name: "Fail to save" }).click());
      yield* shown(() => root.querySelector("[role=region] [role=dialog]"));
      yield* Effect.promise(() =>
        userEvent.hover(root.querySelector("[role=region] [role=dialog]") ?? root),
      );
      yield* Effect.sleep("500 millis");
      yield* passes();
    }),
  );
});
