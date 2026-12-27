// The parts that CI runs the browser suite in, a runner for each. `test:browser` runs the suite
// whole, and `test:browser:<part>` one part of it.
//
// Vitest gives a file to one worker, and a CI runner has three. So the parts are equal by the time
// their files take: 532 seconds of tests in the first and 508 in the second, in run 52064546009.
// The two variations with forced colors are the slowest and dark the fastest, and the tests that
// audit no variation take about 90 seconds together. Vitest's own `--shard` divides files by a hash
// of their names, whatever they take.
const variations = ["light", "narrow", "reduced-motion", "touch"];

const audits = variations.flatMap((name) => [
  `test/browser/pages-${name}.test.ts`,
  `test/browser/popups-${name}.test.ts`,
]);

/**
 * Each part's name, which is its Vitest project's too, and its files of test/browser. The second
 * takes every file the first does not name, so a new file is in one of them, and only in one.
 */
export const parts = [
  { name: "part-1", include: audits, exclude: [] },
  { name: "part-2", include: ["test/browser/**/*.test.ts"], exclude: audits },
];
