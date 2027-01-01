import type { AstNode } from "../src/internal/ast.ts";

// Messages through MessageFormat 2 and back, one at a time and as the files translators get, and
// the `kit-i18n` command as it is built, run in a process of its own.
import { execFile } from "node:child_process";
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { it } from "@effect/vitest";
import { Data, Effect, Schema } from "effect";
import { afterAll, beforeAll, describe, expect, it as test } from "vitest";

import { Catalog, I18nError, MessageFormat, Param, Slot } from "../src/index.ts";
import { shop } from "./fixtures/shop.ts";

const Node = Data.taggedEnum<AstNode>();

const locales = ["en", "pl"] as const;

const messages = Object.entries(Catalog.metaOf(shop).entries);

const specOf = (key: string, message: (typeof messages)[number][1]) => ({
  params: message.params,
  slots: message.slots,
  catalog: "shop",
  key,
});

const written = (key: keyof typeof shop & string, locale: "en" | "pl"): string =>
  MessageFormat.serializeMessage(shop[key].asts[locale], specOf(key, shop[key]));

describe("serializeMessage", () => {
  test("writes plain text as it is and escapes braces and backslashes", () => {
    expect(written("title", "pl")).toBe("Sklep");
    expect(written("braces", "en")).toBe(String.raw`Write \{name\} or a\\b, |quoted|`);
  });

  test("quotes a message that starts with a dot, which would read as a declaration", () => {
    expect(written("hidden", "en")).toBe("{{.env is a hidden file}}");
    expect(written("hidden", "pl")).toBe("{{  .env to ukryty plik}}");
  });

  test("writes a plural as a match on the number, with `other` as the catch-all", () => {
    expect(written("items", "pl")).toBe(
      [
        ".input {$count :number select=plural}",
        ".match $count",
        "0 {{Koszyk jest pusty}}",
        "one {{{$count} produkt}}",
        "few {{{$count} produkty}}",
        "many {{{$count} produktów}}",
        "* {{{$count} produktu}}",
      ].join("\n"),
    );
    expect(written("place", "en")).toBe(
      [
        ".input {$rank :number select=ordinal}",
        ".match $rank",
        "one {{{$rank}st}}",
        "two {{{$rank}nd}}",
        "few {{{$rank}rd}}",
        "* {{{$rank}th}}",
      ].join("\n"),
    );
  });

  test("quotes the values of an enum that are no plain names", () => {
    expect(written("delivery", "en")).toBe(
      [
        ".input {$method :string}",
        ".match $method",
        "|by post| {{Sent by post}}",
        "pick-up {{Collect it}}",
        "|=1| {{One parcel}}",
        "|*| {{Any way}}",
        "* {{}}",
      ].join("\n"),
    );
  });

  test("writes a match of several selectors and declares how its other params are formatted", () => {
    expect(written("liked", "pl")).toBe(
      [
        ".input {$gender :string}",
        ".input {$count :number select=plural}",
        ".input {$name :string}",
        ".match $gender $count",
        "feminine one {{{$name} polubiła {$count} rzecz}}",
        "feminine few {{{$name} polubiła {$count} rzeczy}}",
        "feminine * {{{$name} polubiła {$count} rzeczy}}",
        "masculine one {{{$name} polubił {$count} rzecz}}",
        "masculine * {{{$name} polubił {$count} rzeczy}}",
        "* * {{{$name}: {$count}}}",
      ].join("\n"),
    );
  });

  test("marks a match of one selector, which would read back as a select", () => {
    expect(written("seller", "en")).toBe(
      [
        ".input {$gender :string @match}",
        ".match $gender",
        "feminine {{Sold by her}}",
        "* {{Sold by them}}",
      ].join("\n"),
    );
  });

  test("writes slots as markup and a selector inside a pattern in braces of its own", () => {
    expect(written("summary", "en")).toBe(
      "{#owner /} has {#outer}{{.input {$count :number select=plural} .match $count one {{{$count} item}} * {{{{.input {$gender :string} .match $gender feminine {{her {$count} items}} masculine {{his {$count} items}} other {{{#inner}{$count} items{/inner}}} * {{}}}}}}}}{/outer} in the {#link}cart{/link}. {#outer}{#inner}Pay {#owner /}{/inner}{/outer}",
    );
  });

  test("declares the formatting of the params of a message that selects", () => {
    expect(written("receipt", "en").split("\n").slice(0, 4)).toEqual([
      ".input {$count :integer}",
      ".input {$paid :kit:datetime dateStyle=long timeZone=|Europe/Warsaw|}",
      ".input {$share :percent maximumFractionDigits=1}",
      ".input {$total :currency currency=PLN}",
    ]);
  });

  const ranked: ReadonlyArray<AstNode> = [
    Node.Match({
      selectors: [
        { param: "n", kind: "cardinal" },
        { param: "n", kind: "ordinal" },
      ],
      cases: [
        { keys: ["one", "one"], body: [Node.Text({ value: "the only one, and first" })] },
        { keys: ["*", "two"], body: [Node.Param({ name: "n" }), Node.Text({ value: "nd" })] },
        { keys: ["*", "*"], body: [Node.Param({ name: "n" })] },
      ],
    }),
  ];

  it.effect("gives a param matched as a cardinal and as an ordinal a local name", () =>
    Effect.gen(function* () {
      const spec = { params: { n: Param.integer() } };
      const text = MessageFormat.serializeMessage(ranked, spec);

      expect(text).toBe(
        [
          ".input {$n :number select=plural}",
          ".local $n_ordinal = {$n :number select=ordinal}",
          ".match $n $n_ordinal",
          "one one {{the only one, and first}}",
          "* two {{{$n}nd}}",
          "* * {{{$n}}}",
        ].join("\n"),
      );
      expect(yield* MessageFormat.parseMessage(text, spec, "en")).toEqual(ranked);
    }),
  );

  it.effect("takes another local name when a param of the message has the first", () =>
    Effect.gen(function* () {
      const spec = { params: { n: Param.integer(), n_ordinal: Param.string() } };
      const text = MessageFormat.serializeMessage(ranked, spec);

      expect(text).toContain(".local $n_ordinal2 = {$n :number select=ordinal}");
      expect(text).toContain(".match $n $n_ordinal2");
      expect(yield* MessageFormat.parseMessage(text, spec, "en")).toEqual(ranked);
    }),
  );
});

