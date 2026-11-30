# Spendly palette reference

The runtime source of truth is `src/lib/theme/tokens.ts` and `src/global.css`. This page is a
human-readable summary of the redesign palette.

| Role | Light | Dark |
|---|---|---|
| Background | `#F4F9F8` | `#000000` |
| Surface | `#FFFFFF` | `#0A0F0E` |
| Raised surface | `#EBF4F2` | `#111816` |
| Hero / primary text | `#09362E` | `#F4F9F8` |
| Hero raised | `#134C41` | `#111D1A` |
| Primary | `#0E7A63` | `#1FB594` |
| Primary hover | `#0B6652` | `#3CD0AB` |
| Primary light | `#E2F3EE` | `#0B2520` |
| Accent | `#F5A623` | `#FFC837` |
| Muted text | `#4E6D66` | `#8FA8A2` |
| Subtle text | `#55766F` | `#6E8A84` |
| Border | `#DDEAE6` | `#1A2421` |
| Success | `#0E7A63` | `#1FB594` |
| Warning | `#8A5700` | `#FFC837` |
| Danger | `#B83E35` | `#F87171` |
| Danger foreground | `#FFFFFF` | `#2A0B0B` |
| Hero muted | `#A3BAB5` | `#8FA8A2` |
| Hero positive | `#5EE0BE` | `#5EE0BE` |
| Hero negative | `#FCA5A5` | `#FCA5A5` |

Accessibility targets: normal text ≥ 4.5:1 and icons/UI ≥ 3:1 on their surfaces. The palette was
adjusted from the original reference values so the light-theme primary, muted, subtle, and danger
tokens pass WCAG AA in the places the app uses them.
