# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.6.0] - 2026-12-18

### Security

- **Proxy token:** the local proxy refuses any request without a per-user token, so other local accounts and web pages can no longer send prompts through it. The token is created in `~/.opencode-cursor/proxy-token` (mode 0600) and OpenCode sends it as `x-open-cursor-token` from the plugin's `chat.headers` hook on 1.x and its `model.request` hook on 2.x. Requests with an `Origin` header are refused. A second OpenCode process checking whether it can reuse the proxy on port 32124 sends a one-time challenge instead of the token, so a process squatting that port never sees it.
- **Plugin log:** `~/.opencode-cursor/plugin.log` and its rotated copy are owner-only (0600), including files earlier versions created. Log lines redact bearer tokens, API keys, JWTs, the proxy token and other credentials, and debug logs record message lengths instead of prompt previews.
- **Dependencies:** the bundled `cross-spawn` moves to 7.1.2, past three Windows command and argument injection advisories (open-cursor sends prompts on stdin, not as arguments). `@modelcontextprotocol/sdk` requires 1.32 or newer, and the runtime lockfile is refreshed for npm advisories.

### Changed

- **OpenCode 1.1.31 or newer:** older 1.x builds have no `chat.headers` hook, so every request fails with `Missing proxy token`. After upgrading, restart every OpenCode window: 1.x sends all windows to port 32124, and a window still running the previous version gets the same error from the new proxy.
- **MCP tools on OpenCode 2 (#170):** the plugin no longer moves MCP tools out of Code Mode. OpenCode shares one tool registry across every provider in a project, so the move also exposed each server's full tool schemas to non-Cursor providers. A server's tools now stay behind Code Mode's `execute` unless the server sets `"codemode": false`; set it on servers whose tools Cursor should call by name.

### Fixed

- **Turns that never finished:** when the tool-loop guard stopped a run of repeated successful tool calls, the proxy ended `cursor-agent` but left the response open, and OpenCode waited on it indefinitely. The stream now ends with a `stop` finish. Thanks @aguthadeus for tracking it down (#181).

### Documentation

- The README covers the OpenCode 2-aware `install` and `status` commands (#160) and the OpenCode 1.1.31 minimum.

## [2.5.19] - 2026-11-11

### Fixed

- **Credit-billed models:** on Cursor's new plans, Claude, GPT, Gemini, GLM, Kimi and other third-party models bill from prepaid credits, and `cursor-agent models` lists them whether or not the account has any. Picking one with no credits printed Cursor's raw `ActionRequiredError`. open-cursor now says the model bills from prepaid credits, links the top-up page, and suggests a Grok or Composer model.
- **Hidden PowerShell prompts (#161):** the Windows launcher now runs PowerShell with `-NonInteractive`. With its window hidden since 2.5.18, a prompt from the launcher would otherwise wait forever where nobody could answer it.

### Added

- **Plan in `doctor`:** `open-cursor doctor` reads the tier from `cursor-agent about` and says which models it covers: Grok and Composer only on Free and Plus, prepaid credits for third-party models on Premium and Super, included usage on legacy Pro and Pro+.

### Documentation

- **Models and Cursor plans:** the README explains what each Cursor plan can run, why the picker lists models a plan cannot use, and the coming removal of OpenAI models. The setup check uses `cursor-acp/composer-2.5`, which every plan has, instead of `auto`, which Plus lacks.

## [2.5.18] - 2026-11-11

### Fixed

- **Context windows:** OpenCode 2 model entries report the window Cursor's picker catalog gives them (`300k` for Claude Opus 5, `1m` for GLM 5.2, `1048576` for Kimi K3) instead of a flat 200k, so the context gauge and auto-compaction match the model (#162). Ids the catalog does not know keep the 200k default, and the extended Max Mode window is still not requested.
- **Model pricing:** OpenCode shows costs for Grok 4.5 to 4.7, Composer 2.5, Claude Opus 4.8/5/5.5, Sonnet 5/5.5, Haiku 5.5, Fable 5 to 5.2, GPT-5.6, Gemini 3.5/3.8/4, GLM, Kimi K3, DeepSeek and Muse, from Cursor's current price table. Opus 4.7 fast mode bills at its $30/$150 rate instead of the base Opus rate, and Claude 4.6 Sonnet drops a long-context surcharge Cursor no longer charges. Fast variants without a published rate (Opus 5/5.5, Fable 5.2, GPT-5.6) stay unpriced.
- **Fallback models:** when `cursor-agent models` fails, the picker now offers Composer 2.5 and Grok, the models every paid plan includes, instead of retired ids (`composer-1`, `opus-4.6`, `gpt-5.4-*`) and `auto`, which Plus does not have. The three copies of that list are now one.
- **Model names:** Grok 4.7 names no longer carry the zero-width spaces and doubled spaces `cursor-agent models` prints.
- **Windows consoles (#161):** OpenCode running as a service opened a visible PowerShell window for every `cursor-agent` call, and cancel or timeout stopped only `powershell.exe`, leaving the `node.exe` it started running. Every `cursor-agent` spawn, the pool and SDK runners, and the login child now start hidden, and cancel, timeout, stream teardown and runner shutdown end the whole process tree with `taskkill /T /F`.

## [2.5.17] - 2026-10-23

### Fixed

- **Picker models:** only models you enabled in Cursor Settings → Models are merged into the OpenCode list. Default-on entries that linger in Cursor's local state after Cursor retires the id (such as `gpt-5`) are skipped, since `cursor-agent` rejects them. Inside OpenCode's Bun runtime the settings read uses `bun:sqlite` where `node:sqlite` is missing (#154).
- **OpenCode 2 CLI:** `open-cursor install` runs `opencode plugin add @rama_nigg/open-cursor` on OpenCode 2.x instead of writing the 1.x `plugin/cursor-acp.js` file and `provider.cursor-acp` block, which 2.x loaded as a second copy and a stale model list. `open-cursor sync-models` writes nothing on 2.x, where the plugin discovers models on each start. `open-cursor status` reports the `plugins` entry and flags 1.x leftovers, dangling plugin links included. The CLI treats a config as 2.x when it lists the package under `plugins` or when the `opencode` on PATH is 2.x.
- **Edit envelopes (#114):** a model answering a change with `{"name":"edit","arguments":{...}}` printed it as text and nothing ran, most often after a sentence of prose. Bridge mode now accepts `edit` envelopes, mapping `path`/`oldString`/`newString` onto the edit schema OpenCode offers, and checks every line start, so an envelope after prose still becomes a tool call. Lines starting with `{` inside a non-JSON code fence stay text.
- **Short files overwritten (#114):** Cursor's native edit sends the changed lines plus context as `streamContent`, and on files under five lines the reroute to `write` replaced the whole file with that fragment. Any line loss on a short file now skips the reroute and leaves Cursor's own edit in place. The legacy provider boundary now runs the same check.

## [2.5.16] - 2026-10-22

### Fixed

- **OpenCode 2 login:** **Log in with cursor-agent (browser)** is now an `oauth` method instead of a `command` method, so OpenCode Desktop offers it as well as the CLI and TUI. It connects at once when `cursor-agent` is already logged in; otherwise it runs `cursor-agent login` with `NO_OPEN_BROWSER` set and hands OpenCode Cursor's sign-in link. The stored credential is a marker labelled `cursor-agent (<email>)` instead of a placeholder API key; cursor-agent keeps owning and renewing the token. `scripts/cursor-agent-login.mjs` is removed.
- **OpenCode 2 cold starts:** model discovery runs `cursor-agent models` without blocking. OpenCode 2 hosts plugins in its server process, so the old synchronous call (~2s) froze the server and could push a cold start past the 5-second plugin-activation limit (`Location plugins did not finish activating`).
- **Two copies on OpenCode 2:** a 1.x `plugin/cursor-acp.js` left beside the 2.x `plugins` entry no longer sets up a second proxy for the same location; the extra copy logs a warning and stays idle (copies older than this release still run). `open-cursor doctor` flags the leftover file and no longer asks 2.x users for the 1.x provider block or AI SDK.
- **Picker-only Cursor models:** models enabled in Cursor Settings → Models but omitted from `cursor-agent models` are merged into the OpenCode catalog. GLM 5.3 and GLM 5.3 Flash are `glm-5p3` and `glm-5p3-flash` (the dot is encoded as `p`); the dotted docs ids are rejected by `cursor-agent`.

## [2.5.13] - 2026-10-15

### Changed

- Require Node >= 22.13 and `@cursor/sdk` >= 1.0.37 for the SDK backend. Select a Node runtime with `CURSOR_ACP_NODE_BIN`; CLI compatibility stays unchanged (#145).
- Use a private proxy and prefer the SDK with a usable key on OpenCode 2.0; keep CLI-first selection on 1.x (#144).

### Fixed

- Preserve Windows workspace arguments through Cursor's launcher and isolate request credentials and workspaces (#144).
- Cancel SDK runs when OpenCode takes over tools. Use short Windows SQLite paths and close stores after request cleanup (#142, #145). Thanks @mattcpenniman for the cancellation and Windows path fixes.

### Known limitations

- The SDK backend requires Node.js >= 22.13 in `PATH` or selected with `CURSOR_ACP_NODE_BIN`.

## [2.5.10] - 2026-10-02

### Fixed

- **Issue #135 (OpenCode 2.0 `failed to load plugin … NpmInstallFailedError … ENOENT`):** OpenCode 2.0 installs plugin specifiers with npm and only resolves the package main export, so the documented `@rama_nigg/open-cursor/plugin/opencode2` subpath was treated as a local directory. The root default export now carries the stable 2.0 `setup()` (the catalog-era `ctx.catalog` preview module is removed); install with the bare package name under `plugins`. The 2.0 entry no longer consults the 1.x `plugin` array to decide whether to run — the host's `plugins` list is authoritative.

## [2.5.9] - 2026-09-30

### Added

- **OpenCode 2.0 stable support:** `"plugins": ["@rama_nigg/open-cursor"]` loads a `setup()` that uses `ctx.provider.transform` + in-memory model inventory (no `opencode.json` dump, no removed `ctx.catalog`). Same local proxy + `@cursor/sdk` backend as OpenCode 1.x. See `docs/opencode-2.md`.
  - Registers no plugin tools: OpenCode 2.0's permission-checked builtins (`read`, `shell`, `glob`, `grep`, `edit`, `write`, …) are never replaced; Cursor tool calls are forwarded to them (`bash` aliases map to `shell`).
  - MCP servers come from OpenCode 2.0 itself; tools of servers that do not set `"codemode": true` join the direct catalog so Cursor can call them by name (`mcp__<server>__<tool>` maps to `<server>_<tool>`). The plugin's own MCP bridge is not used on 2.0.
  - Each Cursor request carries its session's workspace directory (`x-opencode-directory`), so a multi-project daemon runs Cursor in the right project.
  - Models are rediscovered with the connected Cursor key and again after `/connect` or a credential switch.

## [2.4.7] - 2026-06-12

### BREAKING

- **Authentication:** API key authentication now supports three methods with priority: (1) `CURSOR_API_KEY` environment variable, (2) OpenCode auth store (`opencode auth login --provider cursor-acp`), (3) provider options in `opencode.json`. Get your API key from [cursor.com/settings](https://cursor.com/settings). Legacy OAuth flow via `cursor-agent login` is no longer supported.

### Changed

- **Runtime:** Replaced the `cursor-agent` binary (removed by Cursor in IDE versions >= 0.43) with the official `@cursor/sdk`. The SDK runs in a persistent Node.js child process (`scripts/sdk-runner.mjs`) instead of in-process, because the SDK's ConnectRPC/HTTP2 stack hangs inside OpenCode's embedded Bun runtime and its native `sqlite3` dependency cannot be bundled. The persistent process avoids paying Node boot + SDK import cost on every request.
- **SDK Agent isolation:** The Agent now runs isolated from the Cursor environment by default (`settingSources: []`), no longer loading user/project/team/mdm/plugins rules and skills per request. This eliminates duplicate instructions between Cursor and OpenCode and reduces request latency. To restore the previous behavior, set `CURSOR_ACP_SETTING_SOURCES=all`, or specify a subset like `user,project`.
- **Tool calls:** The SDK emits MCP tool calls as a generic tool named `mcp` with `{providerIdentifier, toolName, args}`; the runner remaps them to the `mcp__<server>__<tool>` names OpenCode expects, so MCP tools are executed instead of rejected as unavailable.
- **Model discovery:** `/v1/models` and the startup auto-refresh now query `Cursor.models.list()` from the SDK (via the runner) instead of the removed `cursor-agent models` command. Newly released Cursor models are added to `opencode.json` automatically (additive only), with an updated hardcoded fallback when no API key is available.
- **Installation:** New local development workflow via `scripts/install-plugin.sh`, which creates a TypeScript wrapper at `~/.config/opencode/plugins/cursor-acp.ts` pointing at the repository entry point.

### Fixed

- **Issue #76 (ECONNREFUSED on 127.0.0.1:32124):** the proxy failed to start because the plugin spawned the removed `cursor-agent` binary. The plugin now works without `cursor-agent` installed.
- The system prompt no longer suggests an ambiguous `mcp` tool name; full tool names are listed explicitly, and a defensive guard logs any remaining bare `mcp` calls.

### Known limitations

- Per-request latency is bound by `@cursor/sdk` itself (`Agent.create` + `send` take ~6s even standalone). Each request uses a fresh Agent by design: conversation state stays in OpenCode and is never persisted on Cursor's side.

## [2.3.5] - 2026-02-17

### Fixed
- Tool loop guard coarse fingerprint was too aggressive, blocking legitimate multi-file exploration ("3 attempts limit 2"). Coarse limit now 3x higher (6 vs 2).

## [2.3.4] - 2026-02-16

### Fixed
- Tool loop guard no longer speculatively inflates counts from stripped conversation history.

## [2.3.3] - 2026-02-16

### Fixed
- Plugin loading crash caused by OpenCode loader calling class constructors without `new`. Entry point now isolated to single default export in `plugin-entry.ts`.

### Added
- MCP tool pass-through: unknown tools (e.g. Playwright via cursor-agent) are tracked instead of dropped, with toast notifications summarizing activity at response end.
- `PassThroughTracker` for tracking forwarded tool calls and errors.
- `ToastService` for OpenCode TUI toast integration with graceful degradation.
- `extractOpenAiToolCall` now returns structured result with `action` field (intercept/passthrough/skip).

### Changed
- Removed stale implementation docs (`docs/implementation/`).

## [2.1.7] - 2026-02-13

### Fixed
- Tool loop guard now detects repeated successful `edit`/`write` loops (including coarse path-based repeats) while reducing false positives.
- Schema-validation loop-guard history is now seeded from tool-call shapes even when tool result messages are missing/truncated.
- SSE streaming conversion now emits assistant text deltas from both partial and non-partial assistant events.
- Proxy port selection now probes for an actually-bindable port, avoiding reliance on incomplete `ss`/`lsof` output.

### Changed
- Plugin directory initialization now respects `XDG_CONFIG_HOME` (creates `opencode/plugin` under the configured XDG config home).

## [2.1.6] - 2026-02-12

### Changed
- README now uses `npm exec -- @rama_nigg/open-cursor ...` examples to avoid PATH issues with global npm bin.
- Removed README references to `open-cursor sync-models` and `open-cursor status` (use `install` to resync models).

## [2.1.5] - 2026-02-12

### Changed
- Clarified npm install instructions and removed “check npm view first” from README.
- CLI help output now matches the invoked binary name (`open-cursor`).

## [2.1.4] - 2026-02-12

### Fixed
- Prefer OpenCode `worktree` (and `OPENCODE_CURSOR_PROJECT_DIR`) when selecting the Cursor workspace directory, avoiding writes being scoped to `~/.config/opencode` on macOS.
- Tool hook path resolution now prefers `context.worktree` and ignores OpenCode config-dir `context.directory` when resolving relative paths.

## [2.1.2] - 2026-02-09

### Added
- OpenCode-owned tool loop adapter for OpenAI-style `tool_calls` responses (`src/proxy/tool-loop.ts`)
- Focused integration coverage for request-1/request-2 tool loop continuity (`tests/integration/opencode-loop.integration.test.ts`)
- CI test split scripts: `test:ci:unit` and `test:ci:integration`
- GitHub Actions job summaries for unit and integration suites
- Packaging CLI entrypoint `open-cursor` for npm/global installs (`src/cli/opencode-cursor.ts`)
- Model discovery parser utility for CLI install/sync workflows (`src/cli/model-discovery.ts`)

### Changed
- CI workflow split into separate `unit` and `integration` jobs
- Integration CI defaults to OpenCode-owned loop mode (`CURSOR_ACP_TOOL_LOOP_MODE=opencode`)
- npm package metadata now targets publish/install as `open-cursor`
- Build now emits CLI artifacts for package bins (`dist/opencode-cursor.js`, `dist/discover.js`)

### Fixed
- Node proxy fallback after `EADDRINUSE` now recreates the server before dynamic port bind
- Streaming termination guards prevent duplicate flush/output after intercepted tool call
- Auth unit tests now clean all candidate auth paths to avoid environment-dependent flakes
- Provider config generator no longer hardcodes a local filesystem npm path
- Added auth home-path override (`CURSOR_ACP_HOME_DIR`) for deterministic auth path resolution in tests/automation
- Added proxy reuse toggle (`CURSOR_ACP_REUSE_EXISTING_PROXY`) to avoid accidentally attaching to unrelated local proxy servers

## [2.1.0] - 2026-02-07

### Added
- New streaming module (`src/streaming/`) with proper NDJSON parsing
- `LineBuffer` utility for handling TCP chunk boundaries in streaming responses
- `DeltaTracker` for deduplicating accumulated assistant text
- `StreamToSseConverter` for OpenAI-compatible SSE formatting
- `StreamToAiSdkParts` for ai-sdk stream part generation
- Thinking event support with `subtype: "delta"` and `subtype: "completed"`
- Tool call streaming with `started`, `completed`, and `failed` states
- Integration tests for streaming pipeline validation
- New exports: `LineBuffer`, `parseStreamJsonLine`, `DeltaTracker`, `StreamToSseConverter`, `formatSseChunk`, `formatSseDone`, `StreamToAiSdkParts`

### Fixed
- **Streaming responses now arrive incrementally** instead of buffering until completion
- Switched from `--output-format text` to `--output-format stream-json --stream-partial-output`
- Provider now properly handles `tool_call` and `thinking` events
- Plugin SSE output now correctly formats parsed events instead of raw bytes
- Assistant text deduplication prevents re-sending full accumulated content

### Changed
- `SimpleCursorClient.executePromptStream()` now yields `StreamJsonEvent` objects
- Plugin Bun and Node.js streaming paths use new line buffer and SSE converter
- Provider direct-mode streaming uses new ai-sdk parts converter

## [2.0.1] - Previous Release

Initial release with stdin-based prompt passing to fix E2BIG errors.