describe("parseMessage", () => {
  for (const [key, message] of messages) {
    for (const locale of locales) {
      it.effect(`reads ${key} (${locale}) back as it was written`, () =>
        Effect.gen(function* () {
          const spec = specOf(key, message);
          const text = MessageFormat.serializeMessage(message.asts[locale], spec);

          expect(yield* MessageFormat.parseMessage(text, spec, locale)).toEqual(
            message.asts[locale],
          );
        }),
      );
    }
  }

  const spec = {
    params: {
      count: Param.integer(),
      name: Param.string(),
      role: Param.enum(["owner", "guest"]),
      total: Param.currency("PLN"),
      rating: Param.number({ minimumFractionDigits: 1 }),
    },
    slots: { icon: Slot.node, link: Slot.text, strong: Slot.wrap },
    catalog: "cart",
    key: "items",
  };

  it.effect("reads the four escapes and a quoted literal as text", () =>
    Effect.gen(function* () {
      expect(
        yield* MessageFormat.parseMessage(String.raw`a \{ b \} c \\ d \| e`, spec, "en"),
      ).toEqual([Node.Text({ value: String.raw`a { b } c \ d | e` })]);
      expect(yield* MessageFormat.parseMessage("{|{braces} kept|}!", spec, "en")).toEqual([
        Node.Text({ value: "{braces} kept!" }),
      ]);
    }),
  );

  it.effect("keeps the space around a simple message and reads nothing as no nodes", () =>
    Effect.gen(function* () {
      expect(yield* MessageFormat.parseMessage("  two words  ", spec, "en")).toEqual([
        Node.Text({ value: "  two words  " }),
      ]);
      expect(yield* MessageFormat.parseMessage("", spec, "en")).toEqual([]);
    }),
  );

  it.effect("reads MessageFormat 2 that another tool wrote", () =>
    Effect.gen(function* () {
      const plural = Node.Plural({
        param: "count",
        kind: "cardinal",
        cases: { "=1": [Node.Text({ value: "a" })], other: [Node.Text({ value: "b" })] },
      });

      // `:integer` and a bare `:number` select by cardinal rules, as `select=plural` does.
      for (const annotation of [":integer", ":number", ":number select=cardinal"]) {
        const text = `.input {$count ${annotation}}\n.match   $count\n1 {{a}}\n  *   {{b}}\n`;

        expect(yield* MessageFormat.parseMessage(text, spec, "ja"), annotation).toEqual([plural]);
      }

      // Attributes and the catalog's own formatting options say nothing new.
      expect(
        yield* MessageFormat.parseMessage(
          "{$total :currency currency=PLN @source=|ui|} {#link @x}go{/link}",
          spec,
          "en",
        ),
      ).toEqual([
        Node.Param({ name: "total" }),
        Node.Text({ value: " " }),
        Node.SlotText({ name: "link", body: [Node.Text({ value: "go" })] }),
      ]);
    }),
  );

  it.effect("reads one enum as a select, and as a match when `*` has text", () =>
    Effect.gen(function* () {
      const select =
        ".input {$role :string}\n.match $role\nowner {{yours}}\nguest {{theirs}}\n* {{}}";

      const match = ".input {$role :string}\n.match $role\nowner {{yours}}\n* {{theirs}}";

      expect(yield* MessageFormat.parseMessage(select, spec, "en")).toEqual([
        Node.Select({
          param: "role",
          cases: {
            owner: [Node.Text({ value: "yours" })],
            guest: [Node.Text({ value: "theirs" })],
          },
        }),
      ]);
      expect(yield* MessageFormat.parseMessage(match, spec, "en")).toEqual([
        Node.Match({
          selectors: [{ param: "role", kind: "select" }],
          cases: [
            { keys: ["owner"], body: [Node.Text({ value: "yours" })] },
            { keys: ["*"], body: [Node.Text({ value: "theirs" })] },
          ],
        }),
      ]);
    }),
  );

  const plural = (...variants: ReadonlyArray<string>): string =>
    [".input {$count :number select=plural}", ".match $count", ...variants].join("\n");

  const refused: ReadonlyArray<
    readonly [
      name: string,
      source: string,
      locale: string,
      line: number,
      column: number,
      reason: string,
    ]
  > = [
    ["an unclosed placeholder", "Hello {$name", "pl", 1, 7, "Unclosed placeholder."],
    ["a brace that opens nothing", "Hello {name}", "pl", 1, 8, "Expected $name, #slot, /slot"],
    ["a closing brace in text", "Hello }", "pl", 1, 7, "Unescaped }."],
    ["an escape that is none", String.raw`Hello \x`, "pl", 1, 7, "Invalid escape."],
    ["an unclosed quoted pattern", "{{unclosed", "pl", 1, 1, "Unclosed {{. It ends with }}."],
    ["text after a quoted pattern", "{{ok}} trailing", "pl", 1, 8, 'Unexpected "t" after'],
    ["an unknown statement", ".weird {$count}\n{{x}}", "pl", 1, 1, 'Unknown statement ".weird".'],
    [
      "braces in a pattern that hold no selector",
      "a {{just text}} b",
      "pl",
      1,
      3,
      "A {{ inside a pattern holds .input declarations and a .match.",
    ],
    [
      "a variable the message does not have",
      "Hello {$nobody}",
      "pl",
      1,
      8,
      'Unknown variable "$nobody". The message has $count, $name, $role, $total, $rating.',
    ],
    [
      "a variable on a later line",
      "line one\nline two {$nobody}",
      "pl",
      2,
      11,
      'Unknown variable "$nobody".',
    ],
    [
      "a variable after text outside the BMP, counted in UTF-16 units",
      "🙂 {$nobody}",
      "pl",
      1,
      5,
      'Unknown variable "$nobody".',
    ],
    [
      "a slot the message does not have",
      "Hello {#nope}x{/nope}",
      "pl",
      1,
      7,
      'Unknown slot "#nope".',
    ],
    [
      "a node slot that wraps text",
      "Hello {#icon}x{/icon}",
      "pl",
      1,
      7,
      'The slot "#icon" stands alone. Write it as {#icon /}.',
    ],
    [
      "a text slot that stands alone",
      "Hello {#link /}",
      "pl",
      1,
      7,
      'The slot "#link" wraps text. Write it as {#link}...{/link}.',
    ],
    [
      "a slot closed by another's tag",
      "Hello {#link}x{/strong}",
      "pl",
      1,
      15,
      "Expected {/link}, not {/strong}.",
    ],
    [
      "a slot that is not closed",
      "Hello {#link}x",
      "pl",
      1,
      7,
      "Unclosed slot {#link}. It ends with {/link}.",
    ],
    ["a closing tag of no slot", "Hello {/link}", "pl", 1, 7, "{/link} closes no slot."],
    [
      "a slot inside a text slot",
      "{#link}a {#icon /}{/link}",
      "pl",
      1,
      10,
      'The slot "#icon" is inside a text slot, which holds no slots.',
    ],
    [
      "a Polish plural without `many`",
      plural("one {{a}}", "few {{b}}", "* {{d}}"),
      "pl",
      2,
      1,
      'The cardinal plural of "$count" in "pl" has no many.',
    ],
    [
      "a Polish plural without `few` and `many`",
      plural("one {{a}}", "* {{d}}"),
      "pl",
      2,
      1,
      'The cardinal plural of "$count" in "pl" has no few, many.',
    ],
    [
      "a plural without a catch-all",
      plural("one {{a}}", "few {{b}}", "many {{c}}"),
      "pl",
      2,
      1,
      'The plural of "$count" has no catch-all *.',
    ],
    [
      "a plural with `other` beside the catch-all",
      plural("one {{a}}", "few {{b}}", "many {{c}}", "other {{d}}", "* {{e}}"),
      "pl",
      6,
      1,
      'The plural category "other" is written as *.',
    ],
    [
      "a variant that is given twice",
      plural("one {{a}}", "few {{b}}", "many {{c}}", "* {{d}}", "one {{e}}"),
      "pl",
      7,
      1,
      "The same variant is given twice.",
    ],
    [
      "equivalent numeric keys 1 and 1.0",
      plural("1 {{a}}", "1.0 {{b}}", "one {{c}}", "few {{d}}", "many {{e}}", "* {{f}}"),
      "pl",
      4,
      1,
      "The same variant is given twice.",
    ],
    [
      "equivalent numeric keys 0 and -0",
      plural("0 {{a}}", "-0 {{b}}", "one {{c}}", "few {{d}}", "many {{e}}", "* {{f}}"),
      "pl",
      4,
      1,
      "The same variant is given twice.",
    ],
    [
      "a key that is no category and no number",
      plural("banana {{a}}", "* {{b}}"),
      "ja",
      3,
      1,
      '"banana" is neither a cardinal plural category nor a number.',
    ],
    [
      "a match of two selectors with a variant twice",
      [
        ".input {$role :string}",
        ".input {$count :number select=plural}",
        ".match $role $count",
        "owner one {{a}}",
        "owner one {{b}}",
        "* * {{c}}",
      ].join("\n"),
      "en",
      5,
      1,
      "The same variant is given twice.",
    ],
    [
      "a match of two selectors without a catch-all",
      [
        ".input {$role :string}",
        ".input {$count :number select=plural}",
        ".match $role $count",
        "owner one {{a}}",
      ].join("\n"),
      "en",
      3,
      1,
      "The .match has no catch-all * *.",
    ],
    [
      "a variant with fewer keys than selectors",
      [
        ".input {$role :string}",
        ".input {$count :number select=plural}",
        ".match $role $count",
        "owner {{a}}",
        "* * {{c}}",
      ].join("\n"),
      "en",
      4,
      1,
      "A variant has 1 key where .match has 2.",
    ],
    [
      "a select without a catch-all *",
      ".input {$role :string}\n.match $role\nowner {{a}}\nguest {{b}}",
      "en",
      2,
      1,
      "The .match has no catch-all *.",
    ],
    [
      "a key that is no value of its enum",
      ".input {$role :string}\n.match $role\nadmin {{a}}\n* {{}}",
      "en",
      3,
      1,
      '"admin" is no value of "$role". It is one of owner, guest.',
    ],
    [
      "a match on a number with no plural rules declared",
      ".match $count\n* {{x}}",
      "ja",
      1,
      8,
      '"$count" has no plural rules.',
    ],
    [
      "plural rules that are neither cardinal nor ordinal",
      ".input {$count :number select=dual}\n.match $count\n* {{x}}",
      "ja",
      1,
      24,
      "Invalid select=dual.",
    ],
    [
      "plural rules for a param that is no number",
      ".input {$name :string select=plural}\n.match $name\n* {{x}}",
      "ja",
      1,
      23,
      '"$name" is not numeric and has no plural forms.',
    ],
    [
      "a param that is declared twice",
      ".input {$count :number}\n.input {$count :number}\n.match $count\n* {{x}}",
      "ja",
      2,
      8,
      '"$count" is declared twice.',
    ],
    [
      "a local name that a param has",
      ".local $name = {$count :number select=ordinal}\n.match $name\n* {{x}}",
      "ja",
      1,
      8,
      '"$name" is a param of the message.',
    ],
    [
      "a formatting option the catalog does not have",
      plural("* {{d}}").replace("select=plural", "select=plural minimumFractionDigits=2"),
      "ja",
      1,
      38,
      'The option minimumFractionDigits=2 of "$count" is not the catalog\'s.',
    ],
    [
      "a formatting option with another value than the catalog's",
      "Total {$total :currency currency=EUR}",
      "pl",
      1,
      25,
      'The option currency=EUR of "$total" is not the catalog\'s.',
    ],
    [
      "a changed option on the second use of a param",
      "{$rating :number minimumFractionDigits=1} {$rating :number minimumFractionDigits=2}",
      "pl",
      1,
      60,
      'The option minimumFractionDigits=2 of "$rating" is not the catalog\'s.',
    ],
    [
      "a function the catalog does not format the param with",
      "Total {$name :number}",
      "pl",
      1,
      14,
      '"$name" is formatted by :string in the catalog, not by :number.',
    ],
  ];

  for (const [name, source, locale, line, column, reason] of refused) {
    it.effect(`refuses ${name}`, () =>
      Effect.gen(function* () {
        const error = yield* Effect.flip(MessageFormat.parseMessage(source, spec, locale));

        expect(error).toBeInstanceOf(I18nError.MessageFormatError);
        expect(error).toMatchObject({ catalog: "cart", key: "items", locale, line, column });
        expect(error.reason).toContain(reason);
      }),
    );
  }

  it.effect("reads the same messages once they are right", () =>
    Effect.gen(function* () {
      const right = [
        "Hello {$name}",
        "Hello {#link}x{/link} {#icon /}",
        "{#strong}a {#icon /} {#link}b{/link}{/strong}",
        plural("one {{a}}", "few {{b}}", "many {{c}}", "* {{d}}"),
        "Total {$total :currency currency=PLN}",
        "{$rating :number minimumFractionDigits=1}",
      ];

      for (const source of right) {
        const exit = yield* Effect.exit(MessageFormat.parseMessage(source, spec, "pl"));

        expect(exit._tag, source).toBe("Success");
      }
    }),
  );

  it.effect("refuses a locale that is none, with no position", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(MessageFormat.parseMessage("Hello", spec, "und"));

      expect(error).toBeInstanceOf(I18nError.MessageFormatError);
      expect(error.reason).toBe('"und" is not a locale.');
      expect(error.line).toBeUndefined();
      expect(error.column).toBeUndefined();
    }),
  );

  it.effect("leaves out of an error the catalog and the key it was not given", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(MessageFormat.parseMessage("{$nobody}", {}, "en"));

      expect(error.reason).toBe('Unknown variable "$nobody". The message has none.');
      expect(error).not.toHaveProperty("catalog");
      expect(error).not.toHaveProperty("key");
    }),
  );
});

