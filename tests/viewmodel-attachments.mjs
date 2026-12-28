// Production authored-mesh attachment contract.  This inspects the exact
// decoded meshes used by Renderer.prototype.drawWeapon; it is not a duplicate
// geometric approximation of the rifle asset.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';

const require = createRequire(import.meta.url);
globalThis.AFViewAssets = require('../dist/viewmodel-assets.js');
const AFViewmodel = require('../dist/viewmodel.js');
const report = AFViewmodel.weaponAttachmentReport();
const checks = [];
const check = (name, pass, data = {}) => {
  checks.push({ name, pass, ...data });
  assert(pass, `${name}: ${JSON.stringify(data)}`);
};

check('authored receiver rail was measured', Number.isFinite(report.rail.top), report.rail);
for (const id of ['red', 'holo', 'scope']) {
  const socket = report.sockets[id];
  const base = report.sockets[id];
  check(`${id} socket is finite`, socket.position.every(Number.isFinite), socket);
  check(`${id} base reaches measured rail plane`,
    Math.abs((base.baseBottom + socket.position[1]) - socket.railTop) < 1e-6,
    { baseBottom: base.baseBottom, mountY: socket.position[1], railTop: socket.railTop, weaponScale: socket.weaponScale });
  check(`${id} sight height includes socket correction`,
    Math.abs(socket.sightHeight - (({ red: .382, holo: .391, scope: .397 }[id] * socket.weaponScale[1]) + socket.position[1])) < 1e-9,
    { sightHeight: socket.sightHeight });
}

await mkdir('artifacts/infantry', { recursive: true });
await writeFile('artifacts/infantry/viewmodel-attachments.json', JSON.stringify({
  pass: true,
  method: 'Decoded production AFViewAssets meshes and AFViewmodel attachment sockets',
  report,
  checks
}, null, 2));
console.log(JSON.stringify({ pass: true, checks, sockets: report.sockets }));
