// The readers the anchored popups share, on attribute fixtures: each field from the attribute
// @effect/ui-kit writes for it, on and off. The contract tests reach some of them through a
// component; the modules that use the others are written against these.
import { describe, expect, it } from "vitest";

import {
  arrowState,
  iconState,
  instantState,
  itemState,
  optionState,
  placedState,
  popupOpenState,
  positionerState,
  sides,
  transitionState,
  triggerState,
  viewportState,
} from "../src/internal/popup.ts";

const instants = ["click", "dismiss"] as const;

describe("popup state readers", () => {
  it("transitionState: open from data-open, and the status from the two transition attributes", () => {
    expect(transitionState({ "data-open": "", "data-starting-style": "" })).toEqual({
      open: true,
      transitionStatus: "starting",
    });

    expect(transitionState({ "data-closed": "", "data-ending-style": "" })).toEqual({
      open: false,
      transitionStatus: "ending",
    });
  });

  it("placedState: each side and alignment as written", () => {
    expect(sides.map((side) => placedState({ "data-side": side }, sides).side)).toEqual(sides);

    expect(
      ["center", "start", "end"].map((align) => placedState({ "data-align": align }, sides).align),
    ).toEqual(["center", "start", "end"]);
  });

  it("placedState: a module's own list of sides, as Select's with none", () => {
    const withNone = [...sides, "none"] as const;

    expect(placedState({ "data-side": "none" }, withNone).side).toBe("none");
    // The shared list has no such side, so it reads as the first.
    expect(placedState({ "data-side": "none" }, sides).side).toBe("bottom");
  });

  it("positionerState: open, placement and whether the anchor is hidden", () => {
    const placed = { "data-side": "left", "data-align": "end" };

    expect(
      positionerState({ ...placed, "data-open": "", "data-anchor-hidden": "" }, sides),
    ).toEqual({ open: true, side: "left", align: "end", anchorHidden: true });

    expect(positionerState({ ...placed, "data-closed": "" }, sides)).toEqual({
      open: false,
      side: "left",
      align: "end",
      anchorHidden: false,
    });
  });

  it("arrowState: open, placement and whether the arrow left the anchor's centre", () => {
    const placed = { "data-side": "top", "data-align": "start" };

    expect(arrowState({ ...placed, "data-open": "", "data-uncentered": "" }, sides)).toEqual({
      open: true,
      side: "top",
      align: "start",
      uncentered: true,
    });

    expect(arrowState({ ...placed, "data-closed": "" }, sides)).toEqual({
      open: false,
      side: "top",
      align: "start",
      uncentered: false,
    });
  });

  it("instantState: the component's own reasons, and null without one", () => {
    expect(instantState({ "data-instant": "dismiss" }, instants)).toEqual({ instant: "dismiss" });
    expect(instantState({}, instants)).toEqual({ instant: null });
  });

  it("viewportState: the move between triggers and its direction as written", () => {
    expect(
      viewportState(
        {
          "data-transitioning": "",
          "data-activation-direction": "right ",
          "data-instant": "click",
        },
        instants,
      ),
    ).toEqual({ transitioning: true, activationDirection: "right ", instant: "click" });

    expect(viewportState({}, instants)).toEqual({
      transitioning: false,
      activationDirection: null,
      instant: null,
    });
  });

  it("popupOpenState: from aria-expanded, whatever data-popup-open says", () => {
    // A Tooltip's trigger on the same button wrote, or removed, data-popup-open for the tooltip.
    expect(popupOpenState({ "aria-expanded": "true" })).toEqual({ popupOpen: true });

    expect(popupOpenState({ "aria-expanded": "false", "data-popup-open": "" })).toEqual({
      popupOpen: false,
    });
  });

  it("triggerState: popupOpen, pressed and disabled, each from its own attribute", () => {
    expect(triggerState({ "aria-expanded": "true" })).toEqual({
      popupOpen: true,
      pressed: false,
      disabled: false,
    });

    expect(triggerState({ "aria-expanded": "false", "data-pressed": "" })).toEqual({
      popupOpen: false,
      pressed: true,
      disabled: false,
    });

    expect(triggerState({ "data-disabled": "" })).toEqual({
      popupOpen: false,
      pressed: false,
      disabled: true,
    });
  });

  it("iconState: popupOpen from data-popup-open, which nothing else writes on an icon", () => {
    expect(iconState({ "data-popup-open": "" })).toEqual({ popupOpen: true });
    expect(iconState({ "aria-expanded": "true" })).toEqual({ popupOpen: false });
  });

  it("itemState and optionState: each flag from its own attribute", () => {
    expect(itemState({ "data-highlighted": "" })).toEqual({ highlighted: true, disabled: false });
    expect(itemState({ "data-disabled": "" })).toEqual({ highlighted: false, disabled: true });

    expect(optionState({ "data-selected": "" })).toEqual({
      highlighted: false,
      disabled: false,
      selected: true,
    });

    expect(optionState({ "data-highlighted": "", "data-disabled": "" })).toEqual({
      highlighted: true,
      disabled: true,
      selected: false,
    });
  });
});
