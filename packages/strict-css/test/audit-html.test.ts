// The audit's artifacts as an HTML document: what it prints of each, the screenshots it lays its
// findings over, what it refuses to link, and that no string of a page is markup in it. The
// document is read back with a parser, so a string that broke out of its text or its attribute
// would be an element or an attribute here.
import type { AuditedPage, Observation } from "../src/internal/audit/protocol.ts";

import { createHash } from "node:crypto";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { describe, expect, it } from "@effect/vitest";
import { Effect, FileSystem, Layer, Path, Schema } from "effect";
import * as Command from "effect/cli/Command";
import * as TestConsole from "effect/testing/TestConsole";
import { Window } from "happy-dom";

import * as Audit from "../src/Audit.ts";
import * as F from "../src/internal/audit/finding.ts";
import {
  coverageOf,
  Response,
  ResponseJson,
  statementCoverageOf,
  StatementCoverage,
  Subject,
} from "../src/internal/audit/protocol.ts";
import { resolveOptions } from "../src/internal/audit/snapshot.ts";
import { fileNameOf } from "../src/internal/audit/snapshots.ts";
import { command } from "../src/internal/cli.ts";
import { layer as evaluator } from "../src/internal/evaluator-node.ts";

const page = {
  where: "/account",
  scheme: "light",
  reducedMotion: false,
  forcedColors: false,
  pointer: "fine",
  width: 1280,
  height: 720,
} as const satisfies AuditedPage;

const dark = { ...page, scheme: "dark" } as const;

const read: StatementCoverage = StatementCoverage.cases.Read.make({ version: 1, stylesheet: null });

const edge = (contrast: number, id = "save", colors = ["#111111", "#222222"]): Observation => ({
  subject: Subject.cases.Id.make({ id }),
  finding: new F.Edge({
    at: `button#${id}`,
    message: `button#${id} has an edge of ${contrast}:1. Darken its border.`,
    pseudo: null,
    wcag: ["1.4.11"],
    part: "control",
    reason: F.EdgeReason.cases.LowContrast.make({
      contrast,
      required: 3,
      edge: colors[0] ?? "",
      surface: colors[1] ?? "",
      by: "border",
    }),
  }),
});

const target = (id = "nav", message = `a#${id} is 20px wide. Give it 24px.`): Observation => ({
  subject: Subject.cases.Id.make({ id }),
  finding: new F.Target({
    at: `a#${id}`,
    message,
    pseudo: null,
    wcag: ["2.5.8"],
    pointer: "fine",
    required: 24,
    reached: 3,
    reason: F.TargetReason.cases.Undersized.make({}),
  }),
});

const snapshot = (
  observations: ReadonlyArray<Observation> = [],
  fields: Partial<Pick<Audit.Snapshot, "name" | "page" | "host" | "options" | "statements">> = {},
) => {
  const values = {
    name: "account",
    host: "playwright",
    page,
    options: resolveOptions({}),
    statements: read,
    ...fields,
  };

  return new Audit.Snapshot({
    version: 1,
    observations,
    coverage: coverageOf(values.options, values.page, values.statements),
    ...values,
  });
};

const viewport = { width: 100, height: 80 };

const box = { x: 2, y: 58, width: 24, height: 18 };

// Bytes that are no image: the document holds what it is given, whatever a browser draws of it.
const png = (...bytes: ReadonlyArray<number>) => Uint8Array.of(137, 80, 78, 71, ...bytes);

const dataOf = (bytes: Uint8Array) =>
  `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`;

// What a run captured of a snapshot: its page, and a crop of each finding given a box.
const captured = (
  taken: Audit.Snapshot,
  boxes: ReadonlyArray<Audit.Box | null>,
  media: Audit.MediaAttachment = {},
  seed = 0,
): readonly [string, Audit.LoadedSnapshotArtifacts] => {
  const key = taken.key;

  return [
    key,
    {
      meta: {
        version: 1,
        key,
        name: taken.name,
        viewport,
        pageImage: `shot-${seed}.page.png`,
        findings: taken.observations.map(({ subject }, index) => ({
          index,
          subject,
          box: boxes[index] ?? null,
          image: (boxes[index] ?? null) === null ? null : `shot-${seed}.finding-${index}.png`,
        })),
        video: media.video ?? null,
        trace: media.trace ?? null,
      },
      pagePng: png(seed),
      findingPngs: new Map(
        boxes.flatMap((each, index) => (each === null ? [] : [[index, png(seed, index + 1)]])),
      ),
    },
  ];
};

const { DOMParser } = new Window();

const parse = (html: string) => new DOMParser().parseFromString(html, "text/html");

const texts = (document: ReturnType<typeof parse>, selector: string) =>
  [...document.querySelectorAll(selector)].map((element) =>
    element.textContent.replaceAll(/\s+/g, " ").trim(),
  );

const kpis = (document: ReturnType<typeof parse>) =>
  Object.fromEntries(
    [...document.querySelectorAll(".kpi")].map(
      (kpi) =>
        [
          kpi.querySelector("dt")?.textContent ?? "",
          kpi.querySelector("dd")?.textContent ?? "",
        ] as const,
    ),
  );

