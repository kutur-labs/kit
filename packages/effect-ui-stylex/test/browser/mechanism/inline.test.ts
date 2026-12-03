// Runs in Chromium: `inlineOverrides` on elements of its own, apart from the components the audit
// test runs it on, so that an empty result there is known to mean something.
import * as stylex from "@stylexjs/stylex";
import { afterEach, expect, it } from "vitest";

import { inlineOverrides } from "../../../src/mechanism/audit.ts";

const s = stylex.create({
  placed: { insetInlineStart: 8, maxBlockSize: "10rem", color: "red" },
  hovered: { top: { default: null, ":hover": 4 } },
});

// An element with a class and a `style` attribute, as effect/ui/kit leaves a part it places.
const drawn = (look: stylex.StyleXStyles, style: string, dir: "ltr" | "rtl" = "ltr") => {
  const element = document.body.appendChild(document.createElement("div"));

  element.id = "probe";
  element.dir = dir;
  element.className = stylex.attrs(look).class ?? "";
  element.setAttribute("style", style);

  return element;
};

afterEach(() => {
  document.querySelector("#probe")?.remove();
});

const found = (options: Parameters<typeof inlineOverrides>[0] = {}) =>
  inlineOverrides({ root: "#probe", ...options }).map(
    ({ message }) => /^takes ([a-z-]+)/.exec(message)?.[1],
  );

it("reports a class property the style attribute declares, by either of its names", () => {
  // `left` is the inline start of a left-to-right element. StyleX compiles a logical size to
  // the physical one, so the class and the attribute both say `max-height`.
  drawn(s.placed, "left: 0px; max-height: 100%; --available-height: 100vh");

  expect(found()).toEqual(["inset-inline-start", "max-height"]);
});

it("reads a logical property in the element's direction", () => {
  drawn(s.placed, "left: 0px", "rtl");

  expect(found()).toEqual([]);

  document.querySelector("#probe")?.setAttribute("style", "right: 0px");
  expect(found()).toEqual(["inset-inline-start"]);
});

it("counts a rule under a pointer state, and leaves out what `sometimes` names", () => {
  drawn([s.placed, s.hovered], "inset: auto; max-height: 100%");

  expect(new Set(found())).toEqual(new Set(["inset-inline-start", "max-height", "top"]));
  expect(found({ sometimes: { "#probe": ["max-height", "top"] } })).toEqual(["inset-inline-start"]);
});

it("reports nothing for a class and a style that set different properties", () => {
  drawn(s.placed, "position: fixed; margin-left: 0px; --anchor-width: 10px");

  expect(inlineOverrides({ root: "#probe" })).toEqual([]);
});
