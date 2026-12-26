// Which modules of a dev server's page nothing imports any more.
//
// Vite's module graph has, for every module, the modules whose last transform imports it. It does
// not have what else runs a module: a document's script tag, an `import()` of an address the page
// computes, a test runner. And it tells a page of a module nothing imports only when that
// module's last importer drops it, not of what the module imported in turn, and tells every page
// alike.
//
// So a module is taken to be imported until the graph and the requests the server answers prove
// otherwise. A browser names the module that imports in the `Referer` of the request an import
// makes. A module is proven unimported when
//
// - nothing imports it, a module that imported it then has asked for it, and nothing else ever
//   has: its importers dropped it; or
// - every module that imports it is proven so.
//
// One asked for in any other way, without a `Referer` too, is imported for as long as the server
// runs. So is every module of a cycle that no proven module leads to. A server whose requests
// are not read here proves nothing.
//
// A page that has run a module imports it again without a request. Where the import is one the
// graph has not, the server cannot hear of it. A module whose code has an `import()` of anything
// but a literal may import any module that way, so while a page may run one, nothing is proven.
//
// Not known, and so not kept: a module a page has run and imports again from code this server
// never served as a module of the page: a script that is no module, the console, a module the
// browser took from its cache without asking.
//
// The graph may also be ahead of a page: the update that drops the last import of a module can
// be on its way to a page, or have failed in it, when the server answers another page. The rules
// leave such a page before the module that imports them does.
//
// And the graph is behind a module Vite is making: Vite writes the address of each import into
// the module's code before it records the import. A module proven unimported in between and
// made stale would be imported under the address the page has run, and its rules would not come
// back. Vite makes a module for a request, before a browser asks for it where a module that
// imports it is made, and to the end where the browser gave the request up. So nothing is proven
// while Vite makes a module, nor while a browser waits for an answer: what the answer's code
// imports is not known before it is out.
//
// The graph also loses the imports of a module whose file is gone from the disk, while a page
// that ran the module runs it still. Those are kept here until the module is made again, and
// count as imports for as long as the module is imported itself.

import type { IncomingMessage, ServerResponse } from "node:http";
import type { DevEnvironment, EnvironmentModuleNode, TransformResult } from "vite";

import * as Predicate from "effect/Predicate";
import { parseSync } from "vite";

// Vite's client, which fetches a hot update: the page ran that module before, under a request
// read then.
const viteClient = "/@vite/client";

// As Vite reads them from a request's address before it looks for the module.
const timed = /(\?|&)t=\d{13}(?:&|$)/;
const marked = /(\?|&)import=?(?:&|$)/;
const trailing = /[?&]$/;

// A request's address as the module graph has it, or `undefined` for one it cannot have.
const addressOf = (base: string, raw: string): string | undefined => {
  try {
    const whole = decodeURI(
      raw.replace(timed, "$1").replace(trailing, "").replace(marked, "$1").replace(trailing, ""),
    );

    return whole.startsWith(base) ? `/${whole.slice(base.length)}` : whole;
  } catch {
    return undefined;
  }
};

const refererOf = (base: string, request: IncomingMessage): string | undefined => {
  const { referer } = request.headers;

  if (referer === undefined || !URL.canParse(referer)) return undefined;

  const { pathname, search } = new URL(referer);

  return addressOf(base, `${pathname}${search}`);
};

