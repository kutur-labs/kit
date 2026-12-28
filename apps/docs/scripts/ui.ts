import { writeFile } from "node:fs/promises";

import * as Drawing from "@kutur-kit/strict-css/Drawing";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Sheet from "@kutur-kit/strict-css/Sheet";
import * as Token from "@kutur-kit/strict-css/Token";
import { field, page, surface } from "@kutur-kit/ui/looks";
import { color, palette, size } from "@kutur-kit/ui/tokens";

import { button, parts } from "@kutur-kit/ui/button.css";

// Fumadocs reads named CSS variables. Resolve the names strict-css assigned to the
// theme so the sidebar, search and prose follow the same palette as the controls.
const colors = {
  background: color.bg,
  foreground: color.fg,
  muted: color.bgSubtle,
  mutedForeground: color.fgMuted,
  raised: color.raised,
  border: color.border,
  primary: palette.accent,
  onPrimary: palette.onAccent,
  accent: color.bgHover,
  overlay: color.scrim,
};

const variables = Token.vars("docs", colors);

const theme = Token.theme(variables, colors);

const aliases = [
  [Drawing.make(Token.theme(variables, { background: color.bg })), ["background"]],
  [
    Drawing.make(Token.theme(variables, { foreground: color.fg })),
    [
      "foreground",
      "popover-foreground",
      "card-foreground",
      "secondary-foreground",
      "accent-foreground",
    ],
  ],
  [Drawing.make(Token.theme(variables, { muted: color.bgSubtle })), ["muted", "secondary"]],
  [Drawing.make(Token.theme(variables, { mutedForeground: color.fgMuted })), ["muted-foreground"]],
  [Drawing.make(Token.theme(variables, { raised: color.raised })), ["card", "popover"]],
  [Drawing.make(Token.theme(variables, { border: color.border })), ["border"]],
  [Drawing.make(Token.theme(variables, { primary: palette.accent })), ["primary", "ring"]],
  [Drawing.make(Token.theme(variables, { onPrimary: palette.onAccent })), ["primary-foreground"]],
  [Drawing.make(Token.theme(variables, { accent: color.bgHover })), ["accent"]],
  [Drawing.make(Token.theme(variables, { overlay: color.scrim })), ["overlay"]],
] as const;

const declarations = aliases.flatMap(([[className], names]) => {
  const property = Sheet.classes().find((rule) => rule.className === className)?.property;

  if (!property) throw new Error(`Missing theme property for ${names.join(", ")}`);

  return names.map((name) => `--color-fd-${name}:var(${property});`);
});

// Static class strings keep the style compiler out of the React bundle.
const defaults = {
  icon: undefined,
  disabled: undefined,
  active: undefined,
  tone: undefined,
  size: undefined,
};

// A button keeps its label on one line, however long. This one wraps it in the width there is. The
// block padding is the button's cap, as in the Kit's disclosure trigger: one line makes the button's
// height, and each further line adds its own.
const wrapped = Part.override(
  parts.button,
  Look.make({ paddingBlock: size.cap, textAlign: "center", textWrapMode: "wrap" }),
);

const classes = {
  root: [Drawing.make(page.root)[0], Drawing.make(theme)[0]].join(" "),
  primary: Drawing.make(button, { props: { ...defaults, variant: "solid", tone: "accent" } })[0],
  secondary: Drawing.make(button, { props: { ...defaults, variant: "outline" } })[0],
  secondaryWrapped: Drawing.make(button, {
    props: { ...defaults, variant: "outline" },
    override: wrapped,
  })[0],
  action: Drawing.make(button, { props: { ...defaults, variant: "outline", size: "sm" } })[0],
  card: Drawing.make(surface.card)[0],
  modal: Drawing.make(surface.modal)[0],
  field: Drawing.make(field.box)[0],
};

const css = Sheet.css(page.root, button, wrapped, surface.card, surface.modal, field.box, theme);

export async function writeUi() {
  await writeFile(new URL("../src/styles/ui.gen.json", import.meta.url), JSON.stringify(classes));
  // Serve this file directly. The Tailwind build lowers light-dark() inside token values.
  await writeFile(
    new URL("../public/ui.gen.css", import.meta.url),
    `${css}\n:root { ${declarations.join("")} }\n`,
  );
}
