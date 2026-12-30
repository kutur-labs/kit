// The Target rule (WCAG 2.5.8, 2.5.5): sizes under each pointer, hit areas, links in text,
// elements for screen readers, clipped inputs, and spacing at AA.
import { layer } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import * as Audit from "../../../../src/Audit.ts";
import { audit, audited, isCoarse, reasons, render } from "../fixture.ts";

layer(audited, { buildPerTest: true })("target", (it) => {
  const sized = (px: number) =>
    `<style>#add { width: ${px}px; height: ${px}px; min-width: 0; min-height: 0; margin: 24px; padding: 0; border: 0; }</style>`;

  it.effect("passes a 16px button with a 44px ::before hit area, and links in text", () =>
    Effect.gen(function* () {
      render(
        `${sized(16)}<style>#add { position: relative; } #add::before { content: ""; position: absolute; inset: -14px; }</style><button id="add">+</button><p>Read <a href="#terms">the terms</a> first.</p>`,
      );

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect.runIf(!isCoarse)("passes a 24px button under a fine pointer", () =>
    Effect.gen(function* () {
      render(`${sized(24)}<button id="add">+</button>`);

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect.runIf(!isCoarse)(
    "reports a 16px button under a fine pointer at the strict level and passes it at AA",
    () =>
      Effect.gen(function* () {
        render(`${sized(16)}<button id="add">+</button>`);

        expect(yield* audit()).toEqual([
          {
            rule: "Target",
            at: 'button#add "+"',
            message:
              'button#add "+" takes the pointer at 1 of 9 points within 11px of its centre. The strict level asks for 24px targets under a fine pointer, so people with tremors can hit them (WCAG 2.5.8). Make it 24px square, or give it a 24px ::before hit area.',
          },
        ]);
        expect(yield* audit({ level: "AA" })).toEqual([]);
      }),
  );

  it.effect.runIf(isCoarse)(
    "reports a 24px button under a coarse pointer at the strict level and passes it at AA",
    () =>
      Effect.gen(function* () {
        render(`${sized(24)}<button id="add">+</button>`);

        expect(yield* audit()).toEqual([
          {
            rule: "Target",
            at: 'button#add "+"',
            message:
              'button#add "+" takes the pointer at 1 of 9 points within 21px of its centre. The strict level asks for 44px targets under a coarse pointer, which a finger needs, so people with tremors can hit them (WCAG 2.5.5). Make it 44px square, or give it a 44px ::before hit area.',
          },
        ]);
        expect(yield* audit({ level: "AA" })).toEqual([]);
      }),
  );

  // How effect/ui/kit hides the dismiss button it adds to a modal popup for screen readers.
  const clipped =
    "position: absolute; width: 1px; height: 1px; min-width: 0; min-height: 0; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); border: 0";

  it.effect(
    "passes a button clipped to a pixel that takes no focus, which no pointer can reach",
    () =>
      Effect.gen(function* () {
        render(`<span role="button" aria-label="Dismiss" style="${clipped}"></span>`);

        expect(yield* audit()).toEqual([]);
      }),
  );

  it.effect("reports a button clipped to a pixel that takes focus", () =>
    Effect.gen(function* () {
      render(`<button id="skip" style="${clipped}">Skip</button>`);

      expect((yield* audit()).filter(({ rule }) => rule === "Target").map(({ at }) => at)).toEqual([
        'button#skip "Skip"',
      ]);
    }),
  );

  // As effect/ui/kit's Slider draws a thumb: the range input is clipped away and sized to the
  // thumb around it, which is what people see, press and find the focus ring on.
  const thumb = (hitArea: string, ring = "2px solid #000") =>
    `<style>
      .thumb { position: relative; box-sizing: border-box; width: 16px; height: 16px; margin: 24px; border: 1px solid #000; border-radius: 50%; }
      .thumb::before { content: ""; position: absolute; inset: ${hitArea}; }
      .thumb:has(:focus-visible) { outline: ${ring}; outline-offset: 2px; }
      .thumb input { position: absolute; width: 100%; height: 100%; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); border: 0; }
    </style><div class="own-colors"><div class="thumb"><input type="range" id="volume" aria-label="Volume"></div></div>`;

  it.effect("measures an input that is clipped away over the box it fills by that box", () =>
    Effect.gen(function* () {
      // 44px across, from the thumb's 14px padding box.
      render(thumb("-15px"));

      expect(yield* audit()).toEqual([]);
    }),
  );

  it.effect(
    "reports an input that is clipped away over a box that looks the same under focus",
    () =>
      Effect.gen(function* () {
        // The input has the browser's ring, which is clipped away with it.
        render(thumb("-15px", "none"));

        expect(yield* audit()).toEqual([
          {
            rule: "Focus",
            at: 'input#volume "Volume"',
            message:
              'input#volume "Volume" looks the same under keyboard focus, so keyboard users lose their place (WCAG 2.4.7). Give :focus-visible an outline; a box-shadow vanishes under forced colors.',
          },
        ]);
      }),
  );

  it.effect("reports an input that is clipped away over a box smaller than a target", () =>
    Effect.gen(function* () {
      render(thumb("0"));

      // The thumb takes the pointer at its centre, where the input alone would at none of the 9.
      expect(yield* audit()).toEqual([
        {
          rule: "Target",
          at: 'input#volume "Volume"',
          message: isCoarse
            ? 'input#volume "Volume" takes the pointer at 1 of 9 points within 21px of its centre. The strict level asks for 44px targets under a coarse pointer, which a finger needs, so people with tremors can hit them (WCAG 2.5.5). Make it 44px square, or give it a 44px ::before hit area.'
            : 'input#volume "Volume" takes the pointer at 1 of 9 points within 11px of its centre. The strict level asks for 24px targets under a fine pointer, so people with tremors can hit them (WCAG 2.5.8). Make it 24px square, or give it a 24px ::before hit area.',
        },
      ]);
    }),
  );

  it.effect("passes links in a sentence that inline, inline-block and inline-flex boxes wrap", () =>
    Effect.gen(function* () {
      render(
        `<p>See <strong><a href="#a">A</a></strong>, <span style="display: inline-block"><a href="#b">B</a></span>, <span style="display: inline-flex"><a href="#c">C</a></span> and more.</p>`,
      );

      expect({ strict: yield* audit(), AA: yield* audit({ level: "AA" }) }).toEqual({
        strict: [],
        AA: [],
      });
    }),
  );

  // The checkbox is 44px, so only the link could be reported.
  it.effect("passes a link in a label's sentence", () =>
    Effect.gen(function* () {
      render(
        `<label><input type="checkbox" style="width: 44px; height: 44px; margin: 0"> I accept the <a href="#terms">terms</a></label>`,
      );

      expect({ strict: yield* audit(), AA: yield* audit({ level: "AA" }) }).toEqual({
        strict: [],
        AA: [],
      });
    }),
  );

  it.effect.each([
    { links: "a block of links alone", html: `<nav><a href="#a">A</a> <a href="#b">B</a></nav>` },
    {
      links: "a row of links under a heading",
      html: `<section><h2>Account</h2><a href="#a">A</a> <a href="#b">B</a></section>`,
    },
    {
      links: "a row of links beside a button",
      html: `<div><a href="#a">A</a> <a href="#b">B</a> <button>Save</button></div>`,
    },
  ])("checks links in $links", ({ html }) =>
    Effect.gen(function* () {
      render(html);

      expect((yield* audit({ level: "AA" })).map(({ rule, at }) => ({ rule, at }))).toEqual([
        { rule: "Target", at: 'a "A"' },
        { rule: "Target", at: 'a "B"' },
      ]);
    }),
  );

  // Buttons of these sizes in a row, `gap` apart. Each holds a square its SVG fills in its text
  // color as its mark, which forced colors draw in the button's text color too.
  const row = (gap: number, first: number, second: number) =>
    `<div style="display: flex; align-items: center; gap: ${gap}px; margin: 24px">${[
      ["first", "First", first],
      ["second", "Second", second],
    ]
      .map(
        ([id, label, px]) =>
          `<button id="${id}" aria-label="${label}" style="width: ${px}px; height: ${px}px; min-width: 0; min-height: 0; padding: 0; border: 2px solid #000"><svg width="8" height="8" viewBox="0 0 8 8" style="display: block; margin: auto"><rect width="8" height="8" fill="currentColor"/></svg></button>`,
      )
      .join("")}</div>`;

  const crowded = (at: string, other: string, count = 1) => ({
    rule: "Target",
    at,
    message: `${at} takes the pointer at ${count} of 9 points within 11px of its centre, and a 24px circle on its centre meets ${other}. WCAG 2.2 AA asks for 24px targets, or smaller ones spaced so that such a circle meets no other target, so people with tremors hit the one they mean (2.5.8). Make it 24px square, give it a 24px ::before hit area, or move it apart.`,
  });

  const [first, second] = ['button#first "First"', 'button#second "Second"'];

  // The circle meets the other button's box closer than 12px from its centre, or the other's own
  // circle when the other is undersized too, closer than 24px.
  it.effect.each([
    {
      spacing: "a 20px button 1px from a 44px one",
      html: row(1, 20, 44),
      found: [crowded(first, second)],
    },
    { spacing: "a 20px button 2px from a 44px one", html: row(2, 20, 44), found: [] },
    {
      spacing: "16px buttons 6px apart",
      html: row(6, 16, 16),
      found: [crowded(first, second), crowded(second, first)],
    },
    { spacing: "16px buttons 8px apart", html: row(8, 16, 16), found: [] },
  ])("checks the spacing of $spacing at AA", ({ html, found }) =>
    Effect.gen(function* () {
      render(html);

      expect(yield* audit({ level: "AA" })).toEqual(found);
    }),
  );

  // A 16px dialog close button whose circle meets a 16px page button, 2px to its right.
  const tiny = (id: string, label: string, left: number) =>
    `<button id="${id}" aria-label="${label}" style="position: fixed; top: 0; left: ${left}px; width: 16px; height: 16px; min-width: 0; min-height: 0; padding: 0; border: 2px solid #000"><svg width="8" height="8" viewBox="0 0 8 8" style="display: block; margin: auto"><rect width="8" height="8" fill="currentColor"/></svg></button>`;

  it.effect(
    "passes at AA a dialog target whose circle meets only a page target behind its modal backdrop",
    () =>
      Effect.gen(function* () {
        render(
          `${tiny("row", "Row", 18)}<dialog id="confirm" aria-label="Confirm" style="margin: 0; padding: 0; border: 0">${tiny("close", "Close", 0)}</dialog>`,
        );
        const dialog = document.querySelector("dialog");
        dialog?.showModal();

        expect({
          isModal: dialog?.matches(":modal"),
          found: yield* audit({ root: "#confirm", level: "AA" }),
        }).toEqual({ isModal: true, found: [] });
      }),
  );

  // effect/ui/kit hides a dialog behind the one opened from it with aria-hidden, and leaves it live.
  const covered = (id: string) =>
    `<button id="${id}" style="position: absolute; top: 0; left: 0; width: 16px; height: 16px; min-width: 0; min-height: 0; padding: 0" aria-label="${id}"></button><div style="position: absolute; top: 0; left: 0; width: 60px; height: 60px; background: #fff; z-index: 1"></div>`;

  const nested = (outer: string, inner: string) =>
    `<div aria-hidden="true"><div role="dialog" aria-modal="true" aria-label="Rename" style="position: fixed; top: 0; left: 0; width: 200px; height: 200px">${outer}</div></div><div role="dialog" aria-modal="true" aria-label="Discard" style="position: fixed; top: 0; left: 300px; width: 200px; height: 200px">${inner}</div>`;

  it.effect("reads a covered target in the dialog on top, and none in the one it hides", () =>
    Effect.gen(function* () {
      render(nested(covered("below"), covered("above")));

      expect((yield* audit({ rules: ["Target"] })).map(({ at }) => at)).toEqual([
        'button#above "above"',
      ]);
    }),
  );

  it.effect("passes at AA a target whose circle meets only an inert one", () =>
    Effect.gen(function* () {
      render(
        `<div inert>${tiny("row", "Row", 18)}</div><div role="dialog" id="confirm" aria-label="Confirm">${tiny("close", "Close", 0)}</div>`,
      );

      expect(yield* audit({ root: "#confirm", level: "AA" })).toEqual([]);
    }),
  );

  it.effect("reports at AA a target whose circle meets that of a target outside the audit", () =>
    Effect.gen(function* () {
      render(row(12, 8, 8));

      expect({
        root: yield* audit({ root: "#first", level: "AA" }),
        exclude: yield* audit({ exclude: "#first", level: "AA" }),
      }).toEqual({ root: [crowded(first, second)], exclude: [crowded(second, first)] });
    }),
  );
});

layer(audited, { buildPerTest: true })("target, as measured", (it) => {
  it.effect("carries the pointer, the size asked for and the points reached", () =>
    Effect.gen(function* () {
      render(
        `<button id="add" style="width: 16px; height: 16px; min-width: 0; min-height: 0; margin: 24px; padding: 0; border: 0">+</button>`,
      );

      const size = isCoarse
        ? ({
            pointer: "coarse",
            required: 44,
            criterion: "2.5.5",
            hand: "coarse pointer, which a finger needs",
          } as const)
        : ({ pointer: "fine", required: 24, criterion: "2.5.8", hand: "fine pointer" } as const);

      expect(yield* Audit.run()).toEqual([
        new Audit.Target({
          at: 'button#add "+"',
          pseudo: null,
          wcag: [size.criterion],
          pointer: size.pointer,
          required: size.required,
          reached: 1,
          reason: Audit.TargetReason.cases.Undersized.make({}),
          message: `button#add "+" takes the pointer at 1 of 9 points within ${size.required / 2 - 1}px of its centre. The strict level asks for ${size.required}px targets under a ${size.hand}, so people with tremors can hit them (WCAG ${size.criterion}). Make it ${size.required}px square, or give it a ${size.required}px ::before hit area.`,
        }),
      ]);
    }),
  );

  it.effect("names the target a crowded one's circle meets", () =>
    Effect.gen(function* () {
      render(
        `<div style="display: flex; align-items: center; gap: 6px; margin: 24px"><button id="first" aria-label="First" style="width: 16px; height: 16px; min-width: 0; min-height: 0; padding: 0; border: 2px solid #000"><svg width="8" height="8" viewBox="0 0 8 8" style="display: block; margin: auto"><rect width="8" height="8" fill="currentColor"/></svg></button><button id="second" aria-label="Second" style="width: 16px; height: 16px; min-width: 0; min-height: 0; padding: 0; border: 2px solid #000"><svg width="8" height="8" viewBox="0 0 8 8" style="display: block; margin: auto"><rect width="8" height="8" fill="currentColor"/></svg></button></div>`,
      );

      expect(yield* reasons({ level: "AA", root: "#first" })).toEqual([
        {
          rule: "Target",
          reason: Audit.TargetReason.cases.Crowded.make({ crowder: 'button#second "Second"' }),
        },
      ]);
    }),
  );
});

layer(audited, { buildPerTest: true })("target, as Focus counts targets", (it) => {
  it.effect("reports a roving item at tabindex -1 as it does the one at 0", () =>
    Effect.gen(function* () {
      render(
        `<div role="tree" aria-label="Files" style="font-size: 10px; line-height: 12px"><div role="treeitem" tabindex="0" id="alpha" style="height: 12px">Alpha</div><div role="treeitem" tabindex="-1" id="beta" style="height: 12px">Beta</div></div>`,
      );

      expect((yield* audit({ rules: ["Target"] })).map(({ rule, at }) => ({ rule, at }))).toEqual([
        { rule: "Target", at: 'div#alpha "Alpha"' },
        { rule: "Target", at: 'div#beta "Beta"' },
      ]);
    }),
  );

  it.effect("reports a small box of a positive tabindex", () =>
    Effect.gen(function* () {
      render(
        `<div tabindex="1" id="dot" aria-label="Dot" style="width: 10px; height: 10px; background: #000"></div>`,
      );

      expect((yield* audit({ rules: ["Target"] })).map(({ rule, at }) => ({ rule, at }))).toEqual([
        { rule: "Target", at: 'div#dot "Dot"' },
      ]);
    }),
  );

  it.effect("leaves out a box of tabindex -1 with no widget role, which a script focuses", () =>
    Effect.gen(function* () {
      render(`<main tabindex="-1" style="height: 10px"><p>Text</p></main>`);

      expect(yield* audit({ rules: ["Target"] })).toEqual([]);
    }),
  );
});
