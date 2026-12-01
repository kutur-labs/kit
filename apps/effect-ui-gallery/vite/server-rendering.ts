// Server rendering for an Effect UI app under Vite, which Effect UI ships no plugin for. The app
// has no index.html: a server entry answers each request with the document. This plugin runs that
// entry in dev, builds it after the client, and tells it which files the document loads.
import type { ServerResponse } from "node:http";
import type { Assets } from "virtual:server-rendering/assets";

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { Predicate, Schema } from "effect";
import {
  isRunnableDevEnvironment,
  type Connect,
  type Plugin,
  type PreviewServer,
  type ViteDevServer,
} from "vite";

/** The app's entries, as paths from the Vite root, such as `src/entry.ts`. */
export type Options = Readonly<{
  /** The module the browser runs, which hydrates the server's HTML and imports the stylesheet. */
  clientEntry: string;
  /**
   * The module whose default export is `{ fetch(request): Promise<Response> }`. It imports
   * `virtual:server-rendering/assets`, which vite/assets.d.ts types, for the client files its
   * document loads.
   */
  serverEntry: string;
}>;

const assetsId = "virtual:server-rendering/assets";

const resolvedAssetsId = `\0${assetsId}`;

const clientOutDir = "dist/client";

const serverOutDir = "dist/server";

// Vite writes the client build's manifest here, under the client's outDir.
const manifestFile = ".vite/manifest.json";

const Chunk = Schema.Struct({
  file: Schema.String,
  css: Schema.optional(Schema.Array(Schema.String)),
  imports: Schema.optional(Schema.Array(Schema.String)),
});

const Manifest = Schema.fromJsonString(Schema.Record(Schema.String, Chunk));

// The entry's chunk, its stylesheets and every chunk it imports statically, from Vite's manifest.
const builtAssets = async (root: string, base: string, clientEntry: string): Promise<Assets> => {
  const manifest = Schema.decodeSync(Manifest)(
    await readFile(resolve(root, clientOutDir, manifestFile), "utf8"),
  );

  const entry = manifest[clientEntry];

  if (entry === undefined) {
    throw new Error(
      `The client build's manifest has no ${clientEntry}. Build the client environment before the server's.`,
    );
  }

  const reached = new Set<string>();

  const walk = (keys: ReadonlyArray<string>): void => {
    for (const key of keys) {
      if (reached.has(key)) continue;

      reached.add(key);
      walk(manifest[key]?.imports ?? []);
    }
  };

  walk(entry.imports ?? []);

  const chunks = Array.from(reached).flatMap((key) => {
    const chunk = manifest[key];

    return chunk === undefined ? [] : [chunk];
  });

  const url = (file: string) => `${base}${file}`;

  return {
    scripts: [url(entry.file)],
    stylesheets: Array.from(
      new Set([...(entry.css ?? []), ...chunks.flatMap((chunk) => chunk.css ?? [])]),
    ).map(url),
    preloads: chunks.map((chunk) => url(chunk.file)),
  };
};

const isFetch = (input: unknown): input is (request: Request) => Promise<Response> =>
  Predicate.isFunction(input);

const ServerEntry = Schema.Struct({ default: Schema.Struct({ fetch: Schema.declare(isFetch) }) });

const requestOf = (request: Connect.IncomingMessage): Request => {
  const headers = new Headers();

  for (const [name, value] of Object.entries(request.headers)) {
    if (Predicate.isString(value)) headers.set(name, value);
  }

  return new Request(
    new URL(
      request.originalUrl ?? request.url ?? "/",
      `http://${headers.get("host") ?? "localhost"}`,
    ),
    { headers },
  );
};

// The body may have grown since the entry measured it, in `transformIndexHtml`, so its length is
// taken again here.
const send = (response: ServerResponse, answer: Response, body: string): void => {
  const headers = new Headers(answer.headers);

  headers.set("content-length", String(Buffer.byteLength(body)));
  response.writeHead(answer.status, Object.fromEntries(headers));
  response.end(body);
};

