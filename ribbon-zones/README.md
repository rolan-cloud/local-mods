# ribbon-zones

A local copy of **ribbon** by Jordan (github.com/kkoo95/claude-mods, MIT license, see `LICENSE`) with two additions by Rolan Sanchez:

1. **Zone pill next to CTX.** SMART (green) under 125,000 tokens, EDGE (amber) from 125,000 to 150,000, DUMB (red) above 150,000. It uses the real token count, not the percentage, because a 1M window at 24% is already 241K tokens.
2. **Zone panel under Show.** The Show button now opens the original cache card plus a zone panel: a token bar from 0 to the window size with the three bands, a marker for where you are, the zone name, what to do next, and an illustrative "pull of your first instruction" curve, 100 / (1 + tokens / 50,000). The curve is a picture of the idea, not a measurement. Before the first reply there is no cache card yet, so pressing Show opens the zone panel alone. Show appears once the session has a token count.

Also added: a **5H gauge** (how much of the 5-hour session limit is used, and when it resets, e.g. "Reset 13:00" in 24-hour local time), between CTX and 7D. The 7D gauge shows its reset too, with the day (e.g. "Reset Mon 09:00"). Everything else is ribbon unchanged: CTX gauge and token count, 7D, cost, clear and compact buttons, WARM/COLD cache badge, Show/Hide.

## Settings

Two config values (in the plugin's config menu, or `pluginConfigs` in settings):

- `smartUntil`: SMART ends here. Default 125000.
- `dumbFrom`: DUMB starts above this. Default 150000.

The 125K and 150K numbers are a rule of thumb; where attention really drops is debated.

## Changed files compared with ribbon 0.1.0

- `hooks/zones.ts`: new. Zone maths and the panel drawing.
- `hooks/register.tsx`: reads the config, adds the pill and the panel, keeps its state under `ribbon-zones` so it never touches ribbon's.
- `types/index.d.ts`: state key renamed to `ribbon-zones`.
- `tests/zones.test.ts`: new. `tests/cache.test.ts`: the shrink-to-fit steps move 7 columns because the pill takes 7 cells.
- `.claude-plugin/plugin.json`: new name and the two config values.

## Turning it off

Disable `ribbon-zones` and re-enable `ribbon@jordan-mods` (in `/plugin`, or `enabledPlugins` in `~/.claude/settings.json`). Nothing in the original ribbon was edited.
