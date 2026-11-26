// One element with the classes of several sources: two styled parts stacked on it, as
// @effect/ui-kit documents for a Button that is a Dialog's trigger, and the app's own `sx(...)`.
// Each property must end up with one class, or the stylesheet's order picks between them.
import {
  Autocomplete,
  Button,
  Checkbox,
  Combobox,
  DatePicker,
  Dialog,
  Field,
  Input,
  Menu,
  OTPField,
  Popover,
  PreviewCard,
  Select,
  Switch,
  ToggleGroup,
  Toolbar,
  Tooltip,
} from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Redacted, Schema } from "effect";
import { describe, expect, it } from "vitest";

import {
  AutocompleteStyle,
  ButtonStyle,
  CheckboxStyle,
  ComboboxStyle,
  DatePickerStyle,
  DialogStyle,
  FieldStyle,
  InputStyle,
  MenuStyle,
  OTPFieldStyle,
  PopoverStyle,
  PreviewCardStyle,
  SelectStyle,
  SwitchStyle,
  ToggleGroupStyle,
  ToolbarStyle,
  TooltipStyle,
  sx,
} from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

const s = stylex.create({
  button: { color: "red", paddingInline: 16 },
  trigger: { color: "blue", fontSize: 14 },
  pressed: { fontWeight: 700 },
  track: { color: "gray" },
  on: { opacity: 1 },
  mine: { color: "green", margin: 4 },
  more: { margin: 8 },
});

const Save = ButtonStyle.styled(Button, { root: s.button });

const Confirm = DialogStyle.styled(Dialog, {
  trigger: (state) => [s.trigger, state.popupOpen && s.pressed],
});

const Inbox = PopoverStyle.styled(Popover, {
  trigger: (state) => [s.trigger, state.popupOpen && s.pressed],
});

const Notify = SwitchStyle.styled(Switch, {
  root: (state) => [s.track, state.checked && s.on],
});

const onEmit = {
  RequestedOpen: () => undefined,
  RequestedClose: () => undefined,
  Settled: () => undefined,
};

const Props = Schema.Struct({ open: Schema.Boolean, hint: Schema.Boolean });

const Page = Html.component({
  name: "Page",
  props: Props,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Tooltip(h, {
      props: { open: h.props.hint },
      onEmit,
      view: (tooltip) =>
        Confirm(h, {
          props: { open: h.props.open },
          onEmit,
          view: (dialog) =>
            h.div(
              dialog.trigger(Save(h)).attr("data-testid", "trigger-last"),
              Save(h, { element: dialog.trigger(h.button) }).attr("data-testid", "button-last"),
              tooltip.trigger(dialog.trigger(h.button)).attr("data-testid", "tooltip-last"),
              dialog.trigger(tooltip.trigger(h.button)).attr("data-testid", "tooltip-first"),
              Notify(h, {
                props: { checked: true },
                view: (parts) => parts.root(parts.root(h.button)).attr("data-testid", "twice"),
              }),
              Save(h, { element: h.button.class("card", sx(s.mine)) }).attr("data-testid", "mine"),
              Save(h)
                .class(sx(s.mine), "card", sx(s.more), "wide")
                .attr("data-testid", "mine-after"),
            ),
        }),
    }),
});

// A Popover's trigger with a Tooltip's on the same button, applied before it and after it.
const Hinted = Html.component({
  name: "Hinted",
  props: Props,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Tooltip(h, {
      props: { open: h.props.hint },
      onEmit,
      view: (tooltip) =>
        Inbox(h, {
          props: { open: h.props.open },
          onEmit,
          view: (popover) =>
            h.div(
              tooltip
                .trigger(popover.trigger({ element: h.button }))
                .attr("data-testid", "tooltip-last"),
              popover
                .trigger({ element: tooltip.trigger(h.button) })
                .attr("data-testid", "tooltip-first"),
            ),
        }),
    }),
});

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

