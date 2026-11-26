// A styled function hands @effect/ui-kit's component the app's own options, with the builders it
// set a class on, and each part its own. An option the wrapper leaves out is an optional key, so
// no type reports it: `Styled(h, { key, onEmit, … })` would mount without its key or its events,
// and `parts.decrement({ element, disabled })` would draw an enabled button.
//
// Each styled function below is made over a stand-in that records the options it is called with
// and draws nothing, and is called once with every option its component takes. The parts that
// take an optional key are called the same way, each with every key it takes.
import { UiSchema } from "@effect/ui";
import {
  Accordion,
  AccordionItem,
  AlertDialog,
  Autocomplete,
  Avatar,
  Button,
  Calendar,
  Checkbox,
  CheckboxGroup,
  Collapsible,
  Combobox,
  ContextMenu,
  DateField,
  DatePicker,
  Dialog,
  DialogTrigger,
  Drawer,
  DrawerProvider,
  Field,
  Fieldset,
  FileDrop,
  Form,
  Input,
  Menu,
  MenuTrigger,
  Menubar,
  Meter,
  NavigationMenu,
  NumberField,
  OTPField,
  Popover,
  PopoverTrigger,
  PreviewCard,
  PreviewCardTrigger,
  Progress,
  RadioGroup,
  RangeCalendar,
  ScrollArea,
  Select,
  Separator,
  Slider,
  Switch,
  Tabs,
  ToastProvider,
  Toggle,
  ToggleGroup,
  Toolbar,
  Tooltip,
  VirtualList,
} from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Scene } from "@effect/ui/testing";
import { DateTime, Redacted, Schema } from "effect";
import { describe, expect, it } from "vitest";

import * as Kit from "../../src/index.ts";

// An options object, read key by key. Its values are whatever the app passed.
const read = Schema.decodeUnknownSync(Schema.Record(Schema.String, Schema.Unknown));

type Options = ReturnType<typeof read>;

// What each styled function, and each part called below, was passed by the app, and what its
// component, or the part of @effect/ui-kit under it, then got. A part's name follows its
// function's, after a space.
const sent = new Map<string, Options>();

const got = new Map<string, Options>();

const pass = <Passed>(name: string, options: Passed): Passed => {
  sent.set(name, read(options));

  return options;
};

// What a stand-in is called with: the view of a component with parts, which a styled function
// wraps.
type Called = Readonly<{ view?: (parts: never) => void }>;

// The parts a stand-in hands the view it is called with: each records what it is applied to.
const partsOf = (name: string) =>
  new Proxy(
    {},
    {
      get: (_target, part) => (argument: Options) => {
        got.set(`${name} ${String(part)}`, read(argument));
      },
    },
  );

/**
 * A stand-in for `component` that records the options it is called with under `name`, and calls
 * their `view` with parts that record what each is applied to.
 */
const spy = <Component>(name: string, _component: Component): Component =>
  // SAFETY: a styled function only calls its component, with its own two arguments, and a test
  // here reads what the stand-in recorded, never what it returns or the parts of @effect/ui-kit.
  ((_h: never, options: Called) => {
    got.set(name, read(options));
    // SAFETY: the view below applies parts by name, and the proxy answers every name.
    options.view?.(partsOf(name) as never);
  }) as Component;

