// expect: "DatePicker styles its calendar under calendar: put these styles under calendar.day."
import { DatePicker } from "@effect/ui-kit";
import { DatePickerStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = DatePickerStyle.styled(DatePicker, { day: s.base });
