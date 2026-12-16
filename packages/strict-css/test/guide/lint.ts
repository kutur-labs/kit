// An app's `oxlint.config.ts`, with the rules for this package: no spread in what a constructor
// is given, and a branch keyed by the value `Cond` makes and not by its text.
import strictCss from "@kutur-kit/oxc/strict-css";
import { defineConfig } from "oxlint";

export default defineConfig({ extends: [strictCss] });