describe("formatHtml", () => {
  const one = snapshot([edge(2.4), target()]);
  const other = snapshot([edge(1.5), edge(1, "new")], { page: dark });
  const report = Audit.report([one, snapshot([target()], { page: dark })]);
  const after = Audit.report([other, snapshot([target(), edge(1, "new")])]);

  it.each([
    {
      kind: "a snapshot",
      artifact: one,
      title: "Audit snapshot: account · light",
      verdict: "2 findings",
      counts: { Findings: "2", Subjects: "2", "Rules checked": "9 of 11", Statements: "read" },
      cards: 2,
    },
    {
      kind: "a report",
      artifact: report,
      title: "Audit report",
      verdict: "3 findings",
      counts: { Snapshots: "2", Pages: "1", Findings: "3", Passed: "0 of 2", "Shared groups": "1" },
      cards: 3,
    },
    {
      kind: "a page's diff",
      artifact: Audit.diff(one, other),
      title: "Audit diff: account · light",
      verdict: "Regressed",
      counts: { Added: "1", Worsened: "1", Removed: "1", Unchanged: "0", Comparable: "no" },
      cards: 3,
    },
    {
      kind: "a report's diff",
      artifact: Audit.diff(report, after),
      title: "Audit diff",
      verdict: "Regressed",
      counts: {
        Added: "3",
        Removed: "2",
        Unchanged: "1",
        "Pages compared": "2",
        Comparable: "yes",
      },
      cards: 6,
    },
  ])(
    "prints $kind as one document: its verdict, its counts and a card for each finding",
    ({ artifact, title, verdict, counts, cards }) => {
      const html = Audit.formatHtml(artifact);
      const document = parse(html);

      expect(html.startsWith("<!doctype html>\n<html lang=")).toBe(true);
      expect(document.title).toBe(title);
      expect(texts(document, "h1")).toEqual([title]);
      expect(texts(document, ".verdict")).toEqual([verdict]);
      expect(kpis(document)).toMatchObject(counts);
      expect(document.querySelectorAll("[data-card]")).toHaveLength(cards);
      // Nothing was captured, so nothing is drawn, and nothing is fetched: the one script and
      // the one stylesheet are in the file.
      expect(document.querySelectorAll("img, svg, link, [src]")).toHaveLength(0);
      expect(document.querySelectorAll("script")).toHaveLength(1);
      expect(Audit.formatHtml(artifact)).toBe(html);
    },
  );

  it("names each change by its status and prints the measures that moved", () => {
    const document = parse(Audit.formatHtml(Audit.diff(one, other)));

    expect(
      [...document.querySelectorAll("[data-card]")].map((card) => [
        card.getAttribute("data-status"),
        card.getAttribute("data-rule"),
        card.querySelector(".subject")?.textContent,
      ]),
    ).toEqual([
      ["added", "Edge", "#new"],
      ["worsened", "Edge", "#save"],
      ["removed", "Target", "#nav"],
    ]);
    expect(texts(document, ".deltas code")).toEqual(["contrast: 2.40:1 → 1.50:1 (required 3:1)"]);
    // What keeps the two sides from comparing is marked on the row it is in.
    expect(texts(document, "tr.mismatch th")).toEqual(["Scheme"]);
    expect(texts(document, ".issues li")).toEqual(["context scheme: light → dark"]);
    // The filter offers the statuses the diff has, and no rule or page where there is one.
    expect(
      [...document.querySelectorAll("button[data-chip=status]")].map((chip) =>
        chip.getAttribute("value"),
      ),
    ).toEqual(["added", "worsened", "removed"]);
    expect(
      [...document.querySelectorAll("select[data-filter]")].map((select) =>
        select.getAttribute("data-filter"),
      ),
    ).toEqual(["rule"]);
  });

  it("links each page and variation to its part of the document, and sets apart what pages share", () => {
    const document = parse(
      Audit.formatHtml(
        Audit.report([
          one,
          snapshot([target()], { page: dark }),
          snapshot([edge(2, "plan")], { name: "settings", page: { ...page, where: "/s" } }),
        ]),
      ),
    );

    const cells = [...document.querySelectorAll(".matrix a.cell")];

    expect(texts(document, ".matrix thead th")).toEqual(["Page", "light", "dark"]);
    expect(cells.map((cell) => [cell.getAttribute("aria-label"), cell.textContent])).toEqual([
      ["account · light: 2", "2"],
      ["account · dark: 1", "1"],
      ["settings · light: 1", "1"],
    ]);

    // Each cell's link is the id of the section headed with that snapshot.
    for (const cell of cells) {
      const section = document.querySelector(cell.getAttribute("href") ?? "none");

      expect(`${section?.querySelector("h2")?.textContent}: ${cell.textContent}`).toBe(
        cell.getAttribute("aria-label"),
      );
    }

    expect(
      [...document.querySelectorAll("[data-card]")].map((card) => [
        card.getAttribute("data-page"),
        card.getAttribute("data-variation"),
        card.getAttribute("data-rule"),
        card.getAttribute("data-scope"),
      ]),
    ).toEqual([
      ["account", "dark", "Target", "shared"],
      ["account", "light", "Edge", "own"],
      ["account", "light", "Target", "shared"],
      ["settings", "light", "Edge", "own"],
    ]);
    expect(
      [...document.querySelectorAll("select[data-filter=page] option")].map((option) =>
        option.getAttribute("value"),
      ),
    ).toEqual(["", "account", "settings"]);
  });

  it("shows each color a finding measured, and a color that changed on both sides", () => {
    const swatches = (document: ReturnType<typeof parse>, selector: string) =>
      [...document.querySelectorAll(`${selector} .swatch`)].map((swatch) => [
        swatch.textContent,
        swatch.querySelector("i")?.getAttribute("style"),
      ]);

    expect(swatches(parse(Audit.formatHtml(one)), ".swatches")).toEqual([
      ["edge #111111", "background:#111111"],
      ["surface #222222", "background:#222222"],
    ]);

    const recolored = Audit.diff(one, snapshot([edge(2.4, "save", ["#333333", "#222222"])]));
    const [first] = recolored.findings;

    expect(swatches(parse(Audit.formatHtml(recolored)), ".deltas")).toEqual([
      ["before #111111", "background:#111111"],
      ["after #333333", "background:#333333"],
    ]);

    // A diff read from a file may hold any text as a value: only a color is a declaration.
    const forged = new Audit.PageDiff({
      version: 1,
      before: recolored.before,
      after: recolored.after,
      context: recolored.context,
      options: recolored.options,
      coverage: recolored.coverage,
      statements: recolored.statements,
      findings:
        first !== undefined && Audit.FindingDiff.guards.Changed(first)
          ? [
              {
                ...first,
                deltas: [
                  { field: "reason.edge", before: "red;background:url(//x)", after: "#333333" },
                ],
              },
            ]
          : [],
    });

    expect(swatches(parse(Audit.formatHtml(forged)), ".deltas")).toEqual([
      ["after #333333", "background:#333333"],
    ]);
  });

  it("lays a numbered box over the screenshot for each finding the capture located", () => {
    const taken = snapshot([edge(2.4), target(), target("far"), target("flat")]);

    const bundle = new Map([
      captured(taken, [
        box,
        null,
        // Past the viewport's edge, and a box with no area: neither is on the screenshot.
        { x: 120, y: 10, width: 10, height: 10 },
        { x: 10, y: 10, width: 0, height: 10 },
      ]),
    ]);

    const html = Audit.formatHtml(taken, { artifacts: bundle });
    const document = parse(html);
    const boxes = [...document.querySelectorAll("svg.boxes a.box")];
    const [located] = boxes;
    const rect = located?.querySelector("rect");

    expect(document.querySelector(".frame img")?.getAttribute("src")).toBe(dataOf(png(0)));
    expect(document.querySelector("svg.boxes")?.getAttribute("viewBox")).toBe("0 0 100 80");
    expect(boxes).toHaveLength(1);
    expect(["x", "y", "width", "height"].map((name) => Number(rect?.getAttribute(name)))).toEqual([
      box.x,
      box.y,
      box.width,
      box.height,
    ]);
    expect(located?.querySelector("text")?.textContent).toBe("1");

    // The box links to its finding, and the finding back to the box.
    const card = document.querySelector(located?.getAttribute("href") ?? "none");

    expect(card?.querySelector(".subject")?.textContent).toBe("#save");
    expect(card?.querySelector(".locate a")?.getAttribute("href")).toBe(`#${located?.id}`);
    expect(document.querySelectorAll(".locate a")).toHaveLength(1);
    expect(document.querySelector("figcaption")?.textContent).toContain("1 of 4 findings located");

    // A crop for each finding the capture kept one of, the unlocated ones among them.
    expect(
      [...document.querySelectorAll("[data-card]")].map((each) =>
        each.querySelector(".crop img")?.getAttribute("src"),
      ),
    ).toEqual([dataOf(png(0, 1)), undefined, dataOf(png(0, 3)), dataOf(png(0, 4))]);
    expect(document.querySelectorAll("input[type=range]")).toHaveLength(0);
  });

  it("shows no box of a capture that numbers another run's elements", () => {
    const taken = snapshot([edge(2.4), target()]);
    const stale = captured(snapshot([target(), edge(2.4)]), [box, box]);
    const document = parse(Audit.formatHtml(taken, { artifacts: new Map([stale]) }));

    expect(document.querySelectorAll(".frame img")).toHaveLength(1);
    expect(document.querySelectorAll("a.box, .crop")).toHaveLength(0);
  });

  it("links the images under a directory in place of holding them", () => {
    const taken = snapshot([edge(2.4)]);
    const bundle = new Map([captured(taken, [box])]);

    const sources = (links: string) =>
      [...parse(Audit.formatHtml(taken, { artifacts: bundle, links })).querySelectorAll("img")].map(
        (image) => image.getAttribute("src"),
      );

    // The document's own directory.
    expect(sources("")).toEqual(["shot-0.page.png", "shot-0.finding-0.png"]);
    // A directory's name is a path, not an address: what would end the path in one is encoded.
    expect(sources("../run #1/shots/")).toEqual([
      "../run %231/shots/shot-0.page.png",
      "../run %231/shots/shot-0.finding-0.png",
    ]);
    // oxlint-disable-next-line no-script-url -- the address the document is held to refuse
    expect(sources("javascript:alert(1)//")).toEqual([]);
  });

  it("links each side of a diff under its own directory, and holds a side given none", () => {
    const before = snapshot([edge(2.4)]);
    const next = snapshot([edge(1.5)]);

    const artifacts = {
      before: new Map([captured(before, [box], {}, 1)]),
      after: new Map([captured(next, [box], {}, 2)]),
    };

    const sources = (links: Audit.HtmlOptions["links"]) =>
      [
        ...parse(Audit.formatHtml(Audit.diff(before, next), { artifacts, links })).querySelectorAll(
          ".compare .shot img",
        ),
      ].map((image) => image.getAttribute("src"));

    expect(sources({ before: "old", after: "new" })).toEqual([
      "old/shot-1.page.png",
      "new/shot-2.page.png",
    ]);
    expect(sources("shots")).toEqual(["shots/shot-1.page.png", "shots/shot-2.page.png"]);
    expect(sources({ after: "new" })).toEqual([dataOf(png(1)), "new/shot-2.page.png"]);
  });

  it("shows a diff's two screenshots side by side, with a range to lay one over the other", () => {
    const before = snapshot([edge(2.4), target()]);
    const next = snapshot([edge(1.5), edge(1, "new")]);
    const diff = Audit.diff(before, next);

    const artifacts = {
      before: new Map([captured(before, [box, box], {}, 1)]),
      after: new Map([captured(next, [box, box], {}, 2)]),
    };

    const document = parse(Audit.formatHtml(diff, { artifacts }));

    expect(
      [...document.querySelectorAll(".compare .shot")].map((shot) => [
        shot.querySelector("figcaption b")?.textContent,
        shot.querySelector("img")?.getAttribute("src"),
        // Each side's boxes are numbered as the changes they are of: added, worsened, removed.
        new Set([...shot.querySelectorAll("a.box")].map((each) => each.getAttribute("href"))),
      ]),
    ).toEqual([
      ["Before", dataOf(png(1)), new Set(["#s0-f2", "#s0-f3"])],
      ["After", dataOf(png(2)), new Set(["#s0-f1", "#s0-f2"])],
    ]);
    expect(document.querySelectorAll(".compare input[type=range]")).toHaveLength(1);
    expect(texts(document, ".compare button[data-view]")).toEqual(["Side by side", "Overlay"]);

    // A change on both sides has a crop and a link for each.
    const worsened = document.querySelector("[data-status=worsened]");

    expect(texts(document, "[data-status=worsened] .locate a")).toEqual([
      "Show before",
      "Show after",
    ]);
    expect(
      [...(worsened?.querySelectorAll(".crop") ?? [])].map((crop) => [
        crop.querySelector("figcaption")?.textContent,
        crop.querySelector("img")?.getAttribute("src"),
      ]),
    ).toEqual([
      ["Before", dataOf(png(1, 1))],
      ["After", dataOf(png(2, 1))],
    ]);

    // A diff read back from its JSON holds copies of its findings: each is found on its side
    // all the same.
    const decoded = Schema.decodeSync(Audit.PageDiffJson)(
      Schema.encodeSync(Audit.PageDiffJson)(diff),
    );

    expect(Audit.formatHtml(decoded, { artifacts })).toBe(Audit.formatHtml(diff, { artifacts }));

    // One side alone is a screenshot with nothing to compare it to.
    const alone = parse(Audit.formatHtml(diff, { artifacts: { after: artifacts.after } }));

    expect(alone.querySelectorAll(".shot")).toHaveLength(1);
    expect(alone.querySelectorAll("input[type=range], button[data-view]")).toHaveLength(0);

    // One set of captures serves both sides where they are named apart, as `compare` names them.
    const named = Audit.diff(
      snapshot([], { name: "menu (before)" }),
      snapshot([], { name: "menu (after)" }),
    );

    const both = new Map([captured(named.before, [], {}, 3), captured(named.after, [], {}, 4)]);

    expect(
      [...parse(Audit.formatHtml(named, { artifacts: both })).querySelectorAll(".shot img")].map(
        (image) => image.getAttribute("src"),
      ),
    ).toEqual([dataOf(png(3)), dataOf(png(4))]);
  });

  it("shows each page of a report's diff with its own side's screenshots", () => {
    const before = new Map(
      report.snapshots.map((each, index) => captured(each, [], {}, 10 + index)),
    );

    const added = snapshot([edge(2)], { name: "home", page: { ...page, where: "/" } });
    const next = Audit.report([...after.snapshots, added]);

    const shots = new Map(
      next.snapshots.map((each, index) => captured(each, [box], {}, 20 + index)),
    );

    const document = parse(
      Audit.formatHtml(Audit.diff(report, next), { artifacts: { before, after: shots } }),
    );

    expect(
      [...document.querySelectorAll("[data-section]")].map((section) => [
        section.querySelector("h2")?.textContent,
        [...section.querySelectorAll(".shot img")].map((image) => image.getAttribute("src")),
      ]),
    ).toEqual([
      ["account · dark", [dataOf(png(10)), dataOf(png(20))]],
      ["account · light", [dataOf(png(11)), dataOf(png(21))]],
      ["home · light", [dataOf(png(22))]],
    ]);
    // A page that was added shows its findings as added, boxed on its own screenshot.
    expect(texts(document, "#s2 [data-status=added] .subject")).toEqual(["#save"]);
    expect(document.querySelectorAll("#s2 a.box")).toHaveLength(1);
  });

  it("links a video and a trace by http, https or a path, and nothing else", () => {
    const badges = (media: Audit.MediaAttachment) => {
      const taken = snapshot();

      return [
        ...parse(
          Audit.formatHtml(taken, { artifacts: new Map([captured(taken, [], media)]) }),
        ).querySelectorAll(".badge"),
      ].map((badge) => [badge.tagName, badge.getAttribute("href"), badge.textContent]);
    };

    expect(badges({})).toEqual([]);
    expect(badges({ video: "videos/run 1.webm", trace: "https://ci.example/trace.zip" })).toEqual([
      ["A", "videos/run 1.webm", "Video: videos/run 1.webm"],
      ["A", "https://ci.example/trace.zip", "Trace: https://ci.example/trace.zip"],
    ]);

    // A browser drops tabs, line breaks and the spaces before an address when it reads one.
    for (const unsafe of [
      // oxlint-disable-next-line no-script-url -- the address the document is held to refuse
      "javascript:alert(1)",
      " JaVa\tScRiPt:alert(1)",
      "java\nscript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "//attacker.example/trace.zip",
      "\\\\attacker.example\\trace.zip",
      "/\\attacker.example/trace.zip",
    ]) {
      expect(badges({ video: unsafe })).toEqual([["SPAN", null, `Video: ${unsafe}`]]);
    }
  });

  it("refuses unsafe image paths, mismatched subject kinds, and invalid viewport geometry", () => {
    const withMeta = (
      meta: Partial<Audit.SnapshotArtifacts>,
      opts?: { readonly base?: string },
    ) => {
      const captured: Audit.LoadedSnapshotArtifacts = {
        meta: {
          version: 1,
          key: one.key,
          name: one.name,
          viewport: meta.viewport ?? { width: 1280, height: 800 },
          pageImage: meta.pageImage ?? "account.page.png",
          findings: meta.findings ?? [],
          video: null,
          trace: null,
        },
        pagePng: null,
        findingPngs: new Map(),
      };

      const bundle: Audit.ArtifactBundle = new Map([[one.key, captured]]);

      return parse(Audit.formatHtml(one, { artifacts: bundle, links: opts?.base ?? "" }));
    };

    // Traversal, protocol-relative URLs and remote base URLs produce no image element.
    expect(withMeta({ pageImage: "../../private.png" }).querySelector("figure.shot")).toBeNull();
    expect(
      withMeta({ pageImage: "//attacker.example/p.png" }).querySelector("figure.shot"),
    ).toBeNull();
    expect(
      withMeta({}, { base: "https://attacker.example/shots" }).querySelector("figure.shot"),
    ).toBeNull();
    expect(withMeta({}, { base: "//attacker.example" }).querySelector("figure.shot")).toBeNull();

    // Id("save") and Selector("#save") share a label but are structurally distinct subjects.
    const wrongKind = withMeta({
      findings: [
        {
          index: 0,
          subject: Subject.cases.Selector.make({ selector: "#save" }),
          box: { x: 10, y: 10, width: 80, height: 32 },
          image: "crop.png",
        },
      ],
    });

    expect(wrongKind.querySelectorAll("svg.boxes a.box")).toHaveLength(0);
    expect(wrongKind.querySelectorAll(".crops img")).toHaveLength(0);

    // Zero, negative, or non-finite viewport dimensions omit the screenshot figure entirely.
    expect(
      withMeta({ viewport: { width: 0, height: 800 } }).querySelector("figure.shot"),
    ).toBeNull();
    expect(
      withMeta({ viewport: { width: 1280, height: -10 } }).querySelector("figure.shot"),
    ).toBeNull();
    expect(
      withMeta({ viewport: { width: Number.NaN, height: 800 } }).querySelector("figure.shot"),
    ).toBeNull();
  });

  it("runs one script, the one its policy names by its hash", () => {
    const html = Audit.formatHtml(one);
    const [, script] = /<script>([\s\S]*?)<\/script>/.exec(html) ?? [];

    const hash = createHash("sha256")
      .update(script ?? "")
      .digest("base64");

    expect(script?.length).toBeGreaterThan(1000);
    expect(
      parse(html)
        .querySelector("meta[http-equiv=Content-Security-Policy]")
        ?.getAttribute("content"),
    ).toBe(
      `script-src 'sha256-${hash}'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'`,
    );
  });
});

