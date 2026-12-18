# Kit documentation

Fumadocs with TanStack Start for `https://kit.kuturlabs.com`.

```sh
pnpm --filter @kutur-kit/docs dev
pnpm --filter @kutur-kit/docs build
pnpm --filter @kutur-kit/docs deploy:prod
```

The build prerenders every route to `.output/public`: pages, `.md` and `llms` text routes, the sitemap, the search index (`/api/search.json`) and loader data for client navigation. It then fails on links to missing pages or headings. New text routes must be added to `pages` in `vite.config.ts`, since the crawler follows HTML links only.

## Browser audit

Run `pnpm exec turbo run test:browser --filter=@kutur-kit/docs` to build the site and audit it in Chromium. The suite checks the homepage, navigation, search results, both playgrounds, the Actions reference and every component’s initial preview. It runs in light and dark mode, with forced colors in both modes, with reduced motion and at 320px with a mouse or touch input.

The layout tests use `Audit.layout` on every prerendered site page at 1280px and 320px. They hold back scripts until Chromium paints the HTML, then wait for network activity to stop and fonts to load. A horizontal scrollbar or any unexpected layout shift fails the test. The report includes the shift score, time in milliseconds and the positions of affected elements when Chromium supplies them.

This checks startup in the top-level document. It excludes shifts after recent input and movement inside the preview frames. It does not measure a full visit’s Cumulative Layout Shift (CLS).

The docs use `Sheet.css()` directly. The previews also load the Strict CSS compiler’s statements so the audit can compare the declared styles with what the browser draws.

## Deployment

`deploy:prod` runs `alchemy.run.ts` with the `prod` stage. It builds the site and serves `.output/public` from a Cloudflare Worker with static assets on the custom domain `kit.kuturlabs.com`, which Cloudflare provisions with its DNS record and certificate. The `kuturlabs.com` zone must be in the deploying account. Stack state is kept in the account's alchemy state store, so any machine with access to the account can deploy.

`worker.ts` runs before the assets for `/docs` paths only. It redirects requests that prefer Markdown to the page's `.md` file, as `src/start.ts` does in development.

## Content

Edit `content/index.mdx` for Getting started and `content/docs` for other introductory pages. Package pages are generated from `packages/*/README.md`, with titles and descriptions from each `package.json`; the Getting started cards and the home page list use the same descriptions. To add a package, add it to `scripts/sync-package-docs.ts`. Restart the dev server after changing a README, manifest or template. Generated pages are ignored by Git.

Run the build before standalone type checks to generate the route tree and MDX types. The workspace check task handles this dependency.

## Effect UI section

Edit the guides in `content/effect-ui`. A line `<!-- demo: path -->` in a template becomes the file at that path, from the repository's root: its leading comment as a paragraph, and the code under it as a block. Every such file is in `packages/effect-ui/test`, where the package's typecheck compiles it and its tests run it, so write TypeScript for these pages there and not in a template. `<!-- install -->` becomes the install command of the package's README.

The components reference is generated: its families, names and summaries come from `apps/effect-ui-gallery/src/catalog.ts`, each example from `packages/effect-ui/test/usage/<name>.ts` and the list of drawn functions from the exports of `src/components/<name>.ts`. To add a component, add it to the catalog and write its example.

The docs build compiles the gallery into `public/examples/`. Each component page embeds the same view as the gallery in a lazy-loaded frame. Edit the live examples in `apps/effect-ui-gallery/src/pages/`. Restart the docs dev server to rebuild the frames. Markdown pages link to each preview and include the TypeScript example inline.

## Site styles

`scripts/ui.ts` generates the site stylesheet and React class names from Kutur UI. Change the mapping there to style Fumadocs controls. The site loads the stylesheet directly to preserve `light-dark()` in the color tokens. The embedded examples run Effect UI in separate documents and follow the reader’s theme.

## Guides and playgrounds

Edit guide templates in `content/guides` and executable programs in `src/demos`. The content sync script embeds those programs into the generated guides, so the displayed code is the code the playground runs. Templates use `<!-- demo:permission -->` and `<!-- demo:storage -->` as insertion points. Restart the dev server after editing a template or demo source to refresh the displayed snippets.

`pnpm --filter @kutur-kit/docs test` runs the demo behavior checks. The browser programs use workspace packages directly, with memory storage and a test audit log. They make no storage requests and start with fresh state on each run.
