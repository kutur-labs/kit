import type * as Sheet from "../../../src/Sheet.ts";

// The Statement and Nesting rules: what the build took on the author's word, held to the page. The
// looks are a style module the plugin compiles (statements.css.ts), and the audit reads their
// statements from what the plugin serves, as an app's tests do. Each case draws an element that
// contradicts a statement beside one that keeps it.
import { layer } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { expect } from "vitest";
import { page as vitestPage } from "vitest/browser";

import * as Audit from "../../../src/Audit.ts";
import * as Drawing from "../../../src/Drawing.ts";
import { ratio } from "../../../src/internal/color.ts";
import { classOf } from "../../untyped.ts";
import { forcedColors, render } from "./fixture.ts";
import {
  box,
  check,
  disabledDim,
  filled,
  heading,
  hugeDim,
  inked,
  label,
  labelOnNight,
  night,
  onNight,
  onWell,
  page,
  popup,
  swatch,
  track,
  waived,
  well,
  wellOverride,
  wideDim,
} from "./statements.css.ts";

const served = Layer.mergeAll(Audit.layerVitest(vitestPage), Audit.layerStatementsServer());

// A finding as rule, element, the statement where it is one, and what was measured.
const shownOf = (finding: Audit.Finding) =>
  Audit.Finding.guards.Statement(finding)
    ? {
        rule: finding._tag,
        at: finding.at,
        statement: finding.statement,
        reason: finding.reason,
      }
    : { rule: finding._tag, at: finding.at, reason: finding.reason };

const checked = Audit.run({ rules: ["Statement", "Nesting"] }).pipe(
  Effect.map((findings) => findings.map(shownOf)),
);

const on = (look: Sheet.Made) => classOf(look);

// A surface as the audit names it in a finding: its label and the module that made it.
const shown = (label: string): string => `${label} in test/browser/audit/statements.css.ts`;

// What the build reads text that names no on over: the ground and the regions of every style
// module the dev server compiled, which other test files add to.
// SAFETY: an asymmetric matcher stands where the expected list is; it matches lists alone.
const overDefaults = expect.arrayContaining([
  shown("auditGround"),
  shown("auditWell"),
]) as ReadonlyArray<string>;

// The reason of text read over the ground and the regions, on another surface or fill, with the
// matcher of what it was read over in place of the list.
const unread = (surface: string | null, fill: string | null) => {
  const reason = Audit.NestingReason.cases.Unread.make({ surface, fill, readOver: [] });

  return { ...reason, readOver: overDefaults };
};

// The page's ground, drawn on a box around the case: text that names no `on` lies on it. Its
// colors are kept under forced colors, so a case measures the same colors there.
const grounded = (html: string) =>
  render(
    `<div class="${on(page)}" style="padding: 8px; position: relative; forced-color-adjust: none">${html}</div>`,
  );

