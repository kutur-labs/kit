import type { ContentOptions } from "../content.ts";

import { containment } from "./group.ts";

export const stress = async ({ root, items, cases }: ContentOptions) => {
  const containers = document.querySelectorAll(root);
  const container = containers[0];

  if (!container || containers.length !== 1) throw new Error("Expected one " + root);

  const targets = [...container.querySelectorAll(items)].filter(
    (node) => node.getClientRects().length,
  );

  if (!targets.length || !cases.length)
    throw new Error("Expected visible targets and content cases");

  const original = targets.map((node) => {
    if (!(node instanceof HTMLElement) || node.children.length)
      throw new Error("Select leaf elements for content checks: " + items);

    return {
      node,
      children: [...node.childNodes],
      style: node.getAttribute("style"),
      size: parseFloat(getComputedStyle(node).fontSize),
    };
  });

  const results: string[] = [];

  try {
    for (const { text, textScale = 1 } of cases) {
      for (const { node, size } of original) {
        node.textContent = text;
        node.style.setProperty("font-size", size * textScale + "px", "important");
      }

      await document.fonts.ready;
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );

      [container, ...targets].forEach((node) => {
        containment(container, node, (tag, at, property, _, actual) =>
          results.push(
            `${tag} ${at} at ${textScale}× with ${JSON.stringify(text)} escapes ${property} by ${actual}px`,
          ),
        );
        const box = node.getBoundingClientRect();

        if (
          !box.width ||
          !box.height ||
          node.scrollWidth > node.clientWidth ||
          node.scrollHeight > node.clientHeight
        )
          results.push(
            `${node.id || node.tagName} at ${textScale}× with ${JSON.stringify(text)}: ${box.width}×${box.height} box, ${node.scrollWidth}×${node.scrollHeight} content`,
          );
      });
    }
  } finally {
    for (const { node, children, style } of original) {
      node.replaceChildren(...children);

      if (style === null) node.removeAttribute("style");
      else node.setAttribute("style", style);
    }
  }

  return results;
};
