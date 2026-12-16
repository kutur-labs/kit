// Runs in Chromium, Firefox and WebKit: the declarations a look writes for properties with
// grammars of several values, as each engine computes them. A rule's value is held to what the
// engine computes for the same declaration written inline, and to being drawn at all. Each of
// the three reads every declaration here; `reversed()` in `counter-reset`, which Chromium and
// WebKit do not read, is held by test/values.test.ts alone.
import { describe, expect, it } from "vitest";

import * as Cond from "../../src/Cond.ts";
import { systemColors } from "../../src/internal/value.ts";
import * as Look from "../../src/Look.ts";
import * as Sheet from "../../src/Sheet.ts";
import { classOf } from "../untyped.ts";
import { cases } from "../values.ts";

const drawnWith = (css: string): HTMLStyleElement => {
  const sheet = document.createElement("style");

  sheet.textContent = css;
  document.head.append(sheet);

  return sheet;
};

const boxOf = (className: string, style = ""): HTMLElement => {
  const box = document.createElement("div");

  box.className = className;
  box.style.cssText = style;
  box.textContent = "Text";
  document.body.append(box);

  return box;
};

// Every declaration a look writes, as one inline style.
const inlineOf = (css: string): string =>
  [...css.matchAll(/\{([^{}]+)\}/g)].map(([, body = ""]) => body).join(";");

describe("a property with a grammar of several values", () => {
  // A case an engine does not read is skipped below, so this is what holds that none is.
  it("is read by the engine: no case is skipped", () => {
    const unread = cases.flatMap((one) =>
      CSS.supports(one.property, one.declared) ? [] : [one.property],
    );

    expect(unread).toEqual([]);
  });

  it.each(cases.map((one) => [one.property, one] as const))(
    "%s computes as the same declaration does inline, and is drawn",
    (property, { look, declared }) => {
      if (!CSS.supports(property, declared)) return;

      const css = Sheet.css(look);
      const sheet = drawnWith(css);
      const drawn = boxOf(classOf(look));
      const inline = boxOf("", inlineOf(css));
      const bare = boxOf("");

      try {
        const computed = getComputedStyle(drawn).getPropertyValue(property);

        expect(computed).toBe(getComputedStyle(inline).getPropertyValue(property));
        expect(computed).not.toBe(getComputedStyle(bare).getPropertyValue(property));
      } finally {
        sheet.remove();
        drawn.remove();
        inline.remove();
        bare.remove();
      }
    },
  );
});

describe("the conditions of an element and of the page", () => {
  const look = Look.make({
    color: { rest: "#000000", [Cond.nth(2, 1)]: "#110000" },
    columnRuleColor: { rest: "#000000", [Cond.nthLast(0, 1)]: "#220000" },
    opacity: { rest: 1, [Cond.portrait]: 0.5, [Cond.not(Cond.portrait)]: 0.75 },
    rowGap: { rest: "1px", [Cond.minHeight("10rem")]: "2px" },
    columnGap: { rest: "1px", [Cond.minHeight("10000rem")]: "2px" },
    "::first-letter": { color: "#330000" },
  });

  it("select the children a step and an offset name, and the queries that hold", () => {
    const sheet = drawnWith(Sheet.css(look));
    const boxes = [1, 2, 3, 4].map(() => boxOf(classOf(look)));
    const list = document.createElement("div");

    list.append(...boxes);
    document.body.append(list);

    try {
      const styles = boxes.map((box) => getComputedStyle(box));

      expect(styles.map((style) => style.color)).toEqual([
        "rgb(17, 0, 0)",
        "rgb(0, 0, 0)",
        "rgb(17, 0, 0)",
        "rgb(0, 0, 0)",
      ]);
      expect(styles.map((style) => style.columnRuleColor)).toEqual([
        "rgb(0, 0, 0)",
        "rgb(0, 0, 0)",
        "rgb(0, 0, 0)",
        "rgb(34, 0, 0)",
      ]);
      expect(styles[0]?.opacity).toBe(
        matchMedia("(orientation:portrait)").matches ? "0.5" : "0.75",
      );
      expect(styles[0]?.rowGap).toBe("2px");
      expect(styles[0]?.columnGap).toBe("1px");
      expect(getComputedStyle(boxes[1] ?? list, "::first-letter").color).toBe("rgb(51, 0, 0)");
    } finally {
      sheet.remove();
      list.remove();
    }
  });
});

describe("a system color", () => {
  // `Css.system` takes these and no other name: each is read as a color in every engine.
  it.each(systemColors)("%s is read as a color", (name) => {
    expect(CSS.supports("color", name)).toBe(true);
  });
});