describe("what a page names, in the document", () => {
  // Each ends the text or the attribute it is in where one is not escaped: a tag, both quotes,
  // an attribute that runs a script, the end of the document's own script and style.
  const hostile =
    `"><script>alert(1)</script><img src=x onerror="alert(2)">'` +
    ` onmouseover='alert(3)' </script></style></title><svg onload=alert(4)>&lt;`;

  const elements = (html: string) =>
    [...parse(html).querySelectorAll("*")].map((element) => ({
      tag: element.tagName.toLowerCase(),
      attributes: [...element.attributes].map((attribute) => attribute.name),
    }));

  const observations: ReadonlyArray<Observation> = [
    {
      subject: Subject.cases.Selector.make({ selector: hostile }),
      finding: new F.Target({
        at: hostile,
        message: hostile,
        pseudo: hostile,
        wcag: [hostile],
        pointer: "fine",
        required: 24,
        reached: 3,
        reason: F.TargetReason.cases.Crowded.make({ crowder: hostile }),
      }),
    },
    {
      subject: Subject.cases.Id.make({ id: hostile }),
      finding: new F.Motion({
        at: hostile,
        message: hostile,
        pseudo: null,
        wcag: [],
        property: hostile,
        from: hostile,
        to: null,
        duration: 1,
        reason: F.MotionReason.cases.Recorded.make({}),
      }),
    },
  ];

  const fields = (name: string, where: string) => ({
    name,
    host: hostile,
    page: { ...page, where, reducedMotion: true },
    options: resolveOptions({ exclude: hostile, checkedByEye: { [hostile]: ["edge"] } }),
    statements: StatementCoverage.cases.Unread.make({ because: hostile }),
  });

  const first = snapshot(observations, fields(hostile, hostile));
  const second = snapshot(observations, fields(`${hostile}2`, `${hostile}2`));

  const changed = snapshot(
    [
      observations[0] ?? target(),
      { subject: Subject.cases.Id.make({ id: hostile }), finding: target().finding },
    ],
    {
      ...fields(hostile, `${hostile}3`),
      host: `${hostile}3`,
    },
  );

  const bundle = new Map(
    [first, second, changed].map((taken) =>
      captured(taken, [box, box], { video: hostile, trace: `javascript:${hostile}` }),
    ),
  );

  const options = { title: hostile, artifacts: bundle };

  it.each([
    { kind: "a snapshot", artifact: first },
    { kind: "a report", artifact: Audit.report([first, second]) },
    { kind: "a page's diff", artifact: Audit.diff(first, changed) },
    {
      kind: "a report's diff",
      artifact: Audit.diff(Audit.report([first, second]), Audit.report([changed])),
    },
  ])("is text in $kind, whatever it holds", ({ artifact }) => {
    const plain = elements(Audit.formatHtml(snapshot()));
    const known = new Set(plain.map(({ tag }) => tag));

    for (const links of [undefined, hostile]) {
      const html = Audit.formatHtml(artifact, { ...options, links });
      const found = elements(html);
      const document = parse(html);

      // The same elements a document of no page's strings has, the screenshots' aside, and no
      // attribute a page named: none runs a script, and one script and one stylesheet remain.
      expect(
        [...new Set(found.map(({ tag }) => tag))].filter((tag) => !known.has(tag)).sort(),
      ).toEqual(
        expect.not.arrayContaining(["script", "iframe", "object", "embed", "base", "form", "link"]),
      );
      expect(
        found.flatMap(({ attributes }) => attributes).filter((name) => /^on/i.test(name)),
      ).toEqual([]);
      expect(document.querySelectorAll("script")).toHaveLength(1);
      expect(document.querySelectorAll("style")).toHaveLength(1);
      expect(document.querySelectorAll("img[src=x], svg[onload], [onmouseover]")).toHaveLength(0);
      expect(
        [...document.querySelectorAll("[href], [src]")].flatMap((element) => {
          const address = element.getAttribute("href") ?? element.getAttribute("src") ?? "";

          return /^\s*(?:javascript|data:text|vbscript)/i.test(address) ? [address] : [];
        }),
      ).toEqual([]);

      // And each string is read back whole, as the text it was.
      expect(document.title).toBe(hostile);
      expect(texts(document, "h1")).toEqual([hostile.replaceAll(/\s+/g, " ").trim()]);
      expect(
        [...document.querySelectorAll(".message")].map((message) => message.textContent),
      ).toContain(hostile);
      expect(
        [...document.querySelectorAll(".subject")].map((subject) => subject.textContent),
      ).toContain(`${hostile}${hostile}`);
      expect(document.querySelector("[data-card]")?.getAttribute("data-page")).toBe(hostile);
      expect(html).not.toContain("<script>alert(1)");
      expect(html).not.toContain("<img src=x");
      expect(html).not.toContain("<svg onload");
    }
  });

  it("is seen by the parser where it is written as markup, so the check above can fail", () => {
    const html = Audit.formatHtml(first).replace(
      "&lt;script&gt;alert(1)&lt;/script&gt;",
      "<script>alert(1)</script>",
    );

    expect(parse(html).querySelectorAll("script").length).toBeGreaterThan(1);
  });
});

