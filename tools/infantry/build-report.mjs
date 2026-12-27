import{readFile,writeFile}from'node:fs/promises';
const get=async p=>{try{return JSON.parse(await readFile(p,'utf8'))}catch{return null}};
const reports={integration:await get('artifacts/infantry/integration.json'),combat:await get('artifacts/infantry/combat-regression.json'),controller:await get('artifacts/infantry/bf3-mcon.json'),physics:await get('artifacts/infantry/physics.json'),assets:await get('artifacts/infantry/asset-validation.json'),soak:await get('artifacts/infantry/soak64.json'),viewmodel:await get('artifacts/infantry/viewmodel-assets.json'),reload:await get('artifacts/infantry/reload-capture.json')};
const rows=(reports.integration?.results||[]).filter(r=>r.name.startsWith('64 active'));
const heap=r=>{const a=r.samples?.map(s=>s.heap).filter(Boolean)||[];return a.length?`${(Math.min(...a)/1048576).toFixed(1)}–${(Math.max(...a)/1048576).toFixed(1)} MiB`:'unavailable'};
const count=r=>r?(r.results||r.checks||[]).filter(v=>v.pass).length:0;
const table=rows.length?`| Actual sample | FPS | p95 / p99 ms | Worst ms | JS heap | Moved / fired |\n| --- | ---: | ---: | ---: | --- | --- |\n${rows.map(r=>`| ${r.name} | ${r.fps.toFixed(2)} | ${r.p95ms.toFixed(2)} / ${r.p99ms.toFixed(2)} | ${r.maxms.toFixed(2)} | ${heap(r)} | ${r.moved} / ${r.fired} |`).join('\n')}`:'Final exclusive performance sample pending.';
const soak=reports.soak;const full=soak?.result?.ended?`The natural 64-combatant match ended after **${soak.result.elapsed.toFixed(1)} simulation seconds**, tickets **${soak.result.tickets.map(n=>n.toFixed(1)).join(' : ')}**. Restart ${soak.restart?.pass?'passed':'did not pass'}. ${soak.errors?.length||0} browser exceptions. This was a functional soak while art work could run concurrently; it is not used for frame-rate claims. The stationary human observer had spawn protection; bots, capture rules, tickets, damage and respawning were otherwise unmodified.`:'Full natural match soak in progress; no completed-match claim yet.';
await writeFile('dist/media/infantry-validation.json',JSON.stringify(reports,null,2));
await writeFile('docs/webgl/INFANTRY-VALIDATION.md',`# Infantry overhaul validation

The private game remains at http://127.0.0.1:8787. [Actual before/after and animation media](http://127.0.0.1:8787/field-report.html). The original checkpoint is \`pre-infantry-overhaul-20261227\`; Amber Skies aircraft/environment rendering and flight handling were retained.

## Actual performance

GPU: ${reports.integration?.gpu?.renderer||'not recorded'}.

${table}

RAF intervals measure the browser's delivered frames, not an invented GPU-only benchmark. The natural sample uses 64 gameplay entities including one protected observer; AI and capture remain active. The separate stress fixture repositions those same combatants close to the camera with AI/damage/navigation active. Source/build stamps and per-second character LOD, pose, triangle, resolution and memory data are in [the raw integration report](../../artifacts/infantry/integration.json). JS heap measurements exclude GPU and WASM allocations. Physical iPhone performance is not claimed.

## Functional results

- ${count(reports.physics)} Rapier checks passed: steps, slopes, contact, ceiling, crouch clearance, thin walls and vehicles.
- ${count(reports.combat)} combat regression checks passed: startup, movement, jump, real hitscan damage, reload, timed respawn, capture/ticket bleed, driving, flight, terrain crash/wreckage and restart.
- ${count(reports.viewmodel)} authored viewmodel geometry checks passed, including exact magazine partition and distinct blend-compatible reload poses. The normal-input reload capture replenished ${reports.reload?.preReloadAmmo??'?'} rounds to ${reports.reload?.finalAmmo?.ammo??'?'} with ${reports.reload?.errors?.length??'?'} browser errors.
- ${count(reports.controller)} BF3/MCON mapping checks passed through an emulated standard-layout Gamepad API.
- WebKit mobile startup and touch deployment are included in the integration report. Dependencies were supplied locally inside the repository; no system packages or network security settings were changed.
- Shipped rig data: 22 bones; 19,280 / 5,398 / 1,253 triangle LODs; four normalized skin weights; 17 finite animation clips checked for geometry bounds. Manual actual-render review covers standing, running, crouching, death, hands and vehicle boarding.

The weapon-damage fixture points the camera at the settled target torso after clearing the headless browser's synthetic pointer-lock delta. The shot still comes from held mouse input and passes through normal Rapier raycasts and damage. This avoids confusing an automation cursor jump with a gameplay failure.

## Complete match

${full}

[Full-match report](../../artifacts/infantry/soak64.json). Its build stamp records the loaded source revision and local changes; subsequent viewmodel/art changes are separately covered by final integration checks.

## Evidence and reproduction

The forest before image loads the actual pre-overhaul Git checkpoint at the same camera as the after image. Animation GIFs are actual renderer frames from labelled positioned inspection fixtures, using the normal 340 px internal height. The firefight uses positioned squads, protected observer and controlled aiming, with actual AI/weapon/damage paths. These fixtures are not represented as ordinary unaided play. The older release playthrough remains separately labelled in the report.

\`node tests/infantry-assets.mjs\`, \`node tests/infantry-physics.mjs\`, \`node tests/infantry-ai.mjs\` validate data/collision. Browser commands on box use \`PLAYWRIGHT_BROWSERS_PATH=.cache/playwright DISPLAY=:0\` followed by \`node tests/infantry-integration.mjs --performance --stress --mobile\`; run without other GPU browsers. \`QA_HEADLESS=1 node tests/bf3-mcon.mjs\` verifies mappings. \`QA_HEADLESS=1 QA_SKIP_STRESS=1 QA_REPORT=artifacts/infantry/combat-regression.json node tests/gameplay.mjs\` covers combat fixtures. \`tests/soak64.mjs\` uses normal match rules; its optional headless/report/prefix environment flags keep historical evidence separate.

## WebKit test dependencies on box

The tested Ubuntu runtime needed libevent and libwoff; these were downloaded, not installed system-wide. Packages are preserved in \`preservation/research/webkit-libs\`: \`libevent-2.1-7t64_2.1.12-stable-9ubuntu2.3_amd64.deb\` and \`libwoff1_1.0.2-2build1_amd64.deb\`. They were obtained with \`apt-get download libevent-2.1-7t64 libwoff1\` and extracted with \`dpkg-deb -x PACKAGE extracted\` inside that repository directory. This is a Linux browser-test dependency, not a game runtime requirement.

WebKit's launcher replaces LD_LIBRARY_PATH, so the existing \`.cache/playwright/webkit-2248/minibrowser-gtk/sys/lib/\` and \`minibrowser-wpe/sys/lib/\` directories contain symlinks to the extracted libevent-2.1.so.7, libevent-2.1.so.7.0.1 and libwoff2common/dec/enc.so.1.0.2 files. A fresh box with the same missing packages needs equivalent local extraction and links, or its normal supported Playwright host dependencies. The measured run additionally set \`LD_LIBRARY_PATH=/home/USER/repos/autumn-front/preservation/research/webkit-libs/extracted/usr/lib/x86_64-linux-gnu\`. Existing caches on box are ready to rerun the documented commands.

## Honest limitations

- Physical MCON Bluetooth operation and an actual iPhone/Safari device are untested. Browser API fixtures and WebKit emulation cannot establish hardware compatibility or mobile performance.
- Mint's original hands are simplified. The retargeted crouch is deep and forward-leaning; complex hand contact and extreme terrain still warrant further polish.
- Vehicle boarding uses a brief external sitting transition, not authored door opening or hand-to-handle climbing. The jeep has a visible seated driver; enclosed vehicle crews are hidden.
- The assault rifle receives the authored viewmodel priority. Secondary weapon art is less refined.
- Buildings remain exterior cover. Ground still uses the existing 16 m source terrain grid and projected geometry shadows. No aircraft AI, new map, multiplayer or new game modes were introduced by this overhaul.
- The URL is verified from box over its tailnet address; another physical tailnet device was unavailable.

See [pipeline](INFANTRY-PIPELINE.md), [asset provenance](INFANTRY-SOURCES.md) and [credits](../../CREDITS.md).
`);
console.log('Infantry validation report generated from recorded results.');
