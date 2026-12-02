// The components by family, each with the path of its page and one sentence about it. The
// routes, the navigation and the overview's index list them from here, and the documentation
// site reads this file for its reference, so it holds data alone and imports nothing.

type Listed = Readonly<{
  /** The path of the component's page, and the name of its module in the package. */
  page: string;
  title: string;
  summary: string;
}>;

type Group = Readonly<{
  /** The family's name, and its anchor on the overview once lowercased and hyphenated. */
  name: string;
  summary: string;
  pages: ReadonlyArray<Listed>;
}>;

export const families = [
  {
    name: "Actions",
    summary: "Controls a press acts on, alone, in a group or in a bar.",
    pages: [
      {
        page: "button",
        title: "Button",
        summary: "A pressable control in a variant, a tone and a size, with an icon at either end.",
      },
      {
        page: "toggle",
        title: "Toggle",
        summary: "A button that stays pressed: outline or ghost.",
      },
      {
        page: "toggle-group",
        title: "ToggleGroup",
        summary: "Segments in a well that share one value, one at a time or several.",
      },
      {
        page: "toolbar",
        title: "Toolbar",
        summary: "Buttons, links and inputs as one tab stop, which the arrow keys move through.",
      },
    ],
  },
  {
    name: "Forms",
    summary: "Fields that hold a value, and what labels, groups and submits them.",
    pages: [
      {
        page: "field",
        title: "Field",
        summary: "A label, a control, a description and an error as one stack.",
      },
      {
        page: "fieldset",
        title: "Fieldset",
        summary: "Fields under one legend, disabled together.",
      },
      {
        page: "form",
        title: "Form",
        summary:
          "A column of fields over a row of actions, which reports a submit with its values.",
      },
      {
        page: "input",
        title: "Input",
        summary: "A field's box, with an icon or a clear button in either cap.",
      },
      {
        page: "number-field",
        title: "NumberField",
        summary: "A number between a minus and a plus, which a drag on its label also changes.",
      },
      {
        page: "otp-field",
        title: "OTPField",
        summary: "A one-time code, one character to a slot.",
      },
      {
        page: "select",
        title: "Select",
        summary: "A field that is pressed, not typed in, and a raised list of options.",
      },
      {
        page: "combobox",
        title: "Combobox",
        summary:
          "A field that filters a list as you type and picks one value or several, as chips.",
      },
      {
        page: "autocomplete",
        title: "Autocomplete",
        summary: "Free text with a list that suggests ways to finish it.",
      },
      {
        page: "file-drop",
        title: "FileDrop",
        summary: "A zone that takes dropped files, with a button that opens the file picker.",
      },
    ],
  },
  {
    name: "Choices",
    summary: "Marks beside a label, and a value on a track.",
    pages: [
      {
        page: "checkbox",
        title: "Checkbox",
        summary: "A box that is ticked, empty or stands for several.",
      },
      {
        page: "checkbox-group",
        title: "CheckboxGroup",
        summary: "Checkboxes that share one list of values, under one heading.",
      },
      {
        page: "radio-group",
        title: "RadioGroup",
        summary: "One choice of several, which the arrow keys move.",
      },
      {
        page: "switch",
        title: "Switch",
        summary: "A setting that is on or off the moment it is pressed.",
      },
      {
        page: "slider",
        title: "Slider",
        summary: "A value on a track, or a range between two thumbs.",
      },
    ],
  },
  {
    name: "Dates",
    summary: "A month of days to pick from, and fields that take a date.",
    pages: [
      {
        page: "calendar",
        title: "Calendar",
        summary: "A month between two arrows over a grid of days.",
      },
      {
        page: "range-calendar",
        title: "RangeCalendar",
        summary: "A stay picked with two presses, drawn as a band from its first day to its last.",
      },
      {
        page: "date-field",
        title: "DateField",
        summary: "A date typed into a field, read in the order of the reader's locale.",
      },
      {
        page: "time-field",
        title: "TimeField",
        summary: "A time of day typed into a field, in the reader's 12 or 24 hours.",
      },
      {
        page: "date-picker",
        title: "DatePicker",
        summary: "A date typed, or picked from a calendar the field's end cap opens.",
      },
    ],
  },
  {
    name: "Overlays",
    summary: "Surfaces over the page: modal panels, anchored popups and notices.",
    pages: [
      {
        page: "dialog",
        title: "Dialog",
        summary: "A modal panel over a scrim, with a title, a description and actions.",
      },
      {
        page: "alert-dialog",
        title: "AlertDialog",
        summary: "A dialog that asks a question and stays until it is answered.",
      },
      {
        page: "drawer",
        title: "Drawer",
        summary: "A sheet at an edge of the screen, which a swipe dismisses.",
      },
      {
        page: "popover",
        title: "Popover",
        summary: "A raised panel beside its trigger, with an arrow that points at it.",
      },
      {
        page: "tooltip",
        title: "Tooltip",
        summary: "A short label for a control, under the pointer or the keyboard's focus.",
      },
      {
        page: "preview-card",
        title: "PreviewCard",
        summary: "A card that shows what a link leads to while the pointer rests on it.",
      },
      {
        page: "toast",
        title: "Toast",
        summary: "Notices that stack in a corner and spread under the pointer.",
      },
    ],
  },
  {
    name: "Navigation",
    summary: "Menus of actions, and ways from one view to another.",
    pages: [
      {
        page: "menu",
        title: "Menu",
        summary: "A raised list of actions, with checkbox, radio and submenu items and a filter.",
      },
      {
        page: "menubar",
        title: "Menubar",
        summary: "A bar of menus, as an application has at its top.",
      },
      {
        page: "navigation-menu",
        title: "NavigationMenu",
        summary: "Links to the pages of a site, with the current one marked.",
      },
      {
        page: "tabs",
        title: "Tabs",
        summary: "Panels behind a list of tabs, as a segmented well or over a hairline.",
      },
    ],
  },
  {
    name: "Layout and display",
    summary: "Panels that open and scroll, and what shows a person or an amount.",
    pages: [
      {
        page: "accordion",
        title: "Accordion",
        summary: "Rows that open a panel each, one at a time or several.",
      },
      {
        page: "collapsible",
        title: "Collapsible",
        summary: "One row that opens and closes the panel under it.",
      },
      {
        page: "scroll-area",
        title: "ScrollArea",
        summary: "A viewport with thin scrollbars that show under the pointer.",
      },
      {
        page: "separator",
        title: "Separator",
        summary: "A hairline between two parts of a page or of a row.",
      },
      {
        page: "virtual-list",
        title: "VirtualList",
        summary: "A long list that draws only the rows near what it shows.",
      },
      {
        page: "avatar",
        title: "Avatar",
        summary: "A picture or initials in a circle as tall as a control.",
      },
      {
        page: "meter",
        title: "Meter",
        summary: "A measure within a known range, as a label and a value over a track.",
      },
      {
        page: "progress",
        title: "Progress",
        summary: "How far a task has come, or a sweep while that is unknown.",
      },
    ],
  },
] as const satisfies ReadonlyArray<Group>;

/** Components that do one kind of job, in the order the gallery lists them. */
export type Family = (typeof families)[number];

/** One component: its page's path, its name and what it is. */
export type Entry = Family["pages"][number];

/** Every component's entry, in the order of the families. */
export const entries: ReadonlyArray<Entry> = families.flatMap(
  (family): ReadonlyArray<Entry> => family.pages,
);

/** A family's anchor on the overview: `layout-and-display`. */
export const anchorOf = (family: Family): string => family.name.toLowerCase().replaceAll(" ", "-");
