import type { GeometryFinding } from "../geometry.ts";

import { located } from "./dom.ts";

export const resize = (root: string) => {
  const matches = document.querySelectorAll(root);
  const target = matches[0];

  if (matches.length !== 1 || !(target instanceof HTMLElement))
    throw new Error("Expected one HTML container for " + root);
  const { style } = target;
  const inline = target.getAttribute("style");

  const original = ["width", "box-sizing", "transition-property"].map((key) => ({
    key,
    value: style.getPropertyValue(key),
    priority: style.getPropertyPriority(key),
  }));

  const set = async (width: number): Promise<readonly GeometryFinding[]> => {
    if (!target.isConnected || document.querySelector(root) !== target)
      throw new Error("Container replaced during resize: " + root);
    style.setProperty("transition-property", "none", "important");
    style.setProperty("box-sizing", "border-box", "important");
    style.setProperty("width", width + "px", "important");
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    const actual = target.getBoundingClientRect().width;

    if (Math.abs(actual - width) < 0.02) return [];

    const _tag = "ContainerResize";

    return [
      {
        _tag,
        at: located(target),
        property: "container width",
        state: "rest",
        actual,
        expected: width,
      },
    ];
  };

  const restore = () => {
    for (const { key, value, priority } of original) style.setProperty(key, value, priority);

    // Synchronize Chromium's lazy style attribute before removing an empty declaration.
    if (inline === null && target.getAttribute("style") === "") target.removeAttribute("style");
  };

  return { set, restore };
};