const node = NodeServices.layer;

const statements = Audit.StatementsRead.cases.Unread.make({ because: "no build" });

const encodeResponse = Schema.encodeSync(ResponseJson);

// A page as the JSON a host answers in, whose screenshots are the bytes above: what a run of
// `layerArtifactsFile` writes is then the files a real run would.
const hosted = (observations: ReadonlyArray<Observation>, seed: number) =>
  Layer.merge(
    Layer.succeed(Audit.Statements)({ read: Effect.succeed(statements) }),
    Layer.succeed(Audit.Host)({
      name: "seeded",
      run: () =>
        Effect.sync(() =>
          encodeResponse(
            Response.cases.Measured.make({
              page,
              viewport,
              observations,
              boxes: observations.map(() => box),
              coverage: coverageOf({}, page, statementCoverageOf(statements)),
            }),
          ),
        ),
      screenshot: (rect) => Effect.succeed(rect === undefined ? png(seed) : png(seed, 1)),
    }),
  );

const recordedIn = (directory: string, observations: ReadonlyArray<Observation>, seed: number) =>
  Audit.snapshot("account").pipe(
    Effect.provide(Layer.merge(hosted(observations, seed), Audit.layerArtifactsFile(directory))),
  );

const temporary = Effect.flatMap(FileSystem.FileSystem, (fileSystem) =>
  fileSystem.makeTempDirectoryScoped({ prefix: "strict-css-audit-html-" }),
);