describe("styled parts stacked on one element", () => {
  it("resolves both parts' styles as one list, in which the part applied last wins", () => {
    const scene = Scene.start(Page, { open: false, hint: false });

    expect(classes(scene, "trigger-last")).toEqual(tokensOf(s.button, s.trigger));
    expect(classes(scene, "button-last")).toEqual(tokensOf(s.trigger, s.button));
    // The two differ in the one class of the property both parts set.
    expect(tokensOf(s.button, s.trigger)).not.toEqual(tokensOf(s.trigger, s.button));
    expect(tokensOf(s.button, s.trigger)).toHaveLength(3);
  });

  it("adds a part's class once when the part is applied twice", () => {
    const scene = Scene.start(Page, { open: false, hint: false });

    expect(scene.get(Locator.testId("twice")).attrs?.["class"]?.split(" ").sort()).toEqual(
      tokensOf(s.track, s.on),
    );
  });

  it.each([
    { open: false, hint: true, pressed: [] },
    { open: true, hint: false, pressed: [s.pressed] },
  ])(
    "reads a Dialog trigger's popupOpen as $open from the dialog with a Tooltip trigger on the same button showing $hint",
    ({ open, hint, pressed }) => {
      const scene = Scene.start(Page, { open, hint });

      expect(classes(scene, "tooltip-last")).toEqual(tokensOf(s.trigger, pressed));
      expect(classes(scene, "tooltip-first")).toEqual(tokensOf(s.trigger, pressed));
    },
  );

  it.each([
    { open: false, hint: true, pressed: [] },
    { open: true, hint: false, pressed: [s.pressed] },
  ])(
    "reads a Popover trigger's popupOpen as $open from the popover with a Tooltip trigger on the same button showing $hint",
    ({ open, hint, pressed }) => {
      const scene = Scene.start(Hinted, { open, hint });

      expect(classes(scene, "tooltip-last")).toEqual(tokensOf(s.trigger, pressed));
      expect(classes(scene, "tooltip-first")).toEqual(tokensOf(s.trigger, pressed));
    },
  );
});

describe("a styled part on an element with the app's own sx classes", () => {
  it("resolves them with the part's styles, the app's winning, and keeps its other classes", () => {
    const scene = Scene.start(Page, { open: false, hint: false });

    expect(classes(scene, "mine")).toEqual(["card", ...tokensOf(s.button, s.mine)].sort());
    expect(tokensOf(s.button, s.mine)).toHaveLength(3);
  });

  it("finds each sx list among the app's other classes", () => {
    const scene = Scene.start(Page, { open: false, hint: false });

    expect(classes(scene, "mine-after")).toEqual(
      ["card", "wide", ...tokensOf(s.button, s.mine, s.more)].sort(),
    );
    expect(tokensOf(s.button, s.mine, s.more)).toHaveLength(3);
  });
});

// A Tooltip's trigger has only `data-popup-open` to read, which a Dialog's trigger on the same
// button writes for the dialog. Each part's style sets its own property, so both show.
const tip = stylex.create({
  hint: { cursor: "help" },
  shown: { textDecorationLine: "underline" },
});

const Tip = TooltipStyle.styled(Tooltip, {
  trigger: (state) => [tip.hint, state.popupOpen && tip.shown],
});

const Tipped = Html.component({
  name: "Tipped",
  props: Props,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Tip(h, {
      props: { open: h.props.hint },
      onEmit,
      view: (tooltip) =>
        Confirm(h, {
          props: { open: h.props.open },
          onEmit,
          view: (dialog) =>
            h.div(
              tooltip.trigger(dialog.trigger(h.button)).attr("data-testid", "tooltip-last"),
              dialog.trigger(tooltip.trigger(h.button)).attr("data-testid", "tooltip-first"),
            ),
        }),
    }),
});

describe("a styled Tooltip trigger stacked on a Dialog's", () => {
  it.each([
    { open: false, hint: true, shown: [tip.shown], pressed: [] },
    { open: true, hint: false, shown: [], pressed: [s.pressed] },
  ])(
    "reads its popupOpen from the tooltip, showing $hint, when applied last on the trigger of a dialog open $open",
    ({ open, hint, shown, pressed }) => {
      const scene = Scene.start(Tipped, { open, hint });

      expect(classes(scene, "tooltip-last")).toEqual(tokensOf(s.trigger, pressed, tip.hint, shown));
    },
  );

  // The order TooltipStyle's TSDoc warns about: the dialog's part overwrites the attribute.
  it.each([
    { open: false, hint: true, both: [] },
    { open: true, hint: false, both: [tip.shown, s.pressed] },
  ])(
    "follows the dialog, open $open, when the dialog's trigger is applied after it",
    ({ open, hint, both }) => {
      const scene = Scene.start(Tipped, { open, hint });

      expect(classes(scene, "tooltip-first")).toEqual(tokensOf(tip.hint, s.trigger, both));
    },
  );
});

