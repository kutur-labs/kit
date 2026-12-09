// Runs in Chromium, Firefox and WebKit: each function a constructor of `Css` writes, as the
// engine computes the look's rule against the declaration written by hand (test/functions.ts),
// inline. An engine reads a case where the case says it does and nowhere else, so a case of a
// function an engine starts or stops reading fails here.
import { describe, expect, it } from "vitest";
import { server } from "vitest/browser";

import * as Sheet from "../../src/Sheet.ts";
import { functionCases, type Engine } from "../functions.ts";
import { classOf } from "../untyped.ts";

// SAFETY: the three instances of vitest.browser.config.ts are these engines.
const engine = server.browser as Engine;

// The declaration of a property in a stylesheet: a `;` inside a function ends none.
const declarationOf = (css: string, property: string): string =>
  new RegExp(`[{;]${property}:((?:[^;()}]|\\((?:[^()]|\\((?:[^()]|\\([^()]*\\))*\\))*\\))+)`).exec(
    css,
  )?.[1] ?? "";

// The declaration written by hand, with the name the stylesheet's writer gave the case's token.
const handWritten = (declared: string, written: string): string =>
  declared.replace("--@", /--[a-z][\w-]*/.exec(written)?.[0] ?? "--@");

// An element alone in a parent of its own: `sibling-index()` reads its place.
const boxOf = (className: string, style = ""): HTMLElement => {
  const parent = document.createElement("div");
  const box = document.createElement("div");

  box.className = className;
  box.style.cssText = style;
  box.textContent = "Text";
  box.dataset["size"] = "11px";
  box.dataset["tint"] = "#302010";
  parent.append(box);
  document.body.append(parent);

  return box;
};

describe(`what ${engine} reads of a function`, () => {
  it.each(functionCases.map((one) => [one.name, one] as const))(
    "%s: read where the case says, and computed as the declaration by hand is",
    (_, { property, look, declared, engines }) => {
      const css = Sheet.css(look);
      const text = handWritten(declared, declarationOf(css, property));

      expect(CSS.supports(property, text)).toBe(engines.includes(engine));

      if (!engines.includes(engine)) return;

      const sheet = document.createElement("style");

      sheet.textContent = css;
      document.head.append(sheet);

      const drawn = boxOf(classOf(look));
      const inline = boxOf("", `${property}:${text}`);
      const bare = boxOf("");

      try {
        const computed = getComputedStyle(drawn).getPropertyValue(property);

        expect(computed).toBe(getComputedStyle(inline).getPropertyValue(property));
        expect(computed).not.toBe(getComputedStyle(bare).getPropertyValue(property));
      } finally {
        sheet.remove();

        for (const box of [drawn, inline, bare]) box.parentElement?.remove();
      }
    },
  );
});
