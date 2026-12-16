// Refused: badge-a.css.ts's surface written again, under another label.
import * as Surface from "@kutur-kit/strict-css/Surface";

// Imported first, so the copy is the second however the test files are ordered.
import "./badge-a.css.ts";

export const panel = Surface.own({ label: "panel", fill: "#ffffff", ink: "#171717" });
