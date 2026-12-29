// The Focus rule's reason `Unreachable` (WCAG 2.1.1): a box that scrolls and hides text or an image
// past its edge, where nothing on it or in it could take the keyboard. Each group draws boxes that
// are reported beside boxes that are not judged, or hide nothing, and that differ from one of the
// first in one thing. What stops the rule for the whole page is drawn on a page of its own.
import { layer } from "@effect/vitest";
import { Effect } from "effect";
import { expect, onTestFinished, vi } from "vitest";
import { server, userEvent } from "vitest/browser";

import * as Audit from "../../../src/Audit.ts";
import { Dom, measure, scope } from "../../../src/internal/audit/page/dom.ts";
import { unreachable } from "../../../src/internal/audit/page/rules/unreachable.ts";
import { afterFrames, audited, element, render } from "./fixture.ts";

const spacer = `<div style="height: 200px"></div>`;

const inner = `First${spacer}<p style="margin: 0">Last</p>`;

/**
 * The box a page is about: it hides "Last", unless its style or its content says otherwise. Its
 * scroll bars take no room, as they do on some platforms.
 */
const box = (style = "", content = inner, attributes = "", tag = "div") =>
  `<${tag} data-box ${attributes} style="height: 100px; overflow: auto; scrollbar-width: none; ${style}">${content}</${tag}>`;

/** The box with `html` past its lower edge, and nothing else there. */
const below = (html: string, style = "") => box(style, `First${spacer}${html}`);

/** The box with `html` before a text past its edge. */
const beside = (html: string) => box("", html + inner);

const around = (attributes: string, style = "", tag = "div") =>
  `<${tag} ${attributes} style="${style}">${box()}</${tag}>`;

/** One line past the side of a box 200px wide. */
const line = (style = "", text = `First ${"word ".repeat(40)}`, attributes = "") =>
  box(`width: 200px; height: 60px; white-space: nowrap; ${style}`, text, attributes);

/** Fills a line up to `width` with nothing to read. */
const strut = (width: number) => `<span style="display: inline-block; width: ${width}px"></span>`;

const pre = (text: string) =>
  box("margin: 0; width: 240px; font: 13px/24px monospace", text, "", "pre");

