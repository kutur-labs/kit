import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import plugin from "../src/plugin.ts";

type Case = Readonly<{
  file: string;
  code: string;
  // `<rule>/<messageId>` for kit rules, `stylex/<rule>` for StyleX's.
  errors: ReadonlyArray<string>;
  // Text the file's messages must contain, for messages that name the fix.
  messages?: ReadonlyArray<string>;
}>;

const preamble = `import type { Html } from "@effect/ui/html";
import * as stylex from "@stylexjs/stylex";
`;

const cases: ReadonlyArray<Case> = [
  {
    file: "one-class-bad.ts",
    code: `${preamble}import { Button, Dialog, Tabs } from "@effect/ui-kit";
import { ButtonStyle, DialogStyle, TabsStyle, sx } from "@kutur-kit/effect-ui-stylex";

const styles = stylex.create({ a: { color: "red" }, b: { color: "blue" } });

const Save = ButtonStyle.styled(Button, { root: styles.a });
const Confirm = DialogStyle.styled(Dialog, { trigger: styles.a });
const Sections = TabsStyle.styled(Tabs, { tab: styles.a });

export const own = <M>(h: Html.H<M>) => h.div.class(sx(styles.a)).children("Inbox").class("wide");
export const raw = <M>(h: Html.H<M>) => h.div.class("card").attr("class", "wide");
export const bag = <M>(h: Html.H<M>) => h.div.attrs({ id: "inbox", class: "card" }).class(sx(styles.b));

// The class set before a part or a view function took the builder is the builder's still.
export const button = <M>(h: Html.H<M>) => Save(h, { element: h.button.class("card") }).class("wide");
export const dialog = <M>(h: Html.H<M>) =>
  Confirm(h, {
    props: { open: false },
    onEmit: {},
    view: (dialog) => dialog.trigger(h.button.class("card")).children("Open").class("wide"),
  });
export const tabs = <M>(h: Html.H<M>) =>
  Sections(h, {
    props: { value: "inbox", tabs: [{ value: "inbox" }] },
    onEmit: {},
    view: (tabs) => tabs.tab({ element: h.button.class("card"), value: "inbox" }).class("wide"),
  });
`,
    errors: Array.from({ length: 6 }, () => "effect-ui-stylex-class/oneClass"),
    messages: ["Pass every class of this element to one .class(...) call."],
  },
  {
    file: "one-class-good.ts",
    code: `import { Button, Dialog } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { ButtonStyle, DialogStyle, sx } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({ a: { color: "red" }, b: { color: "blue" } });

const Save = ButtonStyle.styled(Button, { root: styles.a });
const Confirm = DialogStyle.styled(Dialog, { trigger: styles.a });

// A child's class is another element's, whether the children are chained or passed in a call.
export const own = <M>(h: Html.H<M>, isWide: boolean) =>
  h.div.class("card", sx(styles.a, isWide && styles.b)).children(h.span.class("label"));
export const called = <M>(h: Html.H<M>) => h.div(h.span.class("label")).class("card");

// A part adds its class when the element is built, beside the one class chained on it.
export const button = <M>(h: Html.H<M>) =>
  Save(h, { element: h.button.attr("type", "submit") }).class("wide");
export const dialog = <M>(h: Html.H<M>) =>
  Confirm(h, {
    props: { open: false },
    onEmit: {},
    view: (dialog) => h.div.class("row").children(dialog.trigger(h.button).class("wide")),
  });

// A function of the app's own does with a builder what it likes: \`frame\` is no parts object.
export const framed = <M>(h: Html.H<M>, frame: { around: (inner: unknown) => Html.Element<M> }) =>
  frame.around(h.div.class("inner")).class("outer");

// Only \`view\` hands out parts: what another option's function gets is the app's to know.
export const rows = <M>(h: Html.H<M>, Rows: (h: Html.H<M>, options: object) => Html.Element<M>) =>
  Rows(h, { row: (cells: { wrap: (cell: unknown) => Html.Element<M> }) => cells.wrap(h.td.class("cell")).class("wide") });

// Nor is the \`h\` of a component's own view, whose calls take children.
export const Page = Html.component({ name: "Page", model: Schema.Struct({}), message: Schema.Never }).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => h.div(h.span.class("label")).class("card"),
});
`,
    errors: [],
  },
  {
    file: "one-call-bad.ts",
    code: `${preamble}import { sx } from "@kutur-kit/effect-ui-stylex";

const styles = stylex.create({ a: { color: "red" }, b: { color: "blue" }, c: { color: "green" } });

export const own = <M>(h: Html.H<M>, isB: boolean) =>
  h.div.class(sx(styles.a), "p-4", isB && sx(styles.b));
export const either = <M>(h: Html.H<M>, isB: boolean) =>
  h.div.class(isB ? sx(styles.a) : sx(styles.b), sx(styles.c));

// Two results joined into one class string before the call that sets it.
export const joined = <M>(h: Html.H<M>, names: (...tokens: ReadonlyArray<string>) => string) =>
  h.div.class(names(sx(styles.a), sx(styles.b)));
export const template = <M>(h: Html.H<M>) => h.div.class(\`\${sx(styles.a)} \${sx(styles.b)}\`);
export const added = <M>(h: Html.H<M>) => h.div.attr("class", sx(styles.a) + " " + sx(styles.b));
export const listed = <M>(h: Html.H<M>) => h.div.class([sx(styles.a), sx(styles.b)].join(" "));
export const bag = <M>(h: Html.H<M>) => h.div.attrs({ id: "inbox", class: \`\${sx(styles.a)} \${sx(styles.b)}\` });
`,
    errors: Array.from({ length: 7 }, () => "effect-ui-stylex-class/oneCall"),
    messages: ["Pass every style of this element to one sx(...) call, conditions included."],
  },
  {
    file: "one-call-good.ts",
    code: `${preamble}import { sx as classOf } from "@kutur-kit/effect-ui-stylex";

const styles = stylex.create({ a: { color: "red" }, b: { color: "blue" } });

// A local function named sx is not the kit's.
const sx = (name: string) => name;

export const own = <M>(h: Html.H<M>, isB: boolean) =>
  h.div.class(classOf(styles.a, isB && styles.b), "p-4").children(h.span.class(sx("a"), sx("b")));

// Only one of the two calls gives the element its class.
export const either = <M>(h: Html.H<M>, isB: boolean) =>
  h.div.class(isB ? classOf(styles.a) : classOf(styles.b));
export const fallback = <M>(h: Html.H<M>) => h.div.class(classOf(styles.a) || classOf(styles.b));

// One result joined with other classes is one call still, and so is one behind another's test.
export const joined = <M>(h: Html.H<M>, isB: boolean) =>
  h.div.class(\`card \${classOf(styles.a, isB && styles.b)}\`);
export const tested = <M>(h: Html.H<M>) => h.div.class(classOf(styles.a) && classOf(styles.b));
`,
    errors: [],
  },
  {
    file: "stylex-runtime-bad.ts",
    code: `${preamble}
const styles = stylex.create({ a: { color: "red" }, b: { color: "blue" } });

export const own = <M>(h: Html.H<M>) =>
  h.div.class(stylex.props(styles.a).className).children(h.span.attrs(stylex.attrs(styles.b)));
`,
    errors: ["effect-ui-stylex-class/stylexRuntime", "effect-ui-stylex-class/stylexRuntime"],
  },
  {
    file: "stylex-runtime-good.ts",
    code: `${preamble}import { sx } from "@kutur-kit/effect-ui-stylex";

const styles = stylex.create({ a: { color: "red" } });
const component = { props: () => "Inbox" };

// A compile guard: the result is thrown away, so it reaches no element.
stylex.props(styles.a);

export const own = <M>(h: Html.H<M>) => h.div.class(sx(styles.a)).children(component.props());
`,
    errors: [],
  },
  {
    // StyleX's default export holds what its namespace does, and its compiler takes both.
    file: "default-import-bad.ts",
    code: `import type { Html } from "@effect/ui/html";
import stylex from "@stylexjs/stylex";
import { default as legacy } from "@stylexjs/stylex";

const styles = stylex.create({
  a: { color: { default: "black", ":hover": "red", ":is([data-open])": "blue" } },
  b: { "--eus-color-accent": "red" },
});

export const theme = legacy.createTheme({}, {});
export const own = <M>(h: Html.H<M>) => h.div.attrs(stylex.props(styles.a, styles.b));
`,
    errors: [
      "effect-ui-stylex-hover-gate/gate",
      "effect-ui-stylex-condition-key/stateAttribute",
      "effect-ui-stylex-styles/elementToken",
      "effect-ui-stylex-styles/createTheme",
      "effect-ui-stylex-class/stylexRuntime",
    ],
  },
  {
    file: "module-scope-bad.ts",
    code: `import { Button, Dialog, DialogTrigger } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { ButtonStyle, DialogStyle } from "@kutur-kit/effect-ui-stylex";
import * as Kit from "@kutur-kit/effect-ui-stylex";
import { Button as Themed } from "@kutur-kit/effect-ui-stylex-theme/button";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({ button: { minBlockSize: 44 } });

export const save = <M>(h: Html.H<M>) =>
  ButtonStyle.styled(Button, { root: styles.button })(h).children("Save");

export const wide = <M>(h: Html.H<M>) => Themed.restyle({ root: styles.button })(h).children("Save");

export const Page = Html.component({
  name: "Page",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (tags) => {
    const Confirm = Kit.DialogStyle.styled(Dialog, { trigger: styles.button });

    return Confirm(tags, {
      props: { open: false },
      onEmit: {},
      view: (dialog) => {
        const Open = DialogStyle.styledTrigger(DialogTrigger, { trigger: styles.button });

        return tags.div.children(
          dialog.trigger(tags.button),
          Open(tags, { props: { open: false, popupId: "confirm" } }),
        );
      },
    });
  },
});
`,
    errors: Array.from({ length: 4 }, () => "effect-ui-stylex-module-scope/scope"),
    messages: [
      "Call ButtonStyle.styled once at module scope",
      "Call Themed.restyle once at module scope",
      "Call Kit.DialogStyle.styled once at module scope",
      "Call DialogStyle.styledTrigger once at module scope",
    ],
  },
  {
    file: "module-scope-good.ts",
    code: `${preamble}import { Button, Dialog } from "@effect/ui-kit";
import { ButtonStyle, DialogStyle } from "@kutur-kit/effect-ui-stylex";
import { Dialog as Themed } from "@kutur-kit/effect-ui-stylex-theme/dialog";

const styles = stylex.create({ button: { minBlockSize: 44 } });

const look = { trigger: styles.button } satisfies DialogStyle.Styles;

const Save = ButtonStyle.styled(Button, { root: styles.button });
const Wide = Themed.restyle({ popup: styles.button });

// A function that builds a styled component for its caller draws nothing, so it is no view.
export const restyle = <const List extends ReadonlyArray<DialogStyle.Styles>>(
  ...layers: DialogStyle.Layers<List, [typeof look]>
) => DialogStyle.styled(Dialog, look, ...layers);

// Another function named styled is not the kit's.
const styled = (name: string) => name;

export const save = <M>(h: Html.H<M>) => Save(h).children(styled("Save"));

// A helper of the theme's component draws an element. Only its restyle makes a component.
export const confirm = <M>(h: Html.H<M>) =>
  Wide(h, {
    props: { open: false },
    onEmit: {},
    view: (dialog) => dialog.close(Themed.closeButton(h)).attr("aria-label", "Close"),
  });
`,
    errors: [],
  },
  {
    file: "unstyled-bad.ts",
    code: `import type { Html } from "@effect/ui/html";

import * as Ui from "@effect/ui-kit";
import { Button, Dialog, DialogTrigger, ToastProvider } from "@effect/ui-kit";
import { AccordionItem as Item } from "@effect/ui-kit/Accordion";

export const page = <M>(h: Html.H<M>) =>
  h.main.children(
    Button(h).children("Save"),
    Dialog(h, { props: { open: false }, onEmit: {}, view: (dialog) => dialog.trigger(h.button) }),
    DialogTrigger(h, { props: { open: false, popupId: "confirm" } }),
    Ui.Tooltip(h, { props: {}, onEmit: {}, view: (tooltip) => tooltip.trigger(h.button) }),
    ToastProvider(h, { props: {}, view: (toasts) => toasts.viewport(h.div) }),
    Item(h, { props: { value: "billing" }, view: (item) => item.root(h.div) }),
  );
`,
    errors: Array.from({ length: 6 }, () => "effect-ui-stylex-unstyled/styled"),
    messages: [
      "Draw a styled Button in place of @effect/ui-kit's: Button from @kutur-kit/effect-ui-stylex-theme/button, or for a look of your own the result of ButtonStyle.styled(Button, styles) from @kutur-kit/effect-ui-stylex",
      "DialogTrigger from @kutur-kit/effect-ui-stylex-theme/dialog, or for a look of your own the result of DialogStyle.styledTrigger(DialogTrigger, styles)",
      "Tooltip from @kutur-kit/effect-ui-stylex-theme/tooltip, or for a look of your own the result of TooltipStyle.styled(Tooltip, styles)",
      "ToastProvider from @kutur-kit/effect-ui-stylex-theme/toast, or for a look of your own the result of ToastStyle.styled(ToastProvider, styles)",
      "AccordionItem from @kutur-kit/effect-ui-stylex-theme/accordion, or for a look of your own the result of AccordionStyle.styledItem(AccordionItem, styles)",
    ],
  },
  {
    file: "unstyled-good.ts",
    code: `${preamble}import { Dialog, DirectionProvider, Positioning } from "@effect/ui-kit";
import { Story } from "@effect/ui/testing";
import { DialogStyle } from "@kutur-kit/effect-ui-stylex";

const styles = stylex.create({ popup: { padding: 24 } });

const Confirm = DialogStyle.styled(Dialog, { popup: styles.popup });

// A local function named Button is not @effect/ui-kit's.
const Button = <M>(h: Html.H<M>) => h.button;

// DirectionProvider draws nothing, and Positioning is a module of functions.
export const page = <M>(h: Html.H<M>) =>
  DirectionProvider(h, {
    props: { direction: "rtl" },
    view: () =>
      h.main.children(
        Button(h),
        h.span.attr("style", Positioning.arrowStyle("top")),
        Confirm(h, { props: { open: false }, onEmit: {}, view: (dialog) => dialog.trigger(h.button) }),
      ),
  });

// Passed on, Dialog names the component.
export const { open } = Story.parts(Dialog, { props: { open: true } });
`,
    errors: [],
  },
  {
    file: "trigger-order-bad.ts",
    code: `${preamble}import { Dialog, Menu, PopoverTrigger, PreviewCard, PreviewCardTrigger, Tooltip } from "@effect/ui-kit";
import { DialogStyle, MenuStyle, PopoverStyle, PreviewCardStyle, TooltipStyle } from "@kutur-kit/effect-ui-stylex";
import { Dialog as Themed } from "@kutur-kit/effect-ui-stylex-theme/dialog";

const styles = stylex.create({ trigger: { minBlockSize: 44 }, open: { fontWeight: 700 } });

const look = { trigger: (state: { popupOpen: boolean }) => [styles.trigger, state.popupOpen && styles.open] };

const Hint = TooltipStyle.styled(Tooltip, look);
const Confirm = DialogStyle.styled(Dialog, look);
const Edit = MenuStyle.styled(Menu, look);
const Bell = PopoverStyle.styledTrigger(PopoverTrigger, look);
const Preview = PreviewCardStyle.styled(PreviewCard, look);
const Link = PreviewCardStyle.styledTrigger(PreviewCardTrigger, look);
const Wide = Themed.restyle(look);

export const page = <M>(h: Html.H<M>) =>
  Hint(h, {
    props: {},
    onEmit: {},
    view: (tooltip) =>
      Confirm(h, {
        props: { open: false },
        onEmit: {},
        view: (dialog) =>
          Edit(h, {
            props: { open: false, items: [] },
            view: (menu) =>
              Preview(h, {
                props: { open: false },
                onEmit: {},
                view: (card) =>
                  h.div.children(
                    dialog.trigger(tooltip.trigger(h.button)).children("Delete"),
                    menu.trigger({ element: tooltip.trigger(h.button).attr("type", "button") }),
                    Bell(h, { props: { open: false, popupId: "inbox" }, element: tooltip.trigger(h.button) }),
                    dialog.trigger(card.trigger({ element: h.a })),
                    dialog.trigger(Link(h, { props: { open: false, popupId: "card" } })),
                    // The theme's Dialog, and one restyled from it, are Dialogs too.
                    Themed(h, {
                      props: { open: false },
                      onEmit: {},
                      view: (themed) => themed.trigger(tooltip.trigger(h.button)),
                    }),
                    Wide(h, {
                      props: { open: false },
                      onEmit: {},
                      view: (wide) => wide.trigger(tooltip.trigger(h.button)),
                    }),
                  ),
              }),
          }),
      }),
  });
`,
    errors: Array.from({ length: 7 }, () => "effect-ui-stylex-trigger-order/last"),
    messages: [
      "Apply tooltip.trigger last, around dialog.trigger and not inside it.",
      "Apply tooltip.trigger last, around menu.trigger and not inside it.",
      "Apply tooltip.trigger last, around Bell and not inside it.",
      "Apply card.trigger last, around dialog.trigger and not inside it.",
      "Apply Link last, around dialog.trigger and not inside it.",
      "Apply tooltip.trigger last, around themed.trigger and not inside it.",
      "Apply tooltip.trigger last, around wide.trigger and not inside it.",
    ],
  },
  {
    file: "trigger-order-good.ts",
    code: `${preamble}import { Button, Collapsible, Dialog, Menu, PopoverTrigger, PreviewCard, Tooltip } from "@effect/ui-kit";
import {
  ButtonStyle,
  CollapsibleStyle,
  DialogStyle,
  MenuStyle,
  PopoverStyle,
  PreviewCardStyle,
  TooltipStyle,
} from "@kutur-kit/effect-ui-stylex";

const styles = stylex.create({ trigger: { minBlockSize: 44 }, open: { fontWeight: 700 } });

const look = { trigger: (state: { popupOpen: boolean }) => [styles.trigger, state.popupOpen && styles.open] };

const Hint = TooltipStyle.styled(Tooltip, look);
const Confirm = DialogStyle.styled(Dialog, look);
const Edit = MenuStyle.styled(Menu, look);
const Bell = PopoverStyle.styledTrigger(PopoverTrigger, look);
const Preview = PreviewCardStyle.styled(PreviewCard, look);
const Save = ButtonStyle.styled(Button, { root: styles.trigger });
const Section = CollapsibleStyle.styled(Collapsible, { trigger: styles.trigger });

export const page = <M>(h: Html.H<M>) =>
  Hint(h, {
    props: {},
    onEmit: {},
    view: (tooltip) =>
      Confirm(h, {
        props: { open: false },
        onEmit: {},
        view: (dialog) =>
          Edit(h, {
            props: { open: false, items: [] },
            view: (menu) =>
              h.div.children(
                // Applied last, the tooltip's trigger reads the attribute as it wrote it.
                tooltip.trigger(dialog.trigger(h.button)).children("Delete"),
                tooltip.trigger(menu.trigger({ element: h.button })),
                tooltip.trigger(Bell(h, { props: { open: false, popupId: "inbox" } })),
                // A child is another element.
                dialog.trigger(h.button).children(tooltip.trigger(h.span)),
                // A Button and a Collapsible's trigger write no data-popup-open.
                Save(h, { element: tooltip.trigger(h.button) }),
                Section(h, {
                  props: { open: false },
                  onEmit: {},
                  view: (section) => section.trigger(tooltip.trigger(h.button)),
                }),
                // A context menu's area reads the attribute back, as the tooltip does, so neither
                // order suits both.
                menu.contextTrigger({ element: tooltip.trigger(h.div) }),
                Preview(h, {
                  props: { open: false },
                  onEmit: {},
                  view: (card) => card.trigger({ element: tooltip.trigger(h.a) }),
                }),
              ),
          }),
      }),
  });
`,
    errors: [],
  },
  {
    file: "vite-bad.ts",
    code: `import stylex from "@stylexjs/unplugin/vite";
import unplugin from "@stylexjs/unplugin";

export const plugins = [stylex({}), unplugin];
`,
    errors: ["effect-ui-stylex-vite/helper", "effect-ui-stylex-vite/helper"],
    messages: ["Use effectUiStylex() from @kutur-kit/effect-ui-stylex/vite."],
  },
  {
    file: "vite-good.ts",
    code: `import type { UserOptions } from "@stylexjs/unplugin";

import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";

export const options: Partial<UserOptions> = {};
export const plugins = effectUiStylex();
`,
    errors: [],
  },
  {
    file: "state-attribute-bad.ts",
    code: `${preamble}
export const styles = stylex.create({
  box: { backgroundColor: { default: "white", ":is([data-checked])": "black" } },
  button: { opacity: { default: 1, ":disabled": 0.5 } },
  panel: { opacity: { default: 1, ":is([data-starting-style], [data-ending-style])": 0 } },
  popup: { transformOrigin: { default: "top", ':is([data-side="top"])': "bottom" } },
  backdrop: { opacity: { default: 1, ":is([data-closed])": 0 } },
  menu: { display: { default: "none", "[data-open]": "block" } },
});
`,
    errors: Array.from({ length: 6 }, () => "effect-ui-stylex-condition-key/stateAttribute"),
    messages: [
      "Style ':is([data-checked])' from state: (state) => [styles.base, state.checked && styles.checked] in a part's styles",
    ],
  },
  {
    file: "state-attribute-good.ts",
    code: `${preamble}
export const styles = stylex.create({
  // The app's own attributes, two of which start as a state attribute does.
  card: { color: { default: "black", ":is([data-theme=dark])": "white", ":is([data-open-count])": "gray" } },
  rail: { inlineSize: { default: 240, ":is([data-sidebar=narrow])": 56 } },
  button: { outlineWidth: { default: 0, ":focus-visible": 2 } },
  // What no part's state has: an ARIA attribute, as on a Calendar's cell, and a native state of
  // the app's own input.
  cell: { backgroundColor: { default: "transparent", ':is([aria-selected="true"])': "lightblue" } },
  field: { borderColor: { default: "gray", ":user-invalid": "red" }, backgroundColor: { default: "white", ":read-only": "whitesmoke" } },
});
`,
    errors: [],
  },
  {
    file: "bare-attribute-bad.ts",
    code: `${preamble}
export const styles = stylex.create({
  card: { color: { default: "black", "[data-theme=dark]": "white" } },
});
`,
    errors: ["effect-ui-stylex-condition-key/bareAttribute"],
    messages: ["Write ':is([data-theme=dark])' instead of '[data-theme=dark]'."],
  },
  {
    file: "bare-attribute-good.ts",
    code: `${preamble}
export const styles = stylex.create({
  card: { color: { default: "black", ":is([data-theme=dark])": "white" } },
});
`,
    errors: [],
  },
  {
    file: "media-order-bad.ts",
    code: `${preamble}
export const styles = stylex.create({
  wide: { padding: { default: 8, "@media (min-width: 640px)": 16, "@media (min-width: 320px)": 12 } },
  narrow: { padding: { default: 8, "@media (max-width: 40rem)": 4, "@media (max-width: 1024px)": 6 } },
  range: { padding: { default: 8, "@media (width >= 768px)": 16, "@media (min-width: 48rem)": 12 } },
  motion: {
    padding: { default: 8, "@media (min-width: 640px) and (prefers-reduced-motion: reduce)": 4, "@media (min-width: 320px)": 6 },
  },
  dark: {
    color: { default: "black", "@media (prefers-color-scheme: dark) and (min-width: 640px)": "white", "@media (prefers-color-scheme:dark)": "gray" },
  },
});
`,
    errors: Array.from({ length: 5 }, () => "effect-ui-stylex-condition-key/mediaOrder"),
    messages: [
      "'@media (min-width: 640px)' never matches: StyleX rewrites each media query to exclude the ones after it in the same property, and '@media (min-width: 320px)' matches wherever it does.",
    ],
  },
  {
    file: "media-order-good.ts",
    code: `${preamble}
export const styles = stylex.create({
  wide: { padding: { default: 8, "@media (min-width: 320px)": 12, "@media (min-width: 640px)": 16 } },
  narrow: { padding: { default: 8, "@media (max-width: 1024px)": 6, "@media (max-width: 40rem)": 4 } },
  // The later query stops just below 768px, so the earlier one still matches at 768px.
  edge: { padding: { default: 8, "@media (max-width: 768px)": 6, "@media (width < 768px)": 4 } },
  // The later query is narrower, so the earlier one still matches below 640px.
  motion: { transitionDuration: { default: "200ms", "@media (prefers-reduced-motion: reduce)": "0s", "@media (min-width: 640px)": "300ms" } },
  // The later query needs a feature the earlier one does not, so the earlier one still matches
  // without it.
  reduced: {
    padding: { default: 8, "@media (min-width: 640px)": 6, "@media (min-width: 320px) and (prefers-reduced-motion: reduce)": 4 },
  },
  compound: {
    padding: { default: 8, "@media (min-width: 320px)": 6, "@media (min-width: 640px) and (prefers-reduced-motion: reduce)": 4 },
  },
});
`,
    errors: [],
  },
  {
    file: "focus-rank-bad.ts",
    code: `${preamble}
export const styles = stylex.create({
  button: { backgroundColor: { default: "white", ":hover": { default: null, "@media (hover: hover)": "gray" }, ":focus-visible": "blue" } },
  field: { borderColor: { default: "gray", ":focus-within": "blue", ":hover": { default: null, "@media (hover: hover)": "black" } } },
  link: { color: { default: "black", ":focus": "red", ":focus-visible": "blue" } },
  input: { borderColor: { default: "gray", ":user-invalid": "red", ":focus-visible": "blue" } },
  drop: { outlineColor: { default: "transparent", ":hover": { default: null, "@media (hover: hover)": "gray" }, ":has(:focus-visible)": "blue" } },
});
`,
    errors: Array.from({ length: 5 }, () => "effect-ui-stylex-condition-key/focusRank"),
    messages: [
      "StyleX 0.19 ranks ':focus-visible' below ':hover', so ':hover' wins wherever both match and hides the focus style.",
      "StyleX 0.19 ranks ':focus-visible' below ':user-invalid'",
      "StyleX 0.19 ranks ':has(:focus-visible)' below ':hover'",
    ],
  },
  {
    file: "focus-rank-good.ts",
    code: `${preamble}
export const styles = stylex.create({
  button: {
    backgroundColor: { default: "white", "@media (hover: hover)": { default: "white", ":hover:not(:focus-visible)": "gray" }, ":focus-visible": "blue" },
    outlineWidth: { default: 0, ":focus-visible": 2 },
    opacity: { default: 1, ":hover": { default: null, "@media (hover: hover)": 0.8 }, ":active": 0.6 },
  },
  field: { borderColor: { default: "gray", ":focus": "blue", ":focus-within": "black" } },
  // Ties: StyleX ranks both keys of each pair alike, 40 or 45, and orders them by value, which the
  // rule leaves alone.
  card: { outlineColor: { default: "transparent", ":is([data-theme=dark])": "white", ":focus-visible": "blue" } },
  drop: { outlineColor: { default: "transparent", ":has(:user-invalid)": "red", ":has(:focus-visible)": "blue" } },
});
`,
    errors: [],
  },
  {
    file: "hover-gate-bad.ts",
    code: `${preamble}
export const styles = stylex.create({
  button: { backgroundColor: { default: "white", ":hover": "gray" } },
  chain: { opacity: { default: 1, ":hover:not(:focus-visible)": 0.8 } },
  // The default branch applies where the query does not match.
  partial: { color: { default: "black", ":hover": { default: "gray", "@media (hover: hover)": "navy" } } },
  // Any pointer that hovers is not the primary one: a phone with a stylus matches.
  anyHover: { color: { default: "black", ":hover": { default: null, "@media (any-hover: hover)": "gray" } } },
  focused: { color: { default: "black", ":focus-visible": { default: "blue", ":hover": "navy" } } },
  wide: { color: { default: "black", "@media (min-width: 640px)": { default: "black", ":hover": "gray" } } },
  field: { "::placeholder": { color: { default: "gray", ":hover": "black" } } },
  row: { color: { default: "black", [stylex.when.ancestor(":hover")]: "blue" } },
  tinted: (tint: string) => ({ color: { default: "black", ":hover": tint } }),
});
`,
    errors: Array.from({ length: 9 }, () => "effect-ui-stylex-hover-gate/gate"),
    messages: [
      "Put this hover style under @media (hover: hover): touch browsers keep :hover after a tap, so the style sticks.",
    ],
  },
  {
    file: "hover-gate-good.ts",
    code: `${preamble}
export const styles = stylex.create({
  button: { backgroundColor: { default: "white", ":hover": { default: null, "@media (hover: hover)": "gray" } } },
  wide: { opacity: { default: 1, ":hover": { default: null, "@media (hover:hover) and (min-width: 640px)": 0.8 } } },
  // StyleX's valid-styles takes no conditions under a chained or stylex.when key, so their gate
  // goes around them.
  chain: { opacity: { default: 1, "@media (hover: hover)": { default: 1, ":hover:not(:focus-visible)": 0.8 } } },
  row: { color: { default: "black", "@media (hover: hover)": { default: "black", [stylex.when.ancestor(":hover")]: "blue" } } },
  field: { "::placeholder": { color: { default: "gray", ":hover": { default: null, "@media (hover: hover)": "black" } } } },
  tinted: (tint: string) => ({ color: { default: "black", ":hover": { default: null, "@media (hover: hover)": tint } } }),
  focused: { outlineWidth: { default: 0, ":focus-visible": 2 } },
});
`,
    errors: [],
  },
  {
    file: "create-theme-bad.ts",
    code: `${preamble}import { color } from "./tokens.stylex.ts";

export const dark = stylex.createTheme(color, { surface: "#000000" });
`,
    errors: ["effect-ui-stylex-styles/createTheme"],
  },
  {
    file: "create-theme-good.ts",
    code: `${preamble}import { sx } from "@kutur-kit/effect-ui-stylex";

import { color } from "./tokens.stylex.ts";

const styles = stylex.create({ dark: { [color.surface]: "#000000" } });

export const card = <M>(h: Html.H<M>) => h.div.class(sx(styles.dark));
`,
    errors: [],
  },
  {
    file: "tokens.stylex.ts",
    code: `import * as stylex from "@stylexjs/stylex";

export const color = stylex.defineVars({ surface: "#ffffff" });
`,
    errors: [],
  },
  {
    file: "overrides-bad.stylex.ts",
    code: `import * as stylex from "@stylexjs/stylex";

import type { ThemeOverrides } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";

export const brand = stylex.defineVars({ "--eus-acent": "#c2410c" });
export const loose = stylex.defineVars({ "--eus-color-accent": "#c2410c" } satisfies Record<string, string>);
export const cast = stylex.defineVars({ "--eus-acent": "#c2410c" } as ThemeOverrides);
export const angle = stylex.defineVars(<ThemeOverrides>{ "--eus-acent": "#c2410c" });
export const literal = stylex.defineVars({ "--eus-acent": "#c2410c" } as const);
export const recast = stylex.defineVars({ "--eus-acent": "#c2410c" } as ThemeOverrides satisfies ThemeOverrides);
`,
    errors: Array.from({ length: 6 }, () => "effect-ui-stylex-styles/overrides"),
  },
  {
    file: "overrides-good.stylex.ts",
    code: `import type { ThemeOverrides as Overrides } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";

import { defineVars } from "@stylexjs/stylex";

export const brand = defineVars({ "--eus-color-accent": "#c2410c" } satisfies Overrides);
export const exported = defineVars({ "--eus-radius-control": "0" } satisfies Overrides as Overrides);
export const literal = defineVars({ "--eus-space-md": "1rem" } as const satisfies Overrides);
`,
    errors: [],
  },
  {
    file: "element-token-bad.ts",
    code: `${preamble}
export const styles = stylex.create({
  inverted: { "--eus-color-surface": "black", color: { default: "white", ":focus-visible": "gray" } },
  tinted: (accent: string) => ({ "--eus-color-accent": accent }),
});

export const card = <M>(h: Html.H<M>, isOn: boolean) =>
  h.div.style(isOn ? { "--eus-color-text": "red" } : {});
`,
    errors: Array.from({ length: 3 }, () => "effect-ui-stylex-styles/elementToken"),
    messages: [
      "'--eus-color-surface' changes nothing on an element: the tokens read it once, at :root.",
    ],
  },
  {
    file: "element-token-good.ts",
    code: `${preamble}import { sx } from "@kutur-kit/effect-ui-stylex";

import { color } from "./tokens.stylex.ts";

const styles = stylex.create({ inverted: { [color.surface]: "black", "--hue": "200" }, tinted: { [color.surface]: "var(--tint)" } });

// A theme picker's presets, which the app sets on <html>.
export const presets = { ember: { "--eus-color-surface": "black" } };

export const card = <M>(h: Html.H<M>, tint: string) =>
  h.div.style({ "--tint": tint }).class(sx(styles.inverted, styles.tinted));
`,
    errors: [],
  },
  {
    file: "annotation-bad.ts",
    code: `${preamble}import { Popover } from "@effect/ui-kit";
import { PopoverStyle, type SelectStyle } from "@kutur-kit/effect-ui-stylex";

const styles = stylex.create({ popup: { padding: 16 } });

export const shared: PopoverStyle.Styles = { popup: styles.popup };
export const cast = { list: styles.popup } as SelectStyle.Styles;
export const angle = <PopoverStyle.Styles>{ popup: styles.popup };

export const looks: PopoverStyle.Styles[] = [{ popup: styles.popup }];
export const frozen: ReadonlyArray<PopoverStyle.Styles> = [{ popup: styles.popup }];
export const kept: readonly SelectStyle.Styles[] = [{ list: styles.popup }];
export const casts = [{ popup: styles.popup }] as Array<PopoverStyle.Styles>;
export const themed = (...extras: PopoverStyle.Styles[]) => PopoverStyle.styled(Popover, ...extras);
`,
    errors: [
      ...Array.from({ length: 3 }, () => "effect-ui-stylex-styles/annotation"),
      ...Array.from({ length: 5 }, () => "effect-ui-stylex-styles/arrayAnnotation"),
    ],
    messages: [
      "Check these styles with satisfies PopoverStyle.Styles instead.",
      "Check these styles with satisfies readonly SelectStyle.Styles[] instead, and pass them to styled where they are written.",
    ],
  },
  {
    file: "annotation-good.ts",
    code: `${preamble}import type { PopoverStyle } from "@kutur-kit/effect-ui-stylex";

import type { Theme } from "./theme.ts";

const styles = stylex.create({ popup: { padding: 16 } });

export const shared = { popup: styles.popup } satisfies PopoverStyle.Styles;
export const looks = [{ popup: styles.popup }] satisfies PopoverStyle.Styles[];
export const theme: Theme.Styles = {};
export const names: ReadonlyArray<keyof PopoverStyle.Styles> = ["popup"];
`,
    errors: [],
  },
  {
    file: "valid-styles-bad.ts",
    code: `${preamble}
export const styles = stylex.create({ a: { colour: "red" } });
`,
    errors: ["stylex/valid-styles"],
  },
  {
    file: "no-unused-bad.ts",
    code: `${preamble}
const styles = stylex.create({ used: { color: "red" }, unused: { color: "blue" } });

export const used = styles.used;
`,
    errors: ["stylex/no-unused"],
  },
  {
    file: "valid-shorthands-bad.ts",
    code: `${preamble}
export const styles = stylex.create({ a: { margin: "1px 2px" } });
`,
    errors: ["stylex/valid-shorthands"],
  },
  {
    file: "enforce-extension-bad.ts",
    code: `import * as stylex from "@stylexjs/stylex";

export const color = stylex.defineVars({ surface: "#ffffff" });
`,
    errors: ["stylex/enforce-extension"],
  },
  {
    file: "no-legacy-contextual-styles-bad.ts",
    code: `${preamble}
export const styles = stylex.create({ a: { ":active": { color: "red" } } });
`,
    // valid-styles rejects the same key, as a condition outside a property.
    errors: ["stylex/no-legacy-contextual-styles", "stylex/valid-styles"],
  },
  {
    file: "no-nonstandard-styles-bad.ts",
    code: `${preamble}
export const styles = stylex.create({ a: { float: "start" } });
`,
    // valid-styles rejects the same value.
    errors: ["stylex/no-nonstandard-styles", "stylex/valid-styles"],
  },
];