// A PreviewCard's trigger has only `data-popup-open` to read too, and a Tooltip's trigger on the
// same link writes it for the tooltip.
const Preview = PreviewCardStyle.styled(PreviewCard, {
  trigger: (state) => [s.trigger, state.popupOpen && s.pressed],
});

const Previewed = Html.component({
  name: "Previewed",
  props: Props,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Tooltip(h, {
      props: { open: h.props.hint },
      onEmit,
      view: (tooltip) =>
        Preview(h, {
          props: { open: h.props.open, triggerId: "card-last" },
          onEmit,
          view: (previewCard) =>
            h.div(
              previewCard
                .trigger({ element: tooltip.trigger(h.a.attr("id", "card-last")) })
                .attr("data-testid", "card-last"),
            ),
        }),
    }),
});

// The same, with the tooltip's part applied after the card's.
const PreviewedFirst = Html.component({
  name: "PreviewedFirst",
  props: Props,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Tooltip(h, {
      props: { open: h.props.hint },
      onEmit,
      view: (tooltip) =>
        Preview(h, {
          props: { open: h.props.open, triggerId: "card-first" },
          onEmit,
          view: (previewCard) =>
            h.div(
              tooltip
                .trigger(previewCard.trigger({ element: h.a.attr("id", "card-first") }))
                .attr("data-testid", "card-first"),
            ),
        }),
    }),
});

describe("a styled PreviewCard trigger stacked on a Tooltip's", () => {
  it.each([
    { open: false, hint: true, pressed: [] },
    { open: true, hint: false, pressed: [s.pressed] },
  ])(
    "reads its popupOpen as $open from the card when applied last, with the tooltip showing $hint",
    ({ open, hint, pressed }) => {
      const scene = Scene.start(Previewed, { open, hint });

      expect(classes(scene, "card-last")).toEqual(tokensOf(s.trigger, pressed));
    },
  );

  // The order PreviewCardStyle's TSDoc warns about: the tooltip's part overwrites the attribute.
  it.each([
    { open: false, hint: true, pressed: [s.pressed] },
    { open: true, hint: false, pressed: [] },
  ])(
    "follows the tooltip, showing $hint, when the tooltip's trigger is applied after it",
    ({ open, hint, pressed }) => {
      const scene = Scene.start(PreviewedFirst, { open, hint });

      expect(classes(scene, "card-first")).toEqual(tokensOf(s.trigger, pressed));
    },
  );
});

// A Field's control and member are usually another component's part too: a Checkbox's root, an
// OTPField's slot. The property each pair sets in common is `color`.
const form = stylex.create({
  control: { color: "crimson", minBlockSize: 44 },
  invalid: { fontStyle: "italic" },
  fieldDisabled: { opacity: 0.5 },
  fieldFilled: { fontWeight: 700 },
  box: { color: "black", inlineSize: 20 },
  checked: { textDecorationLine: "underline" },
  boxDisabled: { cursor: "not-allowed" },
  slot: { color: "navy", textAlign: "center" },
  slotFilled: { backgroundColor: "white" },
});

const Labelled = FieldStyle.styled(Field, {
  control: (state) => [
    form.control,
    state.invalid && form.invalid,
    state.disabled && form.fieldDisabled,
  ],
  member: (state) => [form.control, state.filled && form.fieldFilled],
});

const Tick = CheckboxStyle.styled(Checkbox, {
  root: (state) => [form.box, state.checked && form.checked, state.disabled && form.boxDisabled],
});

const Code = OTPFieldStyle.styled(OTPField, {
  input: (state) => [form.slot, state.filled && form.slotFilled],
});

