import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { families } from "../../effect-ui-gallery/src/catalog.ts";
import { writeUi } from "./ui.ts";

class MissingInstallCommand extends Data.TaggedError("MissingInstallCommand") {
  override get message(): string {
    return "packages/effect-ui/README.md has no install command.";
  }
}

const Manifest = Schema.fromJsonString(
  Schema.Struct({ name: Schema.String, description: Schema.String }),
);

const JsonString = Schema.fromJsonString(Schema.String);

const MetaJson = Schema.fromJsonString(
  Schema.Struct({
    title: Schema.String,
    pages: Schema.Array(Schema.String),
  }),
);

// Descriptions come from each package's `package.json`, so the docs, the home
// page and npm show the same text.
const packages = [
  { name: "access", group: "libraries" },
  { name: "assets", group: "libraries" },
  { name: "audit", group: "libraries" },
  { name: "effect-ui", group: "libraries" },
  { name: "i18n", group: "libraries" },
  { name: "strict-css", group: "libraries" },
  { name: "oxc", group: "tools" },
  { name: "strict", group: "tools" },
  { name: "tsconfig", group: "tools" },
] as const;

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

const fenced = (code: string) => "```ts\n" + code + "```";

const slug = (name: string) => name.toLowerCase().replaceAll(" ", "-");

const code = (names: ReadonlyArray<string>) => names.map((name) => `\`${name}\``).join(", ");

const encodeYamlScalar = Schema.encodeSync(JsonString);

const encodeMeta = Schema.encodeSync(MetaJson);

