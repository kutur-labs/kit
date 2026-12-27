import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";

import { getPackages } from "@manypkg/get-packages";

// Turbo hashes the files of every workspace package the root depends on, directly or through
// another, into the hash of every task: an edit to one of them runs every task again, the browser
// suites included. @kutur-kit/oxc once had @kutur-kit/ui and @kutur-kit/strict-css among its
// devDependencies, for two tests. The tests that need them are now in tooling/.
await test("the root depends on the presets alone, so an edit to another package leaves its tasks cached", async () => {
  const { packages, rootPackage } = await getPackages(resolve(import.meta.dirname, ".."));

  assert.ok(rootPackage);

  const manifests = new Map(
    packages.map(({ packageJson }) => [packageJson.name, packageJson] as const),
  );

  const reached = new Set<string>();
  const pending = [rootPackage.packageJson];

  for (const manifest of pending) {
    const ranges = Object.entries({
      ...manifest.dependencies,
      ...manifest.devDependencies,
      ...manifest.optionalDependencies,
      ...manifest.peerDependencies,
    });

    for (const [name, range] of ranges) {
      // `workspace:@kutur-kit/ui@*` under another name, or `workspace:../effect-ui`, reaches a
      // workspace package that its key does not name. Turbo follows it; this walk could not.
      if (range.startsWith("workspace:")) {
        assert.match(
          range,
          /^workspace:[*^~]$/u,
          `${manifest.name} names ${name} as ${range}. Use workspace:* or workspace:^, so the key names the package.`,
        );
      }

      const dependency = manifests.get(name);

      if (dependency === undefined || reached.has(name)) continue;

      reached.add(name);
      pending.push(dependency);
    }
  }

  assert.deepEqual(
    [...reached].sort(),
    ["@kutur-kit/oxc", "@kutur-kit/tsconfig"],
    "Every Turbo task hashes these packages. Move what needs another one into a private workspace package of its own, as tooling/oxc-ui.",
  );
});
