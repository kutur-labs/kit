import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname } from "node:path";

import { Predicate, Schema } from "effect";

/** What the server entry exports by default, built to dist/server/fetch.js: a fetch handler. */
export type FetchHandler = Readonly<{ fetch: (request: Request) => Promise<Response> }>;

// The bundle is plain JavaScript, so this checks the handler is a function and trusts
// vite/server-rendering.ts for its signature.
const isFetch = (input: unknown): input is FetchHandler["fetch"] => Predicate.isFunction(input);

const Entry = Schema.Struct({
  default: Schema.Struct({ fetch: Schema.declare(isFetch) }),
});

/** Loads the server entry of a build, such as `dist/server/fetch.js`. */
export const loadServerEntry = async (path: URL): Promise<FetchHandler> =>
  Schema.decodeUnknownSync(Entry)(await import(path.href)).default;

const contentTypes = new Map([
  [".css", "text/css"],
  [".js", "text/javascript"],
  [".woff2", "font/woff2"],
]);

const Listening = Schema.Struct({ port: Schema.Int });

const respond = async (
  handler: FetchHandler,
  client: URL,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> => {
  const path = request.url ?? "/";

  if (path.startsWith("/assets/")) {
    const body = await readFile(new URL(`.${path}`, client)).catch(() => undefined);
    response.writeHead(body === undefined ? 404 : 200, {
      "content-type": contentTypes.get(extname(path)) ?? "application/octet-stream",
    });
    response.end(body);

    return;
  }

  const page = await handler.fetch(
    new Request(new URL(path, "http://localhost"), { headers: { accept: "text/html" } }),
  );

  response.writeHead(page.status, Object.fromEntries(page.headers));
  response.end(await page.text());
};

/**
 * Serves a production build, as a host would: files from the build's `client` directory, such as
 * dist/client/, under /assets/, and every other path through the server entry. Resolves with the
 * base URL once it listens, on a free port unless one is given, and rejects where it cannot, as
 * on a port that is taken.
 */
export const serve = (handler: FetchHandler, client: URL, port = 0) =>
  new Promise<Readonly<{ url: string; close: () => Promise<void> }>>((resolve, reject) => {
    const server = createServer((request, response) => {
      void respond(handler, client, request, response);
    });

    server.once("error", reject);

    server.listen(port, "127.0.0.1", () => {
      const listening = Schema.decodeUnknownSync(Listening)(server.address());

      resolve({
        url: `http://127.0.0.1:${listening.port}`,
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
