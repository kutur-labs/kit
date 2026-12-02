import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

import { Schema } from "effect";

const contentTypes = new Map([
  [".css", "text/css"],
  [".html", "text/html"],
  [".js", "text/javascript"],
]);

const Listening = Schema.Struct({ port: Schema.Int });

/**
 * Serves a directory of built files, such as a single-page app's dist/, with index.html at `/`.
 * Resolves with the base URL once it listens on a free port.
 */
export const serveStatic = (directory: string) =>
  new Promise<Readonly<{ url: string; close: () => Promise<void> }>>((resolve) => {
    const server = createServer((request, response) => {
      const path = normalize(new URL(request.url ?? "/", "http://localhost").pathname);
      const file = join(directory, path === "/" ? "index.html" : path);

      readFile(file).then(
        (body) => {
          response.writeHead(200, {
            "content-type": contentTypes.get(extname(file)) ?? "application/octet-stream",
          });
          response.end(body);
        },
        () => {
          response.writeHead(404);
          response.end();
        },
      );
    });

    server.listen(0, "127.0.0.1", () => {
      const { port } = Schema.decodeUnknownSync(Listening)(server.address());

      resolve({
        url: `http://127.0.0.1:${port}/`,
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