const source = fileURLToPath(new URL("../src/effect-ui-stylex.ts", import.meta.url));

const json = fileURLToPath(new URL("../dist/effect-ui-stylex.json", import.meta.url));

// The two ways an app loads the preset: the TS module, and the JSON form a build generates.
const forms = [
  {
    config: "oxlint.config.ts",
    contents: `import preset from ${JSON.stringify(source)};\nexport default preset;\n`,
  },
  { config: ".oxlintrc.json", contents: JSON.stringify({ extends: [json] }) },
];

const escape = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

const placeholder = /\\\{\\\{\w+\\\}\\\}/g;

// Which of the rule's messages a diagnostic shows, with each `{{placeholder}}` matching any text.
const messageIdOf = (rule: string, message: string) =>
  Object.entries(plugin.rules[rule]?.meta?.messages ?? {}).find(([, template]) =>
    new RegExp(`^${escape(template).replaceAll(placeholder, ".+")}$`).test(message),
  )?.[0];

type Diagnostic = Readonly<{ code: string; message: string; filename: string }>;

const idOf = ({ code, message }: Diagnostic) => {
  const [, prefix, rule = ""] = /^(kit|stylex)\((.+)\)$/.exec(code) ?? [];

  if (prefix === "stylex") return `stylex/${rule}`;

  return prefix === "kit" ? `${rule}/${messageIdOf(rule, message) ?? message}` : undefined;
};

