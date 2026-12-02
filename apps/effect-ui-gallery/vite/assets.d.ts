// The module vite/server-rendering.ts resolves for the server entry: the client files the
// entry's document loads.
declare module "virtual:server-rendering/assets" {
  /** The client files a document loads, as URL paths. */
  export type Assets = Readonly<{
    /** Module scripts, the client entry first. */
    scripts: ReadonlyArray<string>;
    /** Stylesheets to link in the head. Empty in dev, where Vite's plugins add the links. */
    stylesheets: ReadonlyArray<string>;
    /** The entry's static imports, for `<link rel="modulepreload">`. */
    preloads: ReadonlyArray<string>;
  }>;

  const assets: Assets;

  export default assets;
}