layer(served, { buildPerTest: true })("statements", (it) => {
  it.effect("passes elements that keep what their looks state", () =>
    Effect.gen(function* () {
      grounded(`
        <div class="${on(track)}" style="height: 4px"></div>
        <span class="${on(box)}" style="display: inline-block; width: 16px; height: 16px"></span>
        <button class="${on(wideDim)}" disabled>Inactive and disabled</button>
        <button class="${on(disabledDim)}">Enabled, drawn as text</button>
        <button class="${on(disabledDim)}" disabled>Disabled</button>
        <button class="${on(hugeDim)}">Inactive only in a window 100000px wide</button>
        <h2 class="${on(heading)}">A large heading</h2>
        <div class="${on(popup)}" style="position: fixed; inset-block-end: 0">A popup</div>
      `);

      expect(yield* checked).toEqual([]);
    }),
  );

  it.effect("reports text in a Surface.decor", () =>
    Effect.gen(function* () {
      grounded(`<div id="track" class="${on(track)}">50%</div>`);

      expect(yield* checked).toEqual([
        {
          rule: "Statement",
          at: 'div#track "50%"',
          statement: "Surface.decor",
          reason: Audit.StatementReason.cases.TextFound.make({ text: "50%", color: "#171717" }),
        },
      ]);
    }),
  );

  // Round gemini1: the text a decor's ::before and ::first-line drew in #dddddd was named in the
  // element's #171717. The build refuses both in a look; a page's own stylesheet may still.
  it.effect("names the color of the pseudo-element that draws a decor's text", () =>
    Effect.gen(function* () {
      grounded(`
        <style>
          #sale::before { content: "Sale"; color: #dddddd }
          #line::first-line { color: #dddddd }
        </style>
        <div id="sale" class="${on(track)}"></div>
        <div id="line" class="${on(track)}">50%</div>
      `);

      const found = yield* checked;

      expect(found.map((each) => ("reason" in each ? each.reason : undefined))).toEqual([
        Audit.StatementReason.cases.TextFound.make({ text: "Sale", color: "#dddddd" }),
        Audit.StatementReason.cases.TextFound.make({ text: "50%", color: "#dddddd" }),
      ]);
    }),
  );

  it.effect("reports text whose colors state Contrast.nothing or Contrast.mark", () =>
    Effect.gen(function* () {
      grounded(`
        <span id="box" class="${on(box)}">Agree</span>
        <span id="check" class="${on(check)}"><span>Done</span></span>
      `);

      expect(yield* checked).toEqual([
        {
          rule: "Statement",
          at: 'span#box "Agree"',
          statement: "Contrast.nothing",
          reason: Audit.StatementReason.cases.TextFound.make({ text: "Agree", color: "#171717" }),
        },
        {
          rule: "Statement",
          at: 'span#check "Done"',
          statement: "Contrast.mark",
          reason: Audit.StatementReason.cases.TextFound.make({ text: "Done", color: "#171717" }),
        },
      ]);
    }),
  );

  it.effect("reports Contrast.inactive on an enabled control, by the branch that holds now", () =>
    Effect.gen(function* () {
      grounded(`
        <button id="wide" class="${on(wideDim)}">Wide</button>
        <button id="later" class="${on(disabledDim)}">Inactive only when disabled</button>
      `);

      expect(yield* checked).toEqual([
        {
          rule: "Statement",
          at: 'button#wide "Wide"',
          statement: "Contrast.inactive",
          reason: Audit.StatementReason.cases.NotDisabled.make({}),
        },
      ]);
    }),
  );

  // The branch is read by a sheet the audit adopts, and a form of that name takes the place of the
  // document's own sheets.
  it.effect("reads the branch that holds on a page with a form named adoptedStyleSheets", () =>
    Effect.gen(function* () {
      const adopted = [...document.adoptedStyleSheets];
      grounded(`
        <form name="adoptedStyleSheets"><button type="button" class="${on(wideDim)}">Wide</button></form>
      `);

      expect((yield* checked).map(({ reason }) => reason._tag)).toEqual(["NotDisabled"]);
      document.forms[0]?.remove();
      expect([...document.adoptedStyleSheets]).toEqual(adopted);
    }),
  );

  // A `disabled` attribute or aria-disabled disables nothing on a box with no role: the button
  // inside stays enabled, focusable and clickable. A group's aria-disabled holds of what it holds.
  it.effect("reports Contrast.inactive inside a box that only claims to be disabled", () =>
    Effect.gen(function* () {
      grounded(`
        <div aria-disabled="true"><button id="aria" class="${on(wideDim)}">Aria</button></div>
        <div disabled><button id="attribute" class="${on(wideDim)}">Attribute</button></div>
        <div role="group" aria-disabled="true"><button class="${on(wideDim)}">In a group</button></div>
        <fieldset disabled><button class="${on(wideDim)}">In a fieldset</button></fieldset>
      `);

      expect((yield* checked).map(({ at }) => at)).toEqual([
        'button#aria "Aria"',
        'button#attribute "Attribute"',
      ]);
    }),
  );

  it.effect("reports Contrast.large text that a scale draws smaller", () =>
    Effect.gen(function* () {
      grounded(
        `<div style="scale: 0.5; transform-origin: 0 0"><h2 id="title" class="${on(heading)}">Title</h2></div>`,
      );

      expect(yield* checked).toEqual([
        {
          rule: "Statement",
          at: 'h2#title "Title"',
          statement: "Contrast.large",
          reason: Audit.StatementReason.cases.DrawnSmaller.make({
            fontSize: 24,
            scale: 0.5,
            drawn: 12,
            // An h2 is bold: large from 18.667px.
            required: 18.667,
          }),
        },
      ]);
    }),
  );

  it.effect("reports Contrast.large text that a child draws smaller in the heading's color", () =>
    Effect.gen(function* () {
      grounded(
        `<h2 id="title" class="${on(heading)}"><span style="font-size: 12px">Small title</span></h2>`,
      );

      expect(yield* checked).toEqual([
        {
          rule: "Statement",
          at: 'h2#title "Small title"',
          statement: "Contrast.large",
          reason: Audit.StatementReason.cases.DrawnSmaller.make({
            fontSize: 12,
            scale: 1,
            drawn: 12,
            required: 18.667,
          }),
        },
      ]);
    }),
  );

  it.effect("reports on: Surface.unknown on an element in the flow", () =>
    Effect.gen(function* () {
      grounded(`<div id="popup" class="${on(popup)}">Menu</div>`);

      expect(yield* checked).toEqual([
        {
          rule: "Statement",
          at: 'div#popup "Menu"',
          statement: "Surface.unknown",
          reason: Audit.StatementReason.cases.NotLayered.make({ position: "static" }),
        },
      ]);
    }),
  );

  // An app's root out of the flow, `position: absolute; inset: 0`, holds all the page draws: a
  // box in it lies over nothing but it.
  it.effect("reports on: Surface.unknown inside an app's root out of the flow", () =>
    Effect.gen(function* () {
      // The page as such an app draws it: what the runner put in the body is set aside.
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          const held = document.createDocumentFragment();
          held.append(...document.body.childNodes);

          return held;
        }),
        (held) =>
          Effect.sync(() => {
            document.body.append(held);
          }),
      );

      grounded(
        `<div style="position: absolute; inset: 0"><div id="popup" class="${on(popup)}">Menu</div></div>`,
      );

      expect(yield* checked).toEqual([
        {
          rule: "Statement",
          at: 'div#popup "Menu"',
          statement: "Surface.unknown",
          reason: Audit.StatementReason.cases.NotLayered.make({ position: "static" }),
        },
      ]);
    }),
  );

  it.effect("passes on: Surface.unknown on a header stuck over what scrolls under it", () =>
    Effect.gen(function* () {
      grounded(`
        <div id="header" class="${on(popup)}" style="position: sticky; inset-block-start: 0">Header</div>
        <p class="${on(inked)}">Content</p>
      `);

      expect(yield* checked).toEqual([]);
    }),
  );

  it.effect("reports an element whose classes no look of the build draws together", () =>
    Effect.gen(function* () {
      grounded(`<div id="mixed" class="${on(track)} ${on(box)}"></div>`);

      const classes = [...new Set(`${on(track)} ${on(box)}`.split(" "))].sort();

      expect(yield* checked).toEqual([
        {
          rule: "Statement",
          at: "div#mixed",
          statement: null,
          reason: Audit.StatementReason.cases.Unidentified.make({ classes }),
        },
      ]);
    }),
  );

  // A renderer may add a class of its own beside a drawing's, as `Drawing.make` lets one do.
  it.effect(
    "holds an element to its drawing by the build's classes, beside a class of its own",
    () =>
      Effect.gen(function* () {
        grounded(`<div id="track" class="${on(track)} chosen-by-hand">50%</div>`);

        expect(yield* checked).toEqual([
          {
            rule: "Statement",
            at: 'div#track "50%"',
            statement: "Surface.decor",
            reason: Audit.StatementReason.cases.TextFound.make({ text: "50%", color: "#171717" }),
          },
        ]);
      }),
  );

  // Text a ::after writes by a counter, a select's chosen option and a child's text in a color
  // of its own show as any text does, and no look of the build checked them; text at a font
  // size of 0 shows nothing.
  it.effect(
    "finds text a counter writes, a select shows or a child colors, and none at size 0",
    () =>
      Effect.gen(function* () {
        grounded(`
        <style>#counted::after { content: counter(item) }</style>
        <div id="counted" class="${on(track)}" style="counter-reset: item 3; height: 24px"></div>
        <span id="plan" aria-label="Plan" class="${on(box)}" style="display: inline-block"><select aria-label="Plan" style="color: #000"><option>Monthly</option></select></span>
        <span id="mark" aria-label="Done" class="${on(check)}"><span style="color: #000">Done</span></span>
        <div class="${on(track)}" style="height: 4px; font-size: 0">50%</div>
      `);

        expect((yield* checked).map(({ at, reason }) => ({ at, reason }))).toEqual([
          {
            at: "div#counted",
            reason: Audit.StatementReason.cases.TextFound.make({
              text: "counter(item)",
              color: "#171717",
            }),
          },
          {
            at: 'span#plan "Plan"',
            reason: Audit.StatementReason.cases.TextFound.make({
              text: "Monthly",
              color: "#000000",
            }),
          },
          {
            at: 'span#mark "Done"',
            reason: Audit.StatementReason.cases.TextFound.make({ text: "Done", color: "#000000" }),
          },
        ]);
      }),
  );

  it.effect("raises no Unchanged for a drawing that states Focus.waived", () =>
    Effect.gen(function* () {
      // The fixture rings every :focus-visible; these two draw none, by their ids, which leave
      // their classes the build's alone.
      render(`
        <style>#waived:focus-visible { outline: none }</style>
        <form class="${on(waived)}" id="waived" tabindex="0"><input type="hidden" name="classList">Waived</form>
      `);

      const unringed = yield* Audit.run({ rules: ["Focus"] });

      render(`
        <style>#owed:focus-visible { outline: none }</style>
        <div class="${on(inked)}" id="owed" tabindex="0">Owed</div>
      `);

      const owed = yield* Audit.run({ rules: ["Focus"] });

      expect(unringed).toEqual([]);
      expect(owed.map(({ at, reason }) => ({ at, reason }))).toEqual([
        { at: 'div#owed "Owed"', reason: Audit.FocusReason.cases.Unchanged.make({}) },
      ]);
    }),
  );
});

