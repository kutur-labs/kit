/** The package of the drawn components, imported by module, as `@kutur-kit/effect-ui-stylex/dialog`. */
export const library = "@kutur-kit/effect-ui-stylex";

/**
 * The layers of the library's `src`. The mechanism is the StyleX plumbing in `src/mechanism`,
 * which knows no look. The design is the tokens, looks and icons, each a module of `src/design`.
 * A component is a module of `src/components`. `src/testing.ts` is the one module above them.
 */
export type Layer = "mechanism" | "design" | "component" | "testing";

/** A module of the library: its layer and its name there, such as `component` and `button`. */
export type Place = Readonly<{ layer: Layer; name: string }>;

/** The directory of `src` that holds a layer's modules. */
export const directories = {
  mechanism: "mechanism",
  design: "design",
  component: "components",
} as const satisfies Readonly<Record<Exclude<Layer, "testing">, string>>;

const components = [
  "accordion",
  "alert-dialog",
  "autocomplete",
  "avatar",
  "button",
  "calendar",
  "checkbox",
  "checkbox-group",
  "collapsible",
  "combobox",
  "date-field",
  "date-picker",
  "dialog",
  "drawer",
  "drawer-provider",
  "field",
  "fieldset",
  "file-drop",
  "form",
  "input",
  "menu",
  "menubar",
  "meter",
  "navigation-menu",
  "number-field",
  "otp-field",
  "popover",
  "preview-card",
  "progress",
  "radio-group",
  "range-calendar",
  "scroll-area",
  "select",
  "separator",
  "slider",
  "switch",
  "tabs",
  "time-field",
  "toast",
  "toggle",
  "toggle-group",
  "toolbar",
  "tooltip",
  "virtual-list",
] as const;

/**
 * The layer of each module the library exports, by the name an app imports it with: `button` for
 * `@kutur-kit/effect-ui-stylex/button`. A test derives the table from the library's
 * `package.json`, so add a module in the change that exports it.
 */
export const modules: ReadonlyMap<string, Layer> = new Map<string, Layer>([
  ...components.map((name) => [name, "component"] as const),
  ["icons", "design"],
  ["looks", "design"],
  ["tokens.stylex", "design"],
  ["compiled", "mechanism"],
  ["reset.css", "mechanism"],
  ["style", "mechanism"],
  ["vite", "mechanism"],
  ["testing", "testing"],
]);

/** A file's name without the extension of a TypeScript or JavaScript module. */
export const stem = (file: string) => file.replace(/\.(?:d\.[cm]?ts|[cm]?[jt]sx?)$/, "");

/**
 * The module a path under the library's `src` or `dist` is, or `undefined` for a path in no
 * layer. The mechanism nests, as `mechanism/internal/dev-stylesheets.ts`. A design or component
 * module is a file of its directory, so `components/internal/shared.ts` is in no layer.
 */
export const placeOf = (path: string): Place | undefined => {
  const [directory, ...below] = path.split("/");
  const name = stem(below.join("/"));

  if (below.length === 0) {
    return stem(path) === "testing" ? { layer: "testing", name: "testing" } : undefined;
  }

  if (directory === directories.mechanism) return { layer: "mechanism", name };

  if (below.length > 1) return undefined;

  if (directory === directories.design) return { layer: "design", name };

  return directory === directories.component ? { layer: "component", name } : undefined;
};

/** The module an app imports as `@kutur-kit/effect-ui-stylex/<name>`, if the library exports it. */
export const exportedPlace = (name: string): Place | undefined => {
  const layer = modules.get(name);

  return layer === undefined ? undefined : { layer, name };
};