for (const { config, contents } of forms) {
  await test(`${config} reports each effect-ui-stylex mistake and accepts its fix`, (context) => {
    assert.ok(existsSync(json), "dist/effect-ui-stylex.json is missing. Run `pnpm build` first.");

    const directory = mkdtempSync(join(tmpdir(), "kit-effect-ui-stylex-"));
    context.after(() => rmSync(directory, { recursive: true, force: true }));

    writeFileSync(join(directory, config), contents);

    for (const { file, code } of cases) writeFileSync(join(directory, file), code);

    const result = spawnSync(
      "pnpm",
      ["exec", "oxlint", "--config", join(directory, config), "--format", "json", directory],
      { encoding: "utf8" },
    );

    const output = result.stdout + result.stderr;

    assert.equal(result.status, 1, output);

    // SAFETY: Oxlint's JSON format writes an object with a `diagnostics` array of this shape.
    const { diagnostics } = JSON.parse(result.stdout) as { diagnostics: ReadonlyArray<Diagnostic> };

    // A rule that throws leaves its file without the rule's reports, which a case that expects
    // none would pass.
    assert.deepEqual(
      diagnostics.filter(({ message }) => message.startsWith("Error running JS plugin")),
      [],
    );

    for (const { file, errors, messages = [] } of cases) {
      const found = diagnostics.filter(({ filename }) => filename === join(directory, file));
      const ids = found.flatMap((diagnostic) => idOf(diagnostic) ?? []);

      const shown = JSON.stringify(
        found.map(({ code, message }) => `${code}: ${message}`),
        null,
        2,
      );

      assert.deepEqual(ids.sort(), [...errors].sort(), `${file}: ${shown}`);

      for (const text of messages) {
        assert.ok(
          found.some(({ message }) => message.includes(text)),
          `${file} has no message with "${text}": ${shown}`,
        );
      }
    }
  });
}

await test("a bare attribute key's suggestion wraps it in :is()", (context) => {
  const directory = mkdtempSync(join(tmpdir(), "kit-effect-ui-stylex-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));

  const config = join(directory, "oxlint.config.ts");
  const file = join(directory, "styles.ts");

  writeFileSync(config, forms[0]?.contents ?? "");
  writeFileSync(
    file,
    `import * as stylex from "@stylexjs/stylex";\n\nexport const styles = stylex.create({ card: { color: { default: "black", '[data-theme="dark"]': "white" } } });\n`,
  );

  const lint = (...flags: ReadonlyArray<string>) =>
    spawnSync("pnpm", ["exec", "oxlint", "--config", config, ...flags, file], { encoding: "utf8" });

  lint("--fix");
  assert.match(readFileSync(file, "utf8"), /'\[data-theme="dark"\]'/);

  lint("--fix-suggestions");
  assert.match(readFileSync(file, "utf8"), /":is\(\[data-theme=\\"dark\\"\]\)"/);
});
