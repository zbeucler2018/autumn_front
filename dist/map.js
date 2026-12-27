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
    { name: 'coast road', width: 20, points: [[-610, 130], [-430, 115], [-280, 80], [-120, 70], [0, 60], [150, 10], [280, -80], [505, -135]] },
    { name: 'north lane', width: 16, points: [[-250, 450], [-230, 280], [-150, 180], [0, 60], [115, 20], [180, -40]] },
    { name: 'orchard lane', width: 14, points: [[-280, 80], [-355, 165], [-460, 215], [-560, 230]] },
    { name: 'quay lane', width: 14, points: [[150, 10], [250, 70], [365, 132], [440, 184]] },
    { name: 'airstrip road', width: 18, points: [[-505, -260], [-420, -185], [-350, -110], [-280, 80]] }
  ]

  // Buildings are deliberately kept clear of road center lines.  The scene
  // uses the same list for the detailed authored silhouettes.
  const buildings = [
    { id: 'manor', x: -52, z: 122, w: 54, d: 38, h: 15, heading: 0.10, kind: 'manor' },
    { id: 'inn', x: 28, z: 70, w: 42, d: 30, h: 12, heading: -0.08, kind: 'inn' },
    { id: 'workshop', x: 102, z: -30, w: 48, d: 32, h: 10, heading: 0.12, kind: 'workshop' },
    { id: 'chapel', x: -112, z: 24, w: 26, d: 42, h: 13, heading: 0.05, kind: 'chapel' },
    { id: 'bakery', x: -168, z: 104, w: 30, d: 24, h: 9, heading: -0.18, kind: 'house' },
    { id: 'farmhouse', x: -338, z: 176, w: 42, d: 28, h: 10, heading: 0.26, kind: 'house' },
    { id: 'barn', x: -400, z: 238, w: 48, d: 32, h: 12, heading: 0.18, kind: 'barn' },
    { id: 'quayhouse', x: 300, z: 170, w: 34, d: 26, h: 10, heading: -0.35, kind: 'house' },
    { id: 'boathouse', x: 450, z: 240, w: 32, d: 26, h: 8, heading: 0.15, kind: 'boathouse' },
    { id: 'guardhouse', x: -470, z: -320, w: 24, d: 20, h: 8, heading: -0.75, kind: 'guard' }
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
  for (const q of [[280, 185, 6, 6], [328, 214, 5, 5], [474, 196, 6, 6], [515, 121, 5, 5], [200, 108, 5, 5], [-240, 302, 6, 6], [-70, -108, 5, 5], [174, -135, 5, 5]]) obstacles.push({ x: q[0], z: q[1], w: q[2], d: q[3], h: 2.5, heading: 0, kind: 'rock' })

  const spawns = [
    { x: -520, z: -230, heading: 0.82 },
    { x: 520, z: 160, heading: -2.25 },
    { x: -460, z: 350, heading: -0.78 },
    { x: 430, z: -260, heading: 2.40 }
  ]

  const vehicleSpawns = [
    { type: 'jeep', team: 0, x: -470, z: -210, heading: 0.78 },
    { type: 'tank', team: 0, x: -422, z: -186, heading: 0.78 },
    { type: 'jet', team: 0, x: -520, z: -275, heading: 0.78 },
    { type: 'boat', team: 0, x: 416, z: 210, heading: -1.40 },
    { type: 'jeep', team: 1, x: 470, z: 118, heading: -2.30 },
    { type: 'tank', team: 1, x: 510, z: 158, heading: -2.30 },
    { type: 'boat', team: 1, x: 470, z: -10, heading: 2.70 }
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
    let best = 1e9, width = 0
    for (const road of roads) for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i]
      const d = pointSegment(x, z, a[0], a[1], b[0], b[1])
      if (d < best) { best = d; width = road.width }
    }
    return { distance: best, width }
  }

  // The original height field remains the source of the long range relief.
  // This function only shapes the playable coastal shelf and route margins.
  function height(x, z, original) {
    let h = Number.isFinite(original) ? original : 18
    const shelf = Math.exp(-((x / 720) ** 2 + ((z + 25) / 540) ** 2))
    const target = 19 + 4 * Math.sin(x * 0.006) * Math.cos(z * 0.004) + 2.2 * Math.sin((x + z) * 0.021)
    h = h * (1 - shelf * 0.78) + target * shelf * 0.78

    const lake = Math.sqrt(((x - 470) / 190) ** 2 + ((z - 160) / 150) ** 2)
    const inlet = Math.sqrt(((x - 505) / 210) ** 2 + ((z + 150) / 105) ** 2)
    const waterMask = Math.max(0, 1 - smooth((lake - 0.83) / 0.22), 0.62 * (1 - smooth((inlet - 0.78) / 0.25)))
    if (waterMask > 0) h = h * (1 - waterMask) - 9 * waterMask

    const road = roadDistance(x, z)
    if (road.distance < road.width * 0.72) {
      const t = 1 - smooth(road.distance / (road.width * 0.72))
      h = h * (1 - t * 0.92) + (16.5 + 1.2 * Math.sin(x * 0.015 + z * 0.01)) * t * 0.92
    }
    for (const b of buildings) {
      const q = Math.sqrt(((x - b.x) / (b.w * 0.62)) ** 2 + ((z - b.z) / (b.d * 0.62)) ** 2)
      if (q < 1) { const t = 1 - smooth(q); h = h * (1 - t * 0.88) + 18 * t * 0.88 }
    }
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

  root.AFMap = {
    name: 'Meridian Coast', objectives, spawns, vehicleSpawns, buildings, obstacles, roads,
    lake: { x: 470, z: 160, rx: 190, rz: 150 },
    height, forestMask, roadDistance,
    // Explicitly exported for the worker's biome pass and simple smoke tests.
    clearForest: forestMask
  }
})(typeof self !== 'undefined' ? self : globalThis)
