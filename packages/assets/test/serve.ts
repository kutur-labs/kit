import type { AddressInfo } from "node:net";

import { createServer, type RequestListener } from "node:http";

import { Effect } from "effect";

/** The origin of a server of its own, which runs for as long as the scope is open. */
export const serve = (listener: RequestListener) =>
  Effect.map(
    Effect.acquireRelease(
      Effect.callback<{ readonly origin: string; readonly close: () => void }>((resume) => {
        const server = createServer(listener).listen(0, "127.0.0.1", () => {
          // SAFETY: a server that listens on a port has an address with one.
          const { port } = server.address() as AddressInfo;

          const close = () => {
            server.close();
            server.closeAllConnections();
          };

          resume(Effect.succeed({ origin: `http://127.0.0.1:${port}`, close }));
        });
      }),
      ({ close }) => Effect.sync(close),
    ),
    ({ origin }) => origin,
  );
