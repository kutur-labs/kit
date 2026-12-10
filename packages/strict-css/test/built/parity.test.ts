// Runs in Node and opens Chromium, Firefox and WebKit. The claim: a build with the plugin draws
// what the same style modules draw when they run in the page with no plugin, with short names
// and with hashed ones, and from the linked stylesheet alone with JavaScript off. A build states
// the app's schemes on the root, which the page with no plugin does not: every element there
// computes `color-scheme: light dark` where the page computes `normal`.

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { chromium, firefox, webkit, type Browser } from "playwright";

import { cleared, copied } from "../compiler/app.ts";
import { built, drawn, serving, valueOf, type Probe } from "./pages.ts";

const engines = { chromium, firefox, webkit };

// What a page draws once the build's schemes, both by default, are stated on its root.
const stated = (probes: ReadonlyMap<string, Probe>): ReadonlyMap<string, Probe> => {
  const scheme = (read: Probe["self"]): Probe["self"] =>
    read.map(([name, value]) =>
      name === "color-scheme" && value === "normal" ? [name, "light dark"] : [name, value],
    );

  return new Map(
    [...probes].map(([name, probe]) => [
      name,
      { self: scheme(probe.self), before: scheme(probe.before) },
    ]),
  );
};

let origin = "";

let close = async (): Promise<void> => undefined;

beforeAll(async () => {
  const root = await copied("parity");

  await built(root);

  const { origin: address, server } = await serving(`${root}/dist`);

  origin = address;

  close = () =>
    new Promise((done) => {
      server.close(() => {
        done();
      });
    });
});

afterAll(async () => {
  await close();
  await cleared();
});

describe.each(["chromium", "firefox", "webkit"] as const)("%s", (name) => {
  let browser: Browser | undefined;
  let plain: ReadonlyMap<string, Probe> = new Map();

  const opened = async (
    address: string,
    javaScriptEnabled = true,
  ): Promise<ReadonlyMap<string, Probe>> => {
    const context = await (browser ?? expect.fail("No browser.")).newContext({ javaScriptEnabled });

    try {
      return await drawn(await context.newPage(), `${origin}${address}`);
    } finally {
      await context.close();
    }
  };

  beforeAll(async () => {
    browser = await engines[name].launch();
    plain = await opened("/plain/index.html");
  });

  afterAll(async () => {
    await browser?.close();
  });

  it("draws the fixture's looks when the style modules run in the page", () => {
    const own = (probe: string, property: string) => valueOf(plain.get(probe)?.self, property);

    // What the comparisons below are held against is itself drawn: a page with no styles at
    // all would compare equal to another one.
    expect(own("card", "padding-inline-start")).toBe("32px");
    // The recipe's defaults, and the state its part writes.
    expect(own("switcher", "padding-inline-start")).toBe("4px");
    expect(own("switcher", "color")).toBe("rgb(0, 0, 3)");
    expect(own("switcher", "opacity")).toBe("1");
    // Two variants, the compound that names both, and the caller's override over the base.
    expect(own("large", "padding-inline-start")).toBe("16px");
    expect(own("large", "opacity")).toBe("0.75");
    expect(own("large", "color")).toBe("rgb(124, 58, 237)");
    expect(own("large", "background-color")).not.toBe(own("switcher", "background-color"));
    expect(own("dimmed", "opacity")).toBe("0.5");
    expect(valueOf(plain.get("quoted")?.before, "content")).toBe('"a }" / ""');
    expect(own("cell", "opacity")).toBe("0.9");
    expect(own("card", "color-scheme")).toBe("normal");
    // The dynamic prop: 40% of the track inside its padding.
    expect(Number.parseFloat(own("bar", "width") ?? "0")).toBeCloseTo(
      Number.parseFloat(own("track", "width") ?? "0") * 0.4,
      1,
    );
  });

  it("draws the same from a build with short names", async () => {
    expect(await opened("/short/index.html")).toEqual(stated(plain));
  });

  it("draws the same from a build with hashed names", async () => {
    expect(await opened("/hash/index.html")).toEqual(stated(plain));
  });

  it("draws the same from the server's HTML and the linked stylesheet, with JavaScript off", async () => {
    expect(await opened("/short/static.html", false)).toEqual(stated(plain));
  });
});
