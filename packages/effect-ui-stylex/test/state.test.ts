import { describe, expect, it } from "vitest";

import {
  has,
  isTrue,
  numberOf,
  oneOf,
  oneOfOrNull,
  transitionStatusOf,
} from "../src/internal/state.ts";

describe("state readers", () => {
  it("has: a presence attribute is on, whatever its value", () => {
    expect(has({ "data-open": "" }, "data-open")).toBe(true);
    expect(has({ "data-closed": "" }, "data-open")).toBe(false);
  });

  it('isTrue: an ARIA state is on only as "true"', () => {
    expect(isTrue({ "aria-expanded": "true" }, "aria-expanded")).toBe(true);
    expect(isTrue({ "aria-expanded": "false" }, "aria-expanded")).toBe(false);
    expect(isTrue({}, "aria-expanded")).toBe(false);
  });

  it("oneOf: each listed value reads as itself, and anything else as the first", () => {
    const sides = ["bottom", "top", "left"] as const;

    expect(sides.map((side) => oneOf({ "data-side": side }, "data-side", sides))).toEqual(sides);
    expect(oneOf({ "data-side": "inline-end" }, "data-side", sides)).toBe("bottom");
    expect(oneOf({}, "data-side", sides)).toBe("bottom");
  });

  it("oneOfOrNull: each listed value reads as itself, and anything else as null", () => {
    const instants = ["click", "dismiss"] as const;

    expect(
      instants.map((instant) => oneOfOrNull({ "data-instant": instant }, "data-instant", instants)),
    ).toEqual(instants);

    expect(oneOfOrNull({ "data-instant": "focus" }, "data-instant", instants)).toBeNull();
    expect(oneOfOrNull({}, "data-instant", instants)).toBeNull();
  });

  it("numberOf: the attribute's number, and NaN without it, which equals no index", () => {
    expect(numberOf({ "data-index": "0" }, "data-index")).toBe(0);
    expect(numberOf({ "data-index": "12" }, "data-index")).toBe(12);
    expect(numberOf({}, "data-index")).toBeNaN();
  });

  it("transitionStatusOf: starting, ending, or null at rest", () => {
    expect(transitionStatusOf({ "data-starting-style": "" })).toBe("starting");
    expect(transitionStatusOf({ "data-ending-style": "" })).toBe("ending");
    expect(transitionStatusOf({ "data-open": "" })).toBeNull();
  });
});