const isDocument = (answer: Response) =>
  (answer.headers.get("content-type") ?? "").startsWith("text/html");

// Runs after Vite's own middlewares, so a module, a stylesheet or a file in public/ never reaches
// it. The entry loads through the server environment's module runner on every request, which
// returns the module it has until a file it imports changes. The document passes through
// `transformIndexHtml`, where Vite adds its client and effectUiStylex() the stylesheet links.
const devMiddleware =
  (server: ViteDevServer, serverEntry: string): Connect.NextHandleFunction =>
  (request, response, next) => {
    const { ssr } = server.environments;

    if (!isRunnableDevEnvironment(ssr)) {
      next(new Error("The ssr environment cannot run modules in this process."));

      return;
    }

    const render = async (): Promise<void> => {
      const entry = Schema.decodeUnknownSync(ServerEntry)(await ssr.runner.import(serverEntry));
      const answer = await entry.default.fetch(requestOf(request));
      const body = await answer.text();

      send(
        response,
        answer,
        isDocument(answer)
          ? await server.transformIndexHtml(request.originalUrl ?? "/", body)
          : body,
      );
    };

    render().catch(next);
  };

// `vite preview` serves the client build's files; every other path goes to the built server entry.
const previewMiddleware = (preview: PreviewServer): Connect.NextHandleFunction => {
  const entry = import(
    pathToFileURL(resolve(preview.config.root, serverOutDir, "fetch.js")).href
  ).then(Schema.decodeUnknownSync(ServerEntry));

  return (request, response, next) => {
    const render = async (): Promise<void> => {
      const answer = await (await entry).default.fetch(requestOf(request));

      send(response, answer, await answer.text());
    };

    render().catch(next);
  };
};

/**
 * Renders the app on the server in dev and builds it for a server: `dist/client/` holds the
 * browser's files and `dist/server/fetch.js` the server entry, bundled with everything it imports.
 * `vite build` builds both, the client first, since the server's document names the client's files.
 */
export const serverRendering = ({ clientEntry, serverEntry }: Options): Plugin => {
  let root = "";

  let base = "/";

  let isBuild = false;

  return {
    name: "gallery:server-rendering",
    config: (_config, { command }) => ({
      // No index.html to serve, and no fallback to one for paths the app does not know.
      appType: "custom",
      builder: {
        buildApp: async (builder) => {
          const { client, ssr } = builder.environments;

          if (client === undefined || ssr === undefined) {
            throw new Error("Vite configured no client or no ssr environment to build.");
          }

          await builder.build(client);
          await builder.build(ssr);
        },
      },
      environments: {
        client: {
          build: {
            outDir: clientOutDir,
            manifest: true,
            rolldownOptions: { input: clientEntry },
          },
        },
        ssr: {
          build: {
            outDir: serverOutDir,
            rolldownOptions: { input: { fetch: serverEntry } },
          },
          // The built entry runs wherever the server does, without the app's node_modules. In dev
          // Node loads the dependencies itself, which is faster.
          resolve: command === "build" ? { noExternal: true } : {},
        },
      },
    }),
    configResolved: (config) => {
      root = config.root;
      base = config.base;
      isBuild = config.command === "build";
    },
    resolveId: (id) => (id === assetsId ? resolvedAssetsId : undefined),
    load: async (id) => {
      if (id !== resolvedAssetsId) return undefined;

      // In dev the document names the entry's source, and `transformIndexHtml` adds the rest.
      const assets: Assets = isBuild
        ? await builtAssets(root, base, clientEntry)
        : { scripts: [`${base}${clientEntry}`], stylesheets: [], preloads: [] };

      return `export default ${JSON.stringify(assets)};\n`;
    },
    configureServer: (server) => () => {
      server.middlewares.use(devMiddleware(server, `/${serverEntry}`));
    },
    configurePreviewServer: (preview) => () => {
      preview.middlewares.use(previewMiddleware(preview));
    },
  };
};
