// A theme on a region: the controls in it are rounder and larger, and so is what they open,
// since a popup is drawn where the view wrote it. The brand on `<html>` still reaches the region.

import type { Html } from "effect/ui/html";
import type * as View from "effect/ui/View";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { region } from "./region.css.ts";

export const Filters = <Msg, R>(h: Html.H<Msg>, controls: View.Content<Msg, R>) =>
  Style.on(h, "section", region).children(controls);
