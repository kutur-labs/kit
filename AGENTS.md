# Kutur Kit

## Dependencies

- Use pnpm at the version in `packageManager`. Use `.node-version` for development and CI; keep `engines.node` in sync. Published packages declare their tested Node versions separately.
- Keep external versions in `pnpm-workspace.yaml`; manifests use `catalog:<name>`. Use exact versions except for published peer dependency ranges. `@kutur-kit/strict` fails `pnpm install` otherwise.
- Use `workspace:*` for local dependencies and `workspace:^` for local peers.
- Add catalog entries when a package needs them. Run `pnpm install` after dependency changes and use `--frozen-lockfile` in CI.
- Use `pnpm exec` for installed tools or `pnpm dlx <tool>@<exact-version>` for one-off tools.
- Manage agent skills with `pnpm exec skills` ([skills.sh](https://skills.sh)); keep `skills-lock.json` updated.

| Catalog   | Use                                                         |
| --------- | ----------------------------------------------------------- |
| `runtime` | Runtime dependencies and pinned development copies of peers |
| `tooling` | Build, compiler, lint and format tools in `devDependencies` |
| `testing` | Test-only tools in `devDependencies`                        |
| `peers`   | Tested consumer compatibility ranges in `peerDependencies`  |

Declare dependencies in the package that imports them. Put build and test tools in `devDependencies`. Libraries use peers for dependencies supplied by consumers, with pinned development copies for checks. Mark a peer optional only if core imports work without it. Apps install required peers themselves. Test compatibility before widening peer ranges. A peer may be open below 1.0 when a scheduled job tests the latest version; the catalog comment names it.

## Workspace and checks

- Publish ESM only, with `type: module` and explicit package exports. Keep `types` first in conditional exports. Test packed packages outside the workspace before changing exports or build output.
- Put public packages in `packages/` and private workspaces in `apps/` or `tooling/`.
- Put disposable scripts, experiments and archives in ignored `scratchpad/`. Keep them out of the workspace. Use a package-local scratchpad when it needs that package's dependencies.
- Package scripts run tools; root scripts use Turbo for tasks across packages. Use `build`, `dev`, `lint`, `typecheck` and `test`; `test` must exit without watching.
- Declare generated files in Turbo `outputs`. Use `^build` for tasks that consume built dependencies. Keep `$TURBO_DEFAULT$` when adding inputs and include config files and environment variables that affect the task. Disable caching for tasks that publish, deploy or otherwise change external state.
- Run `pnpm build` and `pnpm check` for code/config changes. Use `pnpm format` to format. CI runs both with the Node, pnpm and PostgreSQL versions pinned here; pin GitHub Actions and container images by digest, with the version in a comment or tag. Workflows set up Node, pnpm and dependencies with the shared `.github/actions/setup` action.
- When a mistake can recur, prevent it at the highest layer that can: the codebase (API design, architecture, refactoring), static analysis (types, lint rules, tests, CI), verification (formal or empirical), prose (this file, skills), then human review.
- Fix the cause instead of silencing a check. A suppression comment names its rules and gives a reason after `--`. Do not add blanket suppressions, skip git hooks or loosen lint, type, hook, CI or pin config to make a check pass.
- Tests that need PostgreSQL use `@kutur-kit/testcontainers`: one reused container shared by all runs (Docker must be running), with a fresh database per test. Set `TEST_POSTGRES_URL` to use another server, or `TESTCONTAINERS_REUSE_ENABLE=false` for a container per run.
- For test work, read and follow [test-quality](.agents/skills/test-quality/SKILL.md), including files in `test/`, `tests/`, `__tests__/` or `typetest/` and files named `*.test.*`, `*.spec.*` or `*.tst.*`.

## CI runners

- `check` and `browser` run on boat (`runs-on: boat`, Ubuntu 24.04) for pull requests the maintainer opens from a branch of this repository. The `runs-on` expression of `check` in `ci.yml` decides.
- The rest stays on GitHub's `ubuntu-26.04`: pull requests from forks and bots, which boat refuses; runs of main, which write the caches the publish job restores; `r2`, which holds live Cloudflare secrets; and `release.yml`, since npm trusted publishing does not support self-hosted runners.
- See boat's jobs with `boat ci` and a job's log with `boat ci logs <id>`. Run a branch on either runner with `gh workflow run ci.yml --ref <branch> -f runner=boat` or `-f runner=ubuntu-26.04`. `r2` fails there, since only main may use its environment.
- A boat sandbox may be used to reproduce a CI failure. Read the [docs](https://docs.boat.dev/llms.txt) and take prices from `boat limits`, not from memory.
- Put the distribution's release in the key of a cache whose content depends on the image. WebKit formats dates with the system's ICU, so a test that names a date must accept both releases' formats.

## Releases

- Versions and changelogs come from [Changesets](https://changesets.dev). Add a changeset with `pnpm changeset` in the change's pull request, for each public package it affects.
- UI, strict-css, OXC and tsconfig ship stable versions under `latest`. Access, audit, assets and the next minor of strict use `alpha`. Access and audit always release together. Keep strict's stable version on `latest`.
- Use separate changeset files for stable and alpha packages. A new or renamed package starts at `0.0.0` with a minor changeset and enters alpha. Private workspaces are never versioned. Remove renamed packages from archived notes in `.changeset/pre/`.
- Run `pnpm release:version` to apply both channels. Review versions and changelogs. After building, `pnpm release:preview` shows pending npm tags and packs the artifacts without publishing. Raw Changesets commands apply the workspace prerelease mode to stable packages too.
- On main, `release.yml` opens a version PR for pending changesets. Once it is merged and a public package's version is not on npm, the workflow runs `ci.yml`'s `check` and `browser` jobs, then `pnpm release:publish` in the GitHub `npm` environment: a build without Turbo's cache, then the publish. A push with nothing to publish ends after the first job. `pnpm release:check` runs the same build, checks, browser and packed tests locally. Configure each package's npm trusted publisher for `kutur-labs/kit`, `release.yml` and that environment after its first publish.
- Deploy the docs with `pnpm --filter @kutur-kit/docs deploy:prod` after each release, with the user's approval.

## File names

- Use PascalCase for public Effect modules, such as `ApprovalRequest.ts`, and match their exported module names.
- Use kebab-case for other files and directories, such as `approval-store.ts` and `drizzle-sqlite/`. Keep suffixes lowercase: `ApprovalRequest.test.ts`.
- Preserve tool-required names, standard files such as `README.md` and vendored filenames.

## Comments and docs

- Explain constraints and decisions in comments; do not restate the code. Preserve useful issue links.
- Package READMEs cover usage, requirements and limitations. Omit promotional claims and monorepo workflow details.

## Effect tooling

- Check Effect APIs against installed types or source for the version in use.
- Extend `@kutur-kit/tsconfig/effect.json`; set output options and paths in each package. Use `@kutur-kit/oxc/effect` and `@kutur-kit/oxc/format`. Keep the base and format presets usable without Effect tooling.
- tsrs compiles, type-checks and runs Oxlint's type-aware rules. `effect-tsgo tsrs` and `effect-tsgo --tsrs-lint oxlint` add Effect diagnostics without patching `node_modules`; the plugin key remains `@effect/language-service`. Upgrade tsrs, Oxlint, `@oxlint/plugins` and `@effect/tsgo` as a compatible set.
- Vendored anti-slop rules are in `packages/oxc/src/vendor/anti-slop`; see its `UPSTREAM.md` before updating. Pin `@oxlint/plugins` to the same version as Oxlint.
- Use the workspace tsrs language server. Keep compiler Effect diagnostics enabled; editor overrides may disable duplicates when Oxlint supplies them. See package READMEs for setup.
- If using the local Effect checkout at `~/.local/share/effect-solutions/effect`, check out the tag matching the dependency version. Builds must not depend on this checkout.

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->
