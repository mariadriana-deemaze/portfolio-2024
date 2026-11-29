# AGENTS.md

Personal portfolio site: [maria-adriana.com](https://maria-adriana.com).

## Stack

- App: TanStack Start + Vite + React 19 + TanStack Router, Tailwind CSS 4
- Content: Sanity CMS (`cms/`) for blog and projects
- Package manager: pnpm (`packageManager` in `package.json`)
- Lint/format: Biome
- Deploy: Coolify on a Raspberry Pi
- Issues: Linear team **PER** (Personal)

## Commands

```sh
pnpm install
pnpm dev              # app
pnpm cms              # Sanity Studio
pnpm validate         # tsc + biome + knip (app)
pnpm --dir cms validate
pnpm validate:all
pnpm build
```

Copy `.env.sample` to `.env` before `pnpm dev`. Never commit `.env` or secrets.

There is no test suite. Gate changes with `pnpm validate` (and `pnpm --dir cms validate` if you touched `cms/`).

## Layout

- `src/routes/**` — TanStack Router file routes and `server.handlers`
- `src/components/**` — UI, including `src/components/ui/**` primitives
- `src/server-fns/**` — TanStack Start server functions
- `src/data/**` — content access
- `server/**` — server-only helpers (mail, Spotify, agent-ready markdown, sitemap)
- `cms/**` — Sanity Studio (own package, own Biome config)
- `src/routeTree.gen.ts` — generated; do not edit

## Conventions

- Match surrounding code. App Biome: tabs, width 100, single quotes, semicolons, no trailing commas, kebab-case filenames.
- `cms/` Biome: 2-space indent, optional semicolons.
- Prefer existing UI primitives over new ones. Visual rules live in `DESIGN.md`; tokens live in `src/styles/globals.css`.
- Keep server secrets and write tokens on the server; do not expose them to the client.
- Commits use Commitizen types from `.cz-config.cjs`, e.g. `chore 🧰 : subject (PER-120)`.
- PRs: prefix the title with `[PER-n]`, include `Closes PER-n`, run `pnpm validate`.

## Agent config

`AGENTS.md` is the only instruction file. Do not add `CLAUDE.md`, `GEMINI.md`, or copies of these rules.

| File                              | Role                                                                     |
| --------------------------------- | ------------------------------------------------------------------------ |
| `AGENTS.md`                       | Shared instructions (OpenCode, Codex, Cursor, Copilot, Claude Code)      |
| `.mcp.json`                       | Portable Linear MCP (`mcpServers`) for Claude Code and Copilot           |
| `opencode.jsonc`                  | OpenCode: Biome formatter + Linear MCP in OpenCode's `mcp.servers` shape |
| `.gemini/settings.json`           | Gemini CLI: load `AGENTS.md`                                             |
| `.github/copilot-instructions.md` | Pointer for Copilot surfaces that do not read `AGENTS.md`                |

There is no shared MCP config file. Clients disagree on path and schema (OpenCode wants `mcp.servers` + `type: "remote"`; Claude/Copilot want `.mcp.json` + `type: "http"`; Cursor only reads `.cursor/mcp.json`; Gemini uses `httpUrl` in `settings.json`). This repo keeps two declarations of Linear: `.mcp.json` and `opencode.jsonc`. Do not add more copies. If you use Cursor, point it at `.mcp.json` yourself or add `.cursor/mcp.json` locally.

Model API keys stay in each tool's user config. Linear MCP uses OAuth; in OpenCode run `/mcps` and sign in.
