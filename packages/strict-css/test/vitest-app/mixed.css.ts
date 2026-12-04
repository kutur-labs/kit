// Refused: one export that holds a look and a token.
import * as Look from "@kutur-kit/strict-css/Look";

import { ink } from "./looks.css.ts";

export const theme = { vars: ink, look: Look.make({ color: ink.fg }) };