const exportedPolish = String.raw`# @kutur-kit/i18n mf2 v1
# catalog: shop
# locale: pl

@message braces
Napisz \{nazwa\} lub a\\b, |cytat|
@end

@message delivery
.input {$method :string}
.match $method
|by post| {{Wysyłka pocztą}}
pick-up {{Odbiór osobisty}}
|=1| {{Jedna paczka}}
|*| {{Dowolnie}}
* {{}}
@end

@message hidden
{{  .env to ukryty plik}}
@end

@message items
# description: The number of things in the cart.
.input {$count :number select=plural}
.match $count
0 {{Koszyk jest pusty}}
one {{{$count} produkt}}
few {{{$count} produkty}}
many {{{$count} produktów}}
* {{{$count} produktu}}
@end

@message liked
.input {$gender :string}
.input {$count :number select=plural}
.input {$name :string}
.match $gender $count
feminine one {{{$name} polubiła {$count} rzecz}}
feminine few {{{$name} polubiła {$count} rzeczy}}
feminine * {{{$name} polubiła {$count} rzeczy}}
masculine one {{{$name} polubił {$count} rzecz}}
masculine * {{{$name} polubił {$count} rzeczy}}
* * {{{$name}: {$count}}}
@end

@message place
.input {$rank :number select=ordinal}
.match $rank
* {{{$rank}.}}
@end

@message receipt
# description: The body of the receipt email, as plain text.
\# description: ten wiersz to tekst

Dziękujemy.
\@end zamówienia

{$count} / {$total} / {$paid} / {$share}
@end

@message seller
.input {$gender :string @match}
.match $gender
feminine {{Sprzedająca}}
masculine {{Sprzedający}}
* {{Sprzedawca}}
@end

@message summary
{#owner /}: {#outer}{{.input {$count :number select=plural} .match $count one {{{$count} produkt}} few {{{$count} produkty}} many {{{$count} produktów}} * {{{{.input {$gender :string} .match $gender feminine {{jej {$count} produktu}} masculine {{jego {$count} produktu}} other {{{#inner}{$count} produktu{/inner}}} * {{}}}}}}}}{/outer} w {#link}koszyku{/link}. {#outer}{#inner}Zapłać {#owner /}{/inner}{/outer}
@end

@message title
Sklep
@end
`;

