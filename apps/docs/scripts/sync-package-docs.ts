import { mkdir, readFile, rm, writeFile } from "node:fs/promises";

import { z } from "zod";

import { families } from "../../effect-ui-gallery/src/catalog.ts";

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
  const readme = await readFile(new URL(`packages/${name}/README.md`, root), "utf8");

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

// The Effect UI section: a reference of the components, generated from the gallery's catalog.
// Each example is a file of `@kutur-kit/effect-ui` that its typecheck compiles and its tests
// draw. The package's README, a page of its own, is the guide.
const uiOutput = new URL("effect-ui/", generated);

await rm(uiOutput, { recursive: true, force: true });

await mkdir(uiOutput, { recursive: true });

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
        [
          `\`@kutur-kit/effect-ui/${page}\``,
          components.length > 0 ? ` exports effect/ui/kit's ${code(components)} and` : "",
          ` draws ${code(functions)}. \`@kutur-kit/effect-ui/${page}.css\` holds its recipes.`,
        ].join(""),
        how,
        fenced(shown),
        `[Gallery page](${gallery}/${page}.ts) · [Source](${repository}/packages/effect-ui/src/components/${page}.ts)`,
      ]
        .filter((part) => part !== "")
        .join("\n\n");
    }),
  );

  await writeFile(
    new URL(`${slug(family.name)}.mdx`, uiOutput),
    `---\ntitle: ${JSON.stringify(family.name)}\ndescription: ${JSON.stringify(family.summary)}\n---\n\n${sections.join("\n\n")}\n`,
  );
}

await writeFile(
  new URL("index.mdx", uiOutput),
  [
    "---",
    'title: "Effect UI components"',
    'description: "The components of @kutur-kit/effect-ui by family, each with an example."',
    "---",
    "",
    "[`@kutur-kit/effect-ui`](/docs/packages/effect-ui) draws effect/ui/kit's components with [`@kutur-kit/strict-css`](/docs/packages/strict-css). Its page says how to install it, add the Vite preset and theme it.",
    "",
    "Each component has a module, `@kutur-kit/effect-ui/<name>`, which exports effect/ui/kit's component unchanged and a function for each element it draws. A function takes the view's `h` and the parts the component hands its view, and returns the element, so you chain the children. Props, events and keyboard behaviour are effect/ui/kit's. `@kutur-kit/effect-ui/<name>.css` holds the recipes, whose contracts an app's override is made for.",
    "",
    "Every example is a view function of an app: its state arrives as arguments, and the messages it sends are the app's. The package's tests compile each one and draw it.",
    "",
    "The gallery, an app in the repository, shows every component in each of its states. Run it with `pnpm --filter @kutur-kit/effect-ui-gallery dev`.",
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
          `| [${title}](/docs/effect-ui/${slug(family.name)}#${title.toLowerCase()}) | ${summary} |`,
      ),
      "",
    ]),
  ].join("\n"),
);

await writeFile(
  new URL("meta.json", uiOutput),
  JSON.stringify({
    title: "Effect UI components",
    pages: ["index", ...families.map((family) => slug(family.name))],
  }),
);