const pictureOf = (width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="99%" height="99%"/></svg>`)}`;

const image = (style = "", attributes = `alt="Plan"`, width = 40, height = 40) =>
  `<img ${attributes} src="${pictureOf(width, height)}" style="${style}">`;

/** Boxes by name. */
type Boxes = Readonly<Record<string, string>>;

const named = <K extends string>(keys: ReadonlyArray<K>, draw: (key: K) => string): Boxes =>
  Object.fromEntries(keys.map((key) => [key, draw(key)]));

/** Draws the boxes on one page and gives the names of those the audit reports. */
const reported = (
  boxes: Boxes,
  prepare: () => void = () => undefined,
  options: Audit.Options = {},
) =>
  Effect.gen(function* () {
    const names = Object.keys(boxes);

    const fixture = render(
      Object.values(boxes)
        .map((html) => `<div>${html}</div>`)
        .join(""),
    );

    const drawn = [...fixture.querySelectorAll("[data-box]")];

    for (const [index, each] of drawn.entries()) {
      if (each.id === "") each.id = `box-${index}`;
    }

    expect(drawn).toHaveLength(names.length);
    yield* Effect.promise(() =>
      Promise.allSettled([...fixture.querySelectorAll("img")].map((each) => each.decode())),
    );
    prepare();
    const findings = yield* Audit.run({ ...options, rules: ["Focus"] });

    const isUnreachable = Audit.FocusReason.guards.Unreachable;

    return findings
      .filter(({ reason }) => isUnreachable(reason))
      .map(({ at }) => {
        const [, id] = /^[^ ]*#([^ ]+)/.exec(at) ?? [];

        return names[drawn.findIndex((each) => each.id === id)] ?? at;
      });
  });

const dialog = (): HTMLDialogElement => {
  const found = element("dialog");

  if (!(found instanceof HTMLDialogElement)) throw new Error("The fixture has no dialog.");

  return found;
};

const plainTexts =
  "abbr address article aside b bdi bdo blockquote cite code data del dfn div em figure footer h1 h2 h3 h4 h5 h6 header hgroup i ins kbd main mark nav p pre q s samp search section small span strong sub sup time u var".split(
    " ",
  );

const everyPlainElement = `${plainTexts.map((tag) => `<${tag}>x</${tag}>`).join("")}<p>a<br>b<wbr>c</p><hr><ul><li>x</li></ul><ol><li>x</li></ol><dl><dt>x</dt><dd>x</dd></dl><figure><figcaption>x</figcaption></figure><table><caption>x</caption><colgroup><col></colgroup><thead><tr><th>x</th></tr></thead><tbody><tr><td>x</td></tr></tbody><tfoot><tr><td>x</td></tr></tfoot></table><picture><source srcset="${pictureOf(9, 9)}">${image("", `alt=""`)}</picture><svg width="9" height="9"><title>x</title><g><path d="M0 0h9v9z"/><circle r="1"/><ellipse rx="1" ry="1"/><line x2="1"/><polyline points="0 0 1 1"/><polygon points="0 0 1 1"/><rect width="1" height="1"/></g></svg>`;

// One of each kind that takes the focus, belongs to a control, or whose parts are not known. Those
// that hold others are empty, so that nothing in them stops the rule in their place.
const otherElements = [
  "<button>Copy</button>",
  "<button disabled>Copy</button>",
  "<input aria-label='Name'>",
  `<input type="hidden" name="q">`,
  "<select></select>",
  "<textarea disabled></textarea>",
  "<option>x</option>",
  "<optgroup></optgroup>",
  "<datalist></datalist>",
  "<output>1</output>",
  "<progress></progress>",
  "<meter></meter>",
  "<label>Name</label>",
  "<legend>Name</legend>",
  "<fieldset></fieldset>",
  "<form></form>",
  "<a>Place</a>",
  "<a href='#elsewhere'>Link</a>",
  "<map></map>",
  "<area>",
  "<summary>More</summary>",
  "<details></details>",
  "<dialog></dialog>",
  "<audio></audio>",
  "<video></video>",
  "<iframe></iframe>",
  "<object></object>",
  "<embed>",
  "<canvas></canvas>",
  "<x-button>Copy</x-button>",
  "<slot></slot>",
  "<svg><a></a></svg>",
  "<svg><use></use></svg>",
  "<svg><text>x</text></svg>",
  "<svg><foreignObject></foreignObject></svg>",
  "<math></math>",
  "<menu></menu>",
  "<marquee>x</marquee>",
  "<ruby>a</ruby>",
  "<unknown>x</unknown>",
  "<style></style>",
  "<script></script>",
  "<template></template>",
  "<noscript></noscript>",
];

const marks = [
  `tabindex="0"`,
  `tabindex="-1"`,
  `tabindex=""`,
  `tabindex="none"`,
  "contenteditable",
  `contenteditable="false"`,
  `contenteditable="inherit"`,
  `role="option"`,
  `role="LISTBOX"`,
  `role=""`,
  "popover",
  "inert",
  `draggable="true"`,
  `draggable="false"`,
  `accesskey="k"`,
  `is="x-text"`,
  `aria-activedescendant="other"`,
  `aria-owns="other"`,
  `aria-selected="true"`,
  `aria-live="polite"`,
];

const editable = "-webkit-user-modify: read-write";

// Styles that move, cut or hide what an element holds, or may. An engine that does not know one
// draws the box as if it were not there, and reports it.
const styles = [
  "transform: translate(0)",
  "translate: 1px",
  "rotate: 180deg",
  "scale: -1 1",
  // The place that the element has without it.
  "offset-path: path('M0 0L9 0'); offset-anchor: 0 0",
  "perspective: 100px",
  "zoom: 1.1",
  "filter: blur(1px)",
  "clip-path: inset(0)",
  "border-shape: circle(20px)",
  "mask-image: linear-gradient(#000, #000)",
  "contain: layout",
  "content-visibility: auto",
  "writing-mode: vertical-rl",
  "column-count: 2",
  "column-width: 200px",
  "-webkit-line-clamp: 1; display: block",
  "interactivity: inert",
  editable,
  "mask-border-source: linear-gradient(#000, #000)",
  "-webkit-mask-box-image-source: linear-gradient(#000, #000)",
];

const isKnown = (declaration: string) => CSS.supports(declaration.split(";")[0] ?? "");

const isEditable = (style: string) => style === editable;

const [known, unknown] = [styles.filter(isKnown), styles.filter((style) => !isKnown(style))];

const displays = [
  "block",
  "flow-root",
  "list-item",
  "inline-block",
  "flex",
  "inline-flex",
  "grid",
  "inline-grid",
];

const alignments = [
  "normal",
  "start",
  "flex-start",
  "stretch",
  "space-between",
  "space-around",
  "space-evenly",
];

const block = `<div style="flex: none">${inner}</div>`;

const wide = (html: string) => box("width: 300px; height: auto", `First<br>${html}`);

const flex = (style: string) =>
  box(
    `width: 200px; display: flex; ${style}`,
    `<p>First</p><div style="flex: none; width: 10px; height: 200px"></div><p>Last</p>`,
  );

const table = (column: string) =>
  box(
    "",
    `<table><colgroup><col><col style="${column}"></colgroup><tr><td>First</td><td>${spacer}Last</td></tr></table>`,
  );

const rows = (count: number) =>
  Array.from({ length: count }, (_, index) => `<div>Row ${index}</div>`).join("");

/** What a group holds, the boxes that are reported and those that are not. */
const groups: ReadonlyArray<readonly [string, Boxes, Boxes]> = [
  [
    "scrolls by its overflow",
    {
      auto: box(),
      scroll: box("overflow: scroll"),
      "auto on one axis": box("overflow: visible; overflow-y: auto"),
    },
    {
      hidden: box("overflow: hidden"),
      clip: box("overflow: clip"),
      visible: box("overflow: visible"),
      "the text fits": box("height: auto"),
      "hidden on the axis of the text": line("overflow-x: hidden"),
    },
  ],
  [
    "is laid out as a block, a flex box or a grid",
    {
      ...named(displays, (display) => box(`display: ${display}; width: 200px`, block)),
      "a table shown as a block": box(
        "display: block; width: 200px; white-space: nowrap",
        `<tr><td>First</td><td style="padding-left: 300px">Last</td></tr>`,
        "",
        "table",
      ),
      "the body of a table shown as a block": `<table>${box("display: block; height: 60px", "<tr><td>Row</td></tr>".repeat(9), "", "tbody")}</table>`,
      "text at the edge without an ellipsis": line(),
    },
    {
      "a table": box("height: 60px", "<tr><td>Row</td></tr>".repeat(9), "", "table"),
      "-webkit-box": box("display: -webkit-box; -webkit-box-orient: vertical", block),
      "text at the edge with an ellipsis": line("text-overflow: ellipsis"),
    },
  ],
  [
    "is at least 16px wide and high",
    {
      "16px high": box("height: 16px"),
      "16px wide": box("width: 16px; height: 60px; overflow-x: hidden", `i${spacer}i`),
    },
    {
      "15px high": box("height: 15px"),
      "15px wide": box("width: 15px; height: 60px; overflow-x: hidden", `i${spacer}i`),
    },
  ],
  [
    "starts its scroll at its start",
    {
      ...named(alignments, (value) => box(`display: flex; align-content: ${value}`, block)),
      ...named(
        alignments.map((value) => `justify-content: ${value}`),
        (style) => box(`display: flex; ${style}`, block),
      ),
      "a row": box("display: flex", `<div style="flex: none">${inner}</div>`),
      "a column": flex("flex-direction: column"),
      "lines past the side": line("display: flex; flex-wrap: wrap", `<p>${"word ".repeat(30)}</p>`),
      "a reversed column in it": below(
        `<div style="display: flex; flex-direction: column-reverse">Last</div>`,
      ),
    },
    {
      "a reversed column": flex("flex-direction: column-reverse"),
      "a reversed row with text below": box("display: flex; flex-direction: row-reverse", block),
      "reversed lines past the side": line(
        "display: flex; flex-wrap: wrap-reverse",
        `<p>${"word ".repeat(30)}</p>`,
      ),
      ...named(["center", "end", "baseline"], (value) => box(`align-content: ${value}`)),
      "a row at the left": box("display: flex; justify-content: left", block),
      ...named(["justify-content: center", "justify-content: flex-end"], (style) =>
        flex(`flex-direction: column; ${style}`),
      ),
    },
  ],
  [
    "hides a whole line",
    {
      "a line at the edge": box("height: 48px", "First<br>Second<br>Last"),
      "text 6px high": below(`<p style="font-size: 6px">Last</p>`),
      "text below, within the reach": below(
        `<p style="margin-left: 2000px; width: 300px">Last</p>`,
      ),
      "letters below": below(`<p>Last</p>`),
      "a number": below("<p>42</p>"),
      "the last line, below an upper border": box("border-top: 30px solid"),
      "a line under the lower border": box(
        "border: 30px solid; height: 24px; line-height: 24px",
        "First<br>Last",
      ),
      "Arabic, Thai and Japanese": below("<p>سلام น้ำ 水</p>"),
      "a keycap, whose frame is a mark": below("<p>#\uFE0F\u20E3</p>"),
    },
    {
      "a line cut in half": box("height: 60px", "First<br>Second<br>Last"),
      "a heading set tight": box(
        "height: auto; margin: 0; font-size: 48px; line-height: 1",
        "Fragile gjp",
        "",
        "h1",
      ),
      "a heading of two lines set tighter": box(
        "height: auto; margin: 0; font-size: 48px; line-height: 0.7",
        "Fragile gjp<br>Last",
        "",
        "h1",
      ),
      padding: box("padding-bottom: 300px", "First Last"),
      "an empty spacer": below(""),
      "text 1px high": below(`<p style="font-size: 1px">Last</p>`),
      "text above the start": box("", `<div style="margin-top: -60px">Up</div>First${spacer}`),
      "text below, beside the reach": below(
        `<p style="margin-left: -900px; width: 300px">Last</p>`,
        "overflow-x: hidden",
      ),
      "text below, past a side that a reader cannot scroll": below(
        `<p style="margin-left: 2000px; width: 300px">Last</p>`,
        "overflow-x: hidden",
      ),
      "letters without a width": below(`<p style="letter-spacing: -60px">Last</p>`),
      bullets: below("<p>• •</p>"),
      "an emoji that is a symbol": below("<p>\u{1F389}</p>"),
      "a pseudo-element": `<style>.after::after { content: "Last"; }</style>${below(`<p class="after"></p>`)}`,
    },
  ],
  [
    "hides a part of a line",
    {
      "past the right edge": line(),
      "past the left edge, right to left": line("", undefined, `dir="rtl"`),
      "beside a left border": line("border-left: 40px solid", `${strut(200)}MMM`),
      "under the right border": line("border-right: 60px solid", `${strut(200)}MMM`),
      "by over the size of a small letter": line(
        "",
        `${strut(200)}<small style="font-size: 8px">MM</small>`,
      ),
      "letters set apart": box(
        "width: 60px; height: 60px; white-space: nowrap; letter-spacing: 30px",
        "abcd",
      ),
      "a word after spaces": pre(`Short${" ".repeat(60)}Last`),
      "a word after lines of spaces": pre(`Short${"\n     ".repeat(9)}Last`),
      "a word after dashes": pre(`First\n${"-".repeat(90)}Last`),
      "a word after no-break spaces": line("", `Short${"&nbsp;".repeat(90)}Last`),
    },
    {
      "by under the size of a letter": line("width: 192px", `${strut(190)}i`),
      "by under the size of a large letter": line("font-size: 48px", `${strut(182)}M`),
      "by the spacing after the last letter": box(
        "width: 60px; height: 60px; white-space: nowrap; letter-spacing: 30px",
        "ab",
      ),
      "by under the size of a letter, set tight": box(
        "width: 100px; height: 60px; white-space: nowrap",
        `<i style="display: inline-block; width: 88px"></i><span style="letter-spacing: -8px">MMMM</span>`,
      ),
      "by spaces": pre(`Short${" ".repeat(60)}`),
      "by spaces that a line follows": pre(`Short${" ".repeat(60)}\nLast`),
      "by lines of spaces": pre(`Short${"\n     ".repeat(9)}`),
      "by characters without a glyph": pre(`Short${"\n\u200B\u00AD\u2060\u3164\u2800".repeat(9)}`),
      "by no-break spaces": line("", `Short${"&nbsp;".repeat(90)}`),
      "by dashes": pre(`First\n${"-".repeat(90)}`),
      "by dot leaders": pre(`First${".".repeat(90)}`),
      "partly out of reach, before the start": box(
        "width: 200px; height: 60px",
        `<div style="margin-left: -60px">MMMMMMMMMMMM</div><div style="width: 400px; height: 9px"></div>`,
      ),
      "out of reach, before the start": box(
        "width: 200px; height: 60px",
        `<div style="margin-left: -300px">First Last</div><div style="width: 400px; height: 9px"></div>`,
      ),
      "out of reach, before the start from right to left": box(
        "width: 200px; height: 60px",
        `<div style="margin-right: -300px">First Last</div><div style="width: 400px; height: 9px"></div>`,
        `dir="rtl"`,
      ),
      "by an indent that replaces the text": box(
        "width: 200px; height: 60px; text-indent: -9999px",
        `First Last<div style="width: 400px; height: 9px"></div>`,
      ),
    },
  ],
  [
    "hides text in plain flow",
    {
      ...named(
        [
          "float: left",
          "opacity: 0.5",
          "opacity: 0.11",
          "container-type: inline-size",
          "display: flex",
          "display: grid",
          "display: contents",
          "display: inline-block",
          "will-change: transform",
          "mix-blend-mode: multiply",
          "position: static",
        ],
        (style) => below(`<div style="${style}">Last</div>`),
      ),
      ...named(unknown, (style) => below(`<div style="${style}">Last</div>`)),
      "in a table": box("", `<table>${"<tr><td>Row</td></tr>".repeat(20)}</table>`),
      "in a list": box("", `<ol>${"<li>Item</li>".repeat(20)}</ol>`),
      "opaque ink": below(
        `<p style="forced-color-adjust: none; -webkit-text-fill-color: rgb(0 0 0 / 0.5)">Last</p>`,
      ),
      "a column shown": table(""),
      "a hidden ornament beside the text": beside(`<i aria-hidden="true">x</i>`),
    },
    {
      ...named(
        [
          ...known,
          "position: relative",
          "position: sticky",
          "position: absolute; top: 300px",
          "overflow: hidden",
          "overflow: clip",
          "overflow-x: clip",
          "overflow-y: clip",
          "overflow: auto",
          "visibility: hidden",
          "opacity: 0",
          "opacity: 0.09",
        ],
        (style) => below(`<div style="${style}">Last</div>`),
      ),
      "clear ink": below(
        `<p style="forced-color-adjust: none; -webkit-text-fill-color: transparent">Last</p>`,
      ),
      "in an element of one that clips": below(`<div style="overflow: hidden"><p>Last</p></div>`),
      "aria-hidden text": below(`<p aria-hidden="true">Last</p>`),
      "text with aria-hidden at false": below(`<p aria-hidden="false">Last</p>`),
      "a collapsed column": table("visibility: collapse"),
    },
  ],
  [
    "hides an image",
    {
      "with a text alternative": below(image()),
      "5px high": below(image("", undefined, 40, 5)),
      "over half past the side": wide(image("", undefined, 700)),
      "over half past the bottom": box("", image("", undefined, 40, 400)),
      "that covers its rectangle": wide(
        image("width: 900px; height: 40px; object-fit: cover; vertical-align: top"),
      ),
      "without a padding or a border": box("", image("width: 900px; height: 900px")),
      "over half past the bottom, as high as one with a border": box(
        "height: 60px",
        image("display: block", undefined, 40, 120),
      ),
    },
    {
      "with an empty alternative": below(image("", `alt=""`)),
      "without an alternative": below(image("", "")),
      "that did not load": below(
        `<img alt="Plan" width="40" height="40" src="data:image/png;base64,xx">`,
      ),
      "under half past the side": wide(image("", undefined, 500)),
      "under half past the bottom": box("", image("", undefined, 40, 160)),
      "4px high": below(image("", undefined, 40, 4)),
      "4px wide": below(image("", undefined, 4, 40)),
      positioned: below(image("position: relative")),
      transparent: below(image("opacity: 0")),
      "in an element that is positioned": below(`<div style="position: relative">${image()}</div>`),
      "in an aria-hidden element": below(`<div aria-hidden="true">${image()}</div>`),
      "below, beside the reach": below(
        image("display: block; margin-left: -300px"),
        "overflow-x: hidden",
      ),
      ...named(["contain", "none", "scale-down"], (fit) =>
        wide(image(`width: 900px; height: 40px; object-fit: ${fit}`)),
      ),
      "with its picture moved": wide(
        image("width: 900px; height: 40px; object-position: -700px 0"),
      ),
      ...named(["top", "right", "bottom", "left"], (side) =>
        box("", image(`width: 900px; height: 900px; padding-${side}: 900px`)),
      ),
      ...named(
        ["top", "right", "bottom", "left"].map((side) => `border-${side}`),
        (side) => box("", image(`width: 900px; height: 900px; ${side}: 900px solid`)),
      ),
      "in view above its border": box(
        "height: 60px",
        image("display: block; border-bottom: 80px solid"),
      ),
      "shapes of an SVG": below(
        `<svg width="40" height="40"><title>Plan</title><path d="M0 0h9v9z"/></svg>`,
      ),
    },
  ],
  [
    "holds nothing but plain elements",
    {
      "every plain element": beside(everyPlainElement),
      "a name on what it holds": beside(`<p aria-label="x">x</p>`),
      "attributes that say nothing of the keyboard": beside(
        `<p data-role="button" title="x" lang="en">x</p>`,
      ),
    },
    named(otherElements, beside),
  ],
  [
    "has and holds no mark of a widget",
    {
      "no mark": box(),
      "a name": box("", inner, `aria-label="Log"`),
      ...named(unknown.filter(isEditable), (style) => beside(`<p style="${style}">x</p>`)),
    },
    {
      ...named(known.filter(isEditable), (style) => beside(`<p style="${style}">x</p>`)),
      // `display`, as an element with `popover` is not shown.
      ...named(
        marks.map((mark) => `${mark} on the box`),
        (mark) => box("display: block", inner, mark.replace(" on the box", "")),
      ),
      ...named(
        marks.map((mark) => `${mark} in the box`),
        (mark) => beside(`<p ${mark.replace(" in the box", "")}>x</p>`),
      ),
      "aria-hidden on the box": box("", inner, `aria-hidden="true"`),
      "an image map": `${beside(`<img alt="" usemap="#parts">`)}<map name="parts"></map>`,
      "a skipped section": beside(
        `<div style="content-visibility: auto; contain-intrinsic-height: 500px"><p>x</p></div>`,
      ),
    },
  ],
  [
    "lies in plain elements",
    {
      ...named(["main", "section", "article", "nav", "form", "fieldset", "li"], (tag) =>
        around("", "", tag),
      ),
      "a named one": around(`aria-label="x"`),
      "one named by another": `<h2 id="heading">x</h2>${around(`aria-labelledby="heading" aria-describedby="heading"`)}`,
      "one shown over its hidden attribute": around("hidden", "display: block"),
    },
    {
      ...named(["label", "button", "a", "menu", "x-panel", "unknown"], (tag) =>
        around("", "", tag),
      ),
      details: around("open", "", "details"),
      dialog: around("open", "position: static", "dialog"),
      ...named(
        [
          `tabindex="0"`,
          `tabindex="-1"`,
          "contenteditable",
          `role="dialog"`,
          `role="presentation"`,
          "popover",
          "inert",
          `draggable="true"`,
          `aria-hidden="true"`,
          `aria-hidden="false"`,
          `aria-live="polite"`,
          `aria-expanded="true"`,
        ],
        (mark) => around(mark, "display: block"),
      ),
    },
  ],
  [
    "is placed in plain flow",
    {
      ...named(
        [
          "position: relative",
          "position: sticky; top: 0",
          "container-type: inline-size",
          "display: contents",
          "display: flex; flex-direction: column",
          "will-change: transform",
          "opacity: 0.5",
          "direction: rtl",
          ...unknown,
        ],
        (style) => around("", style),
      ),
      ...named(
        [
          "position: relative",
          "position: sticky; top: 0",
          "scrollbar-width: auto; scrollbar-gutter: stable",
        ].map((style) => `${style} on the box`),
        (style) => box(style.replace(" on the box", "")),
      ),
    },
    {
      ...named([...known, "position: absolute", "position: fixed", "opacity: 0.05"], (style) =>
        around("", style),
      ),
      ...named(
        [...known, "position: absolute", "position: fixed", "opacity: 0.05"].map(
          (style) => `${style} on the box`,
        ),
        // Text alone, as an element in the box inherits some of these styles and would stop the rule.
        (style) =>
          box(
            `white-space: pre; ${style.replace(" on the box", "")}`,
            `First${"\nLast".repeat(9)}`,
          ),
      ),
    },
  ],
  [
    "is not cut by a box around it",
    {
      "a box that clips and holds it": around("", "height: 100px; overflow: hidden"),
      "a box that clips at its side and holds it": around("", "height: 100px; overflow-x: clip"),
      "a box that scrolls and shows it": around("", "height: 300px; overflow: auto"),
      "beside nothing": box("width: 200px"),
    },
    {
      "a box without a height": around("", "height: 0; overflow: hidden"),
      "a box that cuts 10px": around("", "height: 90px; overflow: hidden"),
      "a box that cuts its lower edge alone": around("", "height: 90px; overflow-y: clip"),
      "a box that cuts its side alone": `<div style="width: 150px; overflow-x: clip">${box("width: 200px")}</div>`,
      // Shown whole, as the other axis is visible. The two axes are not told apart.
      "a box that clips at its side, past its lower edge": around(
        "",
        "height: 60px; overflow-x: clip",
      ),
      "a box that clips at its lower edge, past its side": `<div style="width: 150px; overflow-y: clip">${box("width: 200px")}</div>`,
      "a box that scrolled away from it": `<div style="height: 300px; overflow: auto"><div style="height: 400px"></div>${box()}</div>`,
      "left of the window": `<div style="margin-left: -9999px; width: 200px">${box()}</div>`,
      "right of the window": `<div style="margin-left: 2000px; width: 200px">${box()}</div>`,
    },
  ],
  [
    "is named by no other element",
    {
      "a sibling is named": `<button aria-controls="other">x</button><p id="other">x</p>${box()}`,
      "a link leads to what is around it": `<a href="#around">x</a>${around(`id="around"`)}`,
      "a link leads to its id on another page": `<a href="https://kit.test/#elsewhere">x</a>${box("", inner, `id="elsewhere"`)}`,
    },
    {
      ...named(
        [
          "aria-activedescendant",
          "aria-controls",
          "aria-describedby",
          "aria-details",
          "aria-errormessage",
          "aria-flowto",
          "aria-labelledby",
          "aria-owns",
          "for",
          "commandfor",
          "interestfor",
          "popovertarget",
        ],
        (name) => `<button ${name}="by-${name}">x</button>${box("", inner, `id="by-${name}"`)}`,
      ),
      "one of the ids names an element in it": `<button aria-controls="none line">x</button>${beside(`<p id="line">x</p>`)}`,
      "one around it is named": `<button aria-controls="panel">x</button>${around(`id="panel"`)}`,
      "a link leads to a line in it": `<a href="#linked">x</a>${beside(`<p id="linked">x</p>`)}`,
      "an area leads to a line in it": `<map name="parts"><area href="#mapped" alt="x"></map>${beside(`<p id="mapped">x</p>`)}`,
      "an encoded link leads to a line in it": `<a href="#z%C3%B3">x</a>${beside(`<p id="zó">x</p>`)}`,
      "a link leads to an id as it is written": `<a href="#a%20b">x</a>${beside(`<p id="a%20b">x</p>`)}`,
      "a link leads to it": `<a href="#log">x</a>${box("", inner, `id="log"`)}`,
      "a link of an SVG leads to it": `<svg><a xlink:href="#drawn"><path d="M0 0h9v9z"/></a></svg>${box("", inner, `id="drawn"`)}`,
    },
  ],
  [
    "is asked apart from the boxes around it",
    {
      "the inner one hides text": `<div style="height: 300px; overflow: auto">${box()}</div>`,
    },
    {
      "it hides a box that scrolls": box(
        "height: 60px",
        `${spacer}<div style="height: 50px; overflow: auto">Last</div>`,
      ),
    },
  ],
  [
    "is placed within 5,000 readings",
    {
      "a log of 10,000 rows": box("", rows(10_000)),
      "4,900 rows beside an empty side": box("", `<div style="width: 3000px"></div>${rows(4900)}`),
      "300 rows, the last one past the side too": box(
        "width: 300px",
        `${rows(300)}<div style="white-space: nowrap">${"wide ".repeat(90)}</div>`,
      ),
      "10,000 lines, the last one long": pre(
        `${Array.from({ length: 10_000 }, (_, index) => `row ${index}`).join("\n")}\n${"long ".repeat(90)}`,
      ),
    },
    {
      "5,100 rows beside an empty side": box("", `<div style="width: 3000px"></div>${rows(5100)}`),
    },
  ],
];

layer(audited, { buildPerTest: true })("focus, a box the keyboard cannot reach", (it) => {
  it.effect.each(["AA", "strict"] as const)("reports what a box hides, at %s", (level) =>
    Effect.gen(function* () {
      render(box("", inner, `id="log"`));

      expect(yield* Audit.run({ rules: ["Focus"], level })).toEqual([
        new Audit.Focus({
          at: 'div#log "First Last"',
          pseudo: null,
          wcag: ["2.1.1"],
          reason: Audit.FocusReason.cases.Unreachable.make({ overflowX: 0, overflowY: 148 }),
          message:
            'div#log "First Last" scrolls 148px vertically, and neither it nor anything in it is a stop for the keyboard, so keyboard users cannot read what it hides (WCAG 2.1.1). Chromium and Firefox may make it a stop themselves; Safari does not. Set tabindex="0" on it, with a role and a name, or let its content fit.',
        }),
      ]);
    }),
  );

  const side = `<div style="width: 500px; text-align: right">Side</div>`;

  it.effect.each([
    ["both", `First${side}${spacer}Last`, [300, 172], "172px vertically and 300px horizontally"],
    ["one side", `First${side}${spacer}`, [300, 0], "300px horizontally"],
    [
      "the bottom",
      `First<div style="width: 500px; height: 200px"></div>Last`,
      [0, 148],
      "148px vertically",
    ],
  ] as const)(
    "tells how far a box scrolls where both axes scroll and %s hide text",
    ([, content, [overflowX, overflowY], ways]) =>
      Effect.gen(function* () {
        render(box("width: 200px", content, `id="log"`));

        const findings = yield* Audit.run({ rules: ["Focus"] });

        expect(findings.map(({ reason }) => reason)).toEqual([
          Audit.FocusReason.cases.Unreachable.make({ overflowX, overflowY }),
        ]);
        expect(findings[0]?.message).toContain(`" scrolls ${ways}, and neither it`);
      }),
  );

  it.effect.each(groups)("reports a box that %s", ([, hits, misses]) =>
    Effect.gen(function* () {
      expect(yield* reported({ ...hits, ...misses })).toEqual(Object.keys(hits));
    }),
  );

  // A line may stand in view by a part of a pixel, as an edge is known to a whole one.
  it.effect.each([
    [0.5, true],
    [2, false],
  ] as const)("reads a line that stands %f px in view", ([inView, isReported]) =>
    Effect.gen(function* () {
      const html = box("", `First<div id="gap" style="height: 60px"></div><p id="last">Last</p>`);

      const found = yield* reported({ log: html }, () => {
        const range = document.createRange();
        range.selectNodeContents(element("#last"));

        const { top } = range.getBoundingClientRect();
        const { bottom } = element("[data-box]").getBoundingClientRect();

        // 60px is the height the gap has so far.
        element("#gap").style.height = `${60 + bottom - top - inView}px`;
      });

      expect(found).toEqual(isReported ? ["log"] : []);
    }),
  );

  it.effect.each<readonly [string, Audit.Options, boolean]>([
    ["leaves out", { rules: ["Focus"], exclude: "#log" }, false],
    ["is not rooted at", { rules: ["Focus"], root: "main" }, false],
    ["asks for another rule than", { rules: ["Target"] }, false],
    [
      "has by eye for its focus ring",
      { rules: ["Focus"], checkedByEye: { "#log": ["focus"] } },
      true,
    ],
  ])("follows the options for a box that a run %s", ([, options, isReported]) =>
    Effect.gen(function* () {
      render(`${box("", inner, `id="log"`)}<main><p>x</p></main>`);

      expect(yield* Audit.run(options)).toHaveLength(isReported ? 1 : 0);
    }),
  );

  // Hidden is what is out of view now, also above the present offset.
  it.effect.each([
    ["the end of its text", inner, 1e6, true],
    ["the only text in it", `${spacer}Last`, 1e6, false],
    ["the start, away from the only text in it", `${spacer}Last`, 0, true],
    ["a text in the middle", `<div style="height: 120px"></div>Last${spacer}`, 90, false],
  ] as const)("reads a box scrolled to %s", ([, content, offset, isReported]) =>
    Effect.gen(function* () {
      const found = yield* reported({ log: box("", content) }, () => {
        element("[data-box]").scrollTop = offset;
      });

      expect(found).toEqual(isReported ? ["log"] : []);
    }),
  );

  it.effect.each([
    ["left to right", "ltr", 1e6],
    ["right to left", "rtl", -1e6],
  ] as const)("reads a line from %s that is scrolled to its end", ([, dir, offset]) =>
    Effect.gen(function* () {
      const found = yield* reported({ log: line("", undefined, `dir="${dir}"`) }, () => {
        element("[data-box]").scrollLeft = offset;
      });

      expect(found).toEqual(["log"]);
    }),
  );

  const bars = `<style>.bars::-webkit-scrollbar { width: 20px; height: 20px; }</style>`;

  /** A box with scroll bars of 20px. */
  const barred = (content: string, style = "", dir = "rtl") =>
    box(
      `width: 300px; overflow: scroll; scrollbar-width: auto; font: 13px/24px sans-serif; ${style}`,
      content,
      `class="bars" dir="${dir}"`,
    );

  /** Whether a scroll bar, or the room kept for one, takes some of a width of 300px. */
  const isBarred = (selector: string) => element(selector).clientWidth < 299;

  // Headless, Playwright draws scroll bars in WebKit alone. Chromium still keeps the room of a
  // stable gutter, and Firefox keeps none, as Playwright sets `scrollbar-width: none` on everything.
  const isWebKit = server.browser === "webkit";
  const keepsRoom = server.browser !== "firefox";

  const stable = "scrollbar-gutter: stable";
  const far = `<div style="width: 600px; height: 9px"></div>`;
  const example = `<div style="margin-right: 82px">Example</div>${far}`;

  // The word ends 2px before the right edge at -80, and 68px past it at -150. The gutter is at the
  // left, which WebKit does not count in `clientLeft`.
  it.effect.each([
    ["in view", 0, []],
    ["in view at the edge", -80, []],
    ["past the edge", -150, ["log"]],
  ] as const)("reads a word %s of a right-to-left box with a scroll bar", ([, offset, names]) =>
    Effect.gen(function* () {
      const found = yield* reported({ log: bars + barred(example, stable) }, () => {
        element("[data-box]").scrollLeft = offset;
      });

      expect(isBarred("[data-box]")).toBe(keepsRoom);
      expect(found).toEqual(names);
    }),
  );

  /** A word that starts `left` px from the left edge of a right-to-left box 300px wide. */
  const from = (left: number) =>
    `<div dir="ltr" style="width: ${300 - left}px">Example</div>${far}`;

  // The bar covers a part of the word in WebKit, which gives no sign of the side the bar is on.
  it.effect("passes over a word that starts at the left edge of a right-to-left box", () =>
    Effect.gen(function* () {
      expect(yield* reported({ log: bars + barred(from(2)) })).toEqual([]);
      expect(isBarred("[data-box]")).toBe(isWebKit);
    }),
  );

  // The left border is thin, as the box has to fit into the narrowest window of the variations.
  it.effect("reads a word past a border of a right-to-left box with a scroll bar", () =>
    Effect.gen(function* () {
      const boxes = {
        left: bars + barred(from(-30), "border-left: 10px solid"),
        right: barred(example, "border-right: 60px solid"),
        "in view at the right, with a left border": barred(example, "border-left: 10px solid"),
      };

      const found = yield* reported(boxes, () => {
        element("#box-1").scrollLeft = -112;
        element("#box-2").scrollLeft = -80;
      });

      expect(found).toEqual(["left", "right"]);
      expect(isBarred("[data-box]")).toBe(isWebKit);
    }),
  );

  // No engine leaves the bar at the right out, so what it covers of the word counts.
  it.effect("reads a word that a scroll bar covers in a left-to-right box", () =>
    Effect.gen(function* () {
      const end = `<div style="width: 298px; text-align: right">Example</div>${far}`;
      const found = yield* reported({ log: bars + barred(end, stable, "ltr") });

      expect(found).toEqual(keepsRoom ? ["log"] : []);
      expect(isBarred("[data-box]")).toBe(keepsRoom);
    }),
  );

  // The bar covers 10px of the box at the left. The one at the right is shown, and WebKit alone
  // does not tell that no bar covers it.
  it.effect("asks of a box in a right-to-left one that no scroll bar can cover it", () =>
    Effect.gen(function* () {
      /** A box 200px wide whose left edge is `left` px from that of the one around it. */
      const placed = (left: number, style = "") =>
        `<div class="bars" id="from-${left}" dir="rtl" style="position: relative; width: 300px; height: 150px; overflow-y: scroll; ${style}">${box(`position: relative; left: ${left - 100}px; width: 200px`, inner, `dir="ltr"`)}</div>`;

      const found = yield* reported({
        between: bars + placed(50),
        "at the left": placed(10),
        "at the right": placed(90, stable),
      });

      expect(found).toEqual(isWebKit ? ["between"] : ["between", "at the left", "at the right"]);
      expect(isBarred("#from-10")).toBe(isWebKit);
      expect(isBarred("#from-90")).toBe(keepsRoom);
    }),
  );

  it.effect("passes over a right-to-left box whose edge beside the scroll bar is cut", () =>
    Effect.gen(function* () {
      const cut = (width: number) =>
        `<div dir="rtl" style="width: ${width}px; overflow: hidden">${barred(example + inner)}</div>`;

      expect(yield* reported({ whole: bars + cut(300), cut: cut(290) })).toEqual(["whole"]);
      expect(isBarred("[data-box]")).toBe(isWebKit);
    }),
  );

  const left = `<p class="left">Last</p>`;
  const picture = `<p>${image("", `alt="Plan" class="left"`)}</p>`;

  // What `exclude` names is no evidence, and what it holds still tells of a stop for the keyboard.
  it.effect.each<readonly [string, Audit.Options, ReadonlyArray<string>]>([
    [
      "all of it",
      {},
      [
        "a text",
        "a text beside one",
        "a text in an element",
        "an image",
        "an image beside one",
        "a text beside an element",
      ],
    ],
    [
      "what a run leaves out",
      { exclude: ".left" },
      ["a text beside one", "an image beside one", "a text beside an element"],
    ],
  ])("reads in a box %s", ([, options, names]) =>
    Effect.gen(function* () {
      const boxes = {
        "a text": below(left),
        "a text beside one": below(`${left}<p>Last</p>`),
        "a text in an element": below(`<div class="left"><p>Last</p></div>`),
        "an image": below(picture),
        "an image beside one": below(picture + image()),
        "a text beside an element": below(`<div class="left"><b>x</b></div><p>Last</p>`),
        // A person can reach the button, whatever the run leaves out.
        "a text beside a control": below(
          `<div class="left"><button>Copy</button></div><p>Last</p>`,
        ),
      };

      expect(yield* reported(boxes, undefined, options)).toEqual(names);
    }),
  );

  const button = `<button id="by">x</button>`;

  // A script that sets one of these leaves the attribute it reflects empty.
  it.effect.each<readonly [string, (by: HTMLButtonElement, box: HTMLElement) => void]>([
    ["ariaActiveDescendantElement", (by, log) => (by.ariaActiveDescendantElement = log)],
    ["ariaControlsElements", (by, log) => (by.ariaControlsElements = [log])],
    ["ariaDescribedByElements", (by, log) => (by.ariaDescribedByElements = [log])],
    ["ariaDetailsElements", (by, log) => (by.ariaDetailsElements = [log])],
    ["ariaErrorMessageElements", (by, log) => (by.ariaErrorMessageElements = [log])],
    ["ariaFlowToElements", (by, log) => (by.ariaFlowToElements = [log])],
    ["ariaLabelledByElements", (by, log) => (by.ariaLabelledByElements = [log])],
    ["ariaOwnsElements", (by, log) => (by.ariaOwnsElements = [log])],
    ["commandForElement", (by, log) => (by.commandForElement = log)],
    ["popoverTargetElement", (by, log) => (by.popoverTargetElement = log)],
    ["interestForElement", (by, log) => Object.assign(by, { interestForElement: log })],
  ])("passes over a box that a script names by %s", ([property, name]) =>
    Effect.gen(function* () {
      const isKnownHere = property in HTMLButtonElement.prototype;

      const found = yield* reported({ named: button + box(), other: box() }, () => {
        const by = element("#by");

        if (by instanceof HTMLButtonElement) name(by, element("[data-box]"));
      });

      expect(found).toEqual(isKnownHere ? ["other"] : ["named", "other"]);
    }),
  );

  it.effect("passes over a box that a script names as the popover of an input", () =>
    Effect.gen(function* () {
      const field = `<input id="by" type="button" value="x">`;

      const found = yield* reported({ named: field + box(), other: box() }, () => {
        const by = element("#by");

        if (by instanceof HTMLInputElement) by.popoverTargetElement = element("[data-box]");
      });

      expect(found).toEqual(["other"]);
    }),
  );

  const modal = `<div role="dialog" aria-label="Rename"`;

  it.effect.each<readonly [string, string, (() => void) | undefined, boolean]>([
    ["a dialog open that is not modal", "<dialog>x</dialog>", () => dialog().show(), true],
    ["a modal dialog open", "<dialog>x</dialog>", () => dialog().showModal(), false],
    ["an ARIA modal shown", `${modal} aria-modal="true">x</div>`, undefined, false],
    ["an ARIA modal written in capitals", `${modal} aria-modal="TRUE">x</div>`, undefined, false],
    ["an ARIA modal without a box", `${modal} aria-modal="true" hidden>x</div>`, undefined, true],
    [
      "a hidden ARIA modal",
      `${modal} aria-modal="true" style="visibility: hidden">x</div>`,
      undefined,
      true,
    ],
    [
      "a popover open",
      `<div id="hint" popover>x</div>`,
      () => {
        element("#hint").showPopover();
      },
      true,
    ],
    ["a link to a text", `<a href="#:~:text=Last">x</a>`, undefined, false],
    ["a link to an element and a text", `<a href="#top:~:text=Last">x</a>`, undefined, false],
    ["a link whose fragment cannot be decoded", `<a href="#50%">x</a>`, undefined, false],
    ["a link whose fragment is no UTF-8", `<a href="#%FF">x</a>`, undefined, false],
    ["a link whose percent sign is encoded", `<a href="#50%25">x</a>`, undefined, true],
    [
      "a link of another page that cannot be decoded",
      `<a href="https://kit.test/#50%">x</a>`,
      undefined,
      true,
    ],
    [
      "a link to a text of another page",
      `<a href="https://kit.test/#:~:text=Last">x</a>`,
      undefined,
      true,
    ],
    [
      "the page taller than the window",
      `<div style="height: 3000px"></div>`,
      () => {
        scrollTo(0, 500);
      },
      true,
    ],
  ])("judges the page with %s", ([, html, prepare, isReported]) =>
    Effect.gen(function* () {
      expect(yield* reported({ log: box() + html }, prepare)).toEqual(isReported ? ["log"] : []);
    }),
  );

  // An engine decodes what it can of the first and finds the line. The audit does not tell which
  // line such a link leads to, so it passes over the page.
  it.effect.each([
    ["a bare percent sign", "caf%C3%A9-50%", []],
    ["an encoded percent sign", "caf%C3%A9-50%25", ["other"]],
  ] as const)("follows a link with %s to a line in a box", ([, fragment, names]) =>
    Effect.gen(function* () {
      const linked = `<a href="#${fragment}">x</a>${beside(`<p id="café-50%">x</p>`)}`;

      expect(yield* reported({ linked, other: box() })).toEqual(names);
    }),
  );

  it.effect("passes over a page with a modal dialog open in a shadow root", () =>
    Effect.gen(function* () {
      const found = yield* reported({ log: `${box()}<div id="host"></div>` }, () => {
        const root = element("#host").attachShadow({ mode: "open" });
        root.appendChild(document.createElement("dialog")).showModal();
      });

      expect(found).toEqual([]);
    }),
  );

  it.effect("passes over a page with an element that fills the screen", () =>
    Effect.gen(function* () {
      render(`${box()}<button id="fill">Fill</button><div id="film">x</div>`);
      expect(yield* Audit.run({ rules: ["Focus"] })).toHaveLength(1);

      element("#fill").addEventListener("click", () => {
        void element("#film").requestFullscreen();
      });
      onTestFinished(() => document.exitFullscreen());
      yield* Effect.promise(() => userEvent.click(element("#fill")));
      yield* Effect.promise(() =>
        expect.poll(() => document.fullscreenElement).toBe(element("#film")),
      );

      expect(yield* Audit.run({ rules: ["Focus"] })).toEqual([]);
    }),
  );

  // A slot, so that what the host holds is drawn and the box stays a candidate.
  const host = (selector: string) => {
    element(selector)
      .attachShadow({ mode: "open" })
      .append(document.createElement("button"), document.createElement("slot"));
  };

  it.effect("passes over a box with a shadow root on it, in it or around it", () =>
    Effect.gen(function* () {
      const found = yield* reported(
        {
          on: box("", inner, `id="host-on"`),
          in: beside(`<div id="host-in">x</div>`),
          around: around(`id="host-around"`),
          none: box(),
        },
        () => {
          for (const id of ["#host-on", "#host-in", "#host-around"]) host(id);
        },
      );

      expect(found).toEqual(["none"]);
    }),
  );

  it.effect("passes over a page that is edited as a whole", () =>
    Effect.gen(function* () {
      onTestFinished(() => {
        document.designMode = "off";
      });

      const found = yield* reported({ log: box() }, () => {
        document.designMode = "on";
      });

      expect(found).toEqual([]);
    }),
  );

  it.effect("passes over a page in quirks mode, whose body is its scroller", () =>
    Effect.gen(function* () {
      const mode = vi.spyOn(Document.prototype, "compatMode", "get").mockReturnValue("BackCompat");
      onTestFinished(() => {
        mode.mockRestore();
      });

      expect(yield* reported({ log: box() })).toEqual([]);
    }),
  );

  const down = `<div style="height: 2000px"></div>`;

  it.effect.each([
    ["below the window", "", down, true],
    ["above the page", "", `<div style="margin-top: -400px"></div>`, false],
    ["below the window of a page that is cut", "html { overflow: hidden; }", down, false],
    ["below the window of a page that is clipped", "html { overflow: clip; }", down, false],
    ["below the window of a body that is cut", "body { overflow: hidden; }", down, false],
    ["in the window of a page that is cut", "html { overflow: hidden; }", "", true],
    [
      "above the window of a page that is cut",
      "html { overflow: hidden; }",
      `<div style="margin-top: -40px"></div>`,
      false,
    ],
    ["below the window of a page cut at its side", "body { overflow-x: hidden; }", down, true],
    [
      "below a body as high as the window, whose overflow is the page's",
      "html, body { height: 100%; } body { overflow-x: hidden; }",
      down,
      true,
    ],
    [
      "out of view in a body that scrolls, in a page clipped at its side",
      "html, body { height: 100%; } html { overflow-x: clip; } body { overflow-x: hidden; }",
      down,
      false,
    ],
    [
      "below the window of a page clipped at its lower edge, in a body cut at its side",
      "html { overflow-y: clip; } body { overflow-x: hidden; }",
      down,
      false,
    ],
    [
      "below the window of a page and a body cut at their sides",
      "html, body { overflow-x: hidden; }",
      down,
      true,
    ],
  ] as const)("asks whether the page can show a box %s", ([, css, before, isReported]) =>
    Effect.gen(function* () {
      // The first in the body, so that the fixture's own place does not count.
      const found = yield* reported({ log: `<style>${css}</style>${before}${box()}` });

      expect(found).toEqual(isReported ? ["log"] : []);
    }),
  );

  it.effect("passes over the body as a scroller", () =>
    Effect.gen(function* () {
      const { body, documentElement } = document;

      onTestFinished(() => {
        body.removeAttribute("style");
        documentElement.removeAttribute("style");
      });
      documentElement.style.cssText = "overflow: hidden; height: 100%";
      body.style.cssText = "min-height: 0; height: 100px; overflow: auto";

      // A style element in the body would stop the rule in its place.
      for (const sheet of render(inner).querySelectorAll("style")) sheet.remove();

      expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
      expect(yield* Audit.run({ rules: ["Focus"] })).toEqual([]);
    }),
  );

  // The rule alone: other rules of the audit read some of these members as the form gives them.
  const alone = Effect.gen(function* () {
    const page = yield* measure(yield* scope({}));

    return yield* Effect.provideService(unreachable(), Dom, page);
  });

  it.effect("reads the page past fields and forms named as members of the DOM", () =>
    Effect.gen(function* () {
      const fields = [
        "parentElement",
        "children",
        "shadowRoot",
        "getAttributeNames",
        "getAttribute",
        "ariaLabelledByElements",
        "id",
        "clientLeft",
        "clientTop",
        "clientWidth",
        "clientHeight",
      ].map((name) => `<input type="hidden" name="${name}">`);

      const forms = [
        "documentElement",
        "createRange",
        "createTreeWalker",
        "URL",
        "baseURI",
        "compatMode",
      ].map((name) => `<form name="${name}"></form>`);

      // The form is named, is in a relation and clips, so that each member is read of it.
      render(
        `<h2 id="heading">x</h2><a href="#elsewhere">x</a>${forms.join("")}<form aria-labelledby="heading" style="overflow: hidden">${fields.join("")}${box("", inner, `id="log"`)}</form>`,
      );

      expect((yield* alone).map(({ subject }) => subject)).toMatchObject([{ id: "log" }]);
    }),
  );

  it.effect("leaves the page as it was", () =>
    Effect.gen(function* () {
      render(
        `<button id="save">Save</button>${box("", inner, `id="scrolled"`)}${beside(`<div id="near" style="content-visibility: auto; contain-intrinsic-height: 500px"><p>x</p></div>`)}<div style="height: 3000px"></div><div id="far" style="content-visibility: auto"><p>x</p></div>`,
      );

      const skipped = new Map<string, boolean>();

      for (const id of ["near", "far"]) {
        element(`#${id}`).addEventListener("contentvisibilityautostatechange", (event) => {
          if (event instanceof ContentVisibilityAutoStateChangeEvent)
            skipped.set(id, event.skipped);
        });
      }

      element("#save").focus();
      element("#scrolled").scrollTop = 30;
      scrollTo(0, 10);
      // Reading the page's colors draws a probe on it, before any rule runs.
      const page = yield* measure(yield* scope({}));
      // Each section tells whether it is skipped, in Firefox under load only after many frames.
      yield* Effect.promise(() =>
        expect
          .poll(() => skipped)
          .toEqual(
            new Map([
              ["near", false],
              ["far", true],
            ]),
          ),
      );
      yield* Effect.promise(() => afterFrames(3));

      const heard: Array<string> = [];

      const types = [
        "scroll",
        "scrollend",
        "focus",
        "blur",
        "focusin",
        "focusout",
        "contentvisibilityautostatechange",
        "selectionchange",
      ];

      const hear = ({ type }: Event) => {
        heard.push(type);
      };

      const mutations = new MutationObserver((records) => {
        heard.push(...records.map(({ type }) => type));
      });

      for (const type of types) window.addEventListener(type, hear, true);

      mutations.observe(document, {
        attributes: true,
        characterData: true,
        childList: true,
        subtree: true,
      });
      onTestFinished(() => {
        for (const type of types) window.removeEventListener(type, hear, true);
        mutations.disconnect();
        scrollTo(0, 0);
      });

      const state = () => ({
        box: element("#scrolled").scrollTop,
        page: [scrollX, scrollY],
        focused: document.activeElement,
        sheets: [...document.adoptedStyleSheets],
      });

      const before = state();
      expect(before).toMatchObject({ box: 30, page: [0, 10], focused: element("#save") });

      const found = yield* Effect.provideService(unreachable(), Dom, page);
      yield* Effect.promise(() => afterFrames(3));

      expect(found.map(({ subject }) => subject)).toMatchObject([{ id: "scrolled" }]);
      expect(state()).toEqual(before);
      expect(heard).toEqual([]);

      element("#scrolled").scrollTop = 0;
      element("#save").blur();
      yield* Effect.promise(() => afterFrames(3));
      expect(heard).toEqual(expect.arrayContaining(["scroll", "blur"]));
    }),
  );

  // The reason for the rule, checked in the engines that are installed. It calls no audit. The WebKit
  // here is Playwright's build and not Safari: where this fails in WebKit, look at Safari itself.
  it.effect("scrolls a box by a real key, in WebKit only where it has a tabindex", () =>
    Effect.gen(function* () {
      render(
        `<button id="save">Save</button>${box("", inner, `id="plain"`)}${box("", inner, `id="stop" tabindex="0"`)}`,
      );
      element("#save").focus();

      const stops = server.browser === "webkit" ? ["stop"] : ["plain", "stop"];

      for (const id of stops) {
        yield* Effect.promise(() => userEvent.keyboard("{Tab}{End}"));
        expect(document.activeElement).toBe(element(`#${id}`));
        yield* Effect.promise(() =>
          expect.poll(() => element(`#${id}`).scrollTop).toBeGreaterThan(100),
        );
      }

      expect(element("#plain").scrollTop > 0).toBe(server.browser !== "webkit");
    }),
  );
});