const astsOf = (locale: "en" | "pl") =>
  Object.fromEntries(messages.map(([key, message]) => [key, message.asts[locale]]));

// Where a text is in a file, as an error has it: both from 1.
const positionOf = (file: string, text: string) => {
  const lines = file.split("\n");
  const line = lines.findIndex((candidate) => candidate.includes(text));

  return { line: line + 1, column: (lines[line] ?? "").indexOf(text) + 1 };
};

describe("exportCatalog and importCatalog", () => {
  test("writes a locale as sections sorted by key, with descriptions on one line", () => {
    expect(MessageFormat.exportCatalog(shop, { locale: "pl" })).toBe(exportedPolish);
    expect(MessageFormat.exportCatalog(shop, { locale: "pl", format: "mf2" })).toBe(exportedPolish);
  });

  test("escapes the lines of a body that would read as the end, a message or a description", () => {
    const english = MessageFormat.exportCatalog(shop, { locale: "en" });
    const body = english.slice(english.indexOf("{{Thank you."), english.indexOf("@message seller"));

    expect(body.split("\n").slice(0, 7)).toEqual([
      "{{Thank you.",
      "",
      // Only the first line of a body can read as the description.
      "# description: this line is text",
      String.raw`\@end of the order`,
      String.raw`\@message is text too`,
      // The message has `\@end`, which MessageFormat 2 writes with two backslashes.
      String.raw`\\\@end`,
      "",
    ]);
  });

  for (const locale of locales) {
    it.effect(`reads the ${locale} file it wrote back as the catalog's messages`, () =>
      Effect.gen(function* () {
        const file = MessageFormat.exportCatalog(shop, { locale });

        expect(yield* MessageFormat.importCatalog(shop, locale, file)).toEqual(astsOf(locale));
      }),
    );

    it.effect(`reads the ${locale} JSON it wrote back as the catalog's messages`, () =>
      Effect.gen(function* () {
        const file = MessageFormat.exportCatalog(shop, { locale, format: "json" });

        expect(yield* MessageFormat.importCatalog(shop, locale, file, { format: "json" })).toEqual(
          astsOf(locale),
        );
      }),
    );
  }

  test("writes JSON with what a translation tool shows beside each message", () => {
    const file = Schema.decodeSync(Schema.fromJsonString(Schema.Unknown))(
      MessageFormat.exportCatalog(shop, { locale: "pl", format: "json" }),
    );

    expect(file).toMatchObject({ version: 1, catalog: "shop", locale: "pl" });
    expect(file).toHaveProperty("messages.title", { message: "Sklep" });
    expect(file).toHaveProperty("messages.items", {
      description: "The number of things in the cart.",
      params: { count: { kind: "integer" } },
      message: written("items", "pl"),
    });
    expect(file).toHaveProperty("messages.receipt.params", {
      count: { kind: "integer" },
      paid: { kind: "date" },
      share: { kind: "percent" },
      total: { kind: "currency", currency: "PLN" },
    });
    expect(file).toHaveProperty("messages.delivery.params.method", {
      kind: "enum",
      values: ["by post", "pick-up", "=1", "*"],
    });
    expect(file).toHaveProperty("messages.summary.slots", {
      inner: "wrap",
      link: "text",
      outer: "wrap",
      owner: "node",
    });
  });

  it.effect("returns the translator's changes as messages", () =>
    Effect.gen(function* () {
      const translated = exportedPolish
        .replace("Sklep\n", "Sklepik internetowy\n")
        .replace("one {{{$count} produkt}}", "one {{Jeden produkt}}");

      const imported = yield* MessageFormat.importCatalog(shop, "pl", translated);

      expect(imported["title"]).toEqual([Node.Text({ value: "Sklepik internetowy" })]);
      expect(imported["items"]).toEqual([
        Node.Plural({
          param: "count",
          kind: "cardinal",
          cases: {
            "=0": [Node.Text({ value: "Koszyk jest pusty" })],
            one: [Node.Text({ value: "Jeden produkt" })],
            few: [Node.Param({ name: "count" }), Node.Text({ value: " produkty" })],
            many: [Node.Param({ name: "count" }), Node.Text({ value: " produktów" })],
            other: [Node.Param({ name: "count" }), Node.Text({ value: " produktu" })],
          },
        }),
      ]);
      expect(imported["seller"]).toEqual(shop.seller.asts.pl);
    }),
  );

  it.effect("reads a file an editor saved with CRLF and a byte order mark", () =>
    Effect.gen(function* () {
      const saved = `\ufeff${exportedPolish.replaceAll("\n", "\r\n")}`;

      expect(yield* MessageFormat.importCatalog(shop, "pl", saved)).toEqual(astsOf("pl"));
    }),
  );

  it.effect("carries a message with blank lines, trailing space and no text at all", () =>
    Effect.gen(function* () {
      const Notes = Catalog.Service<"test/Notes">()("test/Notes", {
        locales: ["en"],
        default: "en",
      });

      const notes = Notes.catalog("notes", {
        "key with spaces": { en: "\n\nstarts and ends with blank lines\n\n" },
        " padded ": { en: "  padded  " },
        empty: { en: "" },
        windows: { en: "one\r\ntwo" },
        "@end": { en: "@end\n@message x\n# description: y" },
      });

      const file = MessageFormat.exportCatalog(notes, { locale: "en" });

      expect(yield* MessageFormat.importCatalog(notes, "en", file)).toEqual({
        "key with spaces": notes["key with spaces"].asts.en,
        " padded ": notes[" padded "].asts.en,
        empty: [],
        windows: notes.windows.asts.en,
        "@end": notes["@end"].asts.en,
      });
    }),
  );

  it.effect("reports every message that is wrong and returns the ones that are right", () =>
    Effect.gen(function* () {
      const file = exportedPolish
        .replace("few {{{$count} produkty}}\n", "")
        .replace("\\@end zamówienia", "\\@end zamówienia {$nobody}")
        .replace("@message title\nSklep\n@end\n", "@message heading\nSklep\n@end\n")
        .concat("\n@message seller\nSprzedawca\n@end\n");

      const report = yield* MessageFormat.inspectImport(shop, "pl", file);

      expect(
        report.errors.map((error) => [error.key, error.line, error.column, error.reason]),
      ).toEqual([
        [
          "items",
          positionOf(file, ".match $count").line,
          1,
          'The cardinal plural of "$count" in "pl" has no few.',
        ],
        [
          "receipt",
          positionOf(file, "$nobody").line,
          // The line has one more backslash in the file than in the message.
          positionOf(file, "$nobody").column,
          'Unknown variable "$nobody". The message has $count, $total, $paid, $share.',
        ],
        [
          "heading",
          positionOf(file, "@message heading").line,
          1,
          'The catalog has no message "heading".',
        ],
        [
          "seller",
          file.split("\n").lastIndexOf("@message seller") + 1,
          1,
          "The message is given twice.",
        ],
        ["title", undefined, undefined, "The file lacks the message."],
      ]);
      expect(
        report.errors.every((error) => error.catalog === "shop" && error.locale === "pl"),
      ).toBe(true);
      expect(Object.keys(report.messages).sort()).toEqual([
        "braces",
        "delivery",
        "hidden",
        "liked",
        "place",
        "seller",
        "summary",
      ]);
      // The first of two messages with one key is the one that is kept.
      expect(report.messages["seller"]).toEqual(shop.seller.asts.pl);
    }),
  );

  it.effect("fails an import with the first error of the report", () =>
    Effect.gen(function* () {
      const file = exportedPolish
        .replace("few {{{$count} produkty}}\n", "")
        .replace("@message title\nSklep\n@end\n", "");

      const error = yield* Effect.flip(MessageFormat.importCatalog(shop, "pl", file));

      expect(error).toBeInstanceOf(I18nError.MessageFormatError);
      expect(error).toMatchObject({
        catalog: "shop",
        key: "items",
        locale: "pl",
        line: positionOf(file, ".match $count").line,
        column: 1,
        reason: 'The cardinal plural of "$count" in "pl" has no few.',
      });
    }),
  );

  it.effect("fails alone on a file of another catalog, locale or format", () =>
    Effect.gen(function* () {
      const reasonOf = (file: string, locale: "en" | "pl" = "pl") =>
        Effect.map(Effect.flip(MessageFormat.inspectImport(shop, locale, file)), (error) => [
          error.line,
          error.reason,
        ]);

      expect(yield* reasonOf(exportedPolish, "en")).toEqual([
        3,
        'The file is of the locale "pl", not "en".',
      ]);
      expect(yield* reasonOf(exportedPolish.replace("# catalog: shop", "# catalog: blog"))).toEqual(
        [2, 'The file is of the catalog "blog", not "shop".'],
      );
      expect(yield* reasonOf(exportedPolish.replace(" mf2 v1", " mf2 v2"))).toEqual([
        1,
        'The file does not start with "# @kutur-kit/i18n mf2 v1".',
      ]);
      expect(yield* reasonOf("")).toEqual([
        1,
        'The file does not start with "# @kutur-kit/i18n mf2 v1".',
      ]);
      expect(yield* reasonOf(exportedPolish.replace("@message braces", "braces"))).toEqual([
        5,
        'Expected "@message key", not "braces".',
      ]);
      expect(yield* reasonOf(exportedPolish.replace("|cytat|\n@end\n", "|cytat|\n"))).toEqual([
        5,
        "The message has no @end.",
      ]);
    }),
  );

  it.effect("refuses JSON that is no exported catalog, and positions errors in the message", () =>
    Effect.gen(function* () {
      const file = { version: 1, catalog: "shop", locale: "pl", messages: {} };

      const failure = (input: string) =>
        Effect.flip(MessageFormat.inspectImport(shop, "pl", input, { format: "json" }));

      expect((yield* failure("{ not json")).reason).toContain("The file is no exported catalog");
      expect((yield* failure(JSON.stringify({ ...file, version: 2 }))).reason).toContain(
        "The file is no exported catalog",
      );
      expect((yield* failure(JSON.stringify({ ...file, locale: "en" }))).reason).toBe(
        'The file is of the locale "en", not "pl".',
      );
      expect((yield* failure(JSON.stringify({ ...file, catalog: "blog" }))).reason).toBe(
        'The file is of the catalog "blog", not "shop".',
      );

      const report = yield* MessageFormat.inspectImport(
        shop,
        "pl",
        JSON.stringify({ ...file, messages: { title: { message: "Sklep\n{$nobody}" } } }),
        { format: "json" },
      );

      expect(report.errors[0]).toMatchObject({ key: "title", line: 2, column: 2 });
      expect(report.errors).toHaveLength(messages.length);
    }),
  );

  test("refuses to export a locale the catalog does not have", () => {
    expect(() =>
      // @ts-expect-error -- the catalog has no `de`
      MessageFormat.exportCatalog(shop, { locale: "de" }),
    ).toThrow(I18nError.MessageFormatError);
  });
});

