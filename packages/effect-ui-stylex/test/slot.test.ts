// The order a part's class is resolved in, on attribute fixtures: this package's rule before the
// styles objects, the styles already on the element over them, and its rules after those. The
// contract tests reach the same code through @effect/ui-kit's components.
import type { PartStyle, StatelessPart } from "../src/internal/part.ts";

import * as stylex from "@stylexjs/stylex";
import { describe, expect, it } from "vitest";

import { hidden } from "../src/internal/functional-styles.ts";
import { has } from "../src/internal/state.ts";
import { slot, staticSlot, type Attributes } from "../src/internal/styled.ts";
import { tokensOf } from "./scene.ts";

const s = stylex.create({
  relative: { position: "relative" },
  sticky: { position: "sticky" },
  grid: { display: "grid", color: "black" },
  flex: { display: "flex" },
  manipulation: { touchAction: "manipulation" },
  none: { touchAction: "none" },
  pinch: { touchAction: "pinch-zoom" },
});

interface State {
  readonly dragging: boolean;
}

type Styles = Readonly<{ control?: PartStyle<State>; label?: StatelessPart }>;

const stateOf = (attributes: Attributes): State => ({ dragging: has(attributes, "data-dragging") });

const tokens = (className: string) => className.split(" ").filter(Boolean).sort();

describe.each([
  {
    kind: "slot",
    make: (layers: ReadonlyArray<Styles>, rules: Readonly<{ before?: typeof s.relative }> = {}) =>
      slot(layers, stateOf, (styles: Styles) => styles.control, rules),
    part: "control",
  },
  {
    kind: "staticSlot",
    make: (layers: ReadonlyArray<Styles>, rules: Readonly<{ before?: typeof s.relative }> = {}) =>
      staticSlot(layers, (styles: Styles) => styles.label, rules),
    part: "label",
  },
] as const)("$kind", ({ make, part }) => {
  it("applies a rule before the styles objects, which replace what it sets", () => {
    expect(tokens(make([{}], { before: s.relative })({}, []))).toEqual(tokensOf(s.relative));

    expect(tokens(make([{ [part]: s.sticky }], { before: s.relative })({}, []))).toEqual(
      tokensOf(s.sticky),
    );
  });

  it("lets the styles already on the element win over the styles objects", () => {
    expect(tokens(make([{ [part]: s.grid }])({}, [s.flex]))).toEqual(tokensOf(s.grid, s.flex));
    expect(tokensOf(s.grid, s.flex)).not.toEqual(tokensOf(s.flex, s.grid));
  });

  it('hides an element with hidden="" over every style, and leaves hidden="until-found" alone', () => {
    const made = make([{ [part]: s.grid }]);

    expect(tokens(made({ hidden: "" }, [s.flex]))).toEqual(
      tokensOf(s.grid, s.flex, hidden.element),
    );

    // @effect/ui-kit hides a panel this way so find-in-page can reveal it; `display: none`
    // would take it out of the search.
    expect(tokens(made({ hidden: "until-found" }, []))).toEqual(tokensOf(s.grid));
    expect(tokens(made({}, []))).toEqual(tokensOf(s.grid));
    expect(tokensOf(s.grid, hidden.element)).not.toEqual(tokensOf(s.grid));
  });
});

describe("a rule after the styles", () => {
  it("wins over the styles objects and the styles on the element in the state it follows", () => {
    const control = slot(
      [{ control: s.manipulation }],
      stateOf,
      (styles: Styles) => styles.control,
      { after: (state) => state.dragging && s.none },
    );

    expect(tokens(control({ "data-dragging": "" }, [s.pinch]))).toEqual(tokensOf(s.none));
    expect(tokens(control({}, [s.pinch]))).toEqual(tokensOf(s.pinch));
  });

  it("wins in every state when it is not a function of the state", () => {
    const control = slot(
      [{ control: s.manipulation }],
      stateOf,
      (styles: Styles) => styles.control,
      { after: s.none },
    );

    const label = staticSlot([{ label: s.manipulation }], (styles: Styles) => styles.label, {
      after: s.none,
    });

    expect(tokens(control({}, [s.pinch]))).toEqual(tokensOf(s.none));
    expect(tokens(label({}, [s.pinch]))).toEqual(tokensOf(s.none));
    expect(tokensOf(s.none)).not.toEqual(tokensOf(s.pinch));
  });
});
