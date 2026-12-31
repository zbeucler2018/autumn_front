# Autumn Front Ravok-first sandbox provenance

This prototype vendors Ravok as the coherent gameplay runtime at revision
`26039949c79261288b7b9a07a222be7c986feaca`. Its source code remains under the
Apache-2.0 license in `LICENSE` and `NOTICE`. The generic rifle, pistol, soldier
rigs, animations and runtime sedan are from Ravok's author-created assets and
are used under the CC BY 4.0 terms documented in `CREDITS.md`; no Ravok map or
branding is used here. Changes in this prototype are marked by the Autumn Front
integration layer under `src/autumn/` and by the Amber map entry.

Amber Skies terrain, sky, vegetation and pixel-art raw shaders are copied from
the approved Autumn Front reference at
`c0fe228a9c27f234e41ab603a268c7f40b2da402` (`dist/render.js`, `dist/world.js`,
and required raw helper code). They remain Autumn Front project code and are
used to preserve the approved environment. The raw renderer does not import
the old Autumn Front coordinator, infantry, weapons, AI, vehicles, Conquest or
physics modules.

Dependencies are pinned to Three.js `0.169.0` and Rapier `0.21.0` in the copied
Ravok lockfile. No Cannon, CDN dependency, paid package or third-party map is
added. This slice uses Ravok's existing generic weapons, animation pipeline,
ragdolls, NPC combat and native sedan; it does not transmit raw Mixamo source
libraries or recreate proprietary assets.