// The command as it is built and published, in a process of its own. The modules it loads are
// written beside each other in a directory outside the workspace and import the same build, as a
// catalog and the command do in an app.
describe("kit-i18n", { timeout: 60_000 }, () => {
  const packageRoot = fileURLToPath(new URL("..", import.meta.url));
  const bin = path.join(packageRoot, "dist/bin.js");
  const built = pathToFileURL(path.join(packageRoot, "dist/index.js")).href;

  interface Ran {
    readonly code: number;
    readonly stdout: string;
    readonly stderr: string;
  }

  let directory = "";

  const run = (...args: ReadonlyArray<string>): Promise<Ran> =>
    new Promise((resolve) => {
      execFile(
        process.execPath,
        [bin, ...args],
        { cwd: directory, env: { ...process.env, NO_COLOR: "1" } },
        (error, stdout, stderr) => {
          resolve({ code: error === null ? 0 : Number(error.code ?? 1), stdout, stderr });
        },
      );
    });

  const write = (name: string, text: string): Promise<void> =>
    writeFile(path.join(directory, name), text);

  // A module of one service with the locales `en` and `pl`, and what `body` exports.
  const module = (name: string, body: string): Promise<void> =>
    write(
      name,
      [
        `import { Catalog, Param, Slot } from ${JSON.stringify(built)};`,
        'class App extends Catalog.Service()("cli/App", { locales: ["en", "pl"], default: "en" }) {}',
        body,
        "",
      ].join("\n"),
    );

  beforeAll(async () => {
    await access(bin).catch(() => {
      throw new Error(`${bin} is not built. Run the package's build before its tests.`);
    });

    directory = await mkdtemp(path.join(tmpdir(), "kit-i18n-cli-"));

    // The catalog of the tests above, on the build the command runs on.
    const fixture = await readFile(path.join(packageRoot, "test/fixtures/shop.ts"), "utf8");

    await write("shop.ts", fixture.replace('"../../src/index.ts"', JSON.stringify(built)));
    await write("pl.mf2", exportedPolish);
    await module(
      "unused.mjs",
      [
        'export const unused = App.catalog("unused", {',
        "  greeting: App.message(",
        "    { params: { name: Param.string(), age: Param.integer() }, slots: { icon: Slot.node } },",
        "    { en: ({ m, p }) => m`Hello ${p.name}`, pl: ({ m, s }) => m`Cześć ${s.icon}` },",
        "  ),",
        '  ok: { en: "OK", pl: "OK" },',
        "});",
      ].join("\n"),
    );
    await module(
      "broken.mjs",
      [
        'export const broken = App.catalog("broken", {',
        "  items: App.message(",
        "    { params: { count: Param.integer() } },",
        "    {",
        '      en: ({ m, p }) => m.plural(p.count, { one: "one", other: "other" }),',
        '      pl: ({ m, p }) => m.plural(p.count, { one: "one", other: "other" }),',
        "    },",
        "  ),",
        "});",
      ].join("\n"),
    );
    await module("none.mjs", "export const nothing = 1;\nexport default { App };");
    await module(
      "two.mjs",
      [
        'export const a = App.catalog("a", { x: { en: "A", pl: "A" } });',
        'export const b = App.catalog("b", { y: { en: "B", pl: "Be" } });',
        "export default a;",
      ].join("\n"),
    );
    await module("again.mjs", 'export const a = App.catalog("a", { z: { en: "Z", pl: "Z" } });');
    await module(
      "split.mjs",
      [
        'export const base = App.defineCatalog("split", { title: "Shop" });',
        'export const pl = App.localeTranslations(base, "pl", { title: "Sklep" });',
        "export const split = App.assembleCatalog(base, { pl });",
      ].join("\n"),
    );
  });

  afterAll(async () => {
    if (directory !== "") await rm(directory, { recursive: true, force: true });
  });

  test("prints its subcommands and its version", async () => {
    const help = await run("--help");
    const version = await run("--version");

    const manifest = Schema.decodeSync(
      Schema.fromJsonString(Schema.Struct({ version: Schema.String })),
    )(await readFile(path.join(packageRoot, "package.json"), "utf8"));

    expect(help.code, help.stderr).toBe(0);
    expect(help.stdout).toContain("kit-i18n <subcommand> [flags]");

    for (const subcommand of ["check", "export", "import"]) {
      expect(help.stdout).toMatch(new RegExp(`^\\s+${subcommand}\\s`, "m"));
    }

    expect(version).toEqual({ code: 0, stdout: `kit-i18n v${manifest.version}\n`, stderr: "" });
  });

  describe("check", () => {
    test("takes a catalog whose every message is right in every locale", async () => {
      expect(await run("check", "shop.ts")).toEqual({
        code: 0,
        stdout: "kit-i18n: 1 catalog, 10 messages, nothing refused\n",
        stderr: "",
      });
    });

    test("refuses a param that no locale uses, and allows it when told to", async () => {
      // `name` and `icon` are each used by one locale, which is enough.
      const unused = 'kit-i18n: unused.greeting: No locale uses the param "age".\n';

      expect(await run("check", "unused.mjs")).toEqual({
        code: 1,
        stdout: "",
        stderr: `${unused}kit-i18n: 1 catalog, 2 messages, 1 problem\n`,
      });
      expect(await run("check", "unused.mjs", "--allow-unused")).toEqual({
        code: 0,
        stdout: "kit-i18n: 1 catalog, 2 messages, nothing refused\n",
        stderr: unused,
      });
    });

    test("says why a module fails to define a message", async () => {
      const ran = await run("check", "broken.mjs");

      expect(ran.code).toBe(1);
      expect(ran.stdout).toBe("");
      expect(ran.stderr).toMatch(
        /^kit-i18n: broken\.mjs does not load\. .*\(pl\): Missing cardinal plural categories for "pl" on "count": few, many\.\n$/,
      );
    });

    test("refuses what is no file and a module without a catalog", async () => {
      expect(await run("check", "absent.ts")).toEqual({
        code: 1,
        stdout: "",
        stderr: "kit-i18n: absent.ts is no file.\n",
      });
      expect(await run("check", "none.mjs")).toEqual({
        code: 1,
        stdout: "",
        stderr: "kit-i18n: none.mjs exports no catalog.\n",
      });
    });

    test("counts a catalog once under two names and refuses one id in two catalogs", async () => {
      expect(await run("check", "two.mjs")).toEqual({
        code: 0,
        stdout: "kit-i18n: 2 catalogs, 2 messages, nothing refused\n",
        stderr: "",
      });
      expect(await run("check", "two.mjs", "again.mjs")).toEqual({
        code: 1,
        stdout: "",
        stderr:
          "kit-i18n: a: the id belongs to 2 catalogs, in two.mjs and again.mjs.\nkit-i18n: 3 catalogs, 3 messages, 1 problem\n",
      });
    });

    test("checks an assembled catalog and not the base it was assembled from", async () => {
      expect(await run("check", "split.mjs")).toEqual({
        code: 0,
        stdout: "kit-i18n: 1 catalog, 1 message, nothing refused\n",
        stderr: "",
      });
    });

    test("asks for a file", async () => {
      const ran = await run("check");

      expect(ran.code).toBe(1);
      expect(ran.stderr).toContain("Missing required argument: files");
    });
  });

  describe("export", () => {
    test("prints a locale as the file of sections", async () => {
      expect(await run("export", "shop.ts", "--locale", "pl")).toEqual({
        code: 0,
        stdout: exportedPolish,
        stderr: "",
      });
      expect(await run("export", "shop.ts", "--locale", "pl", "--format", "mf2")).toEqual({
        code: 0,
        stdout: exportedPolish,
        stderr: "",
      });
    });

    test("prints a locale as JSON", async () => {
      const ran = await run("export", "shop.ts", "--locale", "en", "--format", "json");

      expect(ran.code, ran.stderr).toBe(0);
      expect(ran.stdout).toBe(MessageFormat.exportCatalog(shop, { locale: "en", format: "json" }));
    });

    test("writes to a file and prints nothing", async () => {
      expect(await run("export", "shop.ts", "--locale", "pl", "--out", "out.mf2")).toEqual({
        code: 0,
        stdout: "",
        stderr: "",
      });
      expect(await readFile(path.join(directory, "out.mf2"), "utf8")).toBe(exportedPolish);
    });

    test("refuses a locale the catalog does not have and a format it does not write", async () => {
      const format = await run("export", "shop.ts", "--locale", "pl", "--format", "yaml");

      expect(await run("export", "shop.ts", "--locale", "de")).toEqual({
        code: 1,
        stdout: "",
        stderr: 'kit-i18n: shop has no locale "de". It has en, pl.\n',
      });
      expect(format.code).toBe(1);
      expect(format.stderr).toContain('Invalid value for flag --format: "yaml"');
    });

    test("asks which catalog of a module with several", async () => {
      expect(await run("export", "two.mjs", "--locale", "pl")).toEqual({
        code: 1,
        stdout: "",
        stderr: "kit-i18n: two.mjs exports 2 catalogs. Choose one with --catalog: a, b.\n",
      });
      expect(await run("export", "two.mjs", "--locale", "pl", "--catalog", "b")).toEqual({
        code: 0,
        stdout: "# @kutur-kit/i18n mf2 v1\n# catalog: b\n# locale: pl\n\n@message y\nBe\n@end\n",
        stderr: "",
      });
      expect(await run("export", "two.mjs", "--locale", "pl", "--catalog", "c")).toEqual({
        code: 1,
        stdout: "",
        stderr: 'kit-i18n: two.mjs has no catalog "c". It has a, b.\n',
      });
    });
  });

  describe("import", () => {
    test("takes the file it exported and names nothing as changed", async () => {
      expect(await run("import", "shop.ts", "--locale", "pl", "--from", "pl.mf2")).toEqual({
        code: 0,
        stdout: "kit-i18n: pl.mf2: 10 valid messages, 0 errors\n",
        stderr: "",
      });
    });

    test("names the messages a translator changed, unless it only checks", async () => {
      await write(
        "translated.mf2",
        exportedPolish
          .replace("Sklep\n", "Sklepik\n")
          .replace("feminine {{Sprzedająca}}", "feminine {{Sprzedawczyni}}"),
      );

      const summary = "kit-i18n: translated.mf2: 10 valid messages, 0 errors\n";

      expect(await run("import", "shop.ts", "--locale", "pl", "--from", "translated.mf2")).toEqual({
        code: 0,
        stdout: `${summary}kit-i18n: seller differs from the catalog\nkit-i18n: title differs from the catalog\n`,
        stderr: "",
      });
      expect(
        await run(
          "import",
          "shop.ts",
          "--locale",
          "pl",
          "--from",
          "translated.mf2",
          "--check-only",
        ),
      ).toEqual({ code: 0, stdout: summary, stderr: "" });
    });

    test("reports each wrong message with its place in the file", async () => {
      const file = exportedPolish
        .replace("few {{{$count} produkty}}\n", "")
        .replace("Sklep\n", "Sklep {$nobody}\n");

      const items = positionOf(file, ".match $count");
      const title = positionOf(file, "$nobody");

      await write("wrong.mf2", file);

      const ran = await run(
        "import",
        "shop.ts",
        "--locale",
        "pl",
        "--from",
        "wrong.mf2",
        "--check-only",
      );

      expect(ran).toEqual({
        code: 1,
        stdout: "",
        stderr: [
          `kit-i18n: wrong.mf2:${items.line}:1: shop.items (pl): The cardinal plural of "$count" in "pl" has no few.`,
          `kit-i18n: wrong.mf2:${title.line}:${title.column}: shop.title (pl): Unknown variable "$nobody". The message has none.`,
          "kit-i18n: wrong.mf2: 8 valid messages, 2 errors",
          "",
        ].join("\n"),
      });
    });

    test("refuses a file of another locale and a file that is not there", async () => {
      const absent = await run("import", "shop.ts", "--locale", "pl", "--from", "absent.mf2");

      expect(await run("import", "shop.ts", "--locale", "en", "--from", "pl.mf2")).toEqual({
        code: 1,
        stdout: "",
        stderr: 'kit-i18n: pl.mf2:3:1: shop (en): The file is of the locale "pl", not "en".\n',
      });
      expect(absent.code).toBe(1);
      expect(absent.stdout).toBe("");
      expect(absent.stderr).toMatch(/^kit-i18n: absent\.mf2 is not read\. /);
    });

    test("reads JSON and reports a message the catalog does not have", async () => {
      const file = { version: 1, catalog: "b", locale: "pl", messages: { y: { message: "By" } } };
      const extra = { ...file, messages: { ...file.messages, extra: { message: "x" } } };
      const flags = ["--locale", "pl", "--catalog", "b", "--format", "json"];

      await write("b.json", JSON.stringify(file));
      await write("extra.json", JSON.stringify(extra));

      expect(await run("import", "two.mjs", ...flags, "--from", "b.json")).toEqual({
        code: 0,
        stdout:
          "kit-i18n: b.json: 1 valid message, 0 errors\nkit-i18n: y differs from the catalog\n",
        stderr: "",
      });
      expect(await run("import", "two.mjs", ...flags, "--from", "extra.json")).toEqual({
        code: 1,
        stdout: "",
        stderr:
          'kit-i18n: extra.json:1:75: b.extra (pl): The catalog has no message "extra".\nkit-i18n: extra.json: 1 valid message, 1 error\n',
      });
    });

    it.effect("rejects deeply nested MF2 messages without overflowing the stack", () =>
      Effect.gen(function* () {
        const deepSlots = "{#w}".repeat(4000) + "x" + "{/w}".repeat(4000);

        const deepNested =
          "a " +
          "{{.input {$n :number select=plural} .match $n one {{a}} * {{".repeat(1500) +
          "x" +
          "}}}}".repeat(1500);

        const slotErr = yield* Effect.flip(
          MessageFormat.parseMessage(deepSlots, { slots: { w: Slot.wrap } }, "en"),
        );

        const nestedErr = yield* Effect.flip(
          MessageFormat.parseMessage(deepNested, { params: { n: Param.integer() } }, "en"),
        );

        expect(slotErr.reason).toBe("Message nesting is too deep.");
        expect(nestedErr.reason).toBe("Message nesting is too deep.");
      }),
    );

    it.effect(
      "round-trips numeric-looking enum keys and supports .local, empty * and strict names",
      () =>
        Effect.gen(function* () {
          class EnumApp extends Catalog.Service<EnumApp>()("mf2/EnumApp", {
            locales: ["en", "pl"],
            default: "en",
          }) {}

          const codeParam = Param.enum(["=1", "=1.0"]);

          const enumMsg = EnumApp.message(
            { params: { code: codeParam } },
            {
              en: ({ m, p }) => m.select(p.code, { "=1": "one", "=1.0": "one point zero" }),
              pl: ({ m, p }) =>
                m.match(
                  [p.code],
                  [
                    [["=1"], "jeden"],
                    [["=1.0"], "jeden zero"],
                    [["*"], "other"],
                  ],
                ),
            },
          );

          const serialized = MessageFormat.serializeMessage(enumMsg.asts.en, {
            params: enumMsg.params,
          });

          expect(
            yield* MessageFormat.parseMessage(serialized, { params: enumMsg.params }, "en"),
          ).toEqual(enumMsg.asts.en);

          expect(
            yield* MessageFormat.parseMessage(
              ".local $c = {$n :integer}\n{{Count: {$c}}}",
              { params: { n: Param.integer() } },
              "en",
            ),
          ).toHaveLength(2);

          const partial = yield* MessageFormat.parseMessage(
            ".input {$role :string}\n.match $role\nowner {{Owner}}\n* {{}}",
            { params: { role: Param.enum(["owner", "guest"]) } },
            "en",
          );

          expect(partial[0]?._tag).toBe("Match");

          const missingCatchAll = yield* Effect.flip(
            MessageFormat.parseMessage(
              ".input {$role :string}\n.match $role\nowner {{Owner}}\nguest {{Guest}}",
              { params: { role: Param.enum(["owner", "guest"]) } },
              "en",
            ),
          );

          expect(missingCatchAll.reason).toBe("The .match has no catch-all *.");

          for (const bad of ["{$|a b|}", "{$+n}"]) {
            const err = yield* Effect.flip(
              MessageFormat.parseMessage(bad, { params: { n: Param.integer() } }, "en"),
            );

            expect(err._tag).toBe("I18nMessageFormatError");
          }
        }),
    );

    it.effect("rejects duplicate message keys in JSON import", () =>
      Effect.gen(function* () {
        const duplicateJson =
          '{"version":1,"catalog":"shop","locale":"pl","messages":{"title":{"message":"first"},"title":{"message":"second"}}}';

        const error = yield* Effect.flip(
          MessageFormat.importCatalog(shop, "pl", duplicateJson, { format: "json" }),
        );

        expect(error.reason).toBe("The message is given twice.");
        expect(error.key).toBe("title");
        expect(error.line).toBe(1);
      }),
    );

    test("checks and exports a catalog containing Param.redacted without leaking", async () => {
      await write(
        "secret.mjs",
        [
          `import { Catalog, Param } from ${JSON.stringify(built)};`,
          'export class Auth extends Catalog.Service()("auth", { locales: ["en", "pl"], default: "en" }) {}',
          'export const auth = Auth.catalog("auth", {',
          "  code: Auth.message({ params: { code: Param.redacted() } }, { en: ({ m, p }) => m`Code: ${p.code}`, pl: ({ m, p }) => m`Kod: ${p.code}` }),",
          "});",
          "",
        ].join("\n"),
      );

      expect(await run("check", "secret.mjs")).toEqual({
        code: 0,
        stdout: "kit-i18n: 1 catalog, 1 message, nothing refused\n",
        stderr: "",
      });

      const exported = await run("export", "secret.mjs", "--locale", "pl");

      expect(exported.code).toBe(0);
      expect(exported.stdout).toContain("@message code");
      expect(exported.stdout).toContain("{$code}");
    });
  });
});