// Every styled function, made over a stand-in for its component.
const styled = {
  Accordions: Kit.AccordionStyle.styled(spy("AccordionStyle.styled", Accordion)),
  AccordionItems: Kit.AccordionStyle.styledItem(spy("AccordionStyle.styledItem", AccordionItem)),
  AlertDialogs: Kit.AlertDialogStyle.styled(spy("AlertDialogStyle.styled", AlertDialog)),
  Autocompletes: Kit.AutocompleteStyle.styled(spy("AutocompleteStyle.styled", Autocomplete)),
  Avatars: Kit.AvatarStyle.styled(spy("AvatarStyle.styled", Avatar)),
  Buttons: Kit.ButtonStyle.styled(spy("ButtonStyle.styled", Button)),
  Calendars: Kit.CalendarStyle.styled(spy("CalendarStyle.styled", Calendar)),
  Checkboxes: Kit.CheckboxStyle.styled(spy("CheckboxStyle.styled", Checkbox)),
  CheckboxGroups: Kit.CheckboxGroupStyle.styled(spy("CheckboxGroupStyle.styled", CheckboxGroup)),
  Collapsibles: Kit.CollapsibleStyle.styled(spy("CollapsibleStyle.styled", Collapsible)),
  Comboboxes: Kit.ComboboxStyle.styled(spy("ComboboxStyle.styled", Combobox)),
  DateFields: Kit.DateFieldStyle.styled(spy("DateFieldStyle.styled", DateField)),
  DatePickers: Kit.DatePickerStyle.styled(spy("DatePickerStyle.styled", DatePicker)),
  Dialogs: Kit.DialogStyle.styled(spy("DialogStyle.styled", Dialog)),
  DialogTriggers: Kit.DialogStyle.styledTrigger(spy("DialogStyle.styledTrigger", DialogTrigger)),
  Drawers: Kit.DrawerStyle.styled(spy("DrawerStyle.styled", Drawer)),
  DrawerProviders: Kit.DrawerStyle.styledProvider(
    spy("DrawerStyle.styledProvider", DrawerProvider),
  ),
  Fields: Kit.FieldStyle.styled(spy("FieldStyle.styled", Field)),
  Fieldsets: Kit.FieldsetStyle.styled(spy("FieldsetStyle.styled", Fieldset)),
  FileDrops: Kit.FileDropStyle.styled(spy("FileDropStyle.styled", FileDrop)),
  Forms: Kit.FormStyle.styled(spy("FormStyle.styled", Form)),
  Inputs: Kit.InputStyle.styled(spy("InputStyle.styled", Input)),
  Menus: Kit.MenuStyle.styled(spy("MenuStyle.styled", Menu)),
  MenuTriggers: Kit.MenuStyle.styledTrigger(spy("MenuStyle.styledTrigger", MenuTrigger)),
  ContextMenus: Kit.MenuStyle.styledContext(spy("MenuStyle.styledContext", ContextMenu)),
  Menubars: Kit.MenubarStyle.styled(spy("MenubarStyle.styled", Menubar)),
  Meters: Kit.MeterStyle.styled(spy("MeterStyle.styled", Meter)),
  NavigationMenus: Kit.NavigationMenuStyle.styled(
    spy("NavigationMenuStyle.styled", NavigationMenu),
  ),
  NumberFields: Kit.NumberFieldStyle.styled(spy("NumberFieldStyle.styled", NumberField)),
  OTPFields: Kit.OTPFieldStyle.styled(spy("OTPFieldStyle.styled", OTPField)),
  Popovers: Kit.PopoverStyle.styled(spy("PopoverStyle.styled", Popover)),
  PopoverTriggers: Kit.PopoverStyle.styledTrigger(
    spy("PopoverStyle.styledTrigger", PopoverTrigger),
  ),
  PreviewCards: Kit.PreviewCardStyle.styled(spy("PreviewCardStyle.styled", PreviewCard)),
  PreviewCardTriggers: Kit.PreviewCardStyle.styledTrigger(
    spy("PreviewCardStyle.styledTrigger", PreviewCardTrigger),
  ),
  Progresses: Kit.ProgressStyle.styled(spy("ProgressStyle.styled", Progress)),
  RadioGroups: Kit.RadioGroupStyle.styled(spy("RadioGroupStyle.styled", RadioGroup)),
  RangeCalendars: Kit.RangeCalendarStyle.styled(spy("RangeCalendarStyle.styled", RangeCalendar)),
  ScrollAreas: Kit.ScrollAreaStyle.styled(spy("ScrollAreaStyle.styled", ScrollArea)),
  Selects: Kit.SelectStyle.styled(spy("SelectStyle.styled", Select)),
  Separators: Kit.SeparatorStyle.styled(spy("SeparatorStyle.styled", Separator)),
  Sliders: Kit.SliderStyle.styled(spy("SliderStyle.styled", Slider)),
  Switches: Kit.SwitchStyle.styled(spy("SwitchStyle.styled", Switch)),
  TabSets: Kit.TabsStyle.styled(spy("TabsStyle.styled", Tabs)),
  Toasts: Kit.ToastStyle.styled(spy("ToastStyle.styled", ToastProvider)),
  Toggles: Kit.ToggleStyle.styled(spy("ToggleStyle.styled", Toggle)),
  ToggleGroups: Kit.ToggleGroupStyle.styled(spy("ToggleGroupStyle.styled", ToggleGroup)),
  Toolbars: Kit.ToolbarStyle.styled(spy("ToolbarStyle.styled", Toolbar)),
  Tooltips: Kit.TooltipStyle.styled(spy("TooltipStyle.styled", Tooltip)),
  VirtualLists: Kit.VirtualListStyle.styled(spy("VirtualListStyle.styled", VirtualList)),
};

