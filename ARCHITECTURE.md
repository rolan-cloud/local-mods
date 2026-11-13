# Architecture Overview

## Purpose

A home for Rolan's own Claude Code mods. The app installs them from this folder, so a change here reaches every new session after a refresh.

## Key Components

- **Catalog:** `.claude-plugin/marketplace.json` names the marketplace (`local-mods`) and lists each mod's folder.
- **ribbon-zones:** `ribbon-zones/`. A band above the prompt: CTX gauge with SMART/EDGE/DUMB zone pill, 5H and 7D usage gauges with reset times (`↻13:00`, `↻Mon 09:00`), session cost, clear/compact buttons, prompt-cache badge and a zone panel under Show.
  - `hooks/register.tsx`: the hooks module (drawing and events).
  - `hooks/zones.ts`, `hooks/cache-art.ts`, `hooks/font.ts`: zone maths, cache drawings, font data.
  - `types/index.d.ts`: the `$.state` contract (meter, cache, fold, armed, project).
  - `tests/`: `claude plugin test` suites.

## Data Flow & External Dependencies

- **Install path:** `~/.claude/settings.json` (`extraKnownMarketplaces.local-mods.source.path`) and `~/.claude/plugins/known_marketplaces.json` both point at `D:\claude-mods`. `enabledPlugins` holds `ribbon-zones@local-mods: true`.
- **App copy:** the app keeps its own copy under `~/.claude/plugins/cache/local-mods/ribbon-zones/<version>`; `claude plugin marketplace update local-mods` refreshes it.
- **Inputs:** the mod reads the engine's own figures (`$.session.usage()`, `session.measure`), including the `five_hour` and `seven_day` rate-limit windows and their `resetsAt`. No network calls, no token cost.
- **Backup:** git remote `origin` → `github.com/rolan-cloud/local-mods` (private).
