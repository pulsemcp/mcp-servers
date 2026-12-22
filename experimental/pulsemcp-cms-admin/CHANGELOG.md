# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [0.11.0] - 2026-12-22

### Added

- `list_waiting_listing_texts` and `submit_listing_text` tools, in a new opt-in `listing_texts` group. They let an agent write PulseMCP's own name and description for server listings, using `GET /api/listing_texts/waiting` and `POST /api/listing_texts/:server_id`.
  - The group is not enabled by default. `TOOL_GROUPS=listing_texts` exposes exactly these two tools and nothing else, because the session using them reads text written by strangers.
  - The publisher's text is returned between markers with a random id, as JSON-encoded values with angle brackets, line breaks and invisible characters escaped, so it cannot close its markers or pass for the rules. Values over 500 characters are cut.
  - A 422 (the text breaks the rules) and a 409 (the publisher's text changed) are returned as ordinary results starting with `REJECTED (422)` or `OUTDATED (409)`, with what to do next. A 404 for a listing that is no longer open (for example, it became private) returns `SKIP (404)`.
  - `needs_person: true` with a `reason` leaves a listing for a person and returns `LEFT FOR A PERSON`. An API that does not support it yet returns `NOT HANDED OVER (422)`.
  - Name and description length limits come from the API's `rules`. `unchanged: true` is refused before sending when the waiting list shows the listing has no current text.
- `list_users`, `get_user`, `disable_user` and `enable_user` tools, in a new opt-in `users` group, for accounts on pulsemcp.com. They use `GET /api/users`, `GET /api/users/:id` and `POST /api/users/:id/disable` and `/enable`, and need a Full Access key.
  - The group is not enabled by default and has no `_readonly` variant, because the read tools return email addresses.
  - `disable_user` ends the person's sessions and is reversible with `enable_user`. It reports success only when the API's answer shows the account as disabled. There is no tool to make someone an admin.
- `delete_user` tool, in its own opt-in `users_destructive` group. It permanently deletes one account per call with `DELETE /api/users/:id`, only when the id and email address given belong to the same account, and returns the deleted id, `created_at` and `confirmed_at`. Like the tools in `tenants_destructive`, it asks for approval through MCP elicitation, and the server refuses to start with the group enabled unless the elicitation URLs are set or `DANGEROUSLY_SKIP_ELICITATIONS=true`.

## [0.10.6] - 2026-06-30

### Fixed

- Bumped the `vitest` devDependency floor from `^3.2.3` to `^4.1.9` to match `@vitest/ui ^4.1.9`, which peer-requires `vitest@4.x`. Dependabot PR #4388 raised `@vitest/ui` to v4 without bumping `vitest`, leaving this server as the lone outlier whose `npm install` hit a deterministic `ERESOLVE` peer-dependency conflict. That conflict broke the "MCP Servers: Distribute to Public Repo" workflow's `verify-publications` CI check and blocked npm publication of `pulsemcp-cms-admin`. This change aligns the pair (and the regenerated lockfile) with every other server under `mcp-servers/servers/*`. No runtime or source code changed.

## [0.10.5] - 2026-06-30

### Added

- `link_secret_to_mcp_server` tool (in the new write-only `secrets` group) — makes an auth secret available to an MCP server so Proctor can inject it at runtime. Upserts a `Secret` by `slug` that references a 1Password item (`onepassword_item_id`, plus optional `title`/`description`), then writes the `mcp_servers_secrets` join (the row Proctor reads) for the named `mcp_server_slug`, with an optional `onepassword_tag`. The raw credential value never passes through the tool — only the 1Password reference. If a secret with the given slug already exists but references a _different_ 1Password item, the tool errors instead of silently rebinding a possibly-shared secret; relinking an already-linked server is idempotent. If the 1Password item is already registered under a _different_ slug (the backend also enforces `onepassword_item_id` uniqueness), the tool returns actionable guidance pointing the agent at the existing secret rather than surfacing the raw validation error. Backed by new `POST /api/secrets` and `POST /api/secrets/:id/servers` admin-API endpoints.

## [0.10.4] - 2026-06-16

### Added

- `set_github_repository_classification` tool (in the `mcp_servers` group) — sets a GitHub repository's `classification` to one of `single_mcp_server`, `single_mcp_client`, `multiple_mcp_servers`, `multiple_mcp_clients`, or `other`. Input `{ id: number, classification: <enum> }`; calls `POST /api/github_repositories/:id/classification` and returns the updated `{ id, classification }`. The `other` classification excludes a repo from the gh_stars popularity-estimate path — the intended remedy for non-MCP-driven platform repos (e.g. `heyputer/puter`) whose large star counts otherwise inflate estimated visitors. Backs [pulsemcp#4372](https://github.com/pulsemcp/pulsemcp/issues/4372); pairs with the web-app admin endpoint that owns the contract.

## [0.10.3] - 2026-06-14

### Fixed

- Raised the `zod` dependency floor from `^3.24.1` to `^3.25.76` so `npx` can no longer resolve a zod version that lacks the `zod/v4` subpath export. `@modelcontextprotocol/sdk@^1.29` imports `zod/v4` (first shipped in zod 3.25.0); the previous floor permitted zod 3.24.x, which has no `zod/v4` export and intermittently crashed server startup under `npx ...@latest` with `ERR_UNSUPPORTED_DIR_IMPORT`.

## [0.10.2] - 2026-06-09

### Added

- `set_popularity_drop_bypass` tool (in the `good_jobs` group) — enables or disables a deliberate, auditable **one-off bypass** of the SYSTEMIC_DROP guardrail in `UpdatePopularityEstimatesFromBigqueryJob`. Input `{ enabled: boolean }`; calls `POST /api/popularity_drop_bypass` and returns the resulting status (`enabled` / `enabled_at` / `enabled_by`). When enabled, the next job run flushes the legitimate downward popularity corrections currently held by the guardrail (clearing their `popularity_drop_held_since`), then the flag auto-resets to `false` so the bypass never silently stays on. The independent impossible-RISE guardrail is unaffected. Backs [pulsemcp#4087](https://github.com/pulsemcp/pulsemcp/issues/4087); pairs with the web-app admin endpoint that owns the contract.

## [0.10.1] - 2026-06-01

### Added

- `save_mcp_implementation` now accepts `package_registry` and `package_name` parameters (update-only, server-only), exposing the registry-package link that was previously settable only via `update_mcp_server`.

### Changed

- `update_mcp_server` and `save_mcp_implementation` now document how to **clear** (unlink) a server's registry package: pass an empty string for **both** `package_registry` and `package_name`. Passing an empty string for only one of the two is rejected by the Rails admin API with a 422 (`"Package registry and package name must be provided together"`); omitting both leaves the link unchanged. This mirrors the existing empty-string-unlink contract for `github_owner`/`github_repo`. Empty-string values for both fields are forwarded to the API verbatim rather than stripped, so the clear path reaches the backend. Backs [pulsemcp#3978](https://github.com/pulsemcp/pulsemcp/issues/3978).

## [0.10.0] - 2026-05-29

### Changed

- **BREAKING — coordinated public-API change.** Newsletter post authorship now uses the ordered author contract exclusively, matching the web-app supervisor API which **removes the singular `author`/`author_id` fields entirely** ([pulsemcp#3883](https://github.com/pulsemcp/pulsemcp/pull/3883)). This server must ship concurrently with that web-app change; it will not interoperate with an API that still exposes only `author_id`. Specifically:
  - **Reads (show):** `get_newsletter_post` reads the ordered `authors` array (`[{ id, name }, ...]`, index 0 = primary) from `GET /supervisor/posts/:slug` as the sole source of truth. It renders **all** authors in order — resolving each author's slug individually — with an `**Authors:**`/`**Author:**` label depending on count. The `author`/`author_id` fallbacks are gone.
  - **Reads (list):** `get_newsletter_posts` reads the ordered `author_ids` integer array from `GET /posts` (the list endpoint returns ids only, no names) and resolves each id to a name in order.
  - **Writes:** `draft_newsletter_post` and the `createPost`/`updatePost` client methods send `post[author_ids][]` — one ordered entry per author id (index 0 is the primary author). Rails strong-params permit **only** the array form; the old `post[author_id]` would be silently dropped and the post created/updated with zero authors. `draft_newsletter_post` resolves its single `author_slug` to a one-element `author_ids` array.

### Fixed

- Repaired the long-dead integration test harness (`local/src/index.integration-with-mock.ts`), which crashed on startup with `ENOENT` because it read `package.json` at a fixed relative depth that the nested integration build layout (`build/local/src/`) no longer matched. The version lookup now walks up from the module directory to find the nearest `package.json`. This re-enabled the full MCP-protocol integration suite, which in turn surfaced (and this change corrects) a batch of stale assertions: `save_mcp_implementation`'s "updated" success message and several tool-group counts that had drifted as tools were added.

## [0.9.28] - 2026-05-17

### Fixed

- Set `mcpName` in `local/package.json` to `com.pulsemcp/<server>` so the MCP Registry can validate npm-package ownership and successfully publish this server.

## [0.9.27] - 2026-05-10

### Changed

- `revoke_api_key` moved from the `tenants` group to `tenants_destructive`. The Rails admin API gates `DELETE /api/api_keys/:id` (which both `revoke_api_key` and `delete_api_key` call) behind `permission_level=all` (full_access). The standard `read_and_upsert` admin credential cannot DELETE, so exposing `revoke_api_key` in the regular `tenants` group surfaced confusing 403s on workflows like sub-registry credential re-issuance. With this change, both tools live behind the same opt-in elicitation-gated group, matching their actual permission requirements. **Behavior change for callers:** any consumer that enabled only `tenants` will lose access to `revoke_api_key` — they must add `tenants_destructive` to their `TOOL_GROUPS` to keep using it (and supply an elicitation channel, since destructive tools require confirmation).

### Fixed

- 403 responses from the Rails admin API now surface the actual server error body instead of the legacy hardcoded "User lacks write privileges" message. This made permission failures opaque — when a `read_and_upsert` credential tried to call a `full_access`-only endpoint, the real error (`"Insufficient permissions for this operation"`) was discarded and replaced with a misleading "User lacks write privileges" string. The fix parses the JSON body and prefers `errors[]` then `error` then a fallback. Applied to `delete-api-key`, `delete-tenant`, and `create-api-key` admin-client helpers.

## [0.9.26] - 2026-05-06

### Changed

- `set_known_missing_init_tools_list` now lives in the `mcp_servers` and `server_directory` tool groups (alongside `recache_mcp_server`) instead of `proctor`. The tool flips a flag on `mcp_server` records, so it belongs with the server-directory tools rather than with proctor-execution tools. Still a write operation, still excluded from any `_readonly` variant.

## [0.9.25] - 2026-05-06

### Added

- New MCP tool `set_known_missing_init_tools_list` (write operation; not exposed in any `_readonly` variant). Wraps a new admin-API endpoint `POST /api/mcp_servers/:id/known_missing_init_tools_list` that updates the `known_missing_init_tools_list` boolean on an `mcp_server` record. Optionally also updates the `known_missing_init_tools_list_filter_to` scoping string (omit to leave the existing value untouched, or pass an empty string / null to clear). Identifies the server by integer id (the "mirror id" used elsewhere in the proctor flow).

## [0.9.24] - 2026-05-05

### Fixed

- **Publish pipeline silent failure** — `local/prepare-publish.js` now builds `libs/elicitation` first and copies its `build/` and `package.json` into `local/node_modules/@pulsemcp/mcp-elicitation/`, and `local/package.json` declares `bundledDependencies: ["@pulsemcp/mcp-elicitation"]` plus the lib in `dependencies` and `files`. Without this, `tsc` in `shared/` could not resolve `@pulsemcp/mcp-elicitation` in the public repo (whose `sync-libs.sh` excludes `build/`), causing the publish to fail. Six version bumps merged to `main` since 2026-04-26 (0.9.18 through 0.9.23) had not landed on npm — `@latest` was stuck at 0.9.17. Mirrors `servers/onepassword/local/prepare-publish.js`. Also added a tripwire that fails the publish if the bundled lib's version drifts from the source's. See the new "Publish Runbook" section in `CLAUDE.md` for the full publish chain.

## [0.9.23] - 2026-05-03

### Added

- Three new MCP tools in the `tenants` group for managing a tenant's recommended-MCP-server list (closes #3360):
  - `list_tenant_servers` — read-only; lists `TenantsMcpServer` association rows for a tenant. Filterable by `status` (`active` default, `deleted`, or `all`), with pagination. Each row includes the association id (used for `restore_association_ids`), `mcp_server_id`/`mcp_server_slug`, status, `server_json_selection`, and touched/first_touched_at. Available in `tenants_readonly`.
  - `add_servers_to_tenant` — accepts `tenant` plus any combination of `add_server_identifiers` (slugs or ids), `remove_server_identifiers`, and `restore_association_ids`. Adds always pin `server_json_selection: "unofficial"`; servers without an unofficial mirror are reported in `skipped` with reason `no_unofficial_mirror` rather than failing. Untouched removals are hard-deleted; touched (customized) removals are soft-deleted. Combined add/remove/restore runs as a single transactional admin-API call.
  - `remove_servers_from_tenant` — convenience inverse of the remove path on `add_servers_to_tenant`; takes only `tenant` and `mcp_servers` (slugs or ids). Same hard/soft-delete outcome semantics.
- Tools wrap two new admin-API endpoints (`GET /api/tenants/:id/servers`, `POST /api/tenants/:id/servers/bulk_update`) which reuse the existing HTML controller's bulk-update logic. The underlying public MCP server listings are NOT affected — only the tenant's recommendation list (`TenantsMcpServer` rows) is changed.

## [0.9.22] - 2026-04-29

### Added

- `update_mcp_server` and `save_mcp_implementation` now accept an optional `owner_tenant` parameter that links an MCP server to its owning tenant. Accepts a string slug (e.g. `"gram-recommended"`), a numeric tenant ID, or `null` to clear the link. Omitting the parameter leaves the existing owner unchanged. Tool layer translates string → `owner_tenant_slug`, number → `owner_tenant_id`, null → cleared (Rails `.presence` semantics). On `save_mcp_implementation`, the parameter applies on both create and update branches.
- `get_mcp_server` and `list_mcp_servers` now surface the owner tenant in their response output. `get_mcp_server` renders `**Owner Tenant:** <slug> (id: <id>)` (or `(none)` when unset). `list_mcp_servers` emits an `Owner Tenant: <slug>` line per server when set.
- Tools require the Rails-side strong-params support shipped in pulsemcp/pulsemcp#3209 — older Rails revisions silently drop the `owner_tenant_*` params.

### Fixed

- `getUnifiedMCPServer` no longer drops `owner_tenant_id` / `owner_tenant_slug` when merging the search-endpoint payload with the per-server lookup. The previous merge order overwrote the search-side fields with the supervisor response (which doesn't carry them); the fix preserves any owner-tenant data already present on the matching implementation.

## [0.9.21] - 2026-04-29

### Added

- `save_mcp_implementation` now rejects `canonical` entries whose host (or any subdomain of it) matches a server-side blocklist: `github.com`, `gitlab.com`, `bitbucket.org`, `smithery.ai`, `glama.ai`. The whole call is rejected with `CANONICAL_BLOCKLISTED_HOST: <host> is not a valid canonical URL host. Use the actual project homepage instead.` so callers self-correct on the spot. Source-code repos belong in `source_code_location`; aggregator listings (Smithery, Glama) are not authoritative. Mirrors the rule already documented in the `identify-remote-canonical-url` skill — Phase 10 audits had been auto-repairing blocklisted canonicals after the fact, and this gate moves the enforcement to the write path. Closes #3148.

## [0.9.20] - 2026-04-29

### Added

- New `revoke_api_key` tool in the regular `tenants` tool group — calls `DELETE /api/api_keys/:id` to immediately invalidate an API key. Idempotent: revoking a non-existent or already-revoked key returns success without error. Requires explicit MCP-elicitation confirmation per call (override with `PULSEMCP_CMS_ADMIN_ELICITATION_DESTRUCTIVE=false` or `DANGEROUSLY_SKIP_ELICITATIONS=true`). Distinct from the `tenants_destructive` `delete_api_key` tool: `revoke_api_key` ships in the default `tenants` group so deployments like `pulse-tenants-rw` can roll keys without opting into the broader destructive group. Closes #2967.

## [0.9.19] - 2026-04-29

### Fixed

- `get_mcp_server` now always renders the `## Canonical URLs` and `## Remote Endpoints` sections in its Markdown output, rendering `(none)` when the underlying field is empty or absent. Previously the renderer omitted these sections entirely when the data was empty, which made it impossible for callers to distinguish "field is empty" from "field is missing." That ambiguity led an onboarding agent (Mint batch, 2026-04-27) to incorrectly conclude `ahrefs` and `semrush` had no remotes and try to re-create them, triggering unique-constraint validation errors. The structured JSON response is unchanged — only the Markdown text rendering. Closes #3127.

## [0.9.18] - 2026-04-28

### Added

- New `tenants_destructive` tool group containing two destructive write tools — `delete_tenant` and `delete_api_key`. The group is **NOT** part of the default tool set; operators must opt in explicitly via `TOOL_GROUPS=...,tenants_destructive`.
  - `delete_tenant` — calls `DELETE /api/tenants/:id_or_slug`. Accepts `force: true` to cascade-delete dependents (API keys, enrichments). Without `force`, the admin API returns 422 if dependents exist.
  - `delete_api_key` — calls `DELETE /api/api_keys/:id`. Idempotent: deleting a non-existent or already-deleted key returns success.
  - Both tools require explicit user approval via [MCP elicitation](https://modelcontextprotocol.io/specification/draft/client/elicitation) before each call. Operators can override per-action with `PULSEMCP_CMS_ADMIN_ELICITATION_DESTRUCTIVE=false`, or globally with `DANGEROUSLY_SKIP_ELICITATIONS=true`.
  - When `tenants_destructive` is enabled, the server validates at startup that elicitation is reachable (native MCP elicitation OR `ELICITATION_REQUEST_URL`/`ELICITATION_POLL_URL` HTTP fallback OR explicit `DANGEROUSLY_SKIP_ELICITATIONS=true`). If neither is configured, the server refuses to start with a remediation message.

## [0.9.17] - 2026-04-26

### Removed

- Reverted recache-reminder hook from all catalog write tools (`update_mcp_server`, `save_mcp_implementation`, `create_unofficial_mirror`, `update_unofficial_mirror`, `delete_unofficial_mirror`, `create_mcp_json`, `update_mcp_json`, `delete_mcp_json`) that was added in v0.9.16. The broad post-write nudges contributed to a production self-DoS on 2026-04-26 — synchronous recache calls saturated Puma workers and cascaded into ~10 minutes of slow `GET /servers/*` and `GET /` requests. Recache guidance is being narrowed to the one workflow where it's actually load-bearing (PulseMCP Inbox change-request email drafting). See #3057.

## [0.9.16] - 2026-04-25

### Added

- Tool-level recache reminders for write tools that mutate live `pulsemcp.com/servers/{slug}` listings. After a successful write, the response now appends `⚠️ This edit will not appear on pulsemcp.com/servers/{slug} until you call recache_mcp_server with this slug. Recache before declaring the work done.` so callers cannot miss the post-write recache step. Closes #3037 — addresses the failure mode that caused [session #4378](https://ao.pulsemcp.com/sessions/4378) to render `github.com/null/null` on `distro-media-distroverse` after a write succeeded but the recache was forgotten.
  - Tools updated: `update_mcp_server`, `save_mcp_implementation` (UPDATE branch, server type only), `create_unofficial_mirror`, `update_unofficial_mirror`, `delete_unofficial_mirror`, `create_mcp_json`, `update_mcp_json`, `delete_mcp_json`.
  - Reminder fires only when the affected listing's status is `live` — brand-new and archived rows are skipped because they have no public surface to invalidate.

## [0.9.15] - 2026-04-24

### Changed

- All admin-API requests now flow through an internal `adminFetch` wrapper that injects the `X-PulseMCP-Internal` header from the optional `PULSEMCP_ADMIN_INTERNAL_SECRET` env var. A matching Cloudflare custom rule on `admin.pulsemcp.com` uses this header to route trusted internal traffic past the WAF and rate-limit stack, eliminating the spurious 403s that could surface under load or Super Bot Fight Mode. Without the env var set, behavior is unchanged — the request goes out with only `X-API-Key`, which is appropriate locally and against staging (staging is grey-clouded).

## [0.9.14] - 2026-04-13

### Added

- Added `recache_mcp_server` tool to the `mcp_servers` / `server_directory` groups — refreshes cache for a specific MCP server (show page, card fragments, canonical URLs, parent pages)
- Added `create_tenant` tool to the `tenants` group — creates a new tenant for sub-registry provisioning
- Added `create_api_key` tool to the `tenants` group — creates an API key for a specified tenant with configurable permission levels (read_only, read_and_upsert, full_access)
- The `tenants` tool group now supports write operations (previously read-only)

## [0.9.13] - 2026-04-12

### Fixed

- Fixed `run_exam_for_mirror` truncating OAuth bridge URLs in exam results — raised string truncation threshold from 500 to 2000 chars and changed nested object handling from wholesale replacement to recursive truncation, so URLs (800-1400 chars) nested inside result objects are preserved

## [0.9.12] - 2026-04-12

- Migration verification: no-op patch version bump to validate internal→public distribution pipeline

## [0.9.11] - 2026-03-16

### Fixed

- Fixed `extractStatus()` returning `'unknown'` for all exam results — status is at `data.result.status` in the real NDJSON structure, not `data.status`
- Fixed `get_exam_result` mirror_id filter not matching any results — `mirror_id` is inside `line.data`, not at top-level `line.mirror_id`
- Fixed `run_exam_for_mirror` summary showing `Total: 0, Passed: 0` — backend summary uses `data.total_exams`/`data.successful`, not top-level `line.total`/`line.passed`

### Added

- Added `moz` / `moz_readonly` tool group with 3 read-only tools for MOZ SEO metrics:
  - `get_moz_metrics` — fetch live URL metrics from the MOZ API (page authority, domain authority, spam score, link counts)
  - `get_moz_backlinks` — fetch live backlink data from the MOZ API (source pages, anchor text, domain authority)
  - `get_moz_stored_metrics` — list stored/historical MOZ data for a server's canonicals (with pagination, filtering by canonical_id, server lookup by ID or slug)

## [0.9.10] - 2026-03-13

### Added

- Added `known_missing_init_tools_list_filter_to` and `known_missing_auth_check_filter_to` fields to `list_proctor_runs` output — when set, known-missing suppression only applies to specific transports (e.g., `remotes[0]`) rather than blanket-suppressing all transports on the server

## [0.9.9] - 2026-03-13

### Added

- Added `needs_indexing` status filter to `list_discovered_urls` — enables the ingest subagent to query URLs awaiting indexing via `WHERE processing_result = 'needs_indexing'`
- Added `needs_indexing` and `drafted` result values to `mark_discovered_url_processed` — `drafted` is used when the ingest subagent creates a draft MCP implementation, `needs_indexing` is used by crawl jobs to flag URLs for the indexing pipeline
- Updated `DiscoveredUrlResult` type to include `'needs_indexing' | 'drafted'`

## [0.9.7] - 2026-03-12

### Added

- Added `get_proctor_metadata` tool to the proctor toolset — returns available runtimes (with IDs and Docker images) and exam types from the Proctor API, enabling discovery of runtime IDs needed for `run_exam_for_mirror`

## [0.9.6] - 2026-03-11

### Fixed

- Replaced all dynamic `await import()` calls in `PulseMCPAdminClient` with static imports to fix `Cannot find module` errors for `save-results-for-mirror.js` and `get-proctor-runs.js` in some production environments

## [0.9.5] - 2026-03-10

### Fixed

- Fixed root `package-lock.json` version for `pulsemcp-cms-admin` (was stale at `0.9.3`, now correctly `0.9.5`)
- Improved `known_missing` flag test assertions to verify per-server output sections, ensuring campfire does NOT show `Known Missing Auth Check` when that flag is `false`

## [0.9.4] - 2026-03-10

### Added

- Added `known_missing_init_tools_list` and `known_missing_auth_check` flags to `list_proctor_runs` tool output — when `true`, the tool now renders "Known Missing Init Tools List: yes" and/or "Known Missing Auth Check: yes" for each server, enabling the Proctor runner agent to skip exams that are known to fail (e.g., OAuth flows that can never complete)
- Added test coverage verifying `known_missing` flags render correctly when `true` and are omitted when `false`

## [0.9.3] - 2026-03-09

### Improved

- Clarified omission semantics in `save_mcp_implementation` and `update_mcp_server` tool descriptions — in `save_mcp_implementation`, documents that omitting `remote`/`canonical` leaves existing values unchanged; in `update_mcp_server`, documents the same for `remotes`/`canonical_urls`/`tags`. Providing these fields replaces ALL existing entries, and passing an empty array deletes all entries. Previously this behavior was ambiguous, leading to confusion about whether omitting fields would clear data.
- Added canonical URLs and remote endpoints to `save_mcp_implementation` create/update response output — the response now shows canonical URL and remote endpoint counts with details when the API returns them, so callers can verify state immediately. Also adds a tip to use `get_mcp_server` for full verification after creation.
- Updated `save_mcp_implementation` CREATE example to show remote endpoints and canonical URLs can be included during creation (not just on update).

## [0.9.2] - 2026-03-06

### Added

- Added `verified_no_remote_canonicals` boolean field to MCP server tools — distinguishes "hasn't been checked for remote canonical URLs" from "checked and confirmed none exist". Available in `get_mcp_server` / `update_mcp_server` / `save_mcp_implementation` tools. The field lives on the MCPServer record (not the implementation) and is read from the `mcp_server` nested object in API responses.

## [0.9.1] - 2026-03-05

### Changed

- **BREAKING**: Removed `subfolder` from canonical URL scope enum — valid scopes are now `domain`, `subdomain`, and `url` only. The `subfolder` scope has been removed from the REST API.

## [0.9.0] - 2026-03-02

### Added

- Added `list_proctor_runs` tool to the proctor toolset — lists proctor run summaries for MCP servers showing testing status, auth-check/tools-list results, and server metadata. Supports search, filtering by recommended status and tenant IDs, sorting, and pagination. Read-only (included in `proctor_readonly` group).

## [0.8.0] - 2026-03-02

### Changed

- **BREAKING**: Removed `results` array parameter from `save_results_for_mirror` tool — `result_id` (from `run_exam_for_mirror`) is now the only way to provide exam results. This simplifies the tool interface and ensures results always flow through the server-side store, avoiding large payloads in LLM context.

## [0.7.4] - 2026-03-01

### Fixed

- Fixed `save_results_for_mirror` not unwrapping double-nested `data.result.result` from real proctor API responses — the proctor API returns exam payloads at `data.result.result` (not `data.result`), so `{input, output, processedBy}` was still wrapped in an envelope containing `exam_id`, `machine_id`, `logs`, etc. Now recursively unwraps nested `result` objects to extract the actual payload.

## [0.7.3] - 2026-03-01

### Fixed

- Fixed `save_results_for_mirror` saving wrong JSON structure via `result_id` — the API client was nesting exam result fields (input, output, processedBy) under an extra `data` key, producing `{status, data: {input, output, processedBy}}` instead of the flat `{status, input, output, processedBy}` format the PulseMCP dashboard expects. Now spreads result data fields directly into the result object.

## [0.7.2] - 2026-03-01

### Fixed

- Fixed `save_results_for_mirror` saving empty `output` when using `result_id` — the proctor API returns output data nested inside `line.data.result`, but the tool was passing the entire `line.data` wrapper (containing metadata like `mirror_id`, `exam_id`) as the result data, causing `output` to be nested too deeply for the backend to find. Now extracts `line.data.result` when present so that `output` is at the expected depth.

## [0.7.1] - 2026-02-28

### Fixed

- Replaced in-memory exam result store with file-based storage in `/tmp/` — results now persist across tool calls without relying on process memory
- Fixed `exam_id` showing as "unknown" in display metadata and save operations — now extracts `exam_id` from the data payload (`line.data.exam_id`) when not present at the top level of the stream line
- Fixed `save_results_for_mirror` to read `exam_id` and `status` from the actual data payload instead of potentially empty top-level display fields

## [0.7.0] - 2026-02-28

### Added

- Added server-side in-memory result store for proctor exam results with UUID-based `result_id` references
- `run_exam_for_mirror` now stores full results server-side and returns a truncated summary with a `result_id` — large keys like tool input schemas are truncated to keep responses within MCP size limits
- Added `get_exam_result` tool to retrieve full untruncated exam results on demand, with optional filtering by section (`exam_results`, `logs`, `summary`, `errors`) and `mirror_id`
- `save_results_for_mirror` now accepts a `result_id` instead of requiring the full results payload — the server retrieves the stored result automatically, eliminating the LLM context round-trip for large payloads
- Added `proctor_readonly` tool group variant containing `get_exam_result` for read-only access to stored results
- Bounded in-memory store with MAX_RESULTS=100 FIFO eviction to prevent unbounded memory growth
- Automatic store cleanup after successful save via `save_results_for_mirror`
- `save_results_for_mirror` rejects providing both `result_id` and `results` to prevent ambiguity

## [0.6.14] - 2026-02-28

### Changed

- Moved `send_impl_posted_notif` from `server_directory` group to new dedicated `notifications` tool group for notification email isolation
- Added `notifications` as a new base tool group (write-only, no readonly variant)

## [0.6.13] - 2026-02-28

### Fixed

- Fixed `save_results_for_mirror` client library to nest each result under a `result` key as expected by the PulseMCP Admin API (`{exam_id, result: {status, data}}` instead of flat `{exam_id, status, data}`)
- Fixed `save_results_for_mirror` error response parsing to handle both string errors (e.g., `["Missing exam_id or result data for entry"]`) and object errors (e.g., `[{exam_id, error}]`) from the API

## [0.6.12] - 2026-02-27

### Fixed

- Fixed API endpoint paths for discovered_urls tools from `/admin/api/discovered_urls` to `/api/discovered_urls` — the discovered_urls endpoints use a different path prefix than other admin endpoints

## [0.6.11] - 2026-02-25

### Added

- Added `discovered_urls` and `discovered_urls_readonly` tool groups for managing discovered URLs that need processing into MCP implementations
  - `list_discovered_urls` - List discovered URLs filtered by processing status (pending/processed/all) with pagination, ordered by oldest first
  - `mark_discovered_url_processed` - Mark a discovered URL as processed with a result (posted/skipped/rejected/error), optional notes, and optional MCP implementation ID
  - `get_discovered_url_stats` - Get summary statistics including pending count and today's processing breakdown

### Fixed

- Improved 422 error handling in `mark_discovered_url_processed` to handle both `{ errors: [] }` and `{ error: string }` Rails response formats
- Fixed trailing whitespace in `get_discovered_url_stats` output (added `.trim()` for consistency with other tools)

## [0.6.10] - 2026-02-24

### Added

- Added `proctor` tool group for proctor exam execution and result storage (no readonly variant — both tools trigger side effects)
  - `run_exam_for_mirror` - Run proctor exams (auth-check, init-tools-list, or both) against unofficial mirrors via Fly Machines
  - `save_results_for_mirror` - Save proctor exam results for an unofficial mirror with automatic sensitive data redaction
- Expanded `server_directory` tool group to be a comprehensive superset that includes tools from `mcp_servers`, `unofficial_mirrors`, `official_mirrors`, `official_queue`, and `mcp_jsons` groups for unified server directory management

### Changed

- **BREAKING**: Expanded `server_directory` tool group from 5 tools to 27 tools. Existing deployments using `TOOL_GROUPS=server_directory` will now expose additional tools including write operations from `mcp_servers`, `unofficial_mirrors`, `official_mirrors`, `official_queue`, and `mcp_jsons` groups. If you want the original 5-tool scope, switch to a more specific group like `mcp_jsons` or use readonly variants.
- Tool definitions now support multiple group memberships, allowing tools to appear in both their specific group and the broader `server_directory` superset

## [0.6.9] - 2026-02-20

### Added

- Added `good_jobs` and `good_jobs_readonly` tool groups for GoodJob background job management
  - `list_good_jobs` - List and filter background jobs by queue, status, job class, and date range
  - `get_good_job` - Get detailed information about a specific job
  - `list_good_job_cron_schedules` - List all configured cron schedules
  - `list_good_job_processes` - List active worker processes
  - `get_good_job_queue_statistics` - Get aggregate job statistics by status
  - `retry_good_job` - Retry a failed or discarded job
  - `discard_good_job` - Discard a job to prevent retries
  - `reschedule_good_job` - Reschedule a job to a new time
  - `force_trigger_good_job_cron` - Force trigger a cron schedule immediately
  - `cleanup_good_jobs` - Clean up old jobs by status and age

### Fixed

- Fixed `list_good_job_processes` to parse the actual API response format (nested `data` wrapper with `state` object containing `hostname`, `pid`, and `schedulers`)
- Fixed `get_good_job_queue_statistics` to parse per-status counts from the `by_status` nested object in the API response

## [0.6.8] - 2026-01-29

### Changed

- **BREAKING**: Renamed `server_queue` tool group to `server_directory`:
  - `server_queue` → `server_directory`
  - `server_queue_readonly` → `server_directory_readonly`
  - This better reflects the purpose of these tools (managing the MCP server directory, not a queue)
  - Update your `TOOL_GROUPS` environment variable if you were using `server_queue` or `server_queue_readonly`

## [0.6.7] - 2026-01-28

### Changed

- **BREAKING**: Replaced `jsonb_data` parameter with `server_json` in `create_unofficial_mirror` and `update_unofficial_mirror` tools:
  - `server_json` accepts server.json content directly without requiring manual wrapping
  - Automatically wraps the content in a `{ "server": ... }` envelope as required by the PulseMCP Sub-Registry API
  - The `jsonb_data` parameter has been removed - use `server_json` instead
  - This improves ergonomics by eliminating the need for callers to remember the envelope structure

## [0.6.6] - 2026-01-28

### Fixed

- Fixed `update_mcp_server` response to show actual `recommended` value returned by API
  - Now displays `**Recommended:** Yes` or `**Recommended:** No` after updates
  - Changed "Fields updated:" to "Fields provided:" to clarify that these are the fields sent to the API, not necessarily what was persisted
- Fixed `get_mcp_server` to display `recommended` status even when `false`
  - Previously only showed "Recommended: Yes" when true, now shows "Yes" or "No" whenever the field is defined
- Added missing `recommended`, `package_registry`, `package_name`, and `created_on_override` fields to `MCPImplementation` type definition

## [0.6.5] - 2026-01-28

### Fixed

- Fixed `save_mcp_implementation` create mode to align with the now-deployed REST API:
  - Removed `github_stars` from create parameters (read-only field derived from GitHub repository)
  - Removed `mcp_server_id` and `mcp_client_id` from create parameters (auto-created based on `type`)
  - Updated parameter descriptions to clarify server-only fields (`classification`, `implementation_language`)
  - Updated parameter descriptions to note that `provider_name` reuses existing providers when it matches a provider slug
  - Fixed manual tests to use lowercase `implementation_language` value per API validation

## [0.6.4] - 2026-01-28

### Added

- Added new `redirects` / `redirects_readonly` tool groups for URL redirect management:
  - `get_redirects`: List URL redirects with search, status filtering (draft/active/paused/archived), and pagination
  - `get_redirect`: Get detailed information about a specific redirect by ID
  - `create_redirect`: Create a new URL redirect entry with from/to paths and status
  - `update_redirect`: Update an existing redirect's paths or status
  - `delete_redirect`: Delete a redirect by ID (irreversible)
- Added `Redirect`, `RedirectsResponse`, `RedirectStatus`, `CreateRedirectParams`, and `UpdateRedirectParams` types
- Added 5 new API client methods: `getRedirects`, `getRedirect`, `createRedirect`, `updateRedirect`, `deleteRedirect`
- Updated README documentation with redirect tools and tool groups

## [0.6.3] - 2026-01-28

### Added

- `save_mcp_implementation` tool now supports **creating** new MCP implementations by omitting the `id` parameter
  - When `id` is omitted, the tool creates a new implementation (requires `name` and `type` parameters)
  - When `id` is provided, the tool updates the existing implementation (existing behavior preserved)
  - Added new `createMCPImplementation` API client method for the underlying POST request
  - Added `CreateMCPImplementationParams` type for creation-specific parameters

## [0.6.2] - 2026-01-19

### Added

- Added new `mcp_servers` / `mcp_servers_readonly` tool groups with unified interface for managing MCP servers:
  - `list_mcp_servers`: List/search MCP servers with filtering by status, classification, and pagination
  - `get_mcp_server`: Get detailed information about a specific MCP server by slug
  - `update_mcp_server`: Update an MCP server's information including all admin UI fields:
    - Basic info: name, short_description, description, status, classification, implementation_language, url
    - Provider: provider_id, provider_name, provider_slug, provider_url
    - Source code: github_owner, github_repo, github_subfolder
    - Package registry: package_registry (npm, pypi, etc.), package_name
    - Flags: recommended (mark as PulseMCP recommended)
    - Date overrides: created_on_override (ISO date string)
    - Tags: tags (array of tag slugs, replaces all)
    - Canonical URLs: canonical_urls (replaces all)
    - Remote endpoints: remotes (replaces all)
    - Internal notes: internal_notes
  - These tools provide an abstracted interface that hides the complexity of the underlying MCPImplementation → MCPServer data model
  - Users can work directly with "MCP servers" without needing to understand the internal mcp_implementations relationship
- Added new unified MCP server types: `UnifiedMCPServer`, `UnifiedMCPServersResponse`, `UpdateUnifiedMCPServerParams`, `SourceCodeLocation`, `CanonicalUrl`, `RemoteEndpoint`
- Added 3 new API client methods: `getUnifiedMCPServers`, `getUnifiedMCPServer`, `updateUnifiedMCPServer`
- Added documentation for REST API tools to README:
  - Documented all 13 new tools in the Capabilities table
  - Added 4 new tool groups to the Available Groups table
  - Updated Tools by Group section with new group details
  - Updated environment variable defaults and configuration examples
- Added convenience parameters to REST API tools for single-call operations:
  - `get_unofficial_mirrors`: Added `mcp_server_slug` as alternative to `mcp_server_id` for filtering by linked MCP server
  - `get_unofficial_mirror`: Added `name` as alternative to `id` for looking up by mirror name (e.g., "@modelcontextprotocol/server-filesystem")
  - `get_official_mirror`: Added `name` as alternative to `id` for looking up by mirror name (e.g., "@anthropic/claude-code")
  - `get_mcp_jsons`: Added `unofficial_mirror_name`, `mcp_server_id`, and `mcp_server_slug` parameters to find MCP JSON configs by mirror name or linked MCP server

### Fixed

- Fixed `VALID_TOOL_GROUPS` array missing `official_mirrors` and `tenants` entries
  - These groups were defined in `ToolGroup` type and `BASE_TOOL_GROUPS` but not in `VALID_TOOL_GROUPS`
  - This caused "Unknown tool group" warnings when users explicitly specified these groups
- Fixed `list_mcp_servers` API compatibility: Added wildcard query (`q=*`) when no search query provided
  - The PulseMCP API requires the `q` parameter; omitting it caused 422 errors
- Fixed `get_mcp_server` API compatibility: Removed `status=all` parameter from implementation search
  - The PulseMCP API only accepts `draft`, `live`, or `archived` status values; omitting the parameter returns all statuses

### Removed

- Removed secrets management tools (`secrets` / `secrets_readonly` tool groups):
  - `get_secrets`, `get_secret`, `create_secret`, `update_secret`, `delete_secret`
  - These tools are no longer needed in this MCP server

## [0.6.0] - 2026-01-17

### Added

- Added new REST API tools for managing PulseMCP admin resources:
  - **Unofficial Mirrors** (`unofficial_mirrors` / `unofficial_mirrors_readonly` groups):
    - `get_unofficial_mirrors`: List unofficial mirrors with search and pagination
    - `get_unofficial_mirror`: Get detailed information about a specific unofficial mirror
    - `create_unofficial_mirror`: Create new unofficial mirror entries
    - `update_unofficial_mirror`: Update existing unofficial mirrors
    - `delete_unofficial_mirror`: Delete unofficial mirrors
  - **Official Mirrors** (`official_mirrors_readonly` group):
    - `get_official_mirrors`: List official mirrors from MCP Registry with filtering by status, processed state, and linked server
    - `get_official_mirror`: Get detailed information about a specific official mirror
  - **Tenants** (`tenants_readonly` group):
    - `get_tenants`: List tenants with search and admin status filtering
    - `get_tenant`: Get detailed tenant information by ID or slug
  - **Secrets** (`secrets` / `secrets_readonly` groups):
    - `get_secrets`: List 1Password secret references with usage information
    - `get_secret`: Get detailed secret information by ID or slug
    - `create_secret`: Create new 1Password secret references
    - `update_secret`: Update existing secrets
    - `delete_secret`: Delete secrets
  - **MCP JSONs** (`mcp_jsons` / `mcp_jsons_readonly` groups):
    - `get_mcp_jsons`: List MCP JSON configurations with filtering by unofficial mirror
    - `get_mcp_json`: Get detailed MCP JSON configuration
    - `create_mcp_json`: Create new MCP JSON configurations
    - `update_mcp_json`: Update existing MCP JSON configurations
    - `delete_mcp_json`: Delete MCP JSON configurations
- Added comprehensive TypeScript types for all new REST API resources
- Added 15 new API client methods for the new endpoints
- New tool groups are enabled by default alongside existing groups

## [0.5.0] - 2026-01-17

### Changed

- **BREAKING**: Simplified tool group system with new environment variables
  - Each tool group has two variants: base (read + write) and `_readonly` (read only)
  - Tool groups: `newsletter`, `newsletter_readonly`, `server_queue`, `server_queue_readonly`, `official_queue`, `official_queue_readonly`
  - New `TOOL_GROUPS` env var (replaces `PULSEMCP_ADMIN_ENABLED_TOOLGROUPS`)
  - Mix and match base and readonly groups for different access levels per group

### Migration Guide

**If you were using `PULSEMCP_ADMIN_ENABLED_TOOLGROUPS`:**

| Old Configuration                                           | New Configuration                     |
| ----------------------------------------------------------- | ------------------------------------- |
| `PULSEMCP_ADMIN_ENABLED_TOOLGROUPS=newsletter`              | `TOOL_GROUPS=newsletter`              |
| `PULSEMCP_ADMIN_ENABLED_TOOLGROUPS=server_queue_all`        | `TOOL_GROUPS=server_queue`            |
| `PULSEMCP_ADMIN_ENABLED_TOOLGROUPS=server_queue_readonly`   | `TOOL_GROUPS=server_queue_readonly`   |
| `PULSEMCP_ADMIN_ENABLED_TOOLGROUPS=official_queue_all`      | `TOOL_GROUPS=official_queue`          |
| `PULSEMCP_ADMIN_ENABLED_TOOLGROUPS=official_queue_readonly` | `TOOL_GROUPS=official_queue_readonly` |

**New feature:** You can now have different access levels per group by mixing base and readonly groups:

- `TOOL_GROUPS=newsletter,server_queue_readonly` - Full newsletter access, read-only server queue

**No changes required if:** You weren't setting any tool group environment variables (all tools enabled by default)

## [0.4.4] - 2025-12-29

### Fixed

- Fixed empty validation error messages in `save_mcp_implementation` tool
  - When the Rails backend returns a 422 with an empty `errors` array, the tool now shows "Unknown validation error" instead of just "Validation failed: " (empty after colon)
  - Added support for Rails `error` string format in addition to `errors` array format
  - This fix also applied to `create_post`, `update_post`, and email sending error handling

## [0.4.3] - 2025-12-29

### Fixed

- Fixed empty array handling for `canonical` and `remote` parameters in `save_mcp_implementation`
  - Passing `canonical: []` now correctly sends the empty array marker to Rails, triggering deletion of all canonical URLs
  - Passing `remote: []` now correctly sends the empty array marker to Rails, triggering deletion of all remote endpoints
  - Previously, empty arrays were being omitted from the API request due to the `length > 0` check

## [0.4.2] - 2025-12-21

### Changed

- **BREAKING**: Shortened two tool names to prevent exceeding Claude's 64-character limit when combined with MCP server name prefix:
  - `approve_official_mirror_queue_item_without_modifying` → `approve_mirror_no_modify`
  - `send_mcp_implementation_posting_notification` → `send_impl_posted_notif`
- Users with long MCP server configuration names (e.g., `pulsemcp-admin-submission-queue-readonly`) should update their code to use the new shorter tool names

## [0.4.1] - 2025-12-21

### Fixed

- Fixed `save_mcp_implementation` `url` parameter not updating the implementation URL
  - The API client was sending `mcp_implementation[url]` but the Rails backend expects `mcp_implementation[marketing_url]`
  - Now correctly sends the `url` parameter value as `marketing_url` to the backend

## [0.4.0] - 2025-12-18

### Added

- Added official mirror queue management tools for managing MCP Registry server.json submissions:
  - `get_official_mirror_queue_items`: List and filter official mirror queue entries with pagination and search
  - `get_official_mirror_queue_item`: Get detailed information about a single queue entry including all mirror versions
  - `approve_official_mirror_queue_item`: Approve a queue entry and link it to an existing MCP server (async operation)
  - `approve_official_mirror_queue_item_without_modifying`: Approve without updating the linked server
  - `reject_official_mirror_queue_item`: Reject a queue entry (async operation)
  - `add_official_mirror_to_regular_queue`: Convert a queue entry to a draft MCP implementation (async operation)
  - `unlink_official_mirror_queue_item`: Unlink a queue entry from its linked MCP server
- Added two new tool groups:
  - `official_queue_readonly`: Read-only access to official mirror queue (list, get)
  - `official_queue_all`: Full access including approve, reject, unlink, and add to regular queue
- Added comprehensive TypeScript types for official mirror queue API responses
- Added functional tests for all new official mirror queue tools
- Added configurable API base URL via `PULSEMCP_ADMIN_API_URL` environment variable for testing against staging or other environments

## [0.3.3] - 2025-12-16

### Added

- Added `content` parameter to `send_mcp_implementation_posting_notification` tool for customizing email body content
  - Use `${implementationUrl}` placeholder to insert the link to the live implementation
  - Falls back to the default email template when not provided

## [0.3.2] - 2025-11-30

### Added

- Added implementation ID to `search_mcp_implementations` results, enabling follow-up operations like `save_mcp_implementation` and `send_mcp_implementation_posting_notification` that require the implementation ID

## [0.3.1] - 2025-11-28

### Added

- Added `find_providers` tool for searching and retrieving provider information:
  - Find by ID: Retrieve a specific provider by its numeric ID
  - Search by query: Search for providers by name, URL, or slug with pagination support
  - Returns provider details including name, slug, URL, implementation counts, and timestamps
  - Available in both `server_queue_readonly` and `server_queue_all` tool groups

### Fixed

- Fixed `save_mcp_implementation` to use correct Rails nested attributes parameter format for remote endpoints and canonical URLs
  - Changed `mcp_implementation[remote][0][field]` to `mcp_implementation[remote_attributes][0][field]`
  - Changed `mcp_implementation[canonical][0][field]` to `mcp_implementation[canonical_attributes][0][field]`
  - This fix aligns with Rails `accepts_nested_attributes_for` convention
  - Verified working with production API: remote and canonical data now persists correctly

### Changed

- Enhanced `search_mcp_implementations` tool to display remote endpoint information (hosting platforms, transport methods, authentication, cost) and canonical URLs for MCP implementations, bringing it to parity with `get_draft_mcp_implementations`

## [0.3.0] - 2025-11-26

### Added

- Added remote endpoint configuration support to `save_mcp_implementation` tool:
  - `remote`: Array of remote endpoint configurations for MCP servers
  - Each remote can specify: id (existing or blank for new), url_direct, url_setup, transport (e.g., "sse"), host_platform (e.g., "smithery", "superinterface"), host_infrastructure (e.g., "cloudflare"), authentication_method (e.g., "open", "oauth"), cost (e.g., "free", "paid"), status, display_name, and internal_notes
- Added canonical URL support to `save_mcp_implementation` tool:
  - `canonical`: Array of canonical URL configurations
  - Each entry specifies: url (the canonical URL), scope (one of "domain", "subdomain", "subfolder", or "url"), and optional note
- Updated type definitions to include `RemoteEndpointParams` and `CanonicalUrlParams` interfaces
- Updated `MCPServerRemote` interface to match current API response format (url_direct, url_setup, host_infrastructure, authentication_method, status)

### Changed

- Updated `get_draft_mcp_implementations` tool to display remote endpoints using updated field names (url_direct, url_setup, authentication_method)

## [0.2.0] - 2025-11-25

### Added

- Added provider creation/linking fields to `save_mcp_implementation` tool:
  - `provider_id`: Use `"new"` to create a new provider, or a numeric ID to link an existing one. Required when setting status to "live".
  - `provider_slug`: URL-friendly provider identifier (auto-generated from name if omitted)
  - `provider_url`: Provider website URL for deduplication
- Added GitHub repository fields to `save_mcp_implementation` tool:
  - `github_owner`: GitHub organization or username that owns the repository
  - `github_repo`: GitHub repository name
  - `github_subfolder`: Subfolder path for monorepos
- Added `internal_notes` field to `save_mcp_implementation` for admin-only notes
- Added support for `null` values in `github_stars` field (for implementations without GitHub repos)

### Fixed

- Fixed `get_newsletter_posts` tool timeout by adding caching to author lookups (was making N+1 API calls for each post)
- Fixed manual tests to properly load `.env` file for `send-email.manual.test.ts`
- Fixed manual tests to fail on API errors instead of silently passing (more transparent test results)

### Changed

- Enhanced `get_draft_mcp_implementations` tool to display much richer data per implementation:
  - Added full provider details (URL, slug)
  - Added full GitHub repository info (owner, repo, subfolder, status, last updated)
  - Added internal notes display
  - MCP Server inline data now includes: tags, remotes (with transport/host/auth/cost), download metrics by time period (week, 4-weeks), visitor estimates, registry package info
  - **BREAKING (API dependency)**: Requires updated PulseMCP Admin API that returns inline `mcp_server` and `mcp_client` objects with expanded data
- Removed N+1 API fetching for MCP servers/clients - now uses inline data from API response
- Added new types: `MCPServerTag`, `MCPServerRemote` for tag and remote endpoint data

## [0.1.1] - 2025-11-20

_Note: This release updates both the main package (0.2.1) and local package (0.1.1) versions._

### Added

- `send_mcp_implementation_posting_notification` tool for sending email notifications when MCP implementations go live
  - Sends thank you emails to submitters when their implementation is published
  - Automatically extracts recipient email from implementation's internal notes
  - Supports overriding email parameters (from, to, reply-to addresses)
  - Includes direct link to the live implementation on PulseMCP
  - Part of the `server_queue_all` tool group
- `sendEmail` method added to IPulseMCPAdminClient interface
- `send-email.ts` client implementation for calling the new admin API email endpoint
- Extended `MCPImplementation` type to include optional `internal_notes` field
- Comprehensive test coverage for the new email notification tool (9 functional tests)
- Integration with the upcoming PulseMCP Admin API `/admin/api/emails` endpoint

## [0.2.0] - 2025-11-17

### Added

- `get_draft_mcp_implementations` tool for retrieving paginated list of draft MCP implementations **with associated objects**
  - Automatically fetches and includes linked MCP Server details (name, description, classification, downloads)
  - Automatically fetches and includes linked MCP Client details (name, description, featured status, logo)
  - Provides complete context for reviewing drafts without additional API calls
- `save_mcp_implementation` tool for updating MCP implementations (replicates Admin panel "Save Changes" functionality)
- New types: `SaveMCPImplementationParams` for MCP implementation updates
- Extended `MCPImplementation` type to include optional `mcp_server` and `mcp_client` associated objects
- API client methods: `getDraftMCPImplementations` and `saveMCPImplementation`
- Comprehensive test coverage for new tools (30 new tests)
- Missing setup scripts: `local/setup-dev.js` and `scripts/run-vitest.js`
- Manual tests for new tools with comprehensive coverage (26/29 passing)

### Changed

- **BREAKING**: Tool groups reorganized into 3 groups (was 2 groups):
  - `newsletter`: All newsletter-related tools (6 tools)
  - `server_queue_readonly`: Read-only server queue tools (2 tools: search, get_drafts)
  - `server_queue_all`: All server queue tools including write operations (3 tools: search, get_drafts, save)
- `get_draft_mcp_implementations` now fetches and populates associated MCP server/client objects for each implementation

## [0.1.0] - 2025-10-08

### Changed

- Updated @modelcontextprotocol/sdk from 1.13.2 to 1.19.1

## [0.0.4] - 2025-09-09

### Added

- Added `mcpName` field to package.json with value `com.pulsemcp.servers/pulsemcp-cms-admin` for MCP registry compatibility

## [0.0.3] - 2025-01-27

### Fixed

- Fixed nested subfolder issue in image uploads where the path was duplicated (e.g., newsletter/slug/newsletter/slug/file.png) by sending only filename in filepath parameter
- Updated tool descriptions to accurately reflect markdown-formatted responses
- Fixed get_newsletter_post to include all available fields (author ID, last_updated, short_title, table_of_contents)
- Fixed get_authors description to correctly note image_url field (not avatar_url)
- Fixed double-escaping of table_of_contents HTML strings in create-post and update-post operations
  - Now checks if table_of_contents is already a string before applying JSON.stringify
  - Preserves HTML content passed directly without additional escaping

### Changed

- get_newsletter_post now returns raw HTML for body and table_of_contents fields
- All tool descriptions now accurately describe the markdown format returned rather than JSON examples
- **BREAKING**: All tools now return slugs instead of IDs for better API consistency
  - `get_newsletter_post` now shows author slug instead of author ID
  - `get_newsletter_post` now shows MCP server/client slugs instead of IDs
  - `get_newsletter_posts` now shows author slug with name
- Enhanced output format to show both slug and ID for authors, MCP servers, and MCP clients
  - Format: "slug-name (ID: number)" for better debugging and reference
  - Applied to `get_newsletter_post`, `get_newsletter_posts`, and `get_authors` tools

### Added

- Added `getAuthorById`, `getMCPServerById`, and `getMCPClientById` methods to the API client
- Added comprehensive test coverage for slug-based outputs

## [0.0.2] - 2025-01-22

### Added

- Added missing npm publishing scripts (prepare-publish.js and prepare-npm-readme.js)

### Fixed

- Updated API client to handle Rails JSON responses with data/meta structure
- Fixed individual post retrieval using supervisor endpoint (`GET /supervisor/posts/:slug`)
- Fixed TypeScript types to properly handle all post fields
- Fixed ESLint and Prettier violations for CI compliance
- All manual tests now passing (9/9)

### Changed

- Individual post retrieval now uses `/supervisor/posts/:slug` endpoint which returns full post content including body
- Removed workaround that was using list endpoint for individual posts
- Authors, MCP servers, and MCP clients now use real API calls instead of mock data
- All resources are fetched from supervisor endpoints with full JSON support

## [0.0.1] - 2025-01-22

### Added

- Initial implementation of PulseMCP CMS Admin MCP server
- `get_newsletter_posts` tool to retrieve newsletter posts with search and pagination
- `get_newsletter_post` tool to fetch a specific post by slug
- `draft_newsletter_post` tool to create new newsletter drafts with full metadata support
- `update_newsletter_post` tool to update existing newsletter posts with all metadata fields (except status)
- `upload_image` tool to upload images to cloud storage (requires post_slug and file_name)
- `get_authors` tool to list authors with search and pagination
- Comprehensive post metadata support including SEO fields, images, and featured content
- Slug-based parameters for better usability (author_slug, featured_mcp_server_slugs, featured_mcp_client_slugs)
- Automatic slug-to-ID conversion for API compatibility
- Environment variable validation for API key configuration
- TypeScript implementation with strict type checking
- Comprehensive test infrastructure (functional, integration, manual)

### Implementation Notes

- Post status cannot be modified via `update_newsletter_post` - posts maintain their current status
- All parameters use slugs for consistency and ease of use
