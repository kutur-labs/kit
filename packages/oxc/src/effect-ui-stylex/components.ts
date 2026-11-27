import type { ESTree, SourceCode } from "@oxlint/plugins";

import { exportOf, type Imports, resolve } from "../rules/imports.ts";
import { variableOf } from "../rules/scope.ts";

export const kit = "@kutur-kit/effect-ui-stylex";

const ui = "@effect/ui-kit";

const theme = "@kutur-kit/effect-ui-stylex-theme";

/**
 * Each export of @effect/ui-kit that @kutur-kit/effect-ui-stylex styles, with the function that
 * takes it. A test compares the list with the core's `src`, so add a name in the change that adds
 * its namespace or function to the core.
 */
export const styledBy: ReadonlyMap<string, string> = new Map([
  ["Accordion", "AccordionStyle.styled"],
  ["AccordionItem", "AccordionStyle.styledItem"],
  ["AlertDialog", "AlertDialogStyle.styled"],
  ["Autocomplete", "AutocompleteStyle.styled"],
  ["Avatar", "AvatarStyle.styled"],
  ["Button", "ButtonStyle.styled"],
  ["Calendar", "CalendarStyle.styled"],
  ["Checkbox", "CheckboxStyle.styled"],
  ["CheckboxGroup", "CheckboxGroupStyle.styled"],
  ["Collapsible", "CollapsibleStyle.styled"],
  ["Combobox", "ComboboxStyle.styled"],
  ["ContextMenu", "MenuStyle.styledContext"],
  ["DateField", "DateFieldStyle.styled"],
  ["DatePicker", "DatePickerStyle.styled"],
  ["Dialog", "DialogStyle.styled"],
  ["DialogTrigger", "DialogStyle.styledTrigger"],
  ["Drawer", "DrawerStyle.styled"],
  ["DrawerProvider", "DrawerStyle.styledProvider"],
  ["Field", "FieldStyle.styled"],
  ["Fieldset", "FieldsetStyle.styled"],
  ["FileDrop", "FileDropStyle.styled"],
  ["Form", "FormStyle.styled"],
  ["Input", "InputStyle.styled"],
  ["Menu", "MenuStyle.styled"],
  ["MenuTrigger", "MenuStyle.styledTrigger"],
  ["Menubar", "MenubarStyle.styled"],
  ["Meter", "MeterStyle.styled"],
  ["NavigationMenu", "NavigationMenuStyle.styled"],
  ["NumberField", "NumberFieldStyle.styled"],
  ["OTPField", "OTPFieldStyle.styled"],
  ["Popover", "PopoverStyle.styled"],
  ["PopoverTrigger", "PopoverStyle.styledTrigger"],
  ["PreviewCard", "PreviewCardStyle.styled"],
  ["PreviewCardTrigger", "PreviewCardStyle.styledTrigger"],
  ["Progress", "ProgressStyle.styled"],
  ["RadioGroup", "RadioGroupStyle.styled"],
  ["RangeCalendar", "RangeCalendarStyle.styled"],
  ["ScrollArea", "ScrollAreaStyle.styled"],
  ["Select", "SelectStyle.styled"],
  ["Separator", "SeparatorStyle.styled"],
  ["Slider", "SliderStyle.styled"],
  ["Switch", "SwitchStyle.styled"],
  ["Tabs", "TabsStyle.styled"],
  ["ToastProvider", "ToastStyle.styled"],
  ["Toggle", "ToggleStyle.styled"],
  ["ToggleGroup", "ToggleGroupStyle.styled"],
  ["Toolbar", "ToolbarStyle.styled"],
  ["Tooltip", "TooltipStyle.styled"],
  ["VirtualList", "VirtualListStyle.styled"],
]);

const componentOf = new Map(Array.from(styledBy, ([component, styled]) => [styled, component]));

/**
 * The theme's module that exports a component of `styledBy` under @effect/ui-kit's name: the
 * component's namespace in kebab-case, as `@kutur-kit/effect-ui-stylex-theme/otp-field` for
 * `OTPField` and `/dialog` for `DialogTrigger`. A test holds every one to the theme's files.
 */
export const themedIn = (component: string) => {
  const namespace = styledBy.get(component)?.split(".")[0]?.slice(0, -"Style".length) ?? component;

  const file = namespace
    .replaceAll(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .replaceAll(/([a-z\d])([A-Z])/g, "$1-$2")
    .toLowerCase();

  return `${theme}/${file}`;
};

/**
 * The export of @effect/ui-kit `node` names, such as `Dialog`, read from the package's entry or
 * from the module of the same name, `@effect/ui-kit/Dialog`. Only the names in `styledBy`.
 */
export const upstreamOf = (node: ESTree.Node, imports: Imports) => {
  const resolved = resolve(node, imports);
  const isUi = resolved?.source === ui || resolved?.source.startsWith(`${ui}/`) === true;

  return isUi && styledBy.has(resolved.path) ? resolved.path : undefined;
};

// The theme's component `node` names, which it exports from the component's module under
// @effect/ui-kit's name, as `Dialog` from `@kutur-kit/effect-ui-stylex-theme/dialog`, and the
// member read from it, as `restyle` for `Dialog.restyle`.
const themedOf = (node: ESTree.Node, imports: Imports) => {
  const resolved = resolve(node, imports);
  const [component = "", member, ...rest] = resolved?.path.split(".") ?? [];

  return resolved?.source.startsWith(`${theme}/`) === true &&
    styledBy.has(component) &&
    rest.length === 0
    ? { component, member }
    : undefined;
};

/**
 * The function `node` names that makes a styled component: one of the core's, such as
 * `DialogStyle.styled`, or the `restyle` of a component of the theme, such as `Dialog.restyle`.
 * The result is the @effect/ui-kit export the function styles.
 */
export const madeBy = (node: ESTree.Node, imports: Imports) => {
  const themed = themedOf(node, imports);

  if (themed !== undefined) return themed.member === "restyle" ? themed.component : undefined;

  return componentOf.get(exportOf(node, imports, kit) ?? "");
};

/**
 * The @effect/ui-kit export a call's callee draws: @effect/ui-kit's own, the theme's, or a binding
 * of this file that `madeBy` knows the maker of, as `Confirm` in
 * `const Confirm = DialogStyle.styled(Dialog)`. A styled component that another module of the app
 * exports is not known here.
 */
export const drawnBy = (sourceCode: SourceCode, callee: ESTree.Node, imports: Imports) => {
  const themed = themedOf(callee, imports);

  if (themed !== undefined) return themed.member === undefined ? themed.component : undefined;

  const upstream = upstreamOf(callee, imports);

  if (upstream !== undefined || callee.type !== "Identifier") return upstream;

  for (const { node } of variableOf(sourceCode, callee)?.defs ?? []) {
    const component =
      node.type === "VariableDeclarator" && node.init?.type === "CallExpression"
        ? madeBy(node.init.callee, imports)
        : undefined;

    if (component !== undefined) return component;
  }

  return undefined;
};