// Whether a module's code, as Vite serves it, has an `import()` of anything but a literal. Vite
// writes an import it reads as a literal. One it cannot read it leaves, or sends through a helper
// that marks the request only where the address is a path: the browser asks the server only if
// the page has not run that module.
const computes = (code: string): boolean =>
  /\bimport\s*\(/.test(code) &&
  parseSync("module.js", code).module.dynamicImports.some((each) => {
    const text = code
      .slice(each.moduleRequest.start, each.moduleRequest.end)
      .replaceAll(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "")
      .trim();

    return !/^(?:"[^"\\]*"|'[^'\\]*'|`[^`\\$]*`)$/.test(text);
  });

// Whether a browser waits for the answer to a request. A browser names what it asks for, to an
// origin it trusts: this machine, or one served over TLS. A request that never ends, as a stream
// of events, is not waited for: it would hold every proof. To any other origin, as a dev server
// opened by an address of the network, a browser names nothing: every request for a file is
// waited for then, but one that says it is for a stream of events.
const awaited = (request: IncomingMessage): boolean => {
  const what = request.headers["sec-fetch-dest"];

  return what === undefined
    ? request.method === "GET" && request.headers.accept?.includes("text/event-stream") !== true
    : what === "script";
};

// What an answer gave the page: the mark the server put on the code, and the code, or no code
// where it cannot be read here.
interface Answer {
  readonly mark: string | undefined;
  readonly code: string | undefined;
}

// Reads the body of an answer as the server ends it: the text the page gets, or `undefined` for
// a body that is no text. The module's code as the graph has it will not do, since an edit can
// take it from the graph before the answer is out, and a module whose code is not known holds
// every proof until it is asked for again.
const ended = (response: ServerResponse, read: (text: string | undefined) => void): void => {
  const end = response.end.bind(response);

  Object.defineProperty(response, "end", {
    configurable: true,
    writable: true,
    value: (...sent: Parameters<typeof end>): ServerResponse => {
      const body: unknown = sent[0];

      read(Predicate.isString(body) ? body : Buffer.isBuffer(body) ? body.toString() : undefined);

      return end(...sent);
    },
  });
};

export interface Unimported {
  /** Reads a request the server is about to answer: which module asks for which. */
  readonly heard: (request: IncomingMessage, response: ServerResponse) => void;
  /** Reads a file that is gone from the disk, before Vite takes its modules' imports away. */
  readonly deleted: (file: string) => void;
  /**
   * Those of `modules` that are proven unimported. Each is made stale, with every module that
   * imports it: a page that took its rules away has run the module under its address so far, and
   * a module that imports it again must ask for it under one the page has not met, so the page
   * runs it and its rules are back.
   *
   * With `during`, the time of a hot update Vite is about to send, the modules are made stale
   * at that time and nothing waits: where a browser waits for an answer or Vite makes a module,
   * none is proven. Without it the proof waits until neither does.
   */
  readonly left: (
    modules: ReadonlyArray<EnvironmentModuleNode>,
    during?: number,
  ) => Promise<ReadonlySet<EnvironmentModuleNode>>;
}

export const make = (environment: DevEnvironment, base: string): Unimported => {
  const graph = environment.moduleGraph;

  // Asked for by a module that imported it.
  const imported = new WeakSet<EnvironmentModuleNode>();
  // Asked for in any other way.
  const asked = new WeakSet<EnvironmentModuleNode>();
  // The addresses asked for in another way that have no answer yet, each with how many requests
  // wait: the graph may not have the module so far.
  const asking = new Map<string, number>();

  // The modules whose code, as a page last had it, imports by an address it computes, and those
  // whose code is not known.
  const computing = new Set<EnvironmentModuleNode>();

  // By module of a file that is gone from the disk: what it imported, and its code as it was.
  const lost = new Map<
    EnvironmentModuleNode,
    readonly [imports: ReadonlySet<EnvironmentModuleNode>, code: TransformResult | null]
  >();

  // The requests a browser waits for that have no answer yet and the modules Vite is making, and
  // what waits for the last of them.
  let flying = 0;
  let landing: Array<() => void> = [];

  const landed = (): void => {
    flying -= 1;

    if (flying > 0) return;

    const waiting = landing;

    landing = [];

    for (const each of waiting) each();
  };

  // Vite says nothing of a module it is making, so the two methods it makes one by are read
  // here: `transformRequest` for a request, and `warmupRequest` ahead of one. Vite calls both
  // on the environment, and neither calls the other.
  const flown = <A>(made: () => Promise<A>): Promise<A> => {
    flying += 1;

    try {
      return made().finally(landed);
    } catch (error) {
      landed();

      throw error;
    }
  };

  const transformRequest = environment.transformRequest.bind(environment);
  const warmupRequest = environment.warmupRequest.bind(environment);

  environment.transformRequest = (url) => flown(() => transformRequest(url));
  environment.warmupRequest = (url) => flown(() => warmupRequest(url));

  // By module, the mark of the code a page last got and whether that code computes an address:
  // a module is asked for with each load of a page, and its code is read once. The mark stands
  // for the code, which the server would otherwise keep a copy of for every module.
  const read = new WeakMap<EnvironmentModuleNode, readonly [mark: string, computes: boolean]>();

  // Reads what a request was answered with: who asked, and the module's code as the page has
  // it. An answer that is no module's code leaves what is known of the module as it is. One
  // whose code cannot be read counts as code that computes an address.
  const answered = (
    module: EnvironmentModuleNode,
    other: boolean,
    answer: Answer | undefined,
  ): void => {
    if (other) asked.add(module);

    if (answer === undefined) return;

    const { code, mark } = answer;
    const known = read.get(module);

    const found =
      code === undefined || (mark !== undefined && known?.[0] === mark ? known[1] : computes(code));

    if (code !== undefined && mark !== undefined) read.set(module, [mark, found]);

    if (found) computing.add(module);
    else computing.delete(module);
  };

  const deleted: Unimported["deleted"] = (file) => {
    for (const each of graph.getModulesByFile(file) ?? []) {
      if (each.importedModules.size > 0) {
        lost.set(each, [new Set(each.importedModules), each.transformResult]);
      }
    }
  };

  const heard: Unimported["heard"] = (request, response) => {
    const address = addressOf(base, request.url ?? "");
    const by = refererOf(base, request);

    if (address === undefined || address === viteClient) return;

    const module = graph.urlToModuleMap.get(address);
    const importer = by === undefined ? undefined : graph.urlToModuleMap.get(by);

    if (module !== undefined && importer?.importedModules.has(module) === true) {
      imported.add(module);
    }

    const other =
      by !== viteClient && (module === undefined || importer?.importedModules.has(module) !== true);

    if (other) asking.set(address, (asking.get(address) ?? 0) + 1);

    const waited = awaited(request);

    if (waited) flying += 1;

    // The module's code as the page has it once the answer is out: `undefined` where the answer
    // is none, as a picture, a refusal or one the browser gave up, and no text where it is code
    // that cannot be read here, as a body another middleware packed.
    let answer: Answer | undefined;

    ended(response, (text) => {
      const type = String(response.getHeader("content-type") ?? "");

      // Where the server answers that nothing changed, the browser holds the code the graph
      // has, which Vite has just held the browser's against.
      const held = graph.urlToModuleMap.get(address)?.transformResult;

      if (response.statusCode === 304 && held?.etag === request.headers["if-none-match"]) {
        answer = { mark: held?.etag, code: held?.code };
      } else if (response.statusCode === 200 && type.includes("javascript")) {
        const mark = response.getHeader("etag");

        answer = {
          mark: Predicate.isString(mark) ? mark : undefined,
          code: response.hasHeader("content-encoding") ? undefined : text,
        };
      }
    });

    const done = (): void => {
      if (!other) return;

      const waiting = (asking.get(address) ?? 1) - 1;

      if (waiting === 0) asking.delete(address);
      else asking.set(address, waiting);
    };

    response.once("close", () => {
      // A page that left for another gave the request up before the answer was out.
      const got = response.writableFinished ? answer : undefined;
      const found = graph.urlToModuleMap.get(address);

      if (found !== undefined) answered(found, other, got);

      // After the module is read: what waits runs at once, on what this request left.
      if (waited) landed();

      // An address with no extension is a module's under another: Vite resolves it. Asked only
      // of what was answered as a module, so a request for a picture or for data resolves nothing.
      const type = String(response.getHeader("content-type") ?? "");

      if (found !== undefined || !(response.statusCode === 304 || type.includes("javascript"))) {
        done();

        return;
      }

      graph.getModuleByUrl(address).then(
        (resolved) => {
          if (resolved !== undefined) answered(resolved, other, got);

          done();
        },
        () => {
          done();
        },
      );
    });
  };

  // The modules among `seeds` and what imports them that are proven unimported, with `now` asked
  // for in another way too.
  const proved = (
    seeds: Iterable<EnvironmentModuleNode>,
    now: ReadonlySet<EnvironmentModuleNode>,
  ): ReadonlySet<EnvironmentModuleNode> => {
    // The modules that import one: those the graph has, and those of files gone from the disk.
    const importersOf = (each: EnvironmentModuleNode): ReadonlyArray<EnvironmentModuleNode> =>
      [
        ...each.importers,
        ...Array.from(lost, ([module, [imports]]) => (imports.has(each) ? [module] : [])).flat(),
        // A module that watches its own file imports itself, as Vite has it.
      ].filter((importer) => importer !== each);

    const above = new Set(seeds);

    for (const each of above) for (const importer of importersOf(each)) above.add(importer);

    const proven = new Set<EnvironmentModuleNode>();

    const isProven = (each: EnvironmentModuleNode): boolean => {
      const importers = importersOf(each);

      return importers.length === 0
        ? imported.has(each)
        : importers.every((importer) => proven.has(importer));
    };

    // The importers first: a pass proves most of what the one before would have left.
    const open = [...above].reverse().filter((each) => !asked.has(each) && !now.has(each));

    for (let size = -1; size !== proven.size;) {
      size = proven.size;

      for (const each of open) if (!proven.has(each) && isProven(each)) proven.add(each);
    }

    return proven;
  };

  const left: Unimported["left"] = async (modules, during) => {
    const waiting = await Promise.allSettled(
      [...asking.keys()].map((address) => graph.getModuleByUrl(address)),
    );

    if (during !== undefined && flying > 0) return new Set();

    while (flying > 0) {
      await new Promise<void>((done) => {
        landing.push(done);
      });
    }

    // From here on nothing waits: the graph is read and changed as it stands.

    // A module made again since its file went has its imports in the graph again.
    for (const [module, [, code]] of lost) {
      if (module.transformResult !== null && module.transformResult !== code) lost.delete(module);
    }

    const now = new Set([
      ...waiting.flatMap((each) =>
        each.status === "fulfilled" && each.value !== undefined ? [each.value] : [],
      ),
      ...Array.from(asking.keys(), (address) => graph.urlToModuleMap.get(address) ?? []).flat(),
    ]);

    const proven = proved([...modules, ...computing], now);

    // A module a page may still run imports by an address it computes: any module may be the
    // one it imports, and nothing is proven.
    if ([...computing].some((each) => !proven.has(each))) return new Set();

    // No page imports a proven module of a file that is gone, nor what it imported through it.
    for (const each of lost.keys()) if (proven.has(each)) lost.delete(each);

    const gone = new Set(modules.filter((each) => proven.has(each)));
    // Every importer of a proven module is proven.
    const stale = new Set(gone);

    for (const each of stale) for (const importer of each.importers) stale.add(importer);

    const seen = new Set<EnvironmentModuleNode>();

    // Each by name: Vite stops at an importer that accepts the module's updates.
    for (const each of stale) graph.invalidateModule(each, seen, during, true);

    return gone;
  };

  return { heard, deleted, left };
};