layer(served, { buildPerTest: true })("statements under forced colors", (it) => {
  it.effect.runIf(forcedColors)("reports Forced.keep text that reads low on its kept fill", () =>
    Effect.gen(function* () {
      grounded(`
        <div id="kept" class="${on(swatch)}">Accent</div>
        <div id="faint" class="${on(swatch)}"><span style="color: #eeeeee">Faint</span></div>
      `);

      expect(yield* checked).toEqual([
        {
          rule: "Statement",
          at: 'div#faint "Faint"',
          statement: "Forced.keep",
          reason: Audit.StatementReason.cases.KeptLow.make({
            contrast: ratio([0xee / 255, 0xee / 255, 0xee / 255, 1], [1, 1, 1, 1]),
            required: 4.5,
            ink: "#eeeeee",
            fill: "#ffffff",
          }),
        },
      ]);
    }),
  );
});

layer(served, { buildPerTest: true })("nesting", (it) => {
  it.effect("passes text on the surfaces the build read it over", () =>
    Effect.gen(function* () {
      grounded(`
        <p class="${on(inked)}">On the ground</p>
        <div class="${on(well)}"><p class="${on(onWell)}">On the well</p></div>
        <div class="${on(night)}"><span class="${on(onNight)}">On the night fill</span></div>
        <div class="${on(wellOverride)}"><p class="${on(onWell)}">On the well a caller's override paints</p></div>
      `);

      expect(yield* checked).toEqual([]);
    }),
  );

  it.effect("reports text on an own surface its on does not name", () =>
    Effect.gen(function* () {
      grounded(`<div class="${on(night)}"><span id="lost" class="${on(inked)}">Lost</span></div>`);

      expect(yield* checked).toEqual([
        {
          rule: "Nesting",
          at: 'span#lost "Lost"',
          reason: unread(shown("auditNight"), null),
        },
      ]);
    }),
  );

  // Round contracts1: an override's `on` is checked where an element is drawn with it, as a
  // look's is: the label's recipe sets no color, and the override's white names the night fill.
  it.effect("reports text whose override's on names a surface it does not lie on", () =>
    Effect.gen(function* () {
      const [classes] = Drawing.make(label, { override: labelOnNight });

      grounded(`
        <p id="lost" class="${classes}">On the ground</p>
        <div class="${on(night)}"><p class="${classes}">On the night fill</p></div>
      `);

      expect(yield* checked).toEqual([
        {
          rule: "Nesting",
          at: 'p#lost "On the ground"',
          reason: Audit.NestingReason.cases.Unread.make({
            surface: shown("auditGround"),
            fill: null,
            readOver: [shown("auditNight")],
          }),
        },
      ]);
    }),
  );

  it.effect("reports text whose on names a surface it does not lie on", () =>
    Effect.gen(function* () {
      grounded(`<p id="claimed" class="${on(onWell)}">Claimed</p>`);

      expect(yield* checked).toEqual([
        {
          rule: "Nesting",
          at: 'p#claimed "Claimed"',
          reason: Audit.NestingReason.cases.Unread.make({
            surface: shown("auditGround"),
            fill: null,
            readOver: [shown("auditWell")],
          }),
        },
      ]);
    }),
  );

  it.effect("reports text on a fill no surface paints", () =>
    Effect.gen(function* () {
      grounded(`<div style="background: #000000"><p id="dark" class="${on(inked)}">Dark</p></div>`);

      expect(yield* checked).toEqual([
        {
          rule: "Nesting",
          at: 'p#dark "Dark"',
          reason: unread(null, "#000000"),
        },
      ]);
    }),
  );

  // A scrim of 80% black over the white ground shows as #333333; a gradient's pixels no computed
  // style gives.
  // The ink, #171717, reads 1.16:1 on the black gradient, read in pixels behind its glyphs, and
  // 17.9:1 on the white one.
  it.effect("reports text on a translucent fill, and text that reads low on a gradient", () =>
    Effect.gen(function* () {
      grounded(`
        <div style="background: rgba(0, 0, 0, 0.8)"><p id="scrim" class="${on(inked)}">Scrim</p></div>
        <div id="gradient" style="background-image: linear-gradient(#000, #000)"><p id="graded" class="${on(inked)}">Graded</p></div>
        <div id="light" style="background-image: linear-gradient(#fff, #fff)"><p class="${on(inked)}">Light</p></div>
      `);

      expect(yield* checked).toEqual([
        { rule: "Nesting", at: 'p#scrim "Scrim"', reason: unread(null, "#333333") },
        {
          rule: "Nesting",
          at: 'p#graded "Graded"',
          reason: Audit.NestingReason.cases.Sampled.make({
            contrast: ratio([0x17 / 255, 0x17 / 255, 0x17 / 255, 1], [0, 0, 0, 1]),
            required: 4.5,
            ink: "#171717",
            backdrop: "#000000",
            over: "div#gradient",
          }),
        },
      ]);
    }),
  );

  // Overlapping shadows keep the halo above 4.5:1 even at antialiased glyph edges.
  // Without the halo the same ink on black measures 1.17:1.
  const halo = Array.from({ length: 10 }, () => "0 0 2px #fff").join(", ");

  it.effect("passes dark text in a light halo on a dark gradient, and reports it without one", () =>
    Effect.gen(function* () {
      const haloed = grounded(
        `<div id="dark" style="background-image: linear-gradient(#000, #000); padding: 16px"><p id="haloed" class="${on(inked)}" style="font-size: 20px; text-shadow: ${halo}">Haloed words</p></div>`,
      );

      expect(yield* checked).toEqual([]);

      haloed.remove();
      grounded(
        `<div id="dark" style="background-image: linear-gradient(#000, #000); padding: 16px"><p id="bare" class="${on(inked)}" style="font-size: 20px">Bare words</p></div>`,
      );

      const findings = yield* Audit.run({ rules: ["Nesting"] });

      expect(findings.map(({ reason }) => reason)).toEqual([
        Audit.NestingReason.cases.Sampled.make({
          contrast: ratio([0x17 / 255, 0x17 / 255, 0x17 / 255, 1], [0, 0, 0, 1]),
          required: 4.5,
          ink: "#171717",
          backdrop: "#000000",
          over: "div#dark",
        }),
      ]);
      expect(findings[0]?.message).toMatch(
        /Lay it on a surface, or lighten what lies behind it\.$/,
      );
    }),
  );

  // filter: opacity(0.1) shows the ink at a tenth, about #e8e8e8, 1.2:1 on white: the glyphs
  // are read as drawn, not as their computed color says.
  it.effect("reports text a filter fades on a gradient by its glyphs, and passes it unfaded", () =>
    Effect.gen(function* () {
      const faded = grounded(
        `<div id="light" style="background-image: linear-gradient(#fff, #fff); padding: 16px"><p id="faded" class="${on(inked)}" style="font-size: 20px; filter: opacity(0.1)">Faded words</p></div>`,
      );

      const findings = yield* Audit.run({ rules: ["Nesting"] });
      const [found] = findings;

      const sampled =
        found !== undefined &&
        Audit.Finding.guards.Nesting(found) &&
        Audit.NestingReason.guards.Sampled(found.reason)
          ? found.reason
          : undefined;

      expect(findings).toHaveLength(1);
      expect({ backdrop: sampled?.backdrop, over: sampled?.over }).toEqual({
        backdrop: "#ffffff",
        over: "div#light",
      });
      expect(sampled?.contrast).toBeLessThan(1.4);
      expect(found?.message).toMatch(
        /at its most, as its glyphs show through a filter, a blend or a fill color.*or darken what lies behind it\.$/,
      );

      faded.remove();
      grounded(
        `<div id="light" style="background-image: linear-gradient(#fff, #fff); padding: 16px"><p class="${on(inked)}" style="font-size: 20px; filter: opacity(1)">Plain words</p></div>`,
      );

      expect(yield* checked).toEqual([]);
    }),
  );

  // A look that paints its glyphs with -webkit-text-fill-color, #171717 as its color is: 17:1
  // on the light gradient, 1.16:1 on the dark one. Hiding the text hides its fill too.
  it.effect("reads text a fill color paints on a gradient, and reports it on a dark one", () =>
    Effect.gen(function* () {
      const light = grounded(
        `<div id="light" style="background-image: linear-gradient(#fff, #fff); padding: 16px"><p id="t" class="${on(filled)}" style="font-size: 20px">Filled words</p></div>`,
      );

      expect(yield* checked).toEqual([]);

      light.remove();
      grounded(
        `<div id="dark" style="background-image: linear-gradient(#000, #000); padding: 16px"><p id="t" class="${on(filled)}" style="font-size: 20px">Filled words</p></div>`,
      );

      const findings = yield* Audit.run({ rules: ["Nesting"] });
      const [found] = findings;

      const sampled =
        found !== undefined &&
        Audit.Finding.guards.Nesting(found) &&
        Audit.NestingReason.guards.Sampled(found.reason)
          ? found.reason
          : undefined;

      expect(findings.map(({ at }) => at)).toEqual(['p#t "Filled words"']);
      expect({ backdrop: sampled?.backdrop, over: sampled?.over }).toEqual({
        backdrop: "#000000",
        over: "div#dark",
      });
      expect(sampled?.contrast).toBeLessThan(1.4);
    }),
  );

  // A sheet holds the fill color away, adopted by the root of the form, which a field named
  // getRootNode takes the place of.
  it.effect("reads the filled text of a form whose field is named as a member of the DOM", () =>
    Effect.gen(function* () {
      grounded(
        `<div id="dark" style="background-image: linear-gradient(#000, #000); padding: 16px"><form id="t" class="${on(filled)}" style="font-size: 20px"><input type="hidden" name="getRootNode">Filled words</form></div>`,
      );

      expect((yield* checked).map(({ reason }) => reason._tag)).toEqual(["Sampled"]);
    }),
  );

  // Black text that a blend of difference turns white over the white gradient: nothing covers
  // it, and it shows nothing, so it reads 1:1, not as text left to an eye.
  it.effect("reports text a blend turns the color of the gradient at 1:1", () =>
    Effect.gen(function* () {
      grounded(
        `<div id="light" style="background-image: linear-gradient(#fff, #fff); padding: 16px"><p id="blended" class="${on(inked)}" style="font-size: 20px; color: #000; mix-blend-mode: difference">Blended words</p></div>`,
      );

      const findings = yield* Audit.run({ rules: ["Nesting"] });

      expect(findings.map(({ reason }) => reason)).toEqual([
        Audit.NestingReason.cases.Sampled.make({
          contrast: 1,
          required: 4.5,
          ink: "#ffffff",
          backdrop: "#ffffff",
          over: "div#light",
        }),
      ]);
      expect(findings[0]?.message).toContain(
        "where it reads 1:1 as hiding its text changes no pixel where it lies",
      );
    }),
  );

  // A text-shadow of the text's own color thickens the glyphs: the glyphs are read over the
  // light gradient with the shadow gone, not over the shadow.
  it.effect("passes text thickened by a shadow of its own color on a gradient", () =>
    Effect.gen(function* () {
      const thick = grounded(
        `<div id="light" style="background-image: linear-gradient(#fff, #fff); padding: 16px"><p class="${on(inked)}" style="font-size: 20px; text-shadow: 1px 1px 0 #171717">Thick words</p></div>`,
      );

      expect(yield* checked).toEqual([]);

      thick.remove();
      // A shadow of another color is a halo, which stays as what lies behind the glyphs.
      grounded(
        `<div id="light" style="background-image: linear-gradient(#fff, #fff); padding: 16px"><p class="${on(inked)}" style="font-size: 20px; text-shadow: 0 0 3px #000, 0 0 3px #000, 0 0 3px #000">Dark halo</p></div>`,
      );

      expect((yield* Audit.run({ rules: ["Nesting"] })).map(({ _tag }) => _tag)).toEqual([
        "Nesting",
      ]);
    }),
  );

  // An opaque box laid over the text: hiding the text changes no pixel where it lies.
  it.effect(
    "leaves text an opaque box covers on a gradient unmeasured, unless checked by eye",
    () =>
      Effect.gen(function* () {
        grounded(
          `<div id="dark" style="position: relative; background-image: linear-gradient(#000, #000); padding: 16px"><p id="hidden" class="${on(inked)}">Hidden words</p><div style="position: absolute; inset: 0; background: #fff"></div></div>`,
        );

        expect(yield* checked).toEqual([
          {
            rule: "Unmeasured",
            at: 'p#hidden "Hidden words"',
            reason: Audit.UnmeasuredReason.cases.Unseen.make({}),
          },
        ]);
        expect(
          yield* Audit.run({ rules: ["Nesting"], checkedByEye: { "#hidden": ["text"] } }),
        ).toEqual([]);
      }),
  );

  it.effect("reads a box out of the flow over what is drawn beneath it", () =>
    Effect.gen(function* () {
      grounded(`
        <div class="${on(night)}" style="height: 80px"></div>
        <div style="position: absolute; inset-block-start: 20px; inset-inline-start: 20px">
          <span id="floating" class="${on(inked)}">Floating</span>
        </div>
      `);

      expect(yield* checked).toEqual([
        {
          rule: "Nesting",
          at: 'span#floating "Floating"',
          reason: unread(shown("auditNight"), null),
        },
      ]);
    }),
  );
});
