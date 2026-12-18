import { mkdir, readFile, rm, writeFile } from "node:fs/promises";

import { z } from "zod";

import { families } from "../../effect-ui-gallery/src/catalog.ts";
import { writeUi } from "./ui.ts";

await writeUi();

// Descriptions come from each package's `package.json`, so the docs, the home
// page and npm show the same text.
const packages = [
  { name: "access", group: "libraries" },
  { name: "assets", group: "libraries" },
  { name: "audit", group: "libraries" },
  { name: "effect-ui", group: "libraries" },
  { name: "strict-css", group: "libraries" },
  { name: "oxc", group: "tools" },
  { name: "strict", group: "tools" },
  { name: "tsconfig", group: "tools" },
] as const;

const root = new URL("../../../", import.meta.url);

const content = new URL("../content/", import.meta.url);

const generated = new URL("docs/", content);

const demos = new URL("../src/demos/", import.meta.url);

const Manifest = z.object({ name: z.string(), description: z.string() });

const pages = await Promise.all(
  packages.map(async ({ name, group }) => {
    const manifest = Manifest.parse(
      JSON.parse(await readFile(new URL(`packages/${name}/package.json`, root), "utf8")),
    );

    return { name, group, title: manifest.name, description: manifest.description };
  }),
);

// Both output directories hold generated pages only. Each is emptied first: the page of a package
// that was renamed or removed would otherwise stay on disk and in the built site.
const packageOutput = new URL("packages/", generated);

await rm(packageOutput, { recursive: true, force: true });

await mkdir(packageOutput, { recursive: true });

for (const { name, title, description } of pages) {
  const intro = await readFile(new URL(`packages/${name}/README.md`, root), "utf8");

  // Keep the published section links stable when the package splits its reference out.
  const readme =
    name === "strict-css"
      ? intro.replaceAll("./reference.md#", "#").replaceAll("./reference.md", "#modules") +
        "\n" +
        (await readFile(new URL("packages/strict-css/reference.md", root), "utf8")).replace(
          /^# [^\n]+\n/,
          "",
        )
      : intro;

  await writeFile(
    new URL(`${name}.md`, packageOutput),
    // JSON strings are valid YAML scalars, so titles such as `@kutur-kit/access` need no escaping.
    `---\ntitle: ${JSON.stringify(title)}\ndescription: ${JSON.stringify(description)}\n---\n${readme.replace(/^# [^\n]+\n/, "")}`,
  );
}

await writeFile(
  new URL("meta.json", packageOutput),
  JSON.stringify({ title: "Package reference", pages: pages.map(({ name }) => name) }),
);

const cards = (group: string) =>
  [
    "<Cards>",
    ...pages
      .filter((page) => page.group === group)
      .map(
        ({ name, title, description }) =>
          `  <Card title="${title}" href="/docs/packages/${name}">\n    ${description}\n  </Card>`,
      ),
    "</Cards>",
  ].join("\n");

const index = await readFile(new URL("index.mdx", content), "utf8");

await writeFile(
  new URL("index.mdx", generated),
  index
    .replace("<!-- packages:libraries -->", cards("libraries"))
    .replace("<!-- packages:tools -->", cards("tools")),
);

const guideOutput = new URL("guides/", generated);

await rm(guideOutput, { recursive: true, force: true });

await mkdir(guideOutput, { recursive: true });

for (const [slug, demo, invocation] of [
  [
    "permissions",
    "permission",
    'permissionDemo({ userId: "ada", mode: "require", restricted: false })',
  ],
  ["storage", "storage", 'storageDemo("Hello from Kit")'],
]) {
  const template = await readFile(new URL(`guides/${slug}.mdx`, content), "utf8");
  const code = await readFile(new URL(`${demo}.ts`, demos), "utf8");

  const snippet =
    "\n```ts\n" + code + "\nEffect.runPromise(" + invocation + ").then(console.log);\n```\n";

  await writeFile(
    new URL(`${slug}.mdx`, guideOutput),
    template.replace(`<!-- demo:${demo} -->`, snippet),
  );
}

await writeFile(
  new URL("meta.json", guideOutput),
  JSON.stringify({ title: "Hands-on guides", pages: ["permissions", "storage"] }),
);

// The Effect UI section: guides from templates in `content/effect-ui`, and a reference of the
// components generated from the gallery's catalog. Every TypeScript block is a file of
// `@kutur-kit/ui` that its typecheck compiles and its tests run, embedded where a
// template says `<!-- demo: path -->`.
const uiOutput = new URL("effect-ui/", generated);

const componentOutput = new URL("components/", uiOutput);

await rm(uiOutput, { recursive: true, force: true });

await mkdir(componentOutput, { recursive: true });

const repository = "https://github.com/kutur-labs/kit/blob/main";

// The gallery is an app of the repository with no address of its own yet, so a component links
// to the source of its gallery page. Point this at the gallery once it is deployed, and the
// links at `${gallery}/${page}`.
const gallery = `${repository}/apps/effect-ui-gallery/src/pages`;

