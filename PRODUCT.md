# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Arknights: Endfield players who farm essence materials. They use the tool while planning a farming run: deciding which weapon to farm or build for the essence they need, and tracking which weapons they already own.

## Product Purpose

"Endfield Essence Finder" is a companion tool that tells a player which weapons can be farmed for essence materials in each Endfield map, and lets them track which weapons they own. Success: a player quickly finds the weapon that matches their target essence and knows what they already have.

## Positioning

A solver that cross-references each weapon's secondary stat and skill against a map's essence drops, combined with per-weapon owned-count tracking. A generic wiki or weapon list could not truthfully copy the farm-solver-plus-owned-tracking combination.

## Operating Context

Used alongside Arknights: Endfield gameplay. Players plan essence farming, check weapon eligibility per map, and log owned copies (persisted in localStorage). It is a personal, community tool (support link: ko-fi "artesra").

## Capabilities and Constraints

- Weapon tables grouped by map; each row shows stars, weapon name, primary stat, secondary stat, skill, and owned count.
- Search by weapon name; secondary-stat lock; skill lock; hide/show 5-star weapons.
- Owned-count tracking persisted in localStorage (add/subtract per weapon).
- 11 maps (Endfield locations); weapons at 5 and 6 stars.
- Stack: Angular 21, Nx monorepo, SSR. UI lives in the `artesgo-efui` library (libs/components), consumed by apps/shop.
- Confirmed constraint: preserve all functionality and weapon data. Routes and component structure must keep working.
- Volunteered aesthetic direction (binding): "sharp and modern."

## Brand Commitments

- Name: "Endfield Essence Finder" (page title); app title "Nx Shop Demo".
- Subject world: Arknights: Endfield — industrial sci-fi. Real map artwork in apps/shop/public (s_*.jpg).
- Support link: ko-fi.com/artesra.

## Evidence on Hand

- Weapon data: libs/components/src/lib/essence/weapons.ts
- Map/essence data: libs/components/src/lib/essence/maps.ts
- Map artwork: apps/shop/public/s_*.jpg (11 files)
- ko-fi support link in libs/components/src/lib/essence/essence.html

## Product Principles

- Functionality and data are sacred: the solver stays accurate and complete.
- Speed to the answer: a player finds the right weapon fast.
- Owned-tracking is a first-class feature, not an afterthought.