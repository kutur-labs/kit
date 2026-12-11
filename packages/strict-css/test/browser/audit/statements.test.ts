import type * as Sheet from "../../../src/Sheet.ts";

// The Statement and Nesting rules: what the build took on the author's word, held to the page. The
// looks are a style module the plugin compiles (statements.css.ts), and the audit reads their
// statements from what the plugin serves, as an app's tests do. Each case draws an element that
// contradicts a statement beside one that keeps it.
import { layer } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { expect } from "vitest";

import * as Audit from "../../../src/Audit.ts";
import { ratio } from "../../../src/internal/color.ts";
import { classOf } from "../../untyped.ts";
import { forcedColors, render } from "./fixture.ts";
import {
  box,
  check,
  dimmed,
  disabledDim,
  heading,
  hugeDim,
  inked,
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

const served = Layer.mergeAll(Audit.layerVitest, Audit.layerStatementsServer());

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

// What the build reads text that names no on over: the ground and the regions of every style
// module the dev server compiled, which other test files add to.
// SAFETY: an asymmetric matcher stands where the expected list is; it matches lists alone.
const overDefaults = expect.arrayContaining(["auditGround", "auditWell"]) as ReadonlyArray<string>;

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
        <button class="${on(dimmed)}" disabled>Dimmed and disabled</button>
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
        <button id="dimmed" class="${on(dimmed)}">Dimmed</button>
        <button id="wide" class="${on(wideDim)}">Wide</button>
      `);

      expect(yield* checked).toEqual([
        {
          rule: "Statement",
          at: 'button#dimmed "Dimmed"',
          statement: "Contrast.inactive",
          reason: Audit.StatementReason.cases.NotDisabled.make({}),
        },
        {
          rule: "Statement",
          at: 'button#wide "Wide"',
          statement: "Contrast.inactive",
          reason: Audit.StatementReason.cases.NotDisabled.make({}),
        },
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

  it.effect("reports an element whose classes no look of the build draws together", () =>
    Effect.gen(function* () {
      grounded(`<div id="mixed" class="${on(track)} ${on(box)}"></div>`);

      const classes = [...new Set(`${on(track)} ${on(box)}`.split(" "))].sort();

      expect(yield* checked).toEqual([
        {
          rule: "Statement",
          at: "div#mixed",
          statement: "none",
          reason: Audit.StatementReason.cases.Unidentified.make({ classes }),
        },
      ]);
    }),
  );

  it.effect("leaves out an element with a class the build did not make", () =>
    Effect.gen(function* () {
      grounded(`<div class="${on(track)} chosen-by-hand">50%</div>`);

      expect(yield* checked).toEqual([]);
    }),
  );

  it.effect("raises no Unchanged for a drawing that states Focus.waived", () =>
    Effect.gen(function* () {
      // The fixture rings every :focus-visible; these two draw none, by their ids, which leave
      // their classes the build's alone.
      render(`
        <style>#waived:focus-visible { outline: none }</style>
        <div class="${on(waived)}" id="waived" tabindex="0">Waived</div>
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
        <div id="faint" class="${on(swatch)}" style="color: #eeeeee">Faint</div>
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
          reason: unread("auditNight", null),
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
            surface: "auditGround",
            fill: null,
            readOver: ["auditWell"],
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
          reason: unread("auditNight", null),
        },
      ]);
    }),
  );
});