const main = Effect.gen(function* () {
  // @effect-diagnostics-next-line unstableApiUsage:off -- effect is pinned to 4.2.2 in pnpm-workspace.yaml.
  const fs = yield* FileSystem.FileSystem;
  // @effect-diagnostics-next-line unstableApiUsage:off -- effect is pinned to 4.2.2 in pnpm-workspace.yaml.
  const path = yield* Path.Path;

  const root = yield* path.fromFileUrl(new URL("../../../", import.meta.url));
  const content = yield* path.fromFileUrl(new URL("../content/", import.meta.url));
  const generated = path.join(content, "docs");
  const demos = yield* path.fromFileUrl(new URL("../src/demos/", import.meta.url));

  const readExample = (relativePath: string) =>
    Effect.gen(function* () {
      const source = yield* fs.readFileString(path.join(root, relativePath));
      const [, comment = "", body = source] = /^((?:\/\/.*\n)+)\n?([\s\S]*)$/.exec(source) ?? [];

      return {
        about: prose(
          comment
            .replace(/^\/\/ ?/gm, "")
            .replace(/\n/g, " ")
            .trim(),
        ),
        code: body,
      };
    });

  const exportsOf = (moduleName: string) =>
    Effect.gen(function* () {
      const source = yield* fs.readFileString(
        path.join(root, `packages/effect-ui/src/components/${moduleName}.ts`),
      );

      return {
        components: Array.from(
          source.matchAll(/^export \{ ([\w, ]+) \} from "effect\/ui\/kit\/\w+";$/gm),
          ([, names = ""]) => names.split(", "),
        )
          .flat()
          .filter((name) => /^[A-Z]/.test(name)),
        functions: Array.from(
          source.matchAll(/^export const ([A-Z]\w*) =/gm),
          ([, name = ""]) => name,
        ),
      };
    });

  yield* writeUi;

  const pages = yield* Effect.forEach(packages, ({ name, group }) =>
    Effect.gen(function* () {
      const raw = yield* fs.readFileString(path.join(root, `packages/${name}/package.json`));
      const manifest = yield* Schema.decodeEffect(Manifest)(raw);

      return { name, group, title: manifest.name, description: manifest.description };
    }),
  );

  // Both output directories hold generated pages only. Each is emptied first: the page of a package
  // that was renamed or removed would otherwise stay on disk and in the built site.
  const packageOutput = path.join(generated, "packages");

  yield* fs.remove(packageOutput, { recursive: true, force: true });
  yield* fs.makeDirectory(packageOutput, { recursive: true });

  for (const { name, title, description } of pages) {
    const intro = yield* fs.readFileString(path.join(root, `packages/${name}/README.md`));

    // Keep the published section links stable when the package splits its reference out.
    const readme =
      name === "strict-css"
        ? intro.replaceAll("./reference.md#", "#").replaceAll("./reference.md", "#modules") +
          "\n" +
          (yield* fs.readFileString(path.join(root, "packages/strict-css/reference.md"))).replace(
            /^# [^\n]+\n/,
            "",
          )
        : intro;

    yield* fs.writeFileString(
      path.join(packageOutput, `${name}.md`),
      // JSON strings are valid YAML scalars, so titles such as `@kutur-kit/access` need no escaping.
      `---\ntitle: ${encodeYamlScalar(title)}\ndescription: ${encodeYamlScalar(description)}\n---\n${readme.replace(/^# [^\n]+\n/, "")}`,
    );
  }

  yield* fs.writeFileString(
    path.join(packageOutput, "meta.json"),
    encodeMeta({ title: "Package reference", pages: pages.map(({ name }) => name) }),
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

  const index = yield* fs.readFileString(path.join(content, "index.mdx"));

  yield* fs.writeFileString(
    path.join(generated, "index.mdx"),
    index
      .replace("<!-- packages:libraries -->", cards("libraries"))
      .replace("<!-- packages:tools -->", cards("tools")),
  );

  const guideOutput = path.join(generated, "guides");

  yield* fs.remove(guideOutput, { recursive: true, force: true });
  yield* fs.makeDirectory(guideOutput, { recursive: true });

  for (const [guideSlug, demo, invocation] of [
    [
      "permissions",
      "permission",
      'permissionDemo({ userId: "ada", mode: "require", restricted: false })',
    ],
    ["storage", "storage", 'storageDemo("Hello from Kit")'],
  ] as const) {
    const template = yield* fs.readFileString(path.join(content, `guides/${guideSlug}.mdx`));
    const demoCode = yield* fs.readFileString(path.join(demos, `${demo}.ts`));

    const snippet =
      "\n```ts\n" + demoCode + "\nEffect.runPromise(" + invocation + ").then(console.log);\n```\n";

    yield* fs.writeFileString(
      path.join(guideOutput, `${guideSlug}.mdx`),
      template.replace(`<!-- demo:${demo} -->`, snippet),
    );
  }

  yield* fs.writeFileString(
    path.join(guideOutput, "meta.json"),
    encodeMeta({ title: "Hands-on guides", pages: ["permissions", "storage"] }),
  );

  // The Effect UI section: guides from templates in `content/effect-ui`, and a reference of the
  // components generated from the gallery's catalog. Every TypeScript block is a file of
  // `@kutur-kit/ui` that its typecheck compiles and its tests run, embedded where a
  // template says `<!-- demo: path -->`.
  const uiOutput = path.join(generated, "effect-ui");
  const componentOutput = path.join(uiOutput, "components");

  yield* fs.remove(uiOutput, { recursive: true, force: true });
  yield* fs.makeDirectory(componentOutput, { recursive: true });

  const uiReadme = yield* fs.readFileString(path.join(root, "packages/effect-ui/README.md"));
  const install = /```sh\n[\s\S]*?```/.exec(uiReadme)?.[0];

  if (install === undefined) {
    return yield* new MissingInstallCommand();
  }

  const guides = ["index", "design-system", "theming", "styling", "accessibility"];

  for (const guide of guides) {
    const template = yield* fs.readFileString(path.join(content, `effect-ui/${guide}.mdx`));

    const renderedDemos = yield* Effect.forEach(
      Array.from(template.matchAll(/^<!-- demo: (\S+) -->$/gm)),
      ([marker, relativePath = ""]) =>
        Effect.map(
          readExample(relativePath),
          ({ about, code: body }) => [marker, `${about}\n\n${fenced(body)}`] as const,
        ),
    );

    yield* fs.writeFileString(
      path.join(uiOutput, `${guide}.mdx`),
      renderedDemos.reduce(
        (page, [marker, block]) => page.replace(marker, () => block),
        template.replace("<!-- install -->", () => install),
      ),
    );
  }

  yield* fs.writeFileString(
    path.join(uiOutput, "meta.json"),
    encodeMeta({ title: "Kutur UI", pages: [...guides, "components"] }),
  );

  for (const family of families) {
    const sections = yield* Effect.forEach(family.pages, ({ page, title, summary }) =>
      Effect.gen(function* () {
        const { about, code: shown } = yield* readExample(
          `packages/effect-ui/test/usage/${page}.ts`,
        );
        const { components, functions } = yield* exportsOf(page);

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

    yield* fs.writeFileString(
      path.join(componentOutput, `${slug(family.name)}.mdx`),
      `---\ntitle: ${encodeYamlScalar(family.name)}\ndescription: ${encodeYamlScalar(family.summary)}\n---\n\n${sections.join("\n\n")}\n`,
    );
  }

  yield* fs.writeFileString(
    path.join(componentOutput, "index.mdx"),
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

  yield* fs.writeFileString(
    path.join(componentOutput, "meta.json"),
    encodeMeta({
      title: "Components",
      pages: ["index", ...families.map((family) => slug(family.name))],
    }),
  );
});

// @effect-diagnostics-next-line unstableApiUsage:off -- effect is pinned to 4.2.2 in pnpm-workspace.yaml.
NodeRuntime.runMain(Effect.provide(main, NodeServices.layer));