const Message = UiSchema.TaggedEnum({ Reported: {} });

const day = DateTime.makeUnsafe("2026-11-26T00:00:00Z");

// One call of every styled function, each with every option its component takes, and inside it
// one call of every part that takes an optional key, with every key the part takes.
const Probe = Html.component({
  name: "Probe",
  model: Schema.Struct({}),
  message: Message,
}).make({
  init: () => ({}),
  update: { Reported: ($) => $.model },
  view: (h) => {
    // What every headless component takes beside its props and its view.
    const child = {
      key: "kept",
      onEmit: () => Message.Reported(),
      onFailure: () => Message.Reported(),
      fallback: () => h.p,
    };

    const view = () => h.div;
    const month = { month: day, today: day };

    styled.Accordions(h, pass("AccordionStyle.styled", { ...child, props: { value: [] }, view }));

    styled.AccordionItems(
      h,
      pass("AccordionStyle.styledItem", { ...child, props: { value: "sizes" }, view }),
    );

    styled.AlertDialogs(
      h,
      pass("AlertDialogStyle.styled", { ...child, props: { open: true }, view }),
    );

    styled.Autocompletes(
      h,
      pass("AutocompleteStyle.styled", {
        ...child,
        props: { open: true, value: "", items: [] },
        view: (autocomplete) => {
          autocomplete.clear(
            pass("AutocompleteStyle.styled clear", { element: h.button, keepMounted: true }),
          );

          return h.div;
        },
      }),
    );

    styled.Avatars(h, pass("AvatarStyle.styled", { ...child, props: {}, view }));

    styled.Buttons(h, pass("ButtonStyle.styled", { props: {}, onPress: Message.Reported() }));

    styled.Calendars(
      h,
      pass("CalendarStyle.styled", {
        ...child,
        props: { ...month, value: null },
        view: (calendar) => {
          calendar.day(
            pass("CalendarStyle.styled day", { element: h.button, date: day, unavailable: true }),
          );

          return h.div;
        },
      }),
    );

    styled.Checkboxes(
      h,
      pass("CheckboxStyle.styled", { ...child, props: { checked: true }, view }),
    );

    styled.CheckboxGroups(
      h,
      pass("CheckboxGroupStyle.styled", { ...child, props: { value: [], allValues: [] }, view }),
    );

    styled.Collapsibles(
      h,
      pass("CollapsibleStyle.styled", { ...child, props: { open: true }, view }),
    );

    styled.Comboboxes(
      h,
      pass("ComboboxStyle.styled", {
        ...child,
        props: { open: true, inputValue: "", items: [] },
        view: (combobox) => {
          combobox.clear(
            pass("ComboboxStyle.styled clear", { element: h.button, keepMounted: true }),
          );

          combobox.itemIndicator(
            pass("ComboboxStyle.styled itemIndicator", {
              element: h.span,
              value: "apple",
              keepMounted: true,
            }),
          );

          return h.div;
        },
      }),
    );

    styled.DateFields(h, pass("DateFieldStyle.styled", { ...child, props: { value: null }, view }));

    styled.DatePickers(
      h,
      pass("DatePickerStyle.styled", {
        ...child,
        props: { ...month, value: null, open: true },
        view: (picker) => {
          picker.day(
            pass("DatePickerStyle.styled day", {
              element: h.button,
              date: day,
              unavailable: true,
            }),
          );

          return h.div;
        },
      }),
    );

    styled.Dialogs(h, pass("DialogStyle.styled", { ...child, props: { open: true }, view }));

    styled.DialogTriggers(
      h,
      pass("DialogStyle.styledTrigger", { props: { open: true }, onPress: Message.Reported() }),
    );

    styled.Drawers(
      h,
      pass("DrawerStyle.styled", {
        ...child,
        props: { open: true },
        view: (drawer) => {
          drawer.swipeArea(
            pass("DrawerStyle.styled swipeArea", {
              element: h.div,
              swipeDirection: "up",
              disabled: true,
            }),
          );

          return h.div;
        },
      }),
    );

    styled.DrawerProviders(h, pass("DrawerStyle.styledProvider", { ...child, props: {}, view }));
    styled.Fields(h, pass("FieldStyle.styled", { ...child, props: {}, view }));
    styled.Fieldsets(h, pass("FieldsetStyle.styled", { ...child, props: {}, view }));
    styled.FileDrops(h, pass("FileDropStyle.styled", { ...child, props: {}, view }));
    styled.Forms(h, pass("FormStyle.styled", { ...child, view }));

    styled.Inputs(
      h,
      pass("InputStyle.styled", { props: { value: "" }, onUpdate: () => Message.Reported() }),
    );

    styled.Menus(
      h,
      pass("MenuStyle.styled", {
        ...child,
        props: { open: true, items: [] },
        view: (menu) => {
          menu.item(
            pass("MenuStyle.styled item", { element: h.div, value: "cut", closeOnClick: false }),
          );

          menu.linkItem(
            pass("MenuStyle.styled linkItem", { element: h.a, value: "docs", closeOnClick: true }),
          );

          menu.checkboxItem(
            pass("MenuStyle.styled checkboxItem", {
              element: h.div,
              value: "grid",
              checked: true,
              closeOnClick: true,
            }),
          );

          menu.checkboxItemIndicator(
            pass("MenuStyle.styled checkboxItemIndicator", {
              element: h.span,
              value: "grid",
              keepMounted: true,
            }),
          );

          menu.radioItem(
            pass("MenuStyle.styled radioItem", {
              element: h.div,
              value: "list",
              closeOnClick: true,
            }),
          );

          menu.radioItemIndicator(
            pass("MenuStyle.styled radioItemIndicator", {
              element: h.span,
              value: "list",
              keepMounted: true,
            }),
          );

          return h.div;
        },
      }),
    );

    styled.MenuTriggers(
      h,
      pass("MenuStyle.styledTrigger", {
        props: { open: true, popupId: "menu" },
        onPress: Message.Reported(),
        onHover: Message.Reported(),
      }),
    );

    styled.ContextMenus(
      h,
      pass("MenuStyle.styledContext", {
        ...child,
        props: { open: true, items: [] },
        view: (menu) => {
          menu.item(
            pass("MenuStyle.styledContext item", {
              element: h.div,
              value: "cut",
              closeOnClick: false,
            }),
          );

          menu.linkItem(
            pass("MenuStyle.styledContext linkItem", {
              element: h.a,
              value: "docs",
              closeOnClick: true,
            }),
          );

          menu.checkboxItem(
            pass("MenuStyle.styledContext checkboxItem", {
              element: h.div,
              value: "grid",
              checked: true,
              closeOnClick: true,
            }),
          );

          menu.checkboxItemIndicator(
            pass("MenuStyle.styledContext checkboxItemIndicator", {
              element: h.span,
              value: "grid",
              keepMounted: true,
            }),
          );

          menu.radioItem(
            pass("MenuStyle.styledContext radioItem", {
              element: h.div,
              value: "list",
              closeOnClick: true,
            }),
          );

          menu.radioItemIndicator(
            pass("MenuStyle.styledContext radioItemIndicator", {
              element: h.span,
              value: "list",
              keepMounted: true,
            }),
          );

          return h.div;
        },
      }),
    );

    styled.Menubars(h, pass("MenubarStyle.styled", { ...child, props: {}, view }));
    styled.Meters(h, pass("MeterStyle.styled", { ...child, props: { value: 1 }, view }));

    styled.NavigationMenus(
      h,
      pass("NavigationMenuStyle.styled", {
        ...child,
        props: {},
        view: (navigationMenu) => {
          navigationMenu.link(
            pass("NavigationMenuStyle.styled link", { element: h.a, active: true }),
          );

          return h.div;
        },
      }),
    );

    styled.NumberFields(
      h,
      pass("NumberFieldStyle.styled", {
        ...child,
        props: { value: 1 },
        view: (numberField) => {
          numberField.decrement(
            pass("NumberFieldStyle.styled decrement", { element: h.button, disabled: true }),
          );

          numberField.increment(
            pass("NumberFieldStyle.styled increment", { element: h.button, disabled: true }),
          );

          numberField.scrubArea(
            pass("NumberFieldStyle.styled scrubArea", {
              element: h.span,
              direction: "vertical",
              pixelSensitivity: 4,
              teleportDistance: 100,
            }),
          );

          return h.div;
        },
      }),
    );

    styled.OTPFields(
      h,
      pass("OTPFieldStyle.styled", {
        ...child,
        props: { value: Redacted.make(""), length: 4 },
        view,
      }),
    );

    styled.Popovers(
      h,
      pass("PopoverStyle.styled", {
        ...child,
        props: { open: true },
        view: (popover) => {
          popover.trigger(
            pass("PopoverStyle.styled trigger", {
              element: h.button,
              openOnHover: true,
              delay: 200,
              closeDelay: 100,
              disabled: true,
            }),
          );

          return h.div;
        },
      }),
    );

    styled.PopoverTriggers(
      h,
      pass("PopoverStyle.styledTrigger", { props: { open: true, popupId: "popover" } }),
    );

    styled.PreviewCards(
      h,
      pass("PreviewCardStyle.styled", {
        ...child,
        props: { open: true },
        view: (previewCard) => {
          previewCard.trigger(
            pass("PreviewCardStyle.styled trigger", { element: h.a, delay: 200, closeDelay: 100 }),
          );

          return h.div;
        },
      }),
    );

    styled.PreviewCardTriggers(
      h,
      pass("PreviewCardStyle.styledTrigger", { props: { open: true, popupId: "card" } }),
    );

    styled.Progresses(h, pass("ProgressStyle.styled", { ...child, props: { value: 1 }, view }));

    styled.RadioGroups(
      h,
      pass("RadioGroupStyle.styled", {
        ...child,
        props: { value: "a", items: [] },
        view: (radioGroup) => {
          radioGroup.indicator(
            pass("RadioGroupStyle.styled indicator", {
              element: h.span,
              value: "a",
              keepMounted: true,
            }),
          );

          return h.div;
        },
      }),
    );

    styled.RangeCalendars(
      h,
      pass("RangeCalendarStyle.styled", {
        ...child,
        props: { ...month, value: null },
        view: (calendar) => {
          calendar.day(
            pass("RangeCalendarStyle.styled day", {
              element: h.button,
              date: day,
              unavailable: true,
            }),
          );

          return h.div;
        },
      }),
    );

    styled.ScrollAreas(
      h,
      pass("ScrollAreaStyle.styled", {
        ...child,
        props: {},
        view: (scrollArea) => {
          scrollArea.scrollbar(
            pass("ScrollAreaStyle.styled scrollbar", {
              element: h.div,
              thumb: h.div,
              orientation: "horizontal",
              keepMounted: true,
            }),
          );

          return h.div;
        },
      }),
    );

    styled.Selects(
      h,
      pass("SelectStyle.styled", {
        ...child,
        props: { open: true, items: [] },
        view: (select) => {
          select.itemIndicator(
            pass("SelectStyle.styled itemIndicator", {
              element: h.span,
              value: "light",
              keepMounted: true,
            }),
          );

          select.scrollUpArrow(
            pass("SelectStyle.styled scrollUpArrow", { element: h.div, keepMounted: true }),
          );

          select.scrollDownArrow(
            pass("SelectStyle.styled scrollDownArrow", { element: h.div, keepMounted: true }),
          );

          return h.div;
        },
      }),
    );

    styled.Separators(h, pass("SeparatorStyle.styled", { props: { orientation: "vertical" } }));

    styled.Sliders(
      h,
      pass("SliderStyle.styled", {
        ...child,
        props: { value: 1 },
        view: (slider) => {
          slider.thumb(
            pass("SliderStyle.styled thumb", { element: h.div, input: h.input, index: 1 }),
          );

          return h.div;
        },
      }),
    );

    styled.Switches(
      h,
      pass("SwitchStyle.styled", {
        props: { checked: true },
        onToggle: () => Message.Reported(),
        view,
      }),
    );

    styled.TabSets(
      h,
      pass("TabsStyle.styled", { ...child, props: { value: "a", tabs: [] }, view }),
    );
    styled.Toasts(h, pass("ToastStyle.styled", { ...child, props: {}, view }));

    styled.Toggles(
      h,
      pass("ToggleStyle.styled", {
        props: { pressed: true },
        onToggle: () => Message.Reported(),
      }),
    );

    styled.ToggleGroups(
      h,
      pass("ToggleGroupStyle.styled", { ...child, props: { value: [], items: [] }, view }),
    );

    styled.Toolbars(h, pass("ToolbarStyle.styled", { ...child, props: { items: [] }, view }));
    styled.Tooltips(h, pass("TooltipStyle.styled", { ...child, props: { open: true }, view }));
    styled.VirtualLists(
      h,
      pass("VirtualListStyle.styled", { ...child, props: { itemSize: 1 }, view }),
    );

    return h.div;
  },
});

// Every styled function this package exports, as `<Namespace>.<function>`.
const functions = Object.entries(Kit).flatMap(([namespace, exported]) =>
  namespace.endsWith("Style") ? Object.keys(exported).map((name) => `${namespace}.${name}`) : [],
);

// The options a styled function replaces: the builders it sets a class on, and the view it wraps.
const replaced = { element: null, thumb: null, view: null };

describe("a styled function", () => {
  it.each(functions)("%s hands its component every option the app passed", (name) => {
    Scene.start(Probe, {});

    expect([...sent.keys()]).toContain(name);
    expect({ ...got.get(name), ...replaced }).toEqual({ ...sent.get(name), ...replaced });
  });

  it("hands each part that takes an optional key every key the app passed", () => {
    Scene.start(Probe, {});

    const parts = [...sent.keys()].filter((name) => name.includes(" "));

    expect(parts).toHaveLength(31);

    expect(parts.map((name) => ({ name, ...got.get(name), ...replaced }))).toEqual(
      parts.map((name) => ({ name, ...sent.get(name), ...replaced })),
    );
  });
});
