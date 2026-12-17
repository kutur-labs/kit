import type { ComponentPage } from "./routes.ts";
import type { Html } from "effect/ui/html";

import { Match } from "effect";

import { AccordionPage } from "./pages/accordion.ts";
import { AlertDialogPage } from "./pages/alert-dialog.ts";
import { AutocompletePage } from "./pages/autocomplete.ts";
import { AvatarPage } from "./pages/avatar.ts";
import { ButtonPage } from "./pages/button.ts";
import { CalendarPage } from "./pages/calendar.ts";
import { CheckboxGroupPage } from "./pages/checkbox-group.ts";
import { CheckboxPage } from "./pages/checkbox.ts";
import { CollapsiblePage } from "./pages/collapsible.ts";
import { ComboboxPage } from "./pages/combobox.ts";
import { DateFieldPage } from "./pages/date-field.ts";
import { DatePickerPage } from "./pages/date-picker.ts";
import { DialogPage } from "./pages/dialog.ts";
import { DrawerPage } from "./pages/drawer.ts";
import { FieldPage } from "./pages/field.ts";
import { FieldsetPage } from "./pages/fieldset.ts";
import { FileDropPage } from "./pages/file-drop.ts";
import { FormPage } from "./pages/form.ts";
import { InputPage } from "./pages/input.ts";
import { MenuPage } from "./pages/menu.ts";
import { MenubarPage } from "./pages/menubar.ts";
import { MeterPage } from "./pages/meter.ts";
import { NavigationMenuPage } from "./pages/navigation-menu.ts";
import { NumberFieldPage } from "./pages/number-field.ts";
import { OTPFieldPage } from "./pages/otp-field.ts";
import { PopoverPage } from "./pages/popover.ts";
import { PreviewCardPage } from "./pages/preview-card.ts";
import { ProgressPage } from "./pages/progress.ts";
import { RadioGroupPage } from "./pages/radio-group.ts";
import { RangeCalendarPage } from "./pages/range-calendar.ts";
import { ScrollAreaPage } from "./pages/scroll-area.ts";
import { SelectPage } from "./pages/select.ts";
import { SeparatorPage } from "./pages/separator.ts";
import { SliderPage } from "./pages/slider.ts";
import { SwitchPage } from "./pages/switch.ts";
import { TabsPage } from "./pages/tabs.ts";
import { TimeFieldPage } from "./pages/time-field.ts";
import { ToastPage } from "./pages/toast.ts";
import { ToggleGroupPage } from "./pages/toggle-group.ts";
import { TogglePage } from "./pages/toggle.ts";
import { ToolbarPage } from "./pages/toolbar.ts";
import { TooltipPage } from "./pages/tooltip.ts";
import { VirtualListPage } from "./pages/virtual-list.ts";

export const componentPage = <Msg>(h: Html.H<Msg>, current: ComponentPage) =>
  Match.value(current)
    .pipe(
      Match.when("accordion", () => AccordionPage(h, {})),
      Match.when("alert-dialog", () => AlertDialogPage(h, {})),
      Match.when("autocomplete", () => AutocompletePage(h, {})),
      Match.when("avatar", () => AvatarPage(h, {})),
      Match.when("button", () => ButtonPage(h, {})),
      Match.when("calendar", () => CalendarPage(h, {})),
      Match.when("checkbox", () => CheckboxPage(h, {})),
      Match.when("checkbox-group", () => CheckboxGroupPage(h, {})),
      Match.when("collapsible", () => CollapsiblePage(h, {})),
      Match.when("combobox", () => ComboboxPage(h, {})),
      Match.when("date-field", () => DateFieldPage(h, {})),
      Match.when("date-picker", () => DatePickerPage(h, {})),
      Match.when("dialog", () => DialogPage(h, {})),
      Match.when("drawer", () => DrawerPage(h, {})),
      // A pipe takes 20 functions at most: the pages go on in a second one.
    )
    .pipe(
      Match.when("field", () => FieldPage(h, {})),
      Match.when("fieldset", () => FieldsetPage(h, {})),
      Match.when("file-drop", () => FileDropPage(h, {})),
      Match.when("form", () => FormPage(h, {})),
      Match.when("input", () => InputPage(h, {})),
      Match.when("menu", () => MenuPage(h, {})),
      Match.when("menubar", () => MenubarPage(h, {})),
      Match.when("meter", () => MeterPage(h, {})),
      Match.when("navigation-menu", () => NavigationMenuPage(h, {})),
      Match.when("number-field", () => NumberFieldPage(h, {})),
      Match.when("otp-field", () => OTPFieldPage(h, {})),
      Match.when("popover", () => PopoverPage(h, {})),
      Match.when("preview-card", () => PreviewCardPage(h, {})),
      Match.when("progress", () => ProgressPage(h, {})),
      Match.when("radio-group", () => RadioGroupPage(h, {})),
    )
    .pipe(
      Match.when("range-calendar", () => RangeCalendarPage(h, {})),
      Match.when("scroll-area", () => ScrollAreaPage(h, {})),
      Match.when("select", () => SelectPage(h, {})),
      Match.when("separator", () => SeparatorPage(h, {})),
      Match.when("slider", () => SliderPage(h, {})),
      Match.when("switch", () => SwitchPage(h, {})),
      Match.when("tabs", () => TabsPage(h, {})),
      Match.when("time-field", () => TimeFieldPage(h, {})),
      Match.when("toast", () => ToastPage(h, {})),
      Match.when("toggle", () => TogglePage(h, {})),
      Match.when("toggle-group", () => ToggleGroupPage(h, {})),
      Match.when("toolbar", () => ToolbarPage(h, {})),
      Match.when("tooltip", () => TooltipPage(h, {})),
      Match.when("virtual-list", () => VirtualListPage(h, {})),
      Match.exhaustive,
    );
