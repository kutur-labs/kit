// The State rule (WCAG 1.4.1, 1.4.11) under forced colors: a state drawn in colors alone.
import { layer } from "@effect/vitest";
import { Effect } from "effect";
import { describe, expect } from "vitest";

import * as Audit from "../../../src/Audit.ts";
import { audit, forcedColors, render } from "./fixture.ts";

describe.runIf(forcedColors)("under forced colors", () => {
  layer(Audit.layerVitest, { buildPerTest: true })("state", (it) => {
    const tabs = (selected: string) =>
      `<style>[role="tab"] { border: 0; background: #fff; color: #000; } [aria-selected="true"] { ${selected} }</style>
    <div role="tablist"><button role="tab" id="overview" aria-selected="false">Overview</button><button role="tab" id="notes" aria-selected="true">Notes</button></div>`;

    it.effect("passes a state drawn with a border, which forced colors keep", () =>
      Effect.gen(function* () {
        render(tabs("border-bottom: 3px solid;"));

        expect(yield* audit()).toEqual([]);
      }),
    );

    // Options whose tick a dash of the path's whole length draws, offset by `selected` on the
    // selected one and by its length on the other.
    const ticks = (selected: string) =>
      `<style>[role="option"] path { stroke-dasharray: 1; stroke-dashoffset: 1; } [aria-selected="true"] path { stroke-dashoffset: ${selected}; }</style>
    <div role="listbox" aria-label="Language">${[
      ["polski", "Polski", "false"],
      ["deutsch", "Deutsch", "true"],
    ]
      .map(
        ([id, label, isSelected]) =>
          `<div role="option" id="${id}" aria-selected="${isSelected}">${label}<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2 8 6 12 14 4" pathLength="1" stroke="currentColor" fill="none" stroke-width="2"/></svg></div>`,
      )
      .join("")}</div>`;

    it.effect("passes a selected option whose tick its dash offset shows", () =>
      Effect.gen(function* () {
        render(ticks("0"));

        expect(yield* audit()).toEqual([]);
      }),
    );

    it.effect("reports a selected option whose tick a dash offset the other way still hides", () =>
      Effect.gen(function* () {
        render(ticks("-1"));

        expect((yield* audit()).map(({ rule, at }) => ({ rule, at }))).toEqual([
          { rule: "State", at: 'div#deutsch "Deutsch"' },
        ]);
      }),
    );

    // A checked box and a mixed one, painted alike, whose marks are a tick and the path `mixed`.
    const boxes = (mixed: string) =>
      `<div>${[
        ["every", "Every draft", "true", "M3 8 7 12 13 4"],
        ["some", "Some drafts", "mixed", mixed],
      ]
        .map(
          ([id, label, checked, d]) =>
            `<button role="checkbox" id="${id}" aria-label="${label}" aria-checked="${checked}"><svg viewBox="0 0 16 16" width="16" height="16"><path d="${d}" stroke="currentColor" fill="none" stroke-width="2"/></svg></button>`,
        )
        .join("")}</div>`;

    it.effect(
      "passes a mixed checkbox whose mark differs from a checked one's in shape alone",
      () =>
        Effect.gen(function* () {
          render(boxes("M4 8h8"));

          expect(yield* audit()).toEqual([]);
        }),
    );

    it.effect("reports a mixed checkbox that draws the mark of a checked one", () =>
      Effect.gen(function* () {
        render(boxes("M3 8 7 12 13 4"));

        expect((yield* audit()).map(({ rule, at }) => ({ rule, at }))).toEqual([
          { rule: "State", at: 'button#every "Every draft"' },
          { rule: "State", at: 'button#some "Some drafts"' },
        ]);
      }),
    );

    it.effect("reports a state drawn in colors alone", () =>
      Effect.gen(function* () {
        render(tabs("background: #000; color: #fff;"));

        expect(yield* audit()).toEqual([
          {
            rule: "State",
            at: 'button#notes "Notes"',
            message:
              'button#notes "Notes" (aria-selected="true") paints the same as button#overview "Overview" under forced colors, so its state disappears when the system replaces colors (WCAG 1.4.1, 1.4.11). Draw the state in a system color, such as Highlight, or with a border or mark.',
          },
        ]);
      }),
    );
  });
});

describe.runIf(forcedColors)("under forced colors, as measured", () => {
  layer(Audit.layerVitest, { buildPerTest: true })("state", (it) => {
    it.effect("carries the state and the peer that paints the same", () =>
      Effect.gen(function* () {
        render(
          `<style>[role="tab"] { border: 0; background: #fff; color: #000; } [aria-selected="true"] { background: #000; color: #fff; }</style><div role="tablist"><button role="tab" id="overview" aria-selected="false">Overview</button><button role="tab" id="notes" aria-selected="true">Notes</button></div>`,
        );

        expect(yield* Audit.run()).toEqual([
          new Audit.State({
            at: 'button#notes "Notes"',
            pseudo: null,
            state: 'aria-selected="true"',
            twin: 'button#overview "Overview"',
            wcag: ["1.4.1", "1.4.11"],
            reason: Audit.StateReason.cases.PaintsAlike.make({}),
            message:
              'button#notes "Notes" (aria-selected="true") paints the same as button#overview "Overview" under forced colors, so its state disappears when the system replaces colors (WCAG 1.4.1, 1.4.11). Draw the state in a system color, such as Highlight, or with a border or mark.',
          }),
        ]);
      }),
    );

    it.effect("holds a state attribute the states option names", () =>
      Effect.gen(function* () {
        render(
          `<style>[role="option"] { border: 0; background: #fff; color: #000; } [data-highlighted] { background: #000; color: #fff; }</style><div role="listbox" aria-label="Fruit"><div role="option" id="apple" aria-selected="false">Apple</div><div role="option" id="pear" aria-selected="false" data-highlighted="">Pear</div></div>`,
        );

        expect(yield* Audit.run({ rules: ["State"] })).toEqual([]);
        expect(
          (yield* Audit.run({ rules: ["State"], states: ["data-highlighted"] })).map(
            ({ at }) => at,
          ),
        ).toEqual(['div#pear "Pear"']);
      }),
    );
  });
});