const Terms = Html.component({
  name: "Terms",
  props: Schema.Struct({ disabled: Schema.Boolean, filled: Schema.Boolean, code: Schema.String }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Labelled(h, {
      props: { invalid: true, disabled: h.props.disabled, filled: h.props.filled },
      view: (field) =>
        h.div(
          Tick(h, {
            props: { checked: true },
            view: (checkbox) =>
              h.div(
                checkbox.root(field.control(h.button)).attr("data-testid", "checkbox-last"),
                field.control(checkbox.root(h.button)).attr("data-testid", "control-last"),
              ),
          }),
          Code(h, {
            props: { value: Redacted.make(h.props.code), length: 2 },
            onEmit: {
              Updated: () => undefined,
              Completed: () => undefined,
              Rejected: () => undefined,
            },
            view: (otpField) =>
              otpField
                .root(h.div.attr("aria-label", "Code"))
                .children(
                  otpField
                    .input({ element: field.member(h.input), index: 0 })
                    .attr("data-testid", "slot-last"),
                  field
                    .member(otpField.input({ element: h.input, index: 1 }))
                    .attr("data-testid", "member-last"),
                ),
          }),
        ),
    }),
});

describe("a styled Field control stacked with a Checkbox's root", () => {
  it("lets the part applied last win the property both set", () => {
    const scene = Scene.start(Terms, { disabled: false, filled: false, code: "" });

    expect(classes(scene, "checkbox-last")).toEqual(
      tokensOf(form.control, form.invalid, form.box, form.checked),
    );

    expect(classes(scene, "control-last")).toEqual(
      tokensOf(form.box, form.checked, form.control, form.invalid),
    );

    // The two differ in the one class of the property both parts set.
    expect(classes(scene, "checkbox-last")).not.toEqual(classes(scene, "control-last"));
    expect(classes(scene, "checkbox-last")).toHaveLength(5);
  });

  it("shows a disabled field to the checkbox's styles only when the field's part is applied last", () => {
    const scene = Scene.start(Terms, { disabled: true, filled: false, code: "" });

    // The field disables its control when the element is built, after a part applied later ran.
    expect(classes(scene, "checkbox-last")).toEqual(
      tokensOf(form.control, form.invalid, form.fieldDisabled, form.box, form.checked),
    );

    expect(classes(scene, "control-last")).toEqual(
      tokensOf(
        form.box,
        form.checked,
        form.boxDisabled,
        form.control,
        form.invalid,
        form.fieldDisabled,
      ),
    );
  });
});

describe("a styled Field member stacked with an OTPField's slot", () => {
  it.each([
    // A filled field around an empty code: the slot applied last removes the field's data-filled.
    { filled: true, code: "", slotLast: [], memberLast: [form.fieldFilled, form.slotFilled] },
    // A field that is not filled around a full code: the member applied last removes the slot's.
    { filled: false, code: "12", slotLast: [form.fieldFilled, form.slotFilled], memberLast: [] },
  ])(
    "reads filled for both parts from the part applied last, with the field's $filled and the code $code",
    ({ filled, code, slotLast, memberLast }) => {
      const scene = Scene.start(Terms, { disabled: false, filled, code });

      expect(classes(scene, "slot-last")).toEqual(tokensOf(form.control, form.slot, slotLast));
      expect(classes(scene, "member-last")).toEqual(tokensOf(form.slot, form.control, memberLast));
    },
  );
});

// A Menu's trigger with a Tooltip's on the same button, applied before it and after it. A menu
// is open for one trigger, so each order has a menu of its own.
const Edit = MenuStyle.styled(Menu, {
  trigger: (state) => [s.trigger, state.popupOpen && s.pressed],
});

const Tooled = Html.component({
  name: "Tooled",
  props: Props,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Tooltip(h, {
      props: { open: h.props.hint },
      onEmit,
      view: (tooltip) =>
        h.div(
          Edit(h, {
            key: "tooltip-last",
            props: { open: h.props.open, items: [] },
            view: (menu) =>
              tooltip
                .trigger(menu.trigger({ element: h.button }))
                .attr("data-testid", "tooltip-last"),
          }),
          Edit(h, {
            key: "tooltip-first",
            props: { open: h.props.open, items: [] },
            view: (menu) =>
              menu
                .trigger({ element: tooltip.trigger(h.button) })
                .attr("data-testid", "tooltip-first"),
          }),
        ),
    }),
});

describe("a styled Menu trigger stacked with a Tooltip's", () => {
  it.each([
    { open: false, hint: true, pressed: [] },
    { open: true, hint: false, pressed: [s.pressed] },
  ])(
    "reads its popupOpen as $open from the menu with the tooltip showing $hint, in either order",
    ({ open, hint, pressed }) => {
      const scene = Scene.start(Tooled, { open, hint });

      expect(classes(scene, "tooltip-last")).toEqual(tokensOf(s.trigger, pressed));
      expect(classes(scene, "tooltip-first")).toEqual(tokensOf(s.trigger, pressed));
    },
  );
});

// A DatePicker's trigger reads `aria-expanded`, which a Tooltip's trigger on the same button
// leaves alone.
const Departure = DatePickerStyle.styled(DatePicker, {
  trigger: (state) => [s.trigger, state.popupOpen && s.pressed],
});

const Dated = Html.component({
  name: "Dated",
  props: Props,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Tooltip(h, {
      props: { open: h.props.hint },
      onEmit,
      view: (tooltip) =>
        Departure(h, {
          props: {
            open: h.props.open,
            value: null,
            month: DateTime.makeUnsafe("2026-11-01T00:00:00Z"),
            today: DateTime.makeUnsafe("2026-11-26T00:00:00Z"),
          },
          onEmit: { ...onEmit, Picked: () => undefined, RequestedMonth: () => undefined },
          view: (picker) =>
            h.div(
              tooltip.trigger(picker.trigger(h.button)).attr("data-testid", "tooltip-last"),
              picker.trigger(tooltip.trigger(h.button)).attr("data-testid", "tooltip-first"),
            ),
        }),
    }),
});

describe("a styled DatePicker trigger stacked with a Tooltip's", () => {
  it.each([
    { open: false, hint: true, pressed: [] },
    { open: true, hint: false, pressed: [s.pressed] },
  ])(
    "reads its popupOpen as $open from the picker with the tooltip showing $hint, in either order",
    ({ open, hint, pressed }) => {
      const scene = Scene.start(Dated, { open, hint });

      expect(classes(scene, "tooltip-last")).toEqual(tokensOf(s.trigger, pressed));
      expect(classes(scene, "tooltip-first")).toEqual(tokensOf(s.trigger, pressed));
    },
  );
});

// A Toolbar's button and input are usually another component's part too, in the orders
// @effect/ui-kit documents: a Button or an Input outside them, and a ToggleGroup's item inside
// a button. The property each pair sets in common is `color`, and each flag's style sets its own.
const tool = stylex.create({
  button: { color: "blue", fontSize: 14 },
  buttonOff: { opacity: 0.5 },
  action: { color: "red", paddingInline: 16 },
  actionOff: { cursor: "not-allowed" },
  item: { color: "gray", margin: 2 },
  itemOn: { fontWeight: 700 },
  itemOff: { textDecorationLine: "line-through" },
});

const Bar = ToolbarStyle.styled(Toolbar, {
  button: (state) => [tool.button, state.disabled && tool.buttonOff],
  input: (state) => [tool.button, state.disabled && tool.buttonOff],
});

const Action = ButtonStyle.styled(Button, {
  root: (state) => [tool.action, state.disabled && tool.actionOff],
});

const Query = InputStyle.styled(Input, {
  root: (state) => [tool.action, state.disabled && tool.actionOff],
});

const Alignment = ToggleGroupStyle.styled(ToggleGroup, {
  item: (state) => [tool.item, state.pressed && tool.itemOn, state.disabled && tool.itemOff],
});

// "left" is disabled in the group's own items alone, and "right" by its toolbar item.
const alignments = [{ value: "left", disabled: true }, { value: "right" }];

const Tools = Html.component({
  name: "Tools",
  // Whether the Button and the Input are passed their toolbar item's disabled state too.
  props: Schema.Struct({ told: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Bar(h, {
      props: {
        items: [
          { value: "save", disabled: true },
          { value: "left" },
          { value: "right", disabled: true },
          { value: "search", disabled: true },
        ],
      },
      view: (toolbar) =>
        toolbar.root(h.div).children(
          Action(h, {
            element: toolbar.button({ element: h.button, value: "save" }),
            props: { disabled: h.props.told && toolbar.isDisabled("save") },
          }).attr("data-testid", "save"),
          Query(h, {
            element: toolbar.input({ element: h.input, value: "search" }),
            props: { value: "", disabled: h.props.told && toolbar.isDisabled("search") },
          }).attr("data-testid", "search"),
          Alignment(h, {
            props: { value: ["right"], items: alignments },
            onEmit: () => undefined,
            view: (toggleGroup) =>
              toggleGroup.root(h.div).children(
                alignments.map(({ value }) =>
                  toolbar.button({
                    element: toggleGroup.item({
                      element: h.button.attr("data-testid", value),
                      value,
                    }),
                    value,
                  }),
                ),
              ),
          }),
        ),
    }),
});

describe.each(["save", "search"])(
  "a styled Toolbar item stacked with a Button or an Input outside it: %s",
  (item) => {
    it("reads its own disabled from the toolbar, which the part outside it does not see", () => {
      const scene = Scene.start(Tools, { told: false });

      // The toolbar writes `data-disabled` on the finished element, after the part outside it
      // read its own state.
      expect(scene.get(Locator.testId(item)).attrs).toMatchObject({ "data-disabled": "" });
      expect(classes(scene, item)).toEqual(tokensOf(tool.button, tool.buttonOff, tool.action));
      // The part outside is applied last, so its `color` wins.
      expect(tokensOf(tool.button, tool.action)).not.toEqual(tokensOf(tool.action, tool.button));
    });

    it("styles both parts as disabled once the part outside is passed the item's disabled state", () => {
      const scene = Scene.start(Tools, { told: true });

      expect(classes(scene, item)).toEqual(
        tokensOf(tool.button, tool.buttonOff, tool.action, tool.actionOff),
      );
    });
  },
);

describe("a styled Toolbar button stacked with a ToggleGroup's item inside it", () => {
  it("reads each part's state from the one element, and the toolbar's part wins", () => {
    const scene = Scene.start(Tools, { told: false });

    // The toolbar's button writes its item's disabled state over the group's, so an item is
    // disabled through the toolbar's `items`, as @effect/ui-kit says.
    expect(scene.get(Locator.testId("left")).attrs).not.toHaveProperty("data-disabled");
    expect(classes(scene, "left")).toEqual(tokensOf(tool.item, tool.button));
    // Pressed in the group, and disabled by its toolbar item, which both parts read.
    expect(classes(scene, "right")).toEqual(
      tokensOf(tool.item, tool.itemOn, tool.itemOff, tool.button, tool.buttonOff),
    );
    expect(tokensOf(tool.item, tool.button)).not.toEqual(tokensOf(tool.button, tool.item));
  });
});

// A Select's trigger with a Tooltip's on the same button, applied before it and after it.
const Theme = SelectStyle.styled(Select, {
  trigger: (state) => [s.trigger, state.popupOpen && s.pressed],
});

const Themed = Html.component({
  name: "Themed",
  props: Props,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Tooltip(h, {
      props: { open: h.props.hint },
      onEmit,
      view: (tooltip) =>
        Theme(h, {
          props: { open: h.props.open, items: [{ value: "light", label: "Light" }] },
          onEmit: { ...onEmit, Picked: () => undefined },
          view: (select) =>
            h.div(
              tooltip.trigger(select.trigger(h.button)).attr("data-testid", "tooltip-last"),
              select.trigger(tooltip.trigger(h.button)).attr("data-testid", "tooltip-first"),
            ),
        }),
    }),
});

describe("a styled Select trigger stacked on a Tooltip's", () => {
  it.each([
    { open: false, hint: true, pressed: [] },
    { open: true, hint: false, pressed: [s.pressed] },
  ])(
    "reads its popupOpen as $open from the select with the tooltip showing $hint, whichever part is applied last",
    ({ open, hint, pressed }) => {
      const scene = Scene.start(Themed, { open, hint });

      expect(classes(scene, "tooltip-last")).toEqual(tokensOf(s.trigger, pressed));
      expect(classes(scene, "tooltip-first")).toEqual(tokensOf(s.trigger, pressed));
    },
  );
});

// A Combobox's trigger with a Tooltip's on the same button, applied before it and after it. An
// Autocomplete's trigger is read the same way.
const Fruit = ComboboxStyle.styled(Combobox, {
  trigger: (state) => [s.trigger, state.popupOpen && s.pressed],
});

const Picked = Html.component({
  name: "Picked",
  props: Props,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Tooltip(h, {
      props: { open: h.props.hint },
      onEmit,
      view: (tooltip) =>
        Fruit(h, {
          props: { open: h.props.open, inputValue: "", items: [] },
          view: (combobox) =>
            h.div(
              tooltip.trigger(combobox.trigger(h.button)).attr("data-testid", "tooltip-last"),
              combobox.trigger(tooltip.trigger(h.button)).attr("data-testid", "tooltip-first"),
            ),
        }),
    }),
});

describe("a styled Combobox trigger stacked with a Tooltip's", () => {
  it.each([
    { open: false, hint: true, pressed: [] },
    { open: true, hint: false, pressed: [s.pressed] },
  ])(
    "reads its popupOpen as $open from the combobox with the tooltip showing $hint, in either order",
    ({ open, hint, pressed }) => {
      const scene = Scene.start(Picked, { open, hint });

      expect(classes(scene, "tooltip-last")).toEqual(tokensOf(s.trigger, pressed));
      expect(classes(scene, "tooltip-first")).toEqual(tokensOf(s.trigger, pressed));
    },
  );
});

// A Combobox's and an Autocomplete's clear button has only `data-popup-open` to read, as a
// Tooltip's trigger has, and both parts write it on the one button. Each part's style sets its
// own property, so both show.
const clear = stylex.create({
  clear: { verticalAlign: "middle" },
  listOpen: { fontWeight: 700 },
});

const Chosen = ComboboxStyle.styled(Combobox, {
  clear: (state) => [clear.clear, state.popupOpen && clear.listOpen],
});

const Searched = AutocompleteStyle.styled(Autocomplete, {
  clear: (state) => [clear.clear, state.popupOpen && clear.listOpen],
});

const Cleared = Html.component({
  name: "Cleared",
  props: Props,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Tip(h, {
      props: { open: h.props.hint },
      onEmit,
      view: (tooltip) =>
        h.div(
          Chosen(h, {
            props: { open: h.props.open, inputValue: "", items: [] },
            view: (combobox) =>
              h.div(
                combobox
                  .clear({ element: tooltip.trigger(h.button), keepMounted: true })
                  ?.attr("data-testid", "combobox-clear-last"),
                tooltip
                  .trigger(combobox.clear({ element: h.button, keepMounted: true }) ?? h.button)
                  .attr("data-testid", "combobox-tooltip-last"),
              ),
          }),
          Searched(h, {
            props: { open: h.props.open, value: "", items: [] },
            view: (autocomplete) =>
              h.div(
                autocomplete
                  .clear({ element: tooltip.trigger(h.button), keepMounted: true })
                  ?.attr("data-testid", "autocomplete-clear-last"),
                tooltip
                  .trigger(autocomplete.clear({ element: h.button, keepMounted: true }) ?? h.button)
                  .attr("data-testid", "autocomplete-tooltip-last"),
              ),
          }),
        ),
    }),
});

describe.each(["combobox", "autocomplete"])(
  "a styled clear button stacked with a Tooltip's trigger: %s",
  (component) => {
    it.each([
      { open: false, hint: true, listOpen: [] },
      { open: true, hint: false, listOpen: [clear.listOpen, tip.shown] },
    ])(
      "reads popupOpen for both parts from the list, open $open, when the clear part is applied last",
      ({ open, hint, listOpen }) => {
        const scene = Scene.start(Cleared, { open, hint });

        expect(classes(scene, `${component}-clear-last`)).toEqual(
          tokensOf(tip.hint, clear.clear, listOpen),
        );
      },
    );

    // The order ClearState's TSDoc warns about: the tooltip's part overwrites the attribute.
    it.each([
      { open: false, hint: true, shown: [clear.listOpen, tip.shown] },
      { open: true, hint: false, shown: [] },
    ])(
      "follows the tooltip, showing $hint, when the tooltip's trigger is applied after it",
      ({ open, hint, shown }) => {
        const scene = Scene.start(Cleared, { open, hint });

        expect(classes(scene, `${component}-tooltip-last`)).toEqual(
          tokensOf(clear.clear, tip.hint, shown),
        );
      },
    );
  },
);
