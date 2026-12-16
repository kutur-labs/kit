// Refused: Contrast.inactive at rest exempts a control that may never be disabled (SC114), a
// check of the element by itself, which Vitest with the plugin runs as the build does.
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Look from "@kutur-kit/strict-css/Look";

export const dimmed = Look.make({ opacity: 0.5, contrast: Contrast.inactive });
