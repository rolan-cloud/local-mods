# CLAUDE.md

Rolan's own Claude Code mods (plugins), written in TypeScript/TSX against the `claude-code` mod API. This folder is a local plugin marketplace named `local-mods`; each mod is a subfolder. Backed up to the private GitHub repo `rolan-cloud/local-mods`.

## Commands

| Task                                   | Command                                           |
| :------------------------------------- | :------------------------------------------------ |
| Test a mod                             | `claude plugin test <mod>` (run from this folder) |
| Validate a mod                         | `claude plugin validate <mod>`                    |
| Validate the catalog                   | `claude plugin validate .`                        |
| Refresh the installed copy after edits | `claude plugin marketplace update local-mods`     |

## Layout

- `.claude-plugin/marketplace.json`: the catalog the app reads; list every mod here.
- `ribbon-zones/`: the ribbon band with CTX/5H/7D gauges, zone pill and zone panel. Installed as `ribbon-zones@local-mods`.
- `ARCHITECTURE.md`: how the app finds and loads these mods.

## On-Demand Docs (Read Only When Relevant)

- **How the app loads the mods, and where its settings point:** read `ARCHITECTURE.md` before moving or renaming anything here.

## Local Guardrails & Discovered Quirks

- The app's settings point at this folder by path (`~/.claude/settings.json` → `extraKnownMarketplaces.local-mods`, and `~/.claude/plugins/known_marketplaces.json`). Moving the folder breaks the install until both are updated.
- Keep the marketplace name `local-mods`: the installed ID `ribbon-zones@local-mods` depends on it.
- `cc-plugin-sec-default` (built-in) runs its SessionStart first, so ribbon-zones' `classic.SessionStart` hook is skipped; the cache timer appears after the first reply on resume/fork. Expected; no fix.
- Test fixtures for `AbovePrompt` need `isCollapsed` (required by newer app builds).
- Commits use the repo-local rolan-cloud noreply email.