describe("writeHtml", () => {
  it.effect("writes the document with the screenshots of a directory, held or linked", () =>
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const root = yield* temporary;
      const shots = path.join(root, "shots");
      const taken = yield* recordedIn(shots, [edge(2.4)], 7);
      const file = path.join(root, "made/for/it/report.html");

      yield* Audit.writeHtml(file, taken, { artifacts: shots, title: "Nightly" });

      const held = yield* fileSystem.readFileString(file);
      const document = parse(held);

      expect(held).toBe(
        `${Audit.formatHtml(taken, { artifacts: yield* Audit.readArtifacts(shots), title: "Nightly" })}\n`,
      );
      expect(document.title).toBe("Nightly");
      expect(document.querySelector(".frame img")?.getAttribute("src")).toBe(dataOf(png(7)));
      expect(document.querySelector(".crop img")?.getAttribute("src")).toBe(dataOf(png(7, 1)));
      expect(document.querySelectorAll("a.box")).toHaveLength(1);
      expect(yield* fileSystem.readDirectory(path.dirname(file))).toEqual(["report.html"]);

      // Linked, each image is where it was written, from where the document is.
      yield* Audit.writeHtml(file, taken, { artifacts: shots, embed: false });

      const slug = fileNameOf(taken.key).slice(0, -".json".length);
      const linked = parse(yield* fileSystem.readFileString(file));

      const sources = [...linked.querySelectorAll("img")].map(
        (image) => image.getAttribute("src") ?? "",
      );

      expect(sources).toEqual([
        `../../../shots/${slug}.page.png`,
        `../../../shots/${slug}.finding-0.png`,
      ]);

      for (const source of sources) {
        expect(yield* fileSystem.exists(path.resolve(path.dirname(file), source))).toBe(true);
      }
    }).pipe(Effect.provide(node)),
  );

  it.effect("reads each side of a diff from its own directory", () =>
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const root = yield* temporary;
      const before = yield* recordedIn(path.join(root, "before"), [edge(2.4)], 1);
      const after = yield* recordedIn(path.join(root, "after"), [edge(1.5)], 2);
      const file = path.join(root, "diff.html");

      const artifacts = { before: path.join(root, "before"), after: path.join(root, "after") };

      const sources = Effect.map(fileSystem.readFileString(file), (html) =>
        [...parse(html).querySelectorAll(".shot img")].map((image) => image.getAttribute("src")),
      );

      yield* Audit.writeHtml(file, Audit.diff(before, after), { artifacts });

      expect(yield* sources).toEqual([dataOf(png(1)), dataOf(png(2))]);

      // Linked, each side's image is in its own directory, from where the document is.
      yield* Audit.writeHtml(file, Audit.diff(before, after), { artifacts, embed: false });

      const slug = fileNameOf(before.key).slice(0, -".json".length);

      expect(yield* sources).toEqual([`before/${slug}.page.png`, `after/${slug}.page.png`]);
    }).pipe(Effect.provide(node)),
  );

  it.effect("fails with the directory it cannot read, and writes nothing", () =>
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const root = yield* temporary;
      const file = path.join(root, "report.html");
      const absent = path.join(root, "absent");

      const error = yield* Effect.flip(Audit.writeHtml(file, snapshot(), { artifacts: absent }));

      expect(error).toBeInstanceOf(Audit.AuditReportError);
      expect(
        Audit.AuditReportErrorReason.guards.Unreadable(error.reason) && error.reason.path,
      ).toBe(absent);
      expect(yield* fileSystem.exists(file)).toBe(false);

      // A path that cannot hold a file fails as any artifact's does.
      yield* fileSystem.writeFileString(path.join(root, "taken"), "");

      const unwritable = yield* Effect.flip(
        Audit.writeHtml(path.join(root, "taken/report.html"), snapshot()),
      );

      expect(unwritable.reason._tag).toBe("Unwritable");
    }).pipe(Effect.provide(node)),
  );
});

