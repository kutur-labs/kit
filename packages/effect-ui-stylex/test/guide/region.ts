// A theme on a region: the controls in it are rounder and larger, and so is what they open,
// since a popup is drawn where the view wrote it. The brand on `<html>` still reaches the region.

import type { Html } from "effect/ui/html";
import type * as View from "effect/ui/View";

import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { roomy, soft } from "../app/theme.ts";

const s = stylex.create({
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x2 },
});

export const Filters = <Msg, R>(h: Html.H<Msg>, controls: View.Content<Msg, R>) =>
  h.section.attrs(stylex.attrs(soft, roomy, s.row)).children(controls);
