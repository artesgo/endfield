---
version: 1
slug: "ui-essence"
primary_target: "ui/essence"
related_targets: []
---

# Surface brief — Essence Farm Solver (essence map tool + global nav)

Scope: redesign the look and feel of the essence map tool (`ef-essence`) and the global app nav (`ef-menu-switch`, `ef-menu`, app shell chrome). Mode: Operate. Audience: Arknights: Endfield players planning essence farming runs. Job: find the weapon that matches a target essence and know what they own, fast.

## Direction contract

THESIS: The essence solver as an originium holographic readout — a sharp industrial instrument panel, not a generic dark-neon wiki. It refuses the category default of near-black-plus-one-neon-glow by committing thin-film iridescence as a material grounded in Endfield's industrial sci-fi world.

OWN-WORLD: Deep gunmetal ground tinted cool; originium teal as the base accent; immersive thin-film holographic iridescence (cyan to blue to violet to magenta to amber) carried across the surface as the committed material — prismatic edges, spectral sheen on selected states, holographic frames on the real map artwork. Saira for display and UI, JetBrains Mono for data and measurement. Angular clipped geometry, thin prismatic rules, technical spacing.

STORY: A player scans the maps, locks a secondary stat or skill, and immediately sees which weapons qualify and which they already own. The holographic treatment marks the active selection and frames each map's real artwork; the weapon data stays crisp and scannable at every breakpoint.

FIRST VIEWPORT: A sharp angular title block reading "Essence Farm Solver" with a holographic edge, the search and hide-5-star control bar directly beneath, then the Secondary and Skill lock sections; the first map panel opens the scroll. Primary action is the search/lock controls, placed at the top where the player's eye lands.

FORM: Pinned direction, user-confirmed. seed: none (pinned) — "sharp and modern" (PRODUCT.md, binding) plus "holographic elements" (task), confirmed immersive across the surface and desktop-plus-mobile via the structured probe. No concept-seed roll: the brief pins the world and the first surface.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Constraints

- Preserve all functionality, weapon data, routes, and component structure.
- Real map artwork in apps/shop/public (s_*.jpg); fonts staged in apps/shop/public/fonts (Saira, JetBrains Mono).
- Dark industrial theme suits the dim gaming-room scene; responsive desktop + mobile.
