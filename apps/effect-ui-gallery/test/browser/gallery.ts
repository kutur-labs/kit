import type { AuditReport } from "../report.ts";

// What every test of the production build shares: the gallery's pages, a browser connection per
// file, the audit with axe-core beside it and reads of computed styles. A component's own checks
// go in test/browser/<page>.test.ts.
import { readdirSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Audit from "@kutur-kit/strict-css/Audit";
import * as EffectUiAudit from "@kutur-kit/ui/audit";
import { Effect, Layer } from "effect";
import { chromium, type Browser, type ConsoleMessage, type Locator, type Page } from "playwright";
import { afterAll, beforeAll, expect, inject, onTestFinished } from "vitest";

/** The light and dark variations, in which each component's own checks run. */
export const schemes = [Audit.variation("light"), Audit.variation("dark")];

/**
 * The path of every page: `/` for src/pages/overview.ts and `/<name>` for each other file there.
 * test/browser/pages.test.ts holds them to the header's links: this process imports no module
 * of src/ that draws, since nothing here compiles a style module.
 */
export const paths = readdirSync(new URL("../../src/pages/", import.meta.url))
  // A style module beside the pages is no page.
  .filter((file) => file.endsWith(".ts") && !file.endsWith(".css.ts"))
  .map((file) => file.slice(0, -".ts".length))
  .sort()
  .map((name) => (name === "overview" ? "/" : `/${name}`));

/**
 * The name a kept report gives an audit: the page as src/pages names it, then the state, as in
 * `dialog: the confirmation`.
 */
export const auditName = (path: string, state?: string) => {
  const file = path === "/" ? "overview" : path.slice(1);

  return state === undefined ? file : `${file}: ${state}`;
};

/**
 * Whether a console message reports a problem: an error or a warning, or a line Effect's logger
 * wrote at one of those levels. Effect UI logs a view, an update or a mount that failed that way,
 * with `console.log`, and draws nothing of the component.
 */
export const isProblem = (message: ConsoleMessage) =>
  message.type() === "error" ||
  message.type() === "warning" ||
  /^\[[\d:.]+\] (?:WARN|ERROR|FATAL) /.test(message.text());

/** A page of the gallery, hydrated, with what it logged. */
export type GalleryPage = Readonly<{
  page: Page;
  /**
   * Console errors and warnings, what Effect logged as one, and uncaught exceptions, since the
   * page started loading.
   */
  errors: ReadonlyArray<string>;
}>;

/** What axe-core found, with its rule id after `axe:`. */
export type AxeFinding = Readonly<{ rule: `axe:${string}`; at: string; message: string }>;

/**
 * What a run of the checks takes: the part of the page they cover, and what they leave out.
 * `state` says what the test opened or changed before the run, such as `the confirmation`. A kept
 * report names the run by it after the page, `dialog: the confirmation`, and a test that audits
 * a page another test audits says one, so the two have names of their own.
 */
export type Checked = Readonly<{ root: string; exclude?: string; state?: string }>;

/** A page of the gallery with the audit's host in it, and the checks to run on it. */
export type AuditedPage = GalleryPage &
  Readonly<{
    /**
     * What the audit of @kutur-kit/strict-css, from the package's preset, and then axe-core find
     * under `root`, once animations settle: control edges, keyboard focus, targets, reflow,
     * clipped text, motion, forced-color states, class declarations an inline style shadows,
     * what the build's statements say of each element, what lies on what and flashes, then text
     * contrast, names, roles and ARIA.
     */
    findings: (
      checked: Checked,
    ) => Effect.Effect<
      ReadonlyArray<Audit.Finding | AxeFinding>,
      Audit.AuditError | Audit.AuditReportError
    >;
  }>;

// What the build's style modules state, which the audit holds each page to.
const statements = fileURLToPath(
  new URL("../../dist/client/.vite/strict-css-statements.json", import.meta.url),
);

// The audit's host for a page, from the package's preset, with the build's statements.
const auditing = (page: Page) =>
  Layer.mergeAll(
    Audit.layerPlaywright(page, { defaults: [EffectUiAudit.preset] }),
    Audit.layerStatementsFile(statements),
  ).pipe(Layer.provide(NodeServices.layer));

// The test that took each snapshot this file kept, by the snapshot's key.
const takenBy = new Map<string, string>();

// One run kept for the report: its screenshots in the report's artifacts, and its snapshot as a
// file in this test file's directory, so no two files write one. A name another test of the file
// kept in the same variation fails the test: the second snapshot would replace the first, and
// the report would list one run for two. A test that runs again replaces its own.
const kept = (report: AuditReport, name: string, options: Audit.Options) =>
  Effect.gen(function* () {
    const snapshots = yield* Audit.Snapshots;
    const snapshot = yield* Audit.snapshot(name, options);
    const { currentTestName: test = "" } = expect.getState();
    const first = takenBy.get(snapshot.key) ?? test;

    takenBy.set(snapshot.key, first);

    yield* first === test
      ? snapshots.write(snapshot)
      : Effect.die(
          new Error(
            `"${first}" and "${test}" both keep the audit snapshot ${snapshot.key}. Give one a state.`,
          ),
        );

    return snapshot.findings;
  }).pipe(
    Effect.provide(
      Layer.mergeAll(
        Audit.layerArtifactsFile(report.artifacts, { capture: "both" }),
        Audit.layerSnapshotsFile(
          join(report.snapshots, basename(expect.getState().testPath ?? "", ".test.ts")),
        ),
      ).pipe(Layer.provide(NodeServices.layer)),
    ),
  );

// What axe-core finds under `root`, as findings beside the audit's.
const axeFindings = async (page: Page, { root, exclude }: Checked) => {
  const axe = new AxeBuilder({ page }).include(root);

  if (exclude !== undefined) axe.exclude(exclude);

  const { violations } = await axe.analyze();

  return violations.flatMap(({ id, help, nodes }) =>
    nodes.map(({ target, failureSummary }): AxeFinding => ({
      rule: `axe:${id}`,
      at: target.flat().join(" "),
      message: failureSummary ?? help,
    })),
  );
};

// What a page logs as a problem, from now on.
const problemsOf = (page: Page) => {
  const errors: Array<string> = [];

  page.on("console", (message) => {
    if (isProblem(message)) errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  return errors;
};

/** What `open` may change about how a page loads. */
export type OpenOptions = Readonly<{
  /** The status the server must answer with. 200 unless given. */
  status?: number;
  /** Rewrites the server's document before the browser reads it. */
  rewrite?: (html: string) => string;
}>;

// Loads a path, and resolves once the app has hydrated.
const load = async (page: Page, path: string, { status = 200, rewrite }: OpenOptions) => {
  const url = new URL(path, inject("galleryUrl")).href;

  if (rewrite !== undefined) {
    await page.route(url, async (route) => {
      const response = await route.fetch();

      await route.fulfill({ response, body: rewrite(await response.text()) });
    });
  }

  const response = await page.goto(url);

  if (response?.status() !== status) {
    throw new Error(`${path} answered ${response?.status()}, not ${status}.`);
  }

  await page.waitForFunction(isHydrated);
};

/**
 * Connects this test file to the browser that global-setup.ts starts. `open` loads a path in a
 * fresh context built from a variation, with no state shared with another test, and resolves
 * once the app has hydrated; the context closes when the test that opened it finishes, passed or
 * failed. `audited` does the same in a scope, and builds the audit's host before the first
 * navigation, so it records motion from the start; the host and the context close with the
 * scope. Where global-setup.ts names a report, each run of `findings` is kept for it.
 */
export const useGallery = () => {
  let browser: Browser | undefined;

  beforeAll(async () => {
    browser = await chromium.connect(inject("browserEndpoint"));
  });

  afterAll(async () => {
    await browser?.close();
  });

  const connected = () => {
    if (browser === undefined) throw new Error("Open a page inside a test, after beforeAll ran.");

    return browser;
  };

  const open = async (
    path: string,
    { context: contextOptions }: Audit.Variation,
    options: OpenOptions = {},
  ): Promise<GalleryPage> => {
    const context = await connected().newContext(contextOptions);
    // A context left open keeps its renderer process until the connection closes after the file:
    // the pages-<variation>.test.ts files open dozens each, more than a CI runner's memory holds.
    onTestFinished(() => context.close());
    const page = await context.newPage();
    const errors = problemsOf(page);

    await page.addInitScript(recordHydration);
    await load(page, path, options);

    return { page, errors };
  };

  const audited = (
    path: string,
    { context: contextOptions }: Audit.Variation,
    options: OpenOptions = {},
  ) =>
    Effect.gen(function* () {
      const context = yield* Effect.acquireRelease(
        Effect.promise(() => connected().newContext(contextOptions)),
        (opened) => Effect.promise(() => opened.close()),
      );

      const page = yield* Effect.promise(() => context.newPage());
      const errors = problemsOf(page);

      yield* Effect.promise(() => page.addInitScript(recordHydration));

      // Built before the first navigation: the motion recorder is an init script, which runs in
      // every document the page opens.
      const host = yield* Layer.build(auditing(page));

      yield* Effect.promise(() => load(page, path, options));

      const report = inject("auditReport");

      // A name this page was audited under before is numbered, as `Audit.recorded` numbers one.
      const runs = new Map<string, number>();

      const named = (state: string | undefined) => {
        const name = auditName(path, state);
        const run = (runs.get(name) ?? 0) + 1;

        runs.set(name, run);

        return run === 1 ? name : `${name} (#${run})`;
      };

      const findings = ({ state, ...checked }: Checked) =>
        Effect.gen(function* () {
          const found = yield* (
            report === undefined ? Audit.run(checked) : kept(report, named(state), checked)
          ).pipe(Effect.provide(host));

          const axe = yield* Effect.promise(() => axeFindings(page, checked));

          return [...found, ...axe];
        });

      return { page, errors, findings } satisfies AuditedPage;
    });

  return { open, audited };
};

/** How hydration treated the server's HTML, recorded as the app marked itself hydrated. */
export type Hydration = Readonly<{
  /** The server's elements that left the page, each the top of a detached subtree. */
  discarded: ReadonlyArray<string>;
  /** Elements in the app's root that the server did not send. */
  created: ReadonlyArray<string>;
  /**
   * Each attribute, class list or inline style that changed on a server element that stayed, and
   * each of the server's texts that changed, left or arrived inside one.
   */
  patched: ReadonlyArray<string>;
}>;

declare global {
  interface Window {
    hydration?: Hydration;
  }
}

/**
 * Records in `window.hydration` what hydration changes in the server's HTML; pass it to
 * `page.addInitScript`, so it runs before the page's scripts. Every element present when parsing
 * ends came from the server's HTML: the client entry is a module script, which runs only after
 * that. src/entry.ts sets data-hydrated on the root once every instance has adopted the server's
 * nodes, and the observer runs right after that task, so it sees the page as hydration left it.
 */
export const recordHydration = () => {
  // What an element shows: its attributes, with class and style read through the DOM, so that
  // classes in another order or a style spelled another way compare equal.
  const shownBy = (element: Element) =>
    new Map([
      ...Array.from(element.attributes, ({ name, value }) => [name, value] as const),
      ["class", [...element.classList].sort().join(" ")],
      [
        "style",
        element instanceof HTMLElement || element instanceof SVGElement
          ? Array.from(element.style, (name) => `${name}: ${element.style.getPropertyValue(name)}`)
              .sort()
              .join("; ")
          : "",
      ],
    ]);

  document.addEventListener("readystatechange", () => {
    if (document.readyState !== "interactive") return;

    const root = document.querySelector("#root");

    if (root === null) return;

    const sent = [...root.querySelectorAll("*")];
    const isSent = new Set(sent);
    const shown = new Map(sent.map((element) => [element, shownBy(element)]));

    // The text nodes under the root now. An element's attributes say nothing of them, and text is
    // where a server and a client most often disagree: a date, a number, a count.
    const textsIn = () => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const texts: Array<Text> = [];

      while (walker.nextNode() !== null) {
        if (walker.currentNode instanceof Text) texts.push(walker.currentNode);
      }

      return texts;
    };

    const wrote = new Map(
      textsIn().map((text) => [text, { data: text.data, parent: text.parentElement }] as const),
    );

    const within = (parent: Element | null) => parent?.outerHTML.slice(0, 120) ?? "no element";

    // A text of an element that left or arrived is that element's, which is listed whole.
    const textChanges = () => [
      ...[...wrote].flatMap(([text, { data, parent }]) => {
        if (text.isConnected) {
          return text.data === data
            ? []
            : [
                `text: ${JSON.stringify(data)} → ${JSON.stringify(text.data)}, in ${within(text.parentElement)}`,
              ];
        }

        return parent?.isConnected === true
          ? [`text: ${JSON.stringify(data)} → null, in ${within(parent)}`]
          : [];
      }),
      ...textsIn().flatMap((text) =>
        wrote.has(text) || text.parentElement === null || !isSent.has(text.parentElement)
          ? []
          : [`text: null → ${JSON.stringify(text.data)}, in ${within(text.parentElement)}`],
      ),
    ];

    // An element as its opening tag, so every attribute it has is in what a test reads.
    const tagOf = (element: Element) => {
      const html = element.outerHTML;

      return html.slice(0, Math.min(html.indexOf(">") + 1, 400));
    };

    const listed = (elements: ReadonlyArray<Element>, isListed: (element: Element) => boolean) =>
      elements.flatMap((element) => (isListed(element) ? [tagOf(element)] : []));

    const changes = ([element, before]: readonly [Element, ReadonlyMap<string, string>]) => {
      const after = shownBy(element);

      return [...new Set([...before.keys(), ...after.keys()])].flatMap((name) =>
        before.get(name) === after.get(name)
          ? []
          : [
              `${name}: ${JSON.stringify(before.get(name) ?? null)} → ${JSON.stringify(after.get(name) ?? null)}, on ${tagOf(element)}`,
            ],
      );
    };

    new MutationObserver((_records, observer) => {
      observer.disconnect();
      window.hydration = {
        discarded: listed(
          sent,
          (element) => !element.isConnected && element.parentElement === null,
        ),
        created: listed([...root.querySelectorAll("*")], (element) => !isSent.has(element)),
        patched: [
          ...[...shown].filter(([element]) => element.isConnected).flatMap(changes),
          ...textChanges(),
        ],
      };
    }).observe(root, { attributeFilter: ["data-hydrated"] });
  });
};

/** Whether `recordHydration` has seen the app mark itself hydrated; for `page.waitForFunction`. */
export const isHydrated = () => window.hydration !== undefined;

/**
 * What hydration changed in the server's HTML. Where the server's elements and the client's first
 * render disagree, Effect UI keeps the nodes before and builds the rest fresh, losing focus and
 * what the user typed, and says nothing. Where only their attributes disagree, such as a class, it
 * keeps the element and patches them, after the page first painted the server's. What later
 * updates change is not listed.
 */
export const hydration = (page: Page) => page.evaluate(() => window.hydration);

/** Ids that more than one element carries. */
export const duplicateIds = (page: Page) =>
  page.evaluate(() => {
    const ids = Array.from(document.querySelectorAll("[id]"), (element) => element.id);

    return ids.filter((id, index) => ids.indexOf(id) !== index);
  });

/** Resolves once the transitions and animations running on the element a locator finds end. */
export const settled = (locator: Locator) =>
  locator.evaluate(async (element) => {
    await Promise.all(element.getAnimations().map(({ finished }) => finished));
  });

/**
 * The popup of the open dialog. effect/ui/kit gives a dialog's popup an id of its own, which ends
 * in `-popup`, and draws a closed dialog's portal not at all, so a page has one at most.
 */
export const dialogPopup = (page: Page) => page.locator('[data-dialog-portal] [id$="-popup"]');

/**
 * Clicks a trigger and resolves with the popup it opens once the popup is in place: in the page,
 * past the first frame effect/ui/kit marks with `data-starting-style`, and done fading in.
 */
export const openPopup = async (trigger: Locator, popup: Locator) => {
  await trigger.click();
  await popup.and(popup.page().locator(":not([data-starting-style])")).waitFor();
  await settled(popup);

  return popup;
};

/**
 * Moves focus as a keyboard user does into a canvas, `#demo` unless another is named: clicking the
 * canvas's corner, inside its padding, moves where sequential focus starts, and Tab then focuses
 * the first control in it.
 */
export const tabInto = async (page: Page, canvas = "#demo") => {
  await page.locator(canvas).click({ position: { x: 2, y: 2 } });
  await page.keyboard.press("Tab");
};

/** Whether the element a locator finds has focus. */
export const isFocused = (locator: Locator) =>
  locator.evaluate((element) => element === document.activeElement);

/**
 * A color as 8-bit channels and alpha, as Chromium paints it: a canvas parses every color syntax a
 * computed style may hold, such as oklab().
 */
export const rgba = (page: Page, color: string) =>
  page.evaluate((color) => {
    const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });

    if (context === null) throw new Error("No 2D canvas to read colors with.");
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;

    return [r, g, b, a / 255] as const;
  }, color);

/** WCAG 2.2's contrast ratio of two opaque colors, as `rgba` reads them. */
export const contrast = (
  first: readonly [number, number, number, number],
  second: readonly [number, number, number, number],
) => {
  const luminance = ([red, green, blue]: readonly [number, number, number, number]) => {
    const [r = 0, g = 0, b = 0] = [red, green, blue].map((channel) => {
      const value = channel / 255;

      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });

    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  const [lighter = 0, darker = 0] = [luminance(first), luminance(second)].sort((a, b) => b - a);

  return (lighter + 0.05) / (darker + 0.05);
};

/** One computed style property of the element a locator finds. */
export const computed = (locator: Locator, property: string, pseudo?: string) =>
  locator.evaluate(
    (element, [property, pseudo]) =>
      getComputedStyle(element, pseudo).getPropertyValue(property ?? ""),
    [property, pseudo] as const,
  );
