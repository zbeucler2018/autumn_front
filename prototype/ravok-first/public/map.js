'use strict';

// Meridian Coast battlefield layout.  Coordinates are metres in the Amber Skies
// world (+Y up, +Z forward); the worker and the WebGL scene both consume this
// object so terrain, collision hints, and art never drift apart.
(function (root) {
  const objectives = [
    { id: 'orchard', name: 'Orchard Hill', x: -280, z: 80, radius: 34 },
    { id: 'crossroads', name: 'Meridian Crossroads', x: 0, z: 60, radius: 34 },
    { id: 'harbour', name: 'Cinder Harbour', x: 280, z: -80, radius: 34 }
  ]

  const roads = [
    { name: 'coast road', width: 20, points: [[-610, 130], [-430, 115], [-280, 80], [-120, 70], [0, 60], [150, 10], [280, -80], [360, -95]] },
    { name: 'north lane', width: 16, points: [[-250, 450], [-230, 280], [-150, 180], [0, 60], [115, 20], [180, -40]] },
    { name: 'orchard lane', width: 14, points: [[-280, 80], [-355, 165], [-460, 215], [-560, 230]] },
    { name: 'quay lane', width: 14, points: [[150, 10], [250, 70], [285, 100]] },
    { name: 'airstrip road', width: 18, points: [[-505, -260], [-420, -185], [-350, -110], [-280, 80]] },
    // A raised access road connects Ember's vehicle park across the shallow
    // inlet margin. The shared heightfield, visible road and route graph all
    // consume it; crews do not receive a special terrain/slope exemption.
    { name: 'east depot causeway', width: 32, graded: true, points: [[360, -95], [420, -140], [500, -180], [540, -220]] }
  ]

  // Buildings are deliberately kept clear of road center lines.  The scene
  // uses the same list for the detailed authored silhouettes.
  const buildings = [
    { id: 'manor', x: -52, z: 122, w: 18, d: 14, h: 7.5, heading: 0.10, kind: 'manor' },
    { id: 'inn', x: 28, z: 70, w: 16, d: 12, h: 7, heading: -0.08, kind: 'inn' },
    { id: 'workshop', x: 102, z: -30, w: 18, d: 12, h: 6.5, heading: 0.12, kind: 'workshop' },
    { id: 'chapel', x: -112, z: 24, w: 11, d: 17, h: 7.5, heading: 0.05, kind: 'chapel' },
    { id: 'bakery', x: -168, z: 104, w: 13, d: 10, h: 5.5, heading: -0.18, kind: 'house' },
    { id: 'farmhouse', x: -338, z: 176, w: 16, d: 12, h: 6, heading: 0.26, kind: 'house' },
    { id: 'barn', x: -400, z: 238, w: 20, d: 14, h: 7, heading: 0.18, kind: 'barn' },
    { id: 'quayhouse', x: 300, z: 170, w: 14, d: 11, h: 6, heading: -0.35, kind: 'house' },
    { id: 'boathouse', x: 450, z: 240, w: 15, d: 12, h: 5.5, heading: 0.15, kind: 'boathouse' },
    { id: 'guardhouse', x: -470, z: -320, w: 10, d: 9, h: 5.2, heading: -0.75, kind: 'guard' }
  ]

  const obstacles = [
    { x: -85, z: 155, w: 9, d: 9, h: 8, heading: 0 },
    { x: 64, z: 104, w: 10, d: 8, h: 7, heading: 0 },
    { x: -204, z: 68, w: 7, d: 7, h: 5, heading: 0 },
    { x: -312, z: 230, w: 8, d: 8, h: 7, heading: 0 },
    { x: 322, z: 42, w: 8, d: 8, h: 6, heading: 0 },
    { x: 388, z: 238, w: 9, d: 9, h: 6, heading: 0 },
    { x: -454, z: -286, w: 14, d: 10, h: 5, heading: -0.75 },
    { x: -390, z: -304, w: 12, d: 9, h: 5, heading: -0.75 },
    { x: 225, z: -152, w: 12, d: 12, h: 5, heading: 0 },
    { x: 485, z: -108, w: 14, d: 12, h: 6, heading: 0 }
  ]
  // Structural collision hints mirror the silhouettes authored in scene.js;
  // foliage remains visual-only so infantry can move through tree edges.
  for (const b of buildings) obstacles.push({ x: b.x, z: b.z, w: b.w, d: b.d, h: b.h, heading: b.heading, kind: 'building' })
  for (const q of [[280, 185, 6, 6], [328, 214, 5, 5], [474, 196, 6, 6], [515, 121, 5, 5], [200, 108, 5, 5], [-240, 302, 6, 6], [-70, -108, 5, 5], [174, -135, 5, 5], [-390, 120, 4, 4], [-315, 315, 5, 5], [74, 310, 4, 4], [372, -148, 5, 5], [560, 250, 4, 4], [-570, 70, 4, 4]]) obstacles.push({ x: q[0], z: q[1], w: q[2], d: q[3], h: 2.5, heading: 0, kind: 'rock' })

  const spawns = [
    { x: -520, z: -230, heading: 0.82 },
    { x: 520, z: -260, heading: -2.25 },
    { x: -460, z: 350, heading: -0.78 },
    { x: 430, z: -260, heading: 2.40 }
  ]

  const vehicleSpawns = [
    { type: 'jeep', team: 0, x: -470, z: -210, heading: 0.78 },
    { type: 'tank', team: 0, x: -422, z: -186, heading: 0.78 },
    { type: 'jet', team: 0, x: -520, z: -275, heading: 0.78 },
    // Keep the boat in the open water lane beside the west dock and gangway.
    { type: 'boat', team: 0, x: 440, z: 210, heading: -1.40 },
    { type: 'jeep', team: 1, x: 500, z: -180, heading: -2.30 },
    { type: 'tank', team: 1, x: 540, z: -220, heading: -2.30 },
    { type: 'boat', team: 1, x: 560, z: 70, heading: 2.70 }
  ]

  const dist2 = (ax, az, bx, bz) => {
    const dx = ax - bx, dz = az - bz
    return dx * dx + dz * dz
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
  const pointSegment = (x, z, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az
    const l = dx * dx + dz * dz || 1
    const t = clamp(((x - ax) * dx + (z - az) * dz) / l, 0, 1)
    return Math.hypot(x - (ax + dx * t), z - (az + dz * t))
  }
  function roadDistance(x, z) {
    let best = 1e9, width = 0, graded = false
    for (const road of roads) for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i]
      const d = pointSegment(x, z, a[0], a[1], b[0], b[1])
      if (d < best) { best = d; width = road.width; graded = !!road.graded }
    }
    return { distance: best, width, graded }
  }

  // The original height field remains the source of the long range relief.
  // This function only shapes the playable coastal shelf and route margins.
  function height(x, z, original) {
    let h = Number.isFinite(original) ? original : 18
    // The authored arena is a broad coastal shelf.  The baseline massif has
    // deep fjord cuts through this area, so use a smooth playable-region mask
    // rather than leaving route endpoints on the original lake bed.
    const region = Math.sqrt((x / 760) ** 2 + ((z + 25) / 540) ** 2)
    const shelf = smooth((1.16 - region) / .34)
    const target = 19 + 4 * Math.sin(x * 0.006) * Math.cos(z * 0.004) + 2.2 * Math.sin((x + z) * 0.021)
    h = h * (1 - shelf) + target * shelf

    const lake = Math.sqrt(((x - 470) / 190) ** 2 + ((z - 160) / 150) ** 2)
    const inlet = Math.sqrt(((x - 505) / 210) ** 2 + ((z + 150) / 105) ** 2)
    const waterMask = Math.max(0, 1 - smooth((lake - 0.83) / 0.22), 0.62 * (1 - smooth((inlet - 0.78) / 0.25)))
    if (waterMask > 0) h = h * (1 - waterMask) - 9 * waterMask

    const road = roadDistance(x, z)
    // The depot causeway needs a flat core wide enough for the 16m height
    // samples, with graded shoulders; a narrow smooth mound traps vehicles
    // on the inlet bank before they can reach the visible road centreline.
    const gradeReach = road.width * (road.graded ? 1.5 : .72)
    if (road.distance < gradeReach) {
      const t = 1 - smooth(road.graded
        ? (road.distance - road.width * .65) / (gradeReach - road.width * .65)
        : road.distance / gradeReach)
      h = h * (1 - t) + (16.5 + 1.2 * Math.sin(x * 0.015 + z * 0.01)) * t
    }
    for (const b of buildings) {
      const q = Math.sqrt(((x - b.x) / (b.w * 0.62)) ** 2 + ((z - b.z) / (b.d * 0.62)) ** 2)
      if (q < 1) { const t = 1 - smooth(q); h = h * (1 - t) + 18 * t }
    }
    // Keep route margins and infantry deployment pads above the lake bed even
    // where the original massif has a deep fjord cut.  The water mask remains
    // authoritative for the actual lake and inlet.
    const playable = smooth((1.28 - region) / .28)
    if (waterMask < .25 && playable > 0) h = Math.max(h, 8 + playable * 3)
    return h
  }

  function forestMask(x, z) {
    const road = roadDistance(x, z)
    if (road.distance < road.width * 1.35) return 0
    for (const b of buildings) {
      if (dist2(x, z, b.x, b.z) < (Math.max(b.w, b.d) * 1.7) ** 2) return 0
    }
    const lake = Math.sqrt(((x - 470) / 190) ** 2 + ((z - 160) / 150) ** 2)
    if (lake < 1.1) return 0
    return 1
  }

  // Keep visual trunks and collision hints in lockstep.  The scene consumes
  // this layout instead of generating a second, subtly different forest.
  const nearTrees = []
  let treeSeed = 812731
  const treeRandom = () => ((treeSeed = (Math.imul(treeSeed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const treeClear = (x, z) => {
    const rd = roadDistance(x, z)
    if (rd.distance < rd.width * 2.1) return false
    for (const p of [...objectives, ...spawns]) if (dist2(x, z, p.x, p.z) < 34 ** 2) return false
    if (forestMask(x, z) === 0) return false
    for (const b of buildings) if (((x - b.x) / (b.w * .7)) ** 2 + ((z - b.z) / (b.d * .7)) ** 2 < 1) return false
    return true
  }
  for (let i = 0; i < 500 && nearTrees.length < 104; i++) {
    const x = -650 + treeRandom() * 1260, z = -430 + treeRandom() * 900
    if (!treeClear(x, z)) continue
    const scale = .78 + treeRandom() * .4, heading = treeRandom() * Math.PI * 2
    nearTrees.push({ x, z, scale, heading, kind: i % 4 })
  }
  // Small authored groves keep the near-field readable after distant
  // billboards are culled around the player.
  for (const q of [[-185, 280], [-105, 300], [90, 285], [175, 250], [-205, -55], [-175, -115], [150, -165], [380, -180], [390, -270], [-390, 300], [-420, 360], [390, 320], [600, -40], [-620, 40]]) {
    if (!treeClear(q[0], q[1])) continue
    nearTrees.push({ x: q[0], z: q[1], scale: .86 + (nearTrees.length % 3) * .08, heading: (nearTrees.length * 1.7) % (Math.PI * 2), kind: nearTrees.length % 4 })
  }
  for (const t of nearTrees) obstacles.push({ x: t.x, z: t.z, w: .76 * t.scale, d: .76 * t.scale, h: 7.2 * t.scale, heading: t.heading, kind: 'tree-trunk' })
  for (const q of [[-287, 103], [0, 83], [280, -57], [-470, -335]]) obstacles.push({ x: q[0], z: q[1], w: 13, d: 3, h: 2, heading: 0, kind: 'sandbags' })
  // Fence rails and posts preserve the central field gates shown by scene.js.
  for (const q of [[-410, 194, 56, .1, 5], [-350, 280, 48, .1, 5], [292, 146, 34, .15, 4], [-185, 150, 28, 1.55, 4]]) {
    const span = q[2] / (q[4] - 1), gap = q[4] > 3 ? Math.floor(q[4] / 2) : -1
    for (let i = 0; i < q[4]; i++) {
      const local = -q[2] / 2 + i * span
      obstacles.push({ x: q[0] + Math.cos(q[3]) * local, z: q[1] - Math.sin(q[3]) * local, w: .55, d: .65, h: 2.4, heading: q[3], kind: 'fence-post' })
    }
    for (let i = 0; i < q[4] - 1; i++) if (i !== gap) {
      const local = -q[2] / 2 + (i + .5) * span
      obstacles.push({ x: q[0] + Math.cos(q[3]) * local, z: q[1] - Math.sin(q[3]) * local, w: span + .2, d: .8, h: 2.2, heading: q[3], kind: 'fence' })
    }
  }
  for (const q of [[-69, 110, 'crate'], [-37, 112, 'crate'], [-181, 116, 'crate'], [82, -23, 'crate'], [116, -18, 'crate'], [286, 160, 'crate'], [-45, 110, 'barrel'], [120, -21, 'barrel'], [286, 155, 'barrel'], [422, 208, 'crate'], [428, 224, 'barrel'], [506, 72, 'crate'], [518, 84, 'barrel']]) {
    obstacles.push({ x: q[0], z: q[1], w: q[2] === 'crate' ? 1.7 : 1.35, d: q[2] === 'crate' ? 1.5 : 1.35, h: 1.4, heading: 0, kind: q[2] })
  }
  for (const q of [[-88, 95], [2, 88], [165, 30], [292, 137], [350, 188]]) obstacles.push({ x: q[0], z: q[1], w: .7, d: .7, h: 4.6, heading: 0, kind: 'lamp' })
  for (const q of [[-215, 170], [-148, 185], [190, 102], [254, 128]]) obstacles.push({ x: q[0], z: q[1], w: .9, d: .9, h: 7, heading: 0, kind: 'pole' })
  obstacles.push({ x: 424, z: 215, w: 7.2, d: 34, h: 1, heading: 0, kind: 'dock' })
  obstacles.push({ x: 510, z: 78, w: 7.2, d: 34, h: 1, heading: Math.PI / 2, kind: 'dock' })
  obstacles.push({ x: 388, z: 215, w: 4.4, d: 72, h: 1, heading: Math.PI / 2, kind: 'gangway' })

  root.AFMap = {
    name: 'Meridian Coast', objectives, spawns, vehicleSpawns, buildings, obstacles, roads, nearTrees,
    lake: { x: 470, z: 160, rx: 190, rz: 150 },
    height, forestMask, roadDistance,
    // Explicitly exported for the worker's biome pass and simple smoke tests.
    clearForest: forestMask
  }
})(typeof self !== 'undefined' ? self : globalThis)
