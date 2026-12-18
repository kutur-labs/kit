import type { MDXComponents } from "mdx/types";

import defaultMdxComponents from "fumadocs-ui/mdx";

import ui from "@/styles/ui.gen.json";

import { GalleryPreview } from "./gallery-preview";

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    Card: (props: React.ComponentProps<typeof defaultMdxComponents.Card>) => (
      <defaultMdxComponents.Card {...props} className={`${ui.card} ${props.className ?? ""}`} />
    ),
    GalleryPreview,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
