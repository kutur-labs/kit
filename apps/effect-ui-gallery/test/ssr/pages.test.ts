// Runs in Chromium, for its DOM: Effect UI's `ssr` renders a page of the gallery on the server,
// hydrates that HTML with the same props and fails with what hydration did not adopt. It reads
// the app's source, where test/browser reads the production build.
import { Router } from "@effect/ui";
import { ssr } from "@effect/ui/html/testing";
import { TestHost } from "@effect/ui/testing";
import { expect, it } from "@effect/vitest";
import { Effect, Layer } from "effect";

import { App } from "../../src/app.ts";
import { AppRoute } from "../../src/routes.ts";

const at = (url: string) =>
  Layer.mergeAll(Router.memory({ routes: AppRoute, url }), TestHost.layer());

const rendered = [
  { path: "/", heading: "Effect UI's components, drawn with StyleX", page: "OverviewPage" },
  { path: "/button", heading: "Button", page: "ButtonPage" },
  { path: "/dialog", heading: "Dialog", page: "DialogPage" },
  { path: "/field", heading: "Field", page: "FieldPage" },
  { path: "/input", heading: "Input", page: "InputPage" },
  { path: "/select", heading: "Select", page: "SelectPage" },
  { path: "/autocomplete", heading: "Autocomplete", page: "AutocompletePage" },
  { path: "/combobox", heading: "Combobox", page: "ComboboxPage" },
  { path: "/fieldset", heading: "Fieldset", page: "FieldsetPage" },
  { path: "/file-drop", heading: "FileDrop", page: "FileDropPage" },
  { path: "/form", heading: "Form", page: "FormPage" },
  { path: "/number-field", heading: "NumberField", page: "NumberFieldPage" },
  { path: "/otp-field", heading: "OTPField", page: "OTPFieldPage" },
  { path: "/checkbox", heading: "Checkbox", page: "CheckboxPage" },
  { path: "/checkbox-group", heading: "CheckboxGroup", page: "CheckboxGroupPage" },
  { path: "/radio-group", heading: "RadioGroup", page: "RadioGroupPage" },
  { path: "/slider", heading: "Slider", page: "SliderPage" },
  { path: "/switch", heading: "Switch", page: "SwitchPage" },
  { path: "/toggle", heading: "Toggle", page: "TogglePage" },
  { path: "/toggle-group", heading: "ToggleGroup", page: "ToggleGroupPage" },
  { path: "/avatar", heading: "Avatar", page: "AvatarPage" },
  { path: "/calendar", heading: "Calendar", page: "CalendarPage" },
  { path: "/date-field", heading: "DateField", page: "DateFieldPage" },
  { path: "/date-picker", heading: "DatePicker", page: "DatePickerPage" },
  { path: "/time-field", heading: "TimeField", page: "TimeFieldPage" },
  { path: "/meter", heading: "Meter", page: "MeterPage" },
  { path: "/progress", heading: "Progress", page: "ProgressPage" },
  { path: "/range-calendar", heading: "RangeCalendar", page: "RangeCalendarPage" },
  { path: "/alert-dialog", heading: "AlertDialog", page: "AlertDialogPage" },
  { path: "/drawer", heading: "Drawer", page: "DrawerPage" },
  { path: "/menu", heading: "Menu", page: "MenuPage" },
  { path: "/menubar", heading: "Menubar", page: "MenubarPage" },
  { path: "/popover", heading: "Popover", page: "PopoverPage" },
  { path: "/preview-card", heading: "PreviewCard", page: "PreviewCardPage" },
  // /toast is not here: its region is a popover that shows on mount, which a document this
  // harness does not make fully active refuses. test/browser/pages.test.ts hydrates it.
  { path: "/tooltip", heading: "Tooltip", page: "TooltipPage" },
  { path: "/accordion", heading: "Accordion", page: "AccordionPage" },
  { path: "/collapsible", heading: "Collapsible", page: "CollapsiblePage" },
  { path: "/navigation-menu", heading: "NavigationMenu", page: "NavigationMenuPage" },
  { path: "/scroll-area", heading: "ScrollArea", page: "ScrollAreaPage" },
  { path: "/separator", heading: "Separator", page: "SeparatorPage" },
  { path: "/tabs", heading: "Tabs", page: "TabsPage" },
  { path: "/toolbar", heading: "Toolbar", page: "ToolbarPage" },
  { path: "/virtual-list", heading: "VirtualList", page: "VirtualListPage" },
];

it.effect.each(rendered)(
  "$path hydrates as the server rendered it",
  ({ path, heading, page: name }) =>
    Effect.gen(function* () {
      const page = yield* ssr(App, Router.props(AppRoute));

      expect(page.container.querySelector("h1")?.textContent).toBe(heading);
      // The shell and its page each adopted the state the server sent for them.
      expect(page.adopted).toContain("/App");
      expect(page.adopted.some((path) => path.endsWith(`/${name}[]`))).toBe(true);
      // The server's HTML held the page, with a look on its controls, not a shell the client
      // filled in.
      expect(page.html).toContain(`>${heading}</h1>`);
      expect(page.container.querySelector("main button")?.className).not.toBe("");
    }).pipe(Effect.provide(at(path))),
);
