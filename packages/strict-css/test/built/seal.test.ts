// Runs in Node and opens Chromium, Firefox and WebKit. The claim: what a drawn element holds
// where effect/ui builds it is its recipe's, in the bundle an app ships and in a server's
// render. test/seal is an app of attacks, each with how it ends; it is built minified, with
// the plugin, and each attack is held to its end twice: in the page, and in the HTML the built
// server entry renders.

import type * as Entry from "../seal/server.ts";

import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { Predicate } from "effect";
import { chromium, firefox, webkit } from "playwright";

import { both, cleared, copied } from "../compiler/app.ts";
import { attacks, type Attack } from "../seal/attacks.ts";
import { serving } from "./pages.ts";

const engines = { chromium, firefox, webkit };

// What became of an attack: what its view threw, and the HTML of its page.
interface Outcome {
  readonly thrown: string;
  readonly html: string;
}

type Outcomes = Readonly<Record<string, Outcome>>;

const isOutcomes = (value: unknown): value is Outcomes =>
  Predicate.isObject(value) &&
  Object.values(value).every(
    (outcome) =>
      Predicate.hasProperty(outcome, "thrown") &&
      Predicate.isString(outcome.thrown) &&
      Predicate.hasProperty(outcome, "html") &&
      Predicate.isString(outcome.html),
  );

// The built server entry: what test/seal/server.ts exports.
const isEntry = (module: unknown): module is typeof Entry =>
  Predicate.hasProperty(module, "render") && Predicate.isFunction(module.render);

let origin = "";

let server: Outcomes = {};

let bundle = "";

let close = async (): Promise<void> => undefined;

beforeAll(async () => {
  const root = await copied("seal", {}, fileURLToPath(new URL("../seal", import.meta.url)));
  const app = await both(root, {}, "/", true);

  bundle = [...app.client].flatMap(([name, text]) => (name.endsWith(".js") ? [text] : [])).join("");

  const entry: unknown = await import(app.server);

  if (!isEntry(entry)) throw new Error("The built server entry exports no render.");

  server = await entry.render();

  const { origin: address, server: http } = await serving(`${root}/dist/client`);

  origin = address;

  close = () =>
    new Promise((done) => {
      http.close(() => {
        done();
      });
    });
});

afterAll(async () => {
  await close();
  await cleared();
});

// The page's outcomes: what main.ts kept of each view that threw, and what each root holds.
const opened = async (name: keyof typeof engines): Promise<Outcomes> => {
  const browser = await engines[name].launch();

  try {
    const page = await browser.newPage();

    await page.goto(`${origin}/index.html`);
    await page.waitForSelector("body[data-thrown]", { state: "attached" });
    // A component of the kit draws in a view of its own, which the page's entry does not wait
    // for: two frames after the entry ran, every view has drawn or thrown.
    await page.evaluate(
      () =>
        new Promise<void>((done) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              done();
            });
          });
        }),
    );

    // What the page's entry kept of each view that threw, and what each attack's root holds.
    const [kept, roots] = await page.evaluate(
      () =>
        [
          document.body.dataset["thrown"] ?? "{}",
          Array.from(
            document.querySelectorAll<HTMLElement>("[data-attack]"),
            (root) => [root.dataset["attack"] ?? "", root.innerHTML] as const,
          ),
        ] as const,
    );

    const thrown: unknown = JSON.parse(kept);

    const read = Object.fromEntries(
      roots.map(([attack, html]) => {
        const said = Predicate.hasProperty(thrown, attack) ? thrown[attack] : "";

        return [attack, { thrown: Predicate.isString(said) ? said : "", html }];
      }),
    );

    if (!isOutcomes(read)) throw new Error("The page kept no outcomes.");

    return read;
  } finally {
    await browser.close();
  }
};

