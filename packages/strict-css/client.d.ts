// Types of the module the plugin writes. Reference it from an app:
//
//   /// <reference types="@kutur-kit/strict-css/client" />

declare module "virtual:strict-css" {
  /**
   * The stylesheet's address: a content-hashed file of the same build in `vite build`, and the
   * address the dev server answers in `vite dev`.
   */
  export const href: string;
}
