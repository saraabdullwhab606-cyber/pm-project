# Design implementation notes

The interaction and motion pass follows the upstream **Emil Design Engineering** skill from Emil Kowalski:

https://github.com/emilkowalski/skills/tree/main/skills/emil-design-eng

Applied guidance:

- Custom easing curves for responsive UI movement, with no generic `transition: all`.
- Short interaction timings, with most transitions kept below 300 ms.
- Press feedback on buttons, accessible `:focus-visible` states and reduced-motion support.
- Hover affordances are limited to devices with a fine pointer, keeping touch behavior predictable.
- Motion is primarily driven by transform and opacity rather than layout-affecting properties.
- Dialogs open from an explicit user action and support backdrop dismissal and Escape handling.
- Responsive behavior is considered across desktop, tablet and narrow mobile widths.

The SportSphere visual direction is preserved: forest-green foundation, warm orange accent, pale neutral surfaces, Barlow typography, compact sports-data presentation and a calm editorial hierarchy. The original prototype's major product journeys are reimplemented as a single static application rather than embedding its prototype runtime.
