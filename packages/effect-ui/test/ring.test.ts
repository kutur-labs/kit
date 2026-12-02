// A focusable element draws its focus ring as the first layer of its `box-shadow`, and StyleX
// applies a caller's style last: a `boxShadow` in it would replace the ring. So every function
// that hands a caller's style to an element with a ring excludes `boxShadow` from that style's
// type. test/types/guarantees.ts holds a few of them by name; this reads the source of them all,
// so a new one cannot leave it out.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const source = path.join(import.meta.dirname, "../src");

// The looks whose `box-shadow` holds a ring: looks.ts `focus.ring`, `focus.within`, `frame.box`.
const ring = /\bfocus\.(?:ring|within)\b|\bframe\.box\b/;

// Where a declaration passes a caller's style on: the option of every drawn function, an input's
// second one, and either as a variable of that name.
const callers = /\boptions\.(?:style|inputStyle)\b|(?<![.\w])(?:style|inputStyle),/;

type Declaration = Readonly<{ module: string; name: string; text: string }>;

// A module's top-level declarations: each starts a line with `const` or `type`.
const declarationsOf = (module: string, text: string): ReadonlyArray<Declaration> =>
  text.split(/\n(?=(?:export )?(?:const|type) )/).flatMap((part) => {
    const [, name] = /^(?:export )?(?:const|type) (\w+)/.exec(part) ?? [];

    return name === undefined ? [] : [{ module, name, text: part }];
  });

/**
 * The declarations that hand a caller's style to an element with a ring and whose types never
 * name `boxShadow`: `module: name`, and all that hold a ring, for the test to know it saw some.
 */
const unguarded = (modules: ReadonlyMap<string, string>) => {
  const all = [...modules].flatMap(([module, text]) => declarationsOf(module, text));
  const isType = ({ text }: Declaration) => /^(?:export )?type /.test(text);

  const types = new Map(
    all.flatMap((declaration) =>
      isType(declaration) ? [[declaration.name, declaration.text] as const] : [],
    ),
  );

  // A helper that returns a ringed list of looks, such as `buttonStyles`: what calls it holds a
  // ring too. Found to a fixed point, since one helper may call another.
  const helpers = new Set<string>();

  const ringed = ({ text }: Declaration) =>
    ring.test(text) || [...helpers].some((helper) => text.includes(`${helper}(`));

  for (let found = -1; found !== helpers.size;) {
    found = helpers.size;

    for (const declaration of all) {
      if (declaration.name.endsWith("Styles") && ringed(declaration)) helpers.add(declaration.name);
    }
  }

  // A declaration's text with that of every type it names, and of those they name.
  const withTypes = (text: string, seen: ReadonlySet<string> = new Set()): string =>
    [...types]
      .filter(([name]) => !seen.has(name) && new RegExp(`\\b${name}\\b`).test(text))
      .reduce(
        (whole, [name, type]) => `${whole}\n${withTypes(type, new Set([...seen, name]))}`,
        text,
      );

  const holders = all.filter((declaration) => !isType(declaration) && ringed(declaration));
  const named = ({ module, name }: Declaration) => `${module}: ${name}`;

  return {
    ringed: holders.map(named),
    open: holders.flatMap((declaration) =>
      callers.test(declaration.text) && !withTypes(declaration.text).includes('"boxShadow"')
        ? [named(declaration)]
        : [],
    ),
  };
};

describe("a focus ring", () => {
  it("is safe from the `style` of every function that draws it", () => {
    const modules = new Map(
      readdirSync(source)
        .filter((file) => file.endsWith(".ts") && file !== "looks.ts")
        .map((file) => [file, readFileSync(path.join(source, file), "utf8")]),
    );

    const { ringed, open } = unguarded(modules);

    expect(open).toEqual([]);
    // The read finds the functions known to draw a ring, a list's items among them.
    expect(ringed).toEqual(
      expect.arrayContaining([
        "button.ts: buttonStyles",
        "button.ts: Button",
        "select.ts: SelectTrigger",
        "select.ts: SelectItem",
        "menu.ts: itemStyles",
        "menu.ts: MenuItem",
        "combobox.ts: ComboboxInputGroup",
        "slider.ts: SliderThumb",
      ]),
    );
  });

  it("is reported open on a function whose `style` may set a box-shadow", () => {
    const item = [
      "export const Item = <Msg>(h: Html.H<Msg>, options: ItemOptions = {}) =>",
      "  h.div.attrs(stylex.attrs(list.item, focus.ring, focus.inside, options.style));",
    ].join("\n");

    const report = (type: string) => unguarded(new Map([["item.ts", `${type}\n\n${item}\n`]])).open;

    expect(report("export type ItemOptions = Styled & Readonly<{ danger?: boolean }>;")).toEqual([
      "item.ts: Item",
    ]);
    expect(report('export type ItemOptions = Styled<Not<"boxShadow">>;')).toEqual([]);
  });
});