// One run of the command: what it printed and the exit code it left.
const cli = (...given: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const before = process.exitCode;
    const logged = (yield* TestConsole.logLines).length;
    const erred = (yield* TestConsole.errorLines).length;

    yield* Command.runWith(command, { version: "0.0.0" })(given);

    const code = process.exitCode;

    process.exitCode = before;

    return {
      code,
      out: (yield* TestConsole.logLines).slice(logged).join("\n"),
      err: (yield* TestConsole.errorLines).slice(erred).join("\n"),
    };
  }).pipe(Effect.provide(Layer.merge(evaluator, node)));

describe("strict-css audit --format html", () => {
  const files = Effect.gen(function* () {
    const path = yield* Path.Path;
    const root = yield* temporary;
    const before = path.join(root, "before.json");
    const after = path.join(root, "after.json");

    const shots = {
      before: path.join(root, "shots/before"),
      after: path.join(root, "shots/after"),
    };

    yield* Audit.writeSnapshot(before, yield* recordedIn(shots.before, [edge(2.4)], 1));
    yield* Audit.writeSnapshot(after, yield* recordedIn(shots.after, [edge(1.5), target()], 2));

    return { root, before, after, shots };
  });

  it.effect("report prints the document, with the screenshots of --artifacts", () =>
    Effect.gen(function* () {
      const { before, shots } = yield* files;
      const taken = yield* Audit.readSnapshot(before);
      const plain = yield* cli("audit", "report", before, "--format", "html");

      expect(plain).toEqual({ code: undefined, out: Audit.formatHtml(taken), err: "" });

      const shown = yield* cli(
        "audit",
        "report",
        before,
        "--format",
        "html",
        "--artifacts",
        shots.before,
      );

      const document = parse(shown.out);

      expect(shown).toMatchObject({ code: undefined, err: "" });
      expect(document.querySelector(".frame img")?.getAttribute("src")).toBe(dataOf(png(1)));
      expect(document.querySelectorAll("a.box")).toHaveLength(1);
    }).pipe(Effect.provide(node)),
  );

  it.effect(
    "diff prints both sides' screenshots, and still exits with what the policy refuses",
    () =>
      Effect.gen(function* () {
        const { before, after, shots } = yield* files;

        const refused = yield* cli(
          "audit",
          "diff",
          before,
          after,
          "--format",
          "html",
          "--before-artifacts",
          shots.before,
          "--after-artifacts",
          shots.after,
        );

        const document = parse(refused.out);

        expect(refused.code).toBe(1);
        expect(refused.err.split("\n")).toEqual([
          "Refused (3)",
          "  UncheckedStatements  account · light: the build's statements were not checked: no build",
          "  Worsened             account · light: a finding worsened: #save Edge.LowContrast",
          "  Added                account · light: a finding was added: #nav Target.Undersized",
        ]);
        expect(
          [...document.querySelectorAll(".compare .shot img")].map((image) =>
            image.getAttribute("src"),
          ),
        ).toEqual([dataOf(png(1)), dataOf(png(2))]);
        expect(document.querySelectorAll(".compare input[type=range]")).toHaveLength(1);

        const allowed = yield* cli(
          "audit",
          "diff",
          before,
          after,
          "--format",
          "html",
          "--after-artifacts",
          shots.after,
          "--allow",
          "Worsened",
          "--allow",
          "Added",
          "--allow-unchecked-statements",
        );

        expect(allowed).toMatchObject({ code: undefined, err: "" });
        expect(parse(allowed.out).querySelectorAll(".shot img")).toHaveLength(1);
      }).pipe(Effect.provide(node)),
  );

  it.effect("says of a directory it cannot read, and of screenshots no other format shows", () =>
    Effect.gen(function* () {
      const { root, before, after, shots } = yield* files;
      const absent = `${root}/absent`;

      const unread = yield* cli(
        "audit",
        "report",
        before,
        "--format",
        "html",
        "--artifacts",
        absent,
      );

      expect(unread).toMatchObject({ code: 1, out: "" });
      expect(unread.err).toContain(`strict-css: Unreadable audit artifact at ${absent}: `);
      expect(
        yield* cli(
          "audit",
          "diff",
          before,
          after,
          "--format",
          "html",
          "--before-artifacts",
          shots.before,
          "--after-artifacts",
          absent,
        ),
      ).toMatchObject({ code: 1, out: "" });
      expect(yield* cli("audit", "report", before, "--artifacts", shots.before)).toEqual({
        code: 1,
        out: "",
        err: "strict-css: --artifacts is read by --format html alone, and --format is text.",
      });
      expect(
        yield* cli(
          "audit",
          "diff",
          before,
          after,
          "--format",
          "json",
          "--after-artifacts",
          shots.after,
        ),
      ).toEqual({
        code: 1,
        out: "",
        err: "strict-css: --after-artifacts is read by --format html, text and markdown, and --format is json.",
      });
    }).pipe(Effect.provide(node)),
  );
});