// Text from a comment as MDX reads it: outside a code span, `<` would open an element and `{`
// an expression.
const prose = (text: string) =>
  text
    .split(/(`[^`]*`)/)
    .map((part, index) => (index % 2 === 1 ? part : part.replace(/[<{]/g, "\\$&")))
    .join("");

// A file as its leading comment, which says what it shows, and the code under it.
const example = async (path: string) => {
  const source = await readFile(new URL(path, root), "utf8");
  const [, comment = "", code = source] = /^((?:\/\/.*\n)+)\n?([\s\S]*)$/.exec(source) ?? [];

  return {
    about: prose(
      comment
        .replace(/^\/\/ ?/gm, "")
        .replace(/\n/g, " ")
        .trim(),
    ),
    code,
  };
};

const fenced = (code: string) => "```ts\n" + code + "```";

// The install command the package's README shows.
const install = /```sh\n[\s\S]*?```/.exec(
  await readFile(new URL("packages/effect-ui/README.md", root), "utf8"),
)?.[0];

if (install === undefined) {
  throw new Error("packages/effect-ui/README.md has no install command.");
}

const guides = ["index", "design-system", "theming", "styling", "accessibility"];

for (const guide of guides) {
  const template = await readFile(new URL(`effect-ui/${guide}.mdx`, content), "utf8");

  const demos = await Promise.all(
    Array.from(template.matchAll(/^<!-- demo: (\S+) -->$/gm), async ([marker, path = ""]) => {
      const { about, code } = await example(path);

      return [marker, `${about}\n\n${fenced(code)}`] as const;
    }),
  );

  await writeFile(
    new URL(`${guide}.mdx`, uiOutput),
    demos.reduce(
      (page, [marker, block]) => page.replace(marker, () => block),
      template.replace("<!-- install -->", () => install),
    ),
  );
}

await writeFile(
  new URL("meta.json", uiOutput),
  JSON.stringify({ title: "Kutur UI", pages: [...guides, "components"] }),
);

const slug = (name: string) => name.toLowerCase().replaceAll(" ", "-");

// What a component's module draws: the functions it exports whose names start with a capital, in
// source order, and effect/ui/kit's components it exports unchanged.
const exportsOf = async (module: string) => {
  const source = await readFile(
    new URL(`packages/effect-ui/src/components/${module}.ts`, root),
    "utf8",
  );

  return {
    components: Array.from(
      source.matchAll(/^export \{ ([\w, ]+) \} from "effect\/ui\/kit\/\w+";$/gm),
      ([, names = ""]) => names.split(", "),
    )
      .flat()
      .filter((name) => /^[A-Z]/.test(name)),
    functions: Array.from(source.matchAll(/^export const ([A-Z]\w*) =/gm), ([, name = ""]) => name),
  };
};

const code = (names: ReadonlyArray<string>) => names.map((name) => `\`${name}\``).join(", ");

for (const family of families) {
  const sections = await Promise.all(
    family.pages.map(async ({ page, title, summary }) => {
      const { about, code: shown } = await example(`packages/effect-ui/test/usage/${page}.ts`);
      const { components, functions } = await exportsOf(page);

      // The example's comment opens with the component's name and a sentence on what it is, which
      // the heading and the catalog's sentence under it say. What follows it says how the example
      // works, and is all that is shown of it.
      const [, how = ""] = /^[\s\S]*?\.\s+(?=[A-Z`])([\s\S]*)$/.exec(about) ?? [];

      return [
        `## ${title}`,
        summary,
        `<GalleryPreview page="${page}" title="${title}" />`,
        [
          `Import ${code(functions)} from \`@kutur-kit/ui/${page}\`.`,
          components.length > 0
            ? ` The module also re-exports ${code(components)} from Effect UI.`
            : "",
          ` Import recipes from \`@kutur-kit/ui/${page}.css\`.`,
        ].join(""),
        how,
        fenced(shown),
        `[Gallery source](${gallery}/${page}.ts) · [Source](${repository}/packages/effect-ui/src/components/${page}.ts)`,
      ]
        .filter((part) => part !== "")
        .join("\n\n");
    }),
  );

  await writeFile(
    new URL(`${slug(family.name)}.mdx`, componentOutput),
    `---\ntitle: ${JSON.stringify(family.name)}\ndescription: ${JSON.stringify(family.summary)}\n---\n\n${sections.join("\n\n")}\n`,
  );
}

await writeFile(
  new URL("index.mdx", componentOutput),
  [
    "---",
    'title: "All components"',
    'description: "The components of @kutur-kit/ui by family, each with an example."',
    "---",
    "",
    "Import components from `@kutur-kit/ui/<name>`. Effect UI manages props, events and keyboard behavior. Pass the view’s `h` and the component parts to the styled functions, then chain children on the returned element. Import recipes and override contracts from `@kutur-kit/ui/<name>.css`.",
    "",
    "Choose a component to try its examples. Use the example menu to switch variants and Reset to start over. Each preview shows the relevant call. The TypeScript example below it shows how to use the component in a view.",
    "",
    "To explore component states locally, run `pnpm --filter @kutur-kit/effect-ui-gallery dev` from the repository root.",
    "",
    ...families.flatMap((family) => [
      `## ${family.name}`,
      "",
      family.summary,
      "",
      "| Component | What it is |",
      "| --- | --- |",
      ...family.pages.map(
        ({ title, summary }) =>
          `| [${title}](/docs/effect-ui/components/${slug(family.name)}#${title.toLowerCase()}) | ${summary} |`,
      ),
      "",
    ]),
  ].join("\n"),
);

await writeFile(
  new URL("meta.json", componentOutput),
  JSON.stringify({
    title: "Components",
    pages: ["index", ...families.map((family) => slug(family.name))],
  }),
);
