// How a part's hook reads the class its element already has. test/contract/stacked.test.ts
// reaches the same code through @effect/ui-kit's builders; these are the shapes of class it does
// not draw.
import * as stylex from "@stylexjs/stylex";
import { describe, expect, it } from "vitest";

import { stylesOn } from "../src/internal/class-list.ts";
import { sx, type SxStyles } from "../src/sx.ts";

const s = stylex.create({
  red: { color: "red" },
  green: { color: "green" },
  roomy: { padding: 8, margin: 4 },
  faint: { opacity: 0.5 },
  tall: { minBlockSize: 44 },
  tallAndBlue: { minBlockSize: 44, color: "blue" },
  uncolored: { color: null },
});

// The classes StyleX resolves styles to, without `sx`, which would record them as a list.
const resolved = (styles: ReadonlyArray<SxStyles>) =>
  (stylex.props(...styles).className ?? "").split(" ").filter(Boolean).sort();

const read = (className: string | undefined) => {
  const { styles, rest } = stylesOn(className);

  return { classes: resolved(styles), rest };
};

describe("stylesOn", () => {
  it("finds nothing on an element without a class", () => {
    expect(read(undefined)).toEqual({ classes: [], rest: "" });
  });

  it("gives back the styles of a list sx returned, and the app's other classes in order", () => {
    const red = sx(s.red);

    expect(read(red)).toEqual({ classes: resolved([s.red]), rest: "" });
    expect(read(`card  ${red} wide`)).toEqual({ classes: resolved([s.red]), rest: "card wide" });
  });

  it("finds two lists side by side that no one call returned", () => {
    expect(read(`${sx(s.red)} ${sx(s.roomy)}`)).toEqual({
      classes: resolved([s.red, s.roomy]),
      rest: "",
    });

    expect(resolved([s.red, s.roomy])).toHaveLength(3);
  });

  it("reads a list by its classes alone, whichever styles made it", () => {
    // Recorded first: a list that resolves to the classes of `tall`, with a key set to null.
    const withNull = sx(s.tallAndBlue, s.uncolored);

    expect(withNull).toBe(sx(s.tall));

    // A part's color stays beside it: a null in the list would remove it, and then only when
    // this list was the one recorded for these classes.
    expect(resolved([s.green, stylesOn(withNull).styles])).toEqual(resolved([s.green, s.tall]));
    expect(resolved([s.green, s.tall])).toHaveLength(2);
  });

  it("leaves a class StyleX made another way, and a part of a list, as they are", () => {
    const [first = "", second = ""] = sx(s.roomy).split(" ");
    const faint = stylex.props(s.faint).className ?? "";

    expect(second).not.toBe("");
    expect(read(`${faint} ${first}`)).toEqual({ classes: [], rest: `${faint} ${first}` });
  });
});
