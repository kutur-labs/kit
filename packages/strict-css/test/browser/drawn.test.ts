// Runs in Chromium, Firefox and WebKit: keys of a line's pseudo-elements that the engine step
// decides by drawing them (scripts/engine-drawn.ts), held here by where the engine puts the space
// after the first word.
// Chromium draws `initial-letter` on a first letter, which an edit of a stylesheet in place had
// hidden from the step; Firefox and WebKit draw a first letter's inline padding; WebKit computes a
// first line's `text-transform` and does not draw it. What each engine draws is what
// scripts/engines.json says it applies.
import { describe, expect, it } from "vitest";
import { server } from "vitest/browser";

import answers from "../../scripts/engines.json" with { type: "json" };
import * as Look from "../../src/Look.ts";
import * as Sheet from "../../src/Sheet.ts";
import { classOf } from "../untyped.ts";

const engine = server.browser;

// Where the space after the first word of a paragraph of several lines sits, drawn with a look's
// rules or with none: a first letter's size and padding, and the case of the first line, move it.
const afterFirstWord = (look?: Look.Any): string => {
  const sheet = document.createElement("style");
  const paragraph = document.createElement("p");

  sheet.textContent = look === undefined ? "" : Sheet.css(look);
  paragraph.className = look === undefined ? "" : classOf(look);
  paragraph.style.cssText = "inline-size:260px;font:20px/1.5 serif;margin:0";
  paragraph.textContent = "Fixed lines of text that wrap onto a second line and a third one below.";
  document.head.append(sheet);
  document.body.append(paragraph);

  const range = document.createRange();
  const text = paragraph.firstChild ?? paragraph;

  range.setStart(text, 5);
  range.setEnd(text, 6);

  const { left, top } = range.getBoundingClientRect();

  paragraph.remove();
  sheet.remove();

  return `${Math.round(left)},${Math.round(top)}`;
};

const applies = (pseudo: string, key: string): boolean => {
  const all: Readonly<Record<string, Readonly<Record<string, string>>>> = answers.applies;
  const held = all[pseudo]?.[key];

  return held === undefined || held.split(" ").includes(engine);
};

describe(`what ${engine} draws on a line's pseudo-elements`, () => {
  it.each([
    [
      "::first-letter",
      "initialLetter",
      () => Look.make({ "::first-letter": { initialLetter: 2 } }),
    ],
    [
      "::first-letter",
      "paddingInlineEnd",
      () => Look.make({ "::first-letter": { paddingInlineEnd: "20px" } }),
    ],
    [
      "::first-line",
      "textTransform",
      () => Look.make({ "::first-line": { textTransform: "uppercase" } }),
    ],
  ] as const)(
    "moves the first word's end for %s %s where the file says it applies it",
    (pseudo, key, made) => {
      // The look is made in every engine: at no baseline a key some engine applies is taken.
      expect(afterFirstWord(made()) !== afterFirstWord()).toBe(applies(pseudo, key));
    },
  );
});