// Each attack with its end, in a page or in a server's render.
const casesOf = (where: "page" | "server") => {
  const cases = Object.entries<Attack>(attacks).map(([name, attack]) => ({
    name,
    end: where === "server" ? (attack.server ?? attack.end) : attack.end,
  }));

  return {
    refused: cases.flatMap(({ name, end }) =>
      "refused" in end ? [{ name, reason: end.refused }] : [],
    ),
    thrown: cases.flatMap(({ name, end }) =>
      "thrown" in end ? [{ name, error: end.thrown }] : [],
    ),
    drawn: cases.flatMap(({ name, end }) => ("drawn" in end ? [{ name, holds: end.drawn }] : [])),
    // Drawn as `h` made it: no class of a look or a recipe of the app is in what was drawn.
    bare: cases.flatMap(({ name, end }) => ("bare" in end ? [{ name }] : [])),
  };
};

const inPage = casesOf("page");

const onServer = casesOf("server");

// The classes of the app's looks and recipes, as a server drew each with no attack.
const recipeClasses = (outcomes: Outcomes): ReadonlyArray<string> =>
  ["a recipe's element", "a component of effect/ui/kit as the part"].flatMap(
    (name) => /class="([^"]+)"/.exec(outcomes[name]?.html ?? "")?.[1]?.split(" ") ?? [],
  );

// What an element of the attack's is called in the page: a view that threw is left out of it.
const element = /<(?:article|aside|button|section|svg)/;

it("ships the runtime minified: the seal's own names are gone from the bundle", () => {
  expect(bundle).toContain("Resealed");
  expect(bundle).not.toMatch(/\b(?:classesOf|lending|resealed)\b/);
});

describe("a server's render of the built app", () => {
  it("renders every attack", () => {
    expect(Object.keys(server).sort()).toEqual(Object.keys(attacks).sort());
  });

  it.each(onServer.refused)("refuses $name: $reason", ({ name, reason }) => {
    expect(server[name]?.thrown).toContain(`StyleError: ${reason} {`);
    // The view that threw is left out of the page.
    expect(server[name]?.html).not.toMatch(element);
  });

  it.each(onServer.thrown)("stops $name where it writes: $error", ({ name, error }) => {
    expect(server[name]?.thrown).toContain(`${error}: `);
    expect(server[name]?.html).not.toMatch(element);
  });

  it.each(onServer.drawn)("draws $name", ({ name, holds }) => {
    expect(server[name]?.thrown).toBe("");
    expect(server[name]?.html).toMatch(holds);
  });

  it("knows the classes of the app's recipes", () => {
    expect(recipeClasses(server).length).toBeGreaterThan(1);
  });

  it.each(onServer.bare)("draws $name with no class of a recipe", ({ name }) => {
    const classes = /class="([^"]*)"/.exec(server[name]?.html ?? "")?.[1]?.split(" ") ?? [];

    expect(classes.filter((token) => recipeClasses(server).includes(token))).toEqual([]);
  });
});

describe.each(["chromium", "firefox", "webkit"] as const)("the built app in %s", (engine) => {
  let page: Outcomes = {};

  beforeAll(async () => {
    page = await opened(engine);
  });

  it("draws every attack's page", () => {
    expect(Object.keys(page).sort()).toEqual(Object.keys(attacks).sort());
  });

  it.each(inPage.refused)("refuses $name: $reason", ({ name, reason }) => {
    expect(page[name]?.thrown).toMatch(new RegExp(`^StyleError: ${reason} \\{`));
    expect(page[name]?.html).not.toMatch(element);
  });

  it.each(inPage.thrown)("stops $name where it writes: $error", ({ name, error }) => {
    expect(page[name]?.thrown).toMatch(new RegExp(`^${error}: `));
    expect(page[name]?.html).not.toMatch(element);
  });

  it.each(inPage.drawn)("draws $name", ({ name, holds }) => {
    expect(page[name]?.thrown).toBe("");
    expect(page[name]?.html).toMatch(holds);
  });

  it.each(inPage.bare)("draws $name with no class of a recipe", ({ name }) => {
    const classes = /class="([^"]*)"/.exec(page[name]?.html ?? "")?.[1]?.split(" ") ?? [];

    expect(classes.filter((token) => recipeClasses(page).includes(token))).toEqual([]);
  });
});
