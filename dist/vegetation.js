'use strict';

// GPU-instanced counterparts for the Amber Skies atlas grove. The atlas keeps
// the long-range silhouette; these compact faceted species meshes occupy the
// same deterministic positions while the atlas fades in the middle distance.
(function (root) {
  const M = Math, TAU = M.PI * 2
  const palette = [
    { trunk: [.20, .13, .16], branch: [.30, .18, .17], a: [.82, .25, .12], b: [.98, .48, .12], c: [.62, .15, .19] },
    { trunk: [.25, .18, .17], branch: [.42, .27, .18], a: [.96, .63, .16], b: [.99, .80, .29], c: [.82, .33, .12] },
    { trunk: [.17, .17, .19], branch: [.24, .25, .24], a: [.17, .39, .29], b: [.25, .51, .31], c: [.10, .27, .28] },
    { trunk: [.21, .13, .19], branch: [.35, .18, .22], a: [.52, .16, .25], b: [.78, .24, .20], c: [.31, .13, .28] }
  ]
  const v3 = (x, y, z) => [x, y, z]
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const unit = v => { const l = M.hypot(...v) || 1; return v.map(x => x / l) }
  function tri(a, p, q, r, c) {
    const n = unit(cross(sub(q, p), sub(r, p)))
    for (const v of [p, q, r]) a.push(v[0], v[1], v[2], n[0], n[1], n[2], c[0], c[1], c[2])
  }
  // All authored faces use counter-clockwise outside winding. This matters for
  // the faceted light bands: an inward normal would make trunks bright on the
  // shaded side and crowns dark toward the sun.
  function quad(a, p, q, r, s, c) { tri(a, p, r, q, c); tri(a, p, s, r, c) }
  function cylinder(a, x, y, z, radius, height, c, sides = 7) {
    for (let i = 0; i < sides; i++) {
      const p = i / sides * TAU, q = (i + 1) / sides * TAU
      const a0 = v3(x + M.cos(p) * radius, y, z + M.sin(p) * radius), a1 = v3(x + M.cos(q) * radius, y, z + M.sin(q) * radius)
      const b0 = v3(a0[0], y + height, a0[2]), b1 = v3(a1[0], y + height, a1[2])
      quad(a, a0, a1, b1, b0, c)
    }
  }
  function cone(a, x, y, z, r0, r1, height, c, sides = 7) {
    for (let i = 0; i < sides; i++) {
      const p = i / sides * TAU, q = (i + 1) / sides * TAU
      const a0 = v3(x + M.cos(p) * r0, y, z + M.sin(p) * r0), a1 = v3(x + M.cos(q) * r0, y, z + M.sin(q) * r0)
      const b0 = v3(x + M.cos(p) * r1, y + height, z + M.sin(p) * r1), b1 = v3(x + M.cos(q) * r1, y + height, z + M.sin(q) * r1)
      quad(a, a0, a1, b1, b0, c)
    }
  }
  function ellipsoid(a, x, y, z, rx, ry, rz, c, bands = 4, sides = 8) {
    for (let j = 0; j < bands; j++) {
      const p0 = -M.PI / 2 + j / bands * M.PI, p1 = -M.PI / 2 + (j + 1) / bands * M.PI
      for (let i = 0; i < sides; i++) {
        const q0 = i / sides * TAU, q1 = (i + 1) / sides * TAU
        const wobble = 1 + .065 * M.sin(i * 2.37 + j * 1.71 + x * 13.1 + z * 9.7)
        const v = (p, q) => v3(x + M.cos(p) * M.cos(q) * rx * wobble, y + M.sin(p) * ry, z + M.cos(p) * M.sin(q) * rz * (2 - wobble))
        quad(a, v(p0, q0), v(p0, q1), v(p1, q1), v(p1, q0), c)
      }
    }
  }
  function broadTree(species) {
    const p = palette[species], a = []
    cylinder(a, 0, 0, 0, .022, .58, p.trunk)
    cone(a, 0, .42, 0, .022, .009, .25, p.branch, 6)
    cone(a, 0, .42, 0, .012, .006, .26, p.branch, 6)
    const clumps = species === 3
      ? [[-.18, .54, .02, .22, .14, .18], [.15, .55, -.03, .24, .16, .19], [.37, .63, .02, .17, .14, .15], [-.38, .64, .03, .18, .14, .16], [-.12, .70, -.08, .25, .16, .20], [.16, .73, .07, .24, .17, .19], [.38, .78, 0, .16, .13, .14], [-.34, .80, .02, .17, .13, .15], [-.12, .88, -.02, .20, .14, .16], [.15, .90, .02, .19, .14, .16]]
      : [[-.19, .53, .01, .22, .13, .18], [.16, .54, -.03, .23, .15, .19], [.36, .60, .02, .17, .13, .15], [-.37, .63, .01, .18, .14, .16], [-.18, .69, -.07, .23, .16, .19], [.13, .71, .05, .25, .16, .19], [.37, .76, 0, .16, .13, .14], [-.34, .79, .02, .17, .13, .15], [-.08, .86, -.02, .21, .14, .17], [.19, .89, .02, .18, .13, .15]]
    for (let i = 0; i < clumps.length; i++) {
      const q = clumps[i], c = i % 5 === 0 ? p.c : (i % 3 === 0 ? p.b : p.a)
      ellipsoid(a, q[0], q[1], q[2], q[3], q[4], q[5], c)
    }
    return a
  }
  function conifer() {
    const p = palette[2], a = []
    cylinder(a, 0, 0, 0, .024, .72, p.trunk)
    for (const q of [[.34, .27], [.50, .24], [.64, .20], [.77, .15], [.88, .08]]) cone(a, 0, q[0], 0, q[1], .025, .20, p.a, 8)
    cone(a, -.08, .49, .03, .13, .018, .16, p.b, 7)
    return a
  }
  function meadowMesh() {
    const a = [], grass = [.22, .39, .24], grassLight = [.38, .52, .27]
    // Crossed, tapered blades give the near ground a readable pixel silhouette
    // without paying for a separate mesh per tuft. The flat leaf shards break
    // up the grass color with the same autumn palette as the crowns.
    for (const [x, z, h, c] of [[-.18, 0, .38, grass], [.08, .04, .56, grassLight], [.25, -.03, .34, grass], [-.04, .16, .29, grassLight]]) {
      tri(a, [x - .025, 0, z], [x + .025, 0, z], [x + .035, h, z + .018], c)
      tri(a, [x, 0, z - .025], [x, 0, z + .025], [x + .018, h, z + .035], c)
    }
    for (const [x, z, sx, sz, c] of [[-.32, -.24, .13, .07, [.68, .29, .16]], [.28, -.2, .11, .06, [.84, .44, .17]], [-.23, .25, .09, .06, [.47, .23, .20]], [.22, .22, .12, .055, [.76, .31, .13]]]) {
      quad(a, [x - sx, .012, z], [x, .018, z + sz], [x + sx, .012, z], [x, .008, z - sz], c)
    }
    return a
  }
  function shadowMesh() {
    const a = [], c = [.42, .40, .48]
    for (let i = 0; i < 12; i++) {
      const p = i / 12 * TAU, q = (i + 1) / 12 * TAU
      const r0 = 1 + .12 * M.sin(i * 2.3), r1 = 1 + .12 * M.sin((i + 1) * 2.3)
      tri(a, [0, .012, 0], [M.cos(p) * r0, .014, M.sin(p) * r0 * .62], [M.cos(q) * r1, .014, M.sin(q) * r1 * .62], c)
    }
    return a
  }
  // Atlas index 3 is the evergreen silhouette; keep its narrow tiered canopy
  // distinct from the broad red/gold deciduous counterparts.
  function speciesMeshes() { return [broadTree(0), broadTree(1), broadTree(3), conifer(), meadowMesh(), shadowMesh()] }
  function hash(x, z) {
    let n = (Math.imul(x, 374761393) ^ Math.imul(z, 668265263)) >>> 0
    n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296
  }
  function coverInstances(cx = 0, cz = 0) {
    const out = [], map = root.AFMap
    // Rebuild a deterministic local patch only when the camera crosses a 10 m cell.
    // Shared world-grid seeds keep individual tufts stable across patch changes.
    const baseX = Math.floor(cx / 10) * 4, baseZ = Math.floor(cz / 10) * 4
    for (let dx = -22; dx <= 22; dx++) for (let dz = -22; dz <= 22; dz++) {
      const ix = baseX + dx, iz = baseZ + dz
      const r = hash(ix, iz), s = hash(iz + 91, ix - 37)
      const x = ix * 2.5 + (r - .5) * 1.8, z = iz * 2.5 + (s - .5) * 1.8
      if (map?.roadDistance) { const road = map.roadDistance(x, z); if (road.distance < road.width * 1.15) continue }
      if (map?.buildings?.some(b => (Math.abs(x - b.x) < b.w * .9 && Math.abs(z - b.z) < b.d * .9))) continue
      const y = typeof root.ground === 'function' ? root.ground(x, z) : (map?.height ? map.height(x, z) : 18)
      if (y < 5) continue
      out.push([x, y + .02, z, .72 + r * .55, r * TAU])
    }
    return out
  }
  function groveSpecies(g, i) {
    const h = g[i + 1], q = g[i + 6], w = g[i + 4], biome = g[i + 9]
    const kind = biome + .45 * (q - .5)
    return kind < .245 || h > 445 || w < .11 ? 3 : kind > .565 ? 1 : kind < .415 ? 2 : 0
  }
  function prepare(renderer) {
    if (root.AFVegetation?.ready) return root.AFVegetation.stats
    const groups = [[], [], [], [], coverInstances(), []], all = [], existing = (root.AFMap?.obstacles || []).filter(o => o.kind === 'tree-trunk')
    const ranges = { minX: -850, maxX: 850, minZ: -650, maxZ: 650 }
    // Renderer grove cells are 240m wide. This exact range covers the authored
    // playable woodland and leaves the original atlas untouched beyond it.
    for (let a = -4; a <= 3; a++) for (let b = -3; b <= 2; b++) {
      const g = renderer.grove(a, b)
      for (let i = 0; i < g.length; i += 10) {
        const x = g[i], y = g[i + 1], z = g[i + 2]
        if (x < ranges.minX || x > ranges.maxX || z < ranges.minZ || z > ranges.maxZ || y < 5) continue
        if (root.AFMap?.forestMask && root.AFMap.forestMask(x, z) === 0) continue
        const species = groveSpecies(g, i), scale = (19 + g[i + 4] * 15) * .84
        const q = [x, y, z, scale, g[i + 3] * TAU]
        groups[species].push(q); all.push({ x, y, z, scale, species })
      }
    }
    // Keep trunk collision aligned with the physical counterparts. Existing
    // authored trees are deduplicated so a grove never gets a double collider.
    for (const t of all) {
      let duplicate = false
      for (const o of existing) if ((o.x - t.x) ** 2 + (o.z - t.z) ** 2 < 2.2 ** 2) { duplicate = true; break }
      if (!duplicate) {
        const trunk = .044 * t.scale
        root.AFMap.obstacles.push({ x: t.x, z: t.z, w: trunk, d: trunk, h: t.scale * .64, heading: 0, kind: 'tree-trunk' })
        existing.push({ x: t.x, z: t.z })
      }
    }
    for (let i = 0; i < all.length; i += 2) {
      const t = all[i]
      groups[5].push([t.x, t.y + .035, t.z, t.scale * .16, t.species * .71])
    }
    const stats = { total: all.length, groups: groups.slice(0, 4).map(g => g.length), cover: groups[4].length, shadows: groups[5].length, colliders: root.AFMap.obstacles.filter(o => o.kind === 'tree-trunk').length, range: 270 }
    renderer.attachVegetation({ geometries: speciesMeshes(), instances: groups, capacity: Math.max(2304, ...groups.map(g => g.length)), range: 270, stats })
    root.AFVegetation.ready = true; root.AFVegetation.stats = stats; root.AFVegetation.instances = all
    return stats
  }
  root.AFVegetation = { ready: false, stats: null, prepare, coverAt: coverInstances }
})(typeof self !== 'undefined' ? self : globalThis)
