'use strict';

// Authored Meridian Coast set dressing.  Every mesh uses interleaved
// position/normal/rgb floats, matching the Amber Skies WebGL vertex layout.
(function (root) {
  const M = Math, sin = M.sin, cos = M.cos, TAU = M.PI * 2
  const C = {
    wall: [.48, .30, .30], wallLight: [.63, .39, .34], plaster: [.68, .50, .46],
    trim: [.88, .59, .43], roof: [.18, .14, .22], roofLit: [.30, .20, .25],
    wood: [.31, .20, .23], woodLight: [.56, .34, .27], stone: [.34, .32, .40],
    stoneLight: [.53, .48, .49], window: [.23, .48, .57], windowGlow: [.92, .55, .37],
    road: [.20, .18, .26], roadEdge: [.43, .31, .33], sand: [.72, .52, .39],
    grass: [.24, .36, .28], meadow: [.31, .43, .27], reed: [.37, .46, .29], iron: [.14, .15, .22],
    leafRed: [.67, .17, .20], leafOrange: [.90, .35, .13], leafGold: [.95, .62, .19],
    leafPlum: [.36, .16, .26], leafGreen: [.18, .34, .27]
  }
  const id = (a) => a instanceof Float32Array ? a : new Float32Array(a)
  const clamp = (v, a, b) => M.max(a, M.min(b, v))
  const basis = (h, scale = 1) => {
    const x = cos(h) * scale, z = sin(h) * scale
    return [[x, 0, -z], [0, scale, 0], [z, 0, x]]
  }
  const ident = () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
  const pos = (x, y, z) => [x, y, z]
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const unit = (v) => { const l = M.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
  function tri(a, p, q, r, col) {
    const n = unit(cross(sub(q, p), sub(r, p)))
    for (const v of [p, q, r]) a.push(v[0], v[1], v[2], n[0], n[1], n[2], col[0], col[1], col[2])
  }
  function quad(a, p, q, r, s, col) { tri(a, p, q, r, col); tri(a, p, r, s, col) }
  function box(a, x, y, z, w, h, d, col) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h
    // The position order is intentionally reversed from the usual cuboid
    // helper: this keeps every outward face normal aligned with the shader's
    // sun lighting (front/back, sides, roof, and floor).
    quad(a, pos(x0, y, z0), pos(x0, y1, z0), pos(x1, y1, z0), pos(x1, y, z0), col)
    quad(a, pos(x1, y, z1), pos(x1, y1, z1), pos(x0, y1, z1), pos(x0, y, z1), col)
    quad(a, pos(x0, y, z1), pos(x0, y1, z1), pos(x0, y1, z0), pos(x0, y, z0), col)
    quad(a, pos(x1, y, z0), pos(x1, y1, z0), pos(x1, y1, z1), pos(x1, y, z1), col)
    quad(a, pos(x0, y1, z0), pos(x0, y1, z1), pos(x1, y1, z1), pos(x1, y1, z0), col)
    quad(a, pos(x0, y, z1), pos(x0, y, z0), pos(x1, y, z0), pos(x1, y, z1), col)
  }
  function cylinder(a, x, y, z, r, h, col, sides = 8) {
    for (let i = 0; i < sides; i++) {
      const p = i / sides * TAU, q = (i + 1) / sides * TAU
      const a0 = pos(x + cos(p) * r, y, z + sin(p) * r), a1 = pos(x + cos(q) * r, y, z + sin(q) * r)
      const b0 = pos(a0[0], y + h, a0[2]), b1 = pos(a1[0], y + h, a1[2])
      quad(a, a0, a1, b1, b0, col)
      tri(a, pos(x, y, z), a0, a1, col)
      tri(a, pos(x, y + h, z), b1, b0, col)
    }
  }
  function cone(a, x, y, z, r0, r1, h, col, sides = 8) {
    for (let i = 0; i < sides; i++) {
      const p = i / sides * TAU, q = (i + 1) / sides * TAU
      const a0 = pos(x + cos(p) * r0, y, z + sin(p) * r0), a1 = pos(x + cos(q) * r0, y, z + sin(q) * r0)
      const b0 = pos(x + cos(p) * r1, y + h, z + sin(p) * r1), b1 = pos(x + cos(q) * r1, y + h, z + sin(q) * r1)
      quad(a, a0, a1, b1, b0, col); tri(a, pos(x, y, z), a1, a0, col)
    }
  }
  function roof(a, w, d, y, rise, col, trim) {
    const x = w / 2, z = d / 2
    const ridge0 = pos(0, y + rise, -z), ridge1 = pos(0, y + rise, z)
    quad(a, pos(-x, y, -z), pos(0, y + rise, -z), ridge1, pos(-x, y, z), col)
    quad(a, pos(0, y + rise, -z), pos(x, y, -z), pos(x, y, z), ridge1, col)
    quad(a, pos(-x, y, z), ridge1, ridge0, pos(-x, y, -z), trim)
    quad(a, ridge1, pos(x, y, z), pos(x, y, -z), ridge0, trim)
    box(a, 0, y + rise - .42, 0, .78, .52, d + .8, trim)
    // Shingle courses follow each roof plane instead of floating as horizontal
    // strips.  Alternating violet and warm tiles survive the pixel step shader.
    for (let i = 0; i < 6; i++) {
      const xa = -x + (i / 6) * x, xb = -x + ((i + 1) / 6) * x
      const ya = y + rise * (1 - Math.abs(xa) / x) + .06, yb = y + rise * (1 - Math.abs(xb) / x) + .06
      const cc = i % 2 ? trim : col
      quad(a, pos(xa, ya, -z + .16), pos(xa, ya, z - .16), pos(xb, yb, z - .16), pos(xb, yb, -z + .16), cc)
      const ra = -xa, rb = -xb, rya = y + rise * (1 - Math.abs(ra) / x) + .06, ryb = y + rise * (1 - Math.abs(rb) / x) + .06
      quad(a, pos(ra, rya, z - .16), pos(ra, rya, -z + .16), pos(rb, ryb, -z + .16), pos(rb, ryb, z - .16), cc)
    }
  }
  function sphere(a, x, y, z, r, col, bands = 5, sides = 8) {
    for (let j = 0; j < bands; j++) {
      const p0 = -M.PI / 2 + j / bands * M.PI, p1 = -M.PI / 2 + (j + 1) / bands * M.PI
      for (let i = 0; i < sides; i++) {
        const q0 = i / sides * TAU, q1 = (i + 1) / sides * TAU
        const v = (p, q) => pos(x + cos(p) * cos(q) * r, y + sin(p) * r, z + cos(p) * sin(q) * r)
        quad(a, v(p0, q0), v(p0, q1), v(p1, q1), v(p1, q0), col)
      }
    }
  }
  function ellipsoid(a, x, y, z, rx, ry, rz, col, bands = 4, sides = 7) {
    for (let j = 0; j < bands; j++) {
      const p0 = -M.PI / 2 + j / bands * M.PI, p1 = -M.PI / 2 + (j + 1) / bands * M.PI
      for (let i = 0; i < sides; i++) {
        const q0 = i / sides * TAU, q1 = (i + 1) / sides * TAU
        const v = (p, q) => pos(x + cos(p) * cos(q) * rx, y + sin(p) * ry, z + cos(p) * sin(q) * rz)
        quad(a, v(p0, q0), v(p0, q1), v(p1, q1), v(p1, q0), col)
      }
    }
  }
  function mesh(a) { return id(a) }
  function object(meshData, x, y, z, heading = 0, radius = 8, kind = 'prop', scale = 1) {
    return { mesh: meshData, o: [x, y, z], m: basis(heading, scale), radius, kind }
  }
  function groundAt(ground, x, z) {
    try { const v = ground && ground(x, z); if (Number.isFinite(v)) return v } catch (e) {}
    return root.AFMap && root.AFMap.height ? root.AFMap.height(x, z, 18) : 18
  }

  function buildingMesh(b) {
    const a = [], w = b.w, d = b.d, h = b.h
    const plaster = b.kind === 'chapel' ? C.plaster : (b.kind === 'barn' ? C.wood : C.wall)
    box(a, 0, 0, 0, w, h, d, plaster)
    box(a, -w / 2 - .18, .3, -d / 2 - .1, .36, h - .4, .25, C.trim)
    box(a, w / 2 + .18, .3, -d / 2 - .1, .36, h - .4, .25, C.trim)
    const rise = b.kind === 'chapel' ? 4.7 : M.max(2.6, M.min(4.6, h * .62))
    roof(a, w + .8, d + .8, h, rise, C.roof, C.roofLit)
    // Front windows, mullions, and a recessed doorway give each silhouette a
    // readable human scale at the tactical camera height.
    const winW = b.kind === 'barn' ? 2.1 : M.min(2.7, w * .22), winH = b.kind === 'chapel' ? 3.8 : M.min(2.8, h * .42)
    const rows = b.kind === 'barn' ? 2 : (w > 35 ? 3 : 2)
    for (let i = 0; i < rows; i++) {
      const xx = (i - (rows - 1) / 2) * (w / (rows + .2))
      box(a, xx, h * .46, -d / 2 - .16, winW, winH, .22, C.window)
      box(a, xx, h * .46 + winH / 2 - .13, -d / 2 - .31, winW + .28, .18, .12, C.trim)
      box(a, xx, h * .46 - .05, -d / 2 - .31, .14, winH + .22, .12, C.trim)
      box(a, xx - winW * .63, h * .46, -d / 2 - .35, .16, winH + .3, .1, C.woodLight)
      box(a, xx + winW * .63, h * .46, -d / 2 - .35, .16, winH + .3, .1, C.woodLight)
      box(a, xx, h * .46, d / 2 + .16, winW, winH, .22, C.window)
      box(a, xx, h * .46 + winH / 2 - .13, d / 2 + .31, winW + .28, .18, .12, C.trim)
      box(a, xx, h * .46 - .05, d / 2 + .31, .14, winH + .22, .12, C.trim)
      box(a, xx - winW * .63, h * .46, d / 2 + .35, .16, winH + .3, .1, C.woodLight)
      box(a, xx + winW * .63, h * .46, d / 2 + .35, .16, winH + .3, .1, C.woodLight)
    }
    const sideRows = b.kind === 'barn' ? 1 : 2
    for (let i = 0; i < sideRows; i++) {
      const zz = (i - (sideRows - 1) / 2) * (d / (sideRows + .2))
      box(a, -w / 2 - .16, h * .48, zz, .22, winH, winW, C.window)
      box(a, w / 2 + .16, h * .48, zz, .22, winH, winW, C.window)
      box(a, -w / 2 - .31, h * .48 + winH / 2 - .13, zz, .12, .18, winW + .28, C.trim)
      box(a, w / 2 + .31, h * .48 + winH / 2 - .13, zz, .12, .18, winW + .28, C.trim)
    }
    box(a, 0, .05, -d / 2 - .21, b.kind === 'chapel' ? 3.2 : 2.8, h * .44, .42, C.wood)
    box(a, 0, .18, -d / 2 - .46, b.kind === 'chapel' ? 3.6 : 3.2, .16, 1.2, C.trim)
    box(a, 0, .02, -d / 2 - .9, b.kind === 'chapel' ? 3.8 : 3.4, .14, 1.8, C.stoneLight)
    for (const xx of [-w / 2 + .35, w / 2 - .35]) for (const zz of [-d / 2 - .05, d / 2 + .05]) {
      box(a, xx, .06, zz, .48, .9, .48, C.stoneLight)
    }
    box(a, 0, h - .15, -d / 2 - .35, w + .9, .22, .32, C.trim)
    box(a, 0, h - .15, d / 2 + .35, w + .9, .22, .32, C.trim)
    if (b.kind !== 'barn') {
      box(a, -w * .28, .02, d / 2 + .2, .22, h * .7, .22, C.trim)
      box(a, w * .28, .02, d / 2 + .2, .22, h * .7, .22, C.trim)
      box(a, 0, h * .38, d / 2 + .2, w * .62, .16, .2, C.trim)
    }
    // Roof shingles are authored as alternating narrow bands, which catch the
    // renderer's violet shadow tint and keep the roof from reading as a cube.
    if (b.kind !== 'boathouse' && b.kind !== 'guard') {
      box(a, w * .27, h + 1.0, d * .12, 1.45, 2.6, 1.45, C.stone)
      box(a, w * .27, h + 3.5, d * .12, 1.8, .26, 1.8, C.stoneLight)
    }
    if (b.kind === 'chapel') {
      cylinder(a, 0, h + rise + 1.0, -d / 2 - .15, .42, 3.5, C.trim, 6)
      box(a, 0, h + rise + 4.2, -d / 2 - .15, .14, 2.1, .14, C.trim)
      box(a, 0, h + rise + 5.1, -d / 2 - .15, 1.2, .14, .14, C.trim)
    }
    if (b.kind === 'boathouse') {
      box(a, 0, 1.2, -d / 2 - 1.1, w * .72, .18, 2.2, C.woodLight)
      box(a, -w * .3, 1.25, -d / 2 - 1.8, .18, 1.7, .18, C.iron)
      box(a, w * .3, 1.25, -d / 2 - 1.8, .18, 1.7, .18, C.iron)
    }
    return mesh(a)
  }

  function treeMesh(kind) {
    const a = [], leaf = kind === 0 ? C.leafOrange : (kind === 1 ? C.leafRed : (kind === 2 ? C.leafGold : C.leafPlum))
    const shadow = kind === 1 ? C.leafPlum : (kind === 2 ? C.leafOrange : C.leafRed)
    cylinder(a, 0, 0, 0, .34, 7.2, C.wood, 7)
    cone(a, 0, 5.5, 0, .28, .12, 3.6, C.woodLight, 6)
    cone(a, -.6, 4.2, .1, .18, .06, 2.4, C.wood, 6)
    const clumps = [
      [-1.1, 8.2, .2, 1.55, 1.2, 1.3], [.4, 8.1, -.4, 1.65, 1.25, 1.4], [1.35, 8.7, .3, 1.2, 1.05, 1.15],
      [-2.1, 10.1, .2, 1.3, 1.05, 1.35], [-.55, 10.5, -.2, 1.45, 1.12, 1.3], [1.2, 10.4, -.2, 1.35, 1.1, 1.25], [2.35, 10.1, .2, 1.05, .9, 1.1],
      [-2.7, 12.1, .1, 1.2, .95, 1.2], [-1.4, 12.8, -.3, 1.4, 1.15, 1.3], [.0, 12.5, .15, 1.5, 1.2, 1.35], [1.55, 12.8, -.1, 1.35, 1.08, 1.2], [2.7, 12.0, .1, 1.0, .85, 1.0],
      [-2.0, 14.4, .1, 1.15, .95, 1.05], [-.65, 14.7, -.25, 1.4, 1.1, 1.2], [.75, 14.8, .2, 1.3, 1.1, 1.15], [2.0, 14.2, 0, 1.1, .9, 1.0],
      [-1.2, 16.3, .1, 1.15, .95, 1.05], [.15, 16.5, -.2, 1.3, 1.0, 1.1], [1.4, 16.0, .1, 1.05, .85, 1.0],
      [-.75, 18.0, .0, .95, .78, .88], [.45, 18.3, .1, 1.0, .8, .9]
    ]
    for (let i = 0; i < clumps.length; i++) {
      const q = clumps[i], cc = i % 4 === 0 ? shadow : (i % 5 === 0 ? C.leafGold : leaf)
      ellipsoid(a, q[0], q[1], q[2], q[3], q[4], q[5], cc, 3, 6)
    }
    return mesh(a)
  }

  function roadMesh(width, len, ground, cx = 0, cz = 0, heading = 0, baseY = 0) {
    const a = [], samples = 8
    const height = (u) => {
      const x = cx + sin(heading) * u, z = cz + cos(heading) * u
      return groundAt(ground, x, z) + .18 - baseY
    }
    const ribbon = (left, right, u0, u1, col, lift = 0) => {
      const y0 = height(u0) + lift, y1 = height(u1) + lift
      quad(a, pos(left, y0, u0), pos(left, y1, u1), pos(right, y1, u1), pos(right, y0, u0), col)
    }
    for (let i = 0; i < samples; i++) {
      const u0 = -len / 2 + len * i / samples, u1 = -len / 2 + len * (i + 1) / samples
      ribbon(-width / 2, width / 2, u0, u1, C.road)
      ribbon(-width / 2, -width * .43, u0, u1, C.roadEdge, .025)
      ribbon(width * .43, width / 2, u0, u1, C.roadEdge, .025)
    }
    for (let u = -len / 2 + 5; u < len / 2; u += 11) ribbon(-.17, .17, u, M.min(u + 4.8, len / 2), C.sand, .07)
    return mesh(a)
  }
  function groundCoverChunk(cx, cz, ground, seed) {
    const a = [], random = () => ((seed = (M.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
    for (let i = 0; i < 40; i++) {
      const x = (random() - .5) * 34, z = (random() - .5) * 34, wx = cx + x, wz = cz + z
      // Vertices are local to the chunk origin, which already supplies terrain Y.
      const y = groundAt(ground, wx, wz) - groundAt(ground, cx, cz) + .04, h = .7 + random() * .9, w = .12 + random() * .18
      const col = i % 9 === 0 ? C.leafGold : (i % 5 === 0 ? C.meadow : (i % 3 === 0 ? C.reed : C.grass))
      tri(a, pos(x - w, y, z), pos(x + w * .5, y + h, z + .03), pos(x + w, y, z + .08), col)
      tri(a, pos(x, y, z - w), pos(x + .04, y + h * .8, z + w), pos(x + .08, y, z + w), col)
      if (i % 4 === 0) {
        const r = .18 + random() * .3
        quad(a, pos(x - r, y + .015, z - r * .5), pos(x - r * .2, y + .02, z + r), pos(x + r, y + .02, z + r * .35), pos(x + r * .3, y + .015, z - r), i % 8 === 0 ? C.leafOrange : (i % 3 === 0 ? C.leafGold : C.leafRed))
      }
    }
    return mesh(a)
  }
  function fenceMesh(length, posts = 4) {
    const a = []
    const gap = posts > 3 ? Math.floor(posts / 2) : -1, span = length / (posts - 1)
    for (let i = 0; i < posts; i++) box(a, -length / 2 + i * span, 0, 0, .34, 2.1 + (i % 2) * .3, .34, C.wood)
    for (let i = 0; i < posts - 1; i++) if (i !== gap) {
      const x = -length / 2 + (i + .5) * span
      box(a, x, 1.25, 0, span + .18, .22, .22, C.woodLight)
      box(a, x, .58, 0, span + .18, .18, .2, C.woodLight)
    }
    return mesh(a)
  }
  function rockMesh(size = 1) {
    const a = []
    ellipsoid(a, 0, size * .52, 0, size * 1.0, size * .58, size * .76, C.stone, 3, 7)
    ellipsoid(a, -.28 * size, size * .72, .12 * size, size * .45, size * .3, size * .32, C.stoneLight, 2, 6)
    return mesh(a)
  }
  function crateMesh() {
    const a = []
    box(a, 0, 0, 0, 1.4, 1.2, 1.2, C.wood)
    box(a, 0, .18, -.63, 1.5, .13, .12, C.trim); box(a, -.63, .18, 0, .12, .13, 1.3, C.trim)
    box(a, 0, .82, -.63, 1.5, .13, .12, C.trim); box(a, .63, .18, 0, .12, .13, 1.3, C.trim)
    return mesh(a)
  }
  function barrelMesh() {
    const a = []
    cylinder(a, 0, 0, 0, .58, 1.2, C.wood, 8)
    for (const y of [.18, .6, 1.02]) cylinder(a, 0, y, 0, .61, .08, C.iron, 8)
    return mesh(a)
  }
  function lampMesh() {
    const a = []
    cylinder(a, 0, 0, 0, .12, 4.2, C.iron, 7)
    box(a, 0, 4.1, 0, 1.1, .12, .12, C.iron)
    box(a, 0, 4.14, 0, .52, .6, .52, C.windowGlow)
    roof(a, .66, .66, 4.74, .2, C.roof, C.iron)
    return mesh(a)
  }
  function poleMesh() {
    const a = []
    cylinder(a, 0, 0, 0, .16, 6.8, C.wood, 7)
    box(a, 0, 6.45, 0, 2.3, .16, .16, C.woodLight)
    for (const x of [-.85, .85]) {
      cylinder(a, x, 6.5, 0, .11, .32, C.iron, 6)
      box(a, x, 6.83, 0, .18, .12, .18, C.iron)
    }
    return mesh(a)
  }
  function dockMesh() {
    const a = []
    box(a, 0, 0, 0, 7.2, .38, 34, C.woodLight)
    for (let z = -15; z <= 15; z += 3.2) box(a, 0, .2, z, 7.5, .11, .16, C.wood)
    for (const x of [-2.8, 2.8]) for (const z of [-13, 13]) cylinder(a, x, -4.5, z, .35, 4.7, C.wood, 7)
    for (const z of [-13, 13]) { box(a, -3.8, 1.0, z, .24, 1.8, .24, C.iron); box(a, 3.8, 1.0, z, .24, 1.8, .24, C.iron) }
    return mesh(a)
  }
  function gangwayMesh(len = 72) {
    const a = []
    box(a, 0, 0, 0, 4.4, .28, len, C.woodLight)
    for (let z = -len / 2 + 2; z < len / 2; z += 2.6) box(a, 0, .18, z, 4.7, .1, .18, C.wood)
    for (const z of [-len / 2 + 4, len / 2 - 4]) for (const x of [-1.8, 1.8]) cylinder(a, x, -3.2, z, .23, 3.5, C.wood, 6)
    return mesh(a)
  }
  function sandbagWall(length, bags = 7) {
    const a = []
    for (let i = 0; i < bags; i++) {
      const x = -length / 2 + (i + .5) * length / bags
      sphere(a, x, .65, 0, .72, C.sand, 4, 7); sphere(a, x, 1.72, .04, .67, C.sand, 4, 7)
    }
    return mesh(a)
  }
  function grassMesh() {
    const a = []
    for (let i = 0; i < 12; i++) {
      const x = (i % 4 - 1.5) * .45, z = (M.floor(i / 4) - 1) * .42, h = .9 + (i % 3) * .22
      tri(a, pos(x, 0, z), pos(x - .16, h, z), pos(x + .06, h * .72, z), C.grass)
      tri(a, pos(x, 0, z), pos(x + .2, h * .82, z + .04), pos(x - .03, h, z), C.reed)
    }
    return mesh(a)
  }
  function soldierMesh() {
    const a = []
    box(a, 0, .9, 0, 1.25, 2.4, .72, C.wood)
    sphere(a, 0, 3.85, 0, .52, C.plaster, 4, 8)
    box(a, 0, 4.25, 0, 1.08, .22, .92, C.leafPlum)
    box(a, -.76, 1.05, .04, .32, 1.9, .34, C.woodLight); box(a, .76, 1.05, .04, .32, 1.9, .34, C.woodLight)
    box(a, -.32, -.95, .02, .36, 1.9, .46, C.iron); box(a, .32, -.95, .02, .36, 1.9, .46, C.iron)
    return mesh(a)
  }
  function rifleMesh() { const a = []; box(a, 0, 0, 0, .18, .18, 2.5, C.iron); box(a, 0, .18, -.42, .3, .24, .76, C.wood); box(a, 0, .1, .86, .1, .38, .2, C.iron); return mesh(a) }

  function build(ground, renderer) {
    const staticObjects = [], map = root.AFMap || { buildings: [], roads: [], obstacles: [] }
    const add = (m, x, z, y = groundAt(ground, x, z), h = 0, r = 8, kind = 'prop', scale = 1) => { const item = object(m, x, y, z, h, r, kind, scale); staticObjects.push(item); return item }
    const buildingMeshes = new Map()
    for (const b of map.buildings) {
      const m = b.enterable ? root.AFBuildings.mesh(b) : (buildingMeshes.get(b.kind) || buildingMesh(b)); if(!b.enterable) buildingMeshes.set(b.kind, m)
      const buildingObject = add(m, b.x, b.z, b.baseY ?? M.max(0, groundAt(ground, b.x, b.z) + .1), b.heading, M.max(b.w, b.d) * .75, 'building')
      if (b.enterable) buildingObject.buildingId = b.id
    }
    for (const road of map.roads) for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i], dx = b[0] - a[0], dz = b[1] - a[1]
      const len = M.hypot(dx, dz), heading = M.atan2(dx, dz), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2
      const baseY = groundAt(ground, x, z)
      add(roadMesh(road.width, len, ground, x, z, heading, baseY), x, z, baseY, heading, len * .55, 'road')
    }
    // Airstrip and its faded center dashes.
    const runwayY = groundAt(ground, -520, -275)
    add(roadMesh(26, 220, ground, -520, -275, .78, runwayY), -520, -275, runwayY, .78, 120, 'airstrip')
    for (const b of map.buildings) if (b.kind === 'guard') add(sandbagWall(18), b.x, b.z - 15, groundAt(ground, b.x, b.z - 15) + .2, b.heading, 14, 'sandbags')

    // A deterministic ring of orchards and shoreline woodland.  Trees are
    // physical authored meshes near the action; the original billboard grove
    // still fills the far range.
    const treeKinds = [treeMesh(0), treeMesh(1), treeMesh(2), treeMesh(3)]
    const treeLayout = map.nearTrees || []
    for (const t of treeLayout) {
      const y = groundAt(ground, t.x, t.z)
      add(treeKinds[t.kind % treeKinds.length], t.x, t.z, y, t.heading, 8 * t.scale, 'tree', t.scale)
    }
    // Orchard rails and a few explicit field gates make the settlement read as
    // occupied without placing collision blockers over the route.
    add(fenceMesh(56, 5), -410, 194, groundAt(ground, -410, 194), .1, 31, 'fence')
    add(fenceMesh(48, 5), -350, 280, groundAt(ground, -350, 280), .1, 27, 'fence')
    add(fenceMesh(34, 4), 292, 146, groundAt(ground, 292, 146), .15, 20, 'fence')
    add(fenceMesh(28, 4), -185, 150, groundAt(ground, -185, 150), 1.55, 17, 'fence')

    // Working settlement details sit just off the road shoulders.  These are
    // small, readable silhouettes for infantry scale, with collision entries
    // mirrored in AFMap below.
    const crate = crateMesh(), barrel = barrelMesh(), lamp = lampMesh(), pole = poleMesh()
    for (const q of [[-69, 110, .08], [-37, 112, -.12], [-181, 116, .2], [82, -23, .1], [116, -18, -.16], [286, 160, .08]]) {
      add(crate, q[0], q[1], groundAt(ground, q[0], q[1]) + .05, q[2], 2.2, 'crate')
    }
    for (const q of [[-45, 110], [120, -21], [286, 155]]) {
      add(barrel, q[0], q[1], groundAt(ground, q[0], q[1]) + .05, 0, 1.7, 'barrel')
    }
    for (const q of [[-88, 95], [2, 88], [165, 30], [292, 137], [350, 188]]) {
      add(lamp, q[0], q[1], groundAt(ground, q[0], q[1]), 0, 4.8, 'lamp')
    }
    for (const q of [[-215, 170, .06], [-148, 185, -.04], [190, 102, .12], [254, 128, -.1]]) {
      add(pole, q[0], q[1], groundAt(ground, q[0], q[1]), q[2], 7.5, 'pole')
    }

    const dock = dockMesh()
    add(dock, 424, 215, 1.15, 0, 24, 'dock')
    add(dock, 510, 78, 1.0, M.PI / 2, 24, 'dock')
    add(gangwayMesh(72), 388, 215, 1.05, M.PI / 2, 38, 'dock')
    add(crate, 422, 208, 1.55, .12, 2.2, 'crate')
    add(barrel, 428, 224, 1.55, 0, 1.7, 'barrel')
    add(crate, 506, 72, 1.42, -.08, 2.2, 'crate')
    add(barrel, 518, 84, 1.42, 0, 1.7, 'barrel')
    // Reeds, boulders, and shore lamps mark the waterline without changing the
    // water shader's continuous lake surface.
    const rock = rockMesh(1)
    for (const q of [[280, 185, 1.5], [328, 214, 1.0], [474, 196, 1.4], [515, 121, 1.2], [200, 108, 1.0], [-240, 302, 1.4], [-70, -108, 1.0], [174, -135, 1.3], [-390, 120, .8], [-315, 315, 1.1], [74, 310, .7], [372, -148, 1.2], [560, 250, .9], [-570, 70, .8]]) add(rock, q[0], q[1], groundAt(ground, q[0], q[1]) + .05, 0, q[2] * 1.4, 'rock', q[2])
    const reed = grassMesh()
    let reedSeed = 42591
    const reedRandom = () => ((reedSeed = (Math.imul(reedSeed, 1664525) + 1013904223) >>> 0) / 4294967296)
    for (const q of [[250, 190], [295, 218], [350, 226], [465, 175], [500, 115], [190, 100], [420, 155], [520, 40], [-50, 330], [-430, 320]]) add(reed, q[0], q[1], M.max(0, groundAt(ground, q[0], q[1])), reedRandom() * TAU, 4, 'grass', 1.2)
    for (const q of [[-287, 80], [0, 60], [280, -80]]) add(sandbagWall(13), q[0], q[1] + 23, groundAt(ground, q[0], q[1] + 23) + .25, .0, 11, 'sandbags')
    // Baked ground-cover chunks keep the near field lively after billboard
    // trees are culled. Each chunk contains 40 irregular tufts and leaf
    // patches, for roughly 2,400 authored tufts with a modest draw count.
    const cover = [[-520, -230], [-420, -170], [-330, -90], [-260, 40], [-180, 110], [-80, 80], [20, 120], [120, 30], [220, -40], [300, -100], [-470, 80], [-360, 150], [-250, 250], [-120, 260], [40, 250], [160, 210], [300, 190], [420, 180], [-520, 280], [-370, 340], [-170, 360], [50, 350], [250, 340], [450, 320], [560, -80], [460, -220], [300, -280], [100, -260], [-100, -250], [-300, -300], [-500, -350], [-610, 120], [600, 180], [620, -300], [-600, -80], [520, 360], [-260, -160], [40, -160], [200, 100], [-50, 180], [-430, 240], [370, 80], [-90, 330], [180, 330], [-580, 350], [580, 20], [-380, -40], [360, -220], [80, -330], [-170, -340], [500, -340], [-40, 20], [230, 260], [-230, 330], [380, 300], [-520, 20], [520, -20], [-340, 340], [340, -340], [0, -340]]
    for (let i = 0; i < cover.length; i++) {
      const q = cover[i], y = groundAt(ground, q[0], q[1])
      add(groundCoverChunk(q[0], q[1], ground, 9200 + i * 137), q[0], q[1], y, 0, 26, 'groundcover')
    }

    const soldier = soldierMesh(), rifle = rifleMesh()
    return {
      staticObjects,
      meshes: { soldier, rifle, lmg: rifle, pistol: rifle },
      // Root may use this when it wants articulated infantry.  It is deliberately
      // self-contained and does not read gameplay state.
      soldierParts(entity, time) {
        const x = Number(entity && (entity.x ?? entity.o?.[0])) || 0, z = Number(entity && (entity.z ?? entity.o?.[2])) || 0
        const y = Number(entity && (entity.y ?? entity.o?.[1])) || groundAt(ground, x, z), h = Number(entity && (entity.heading ?? entity.h)) || 0
        const stride = sin((Number(time) || 0) * 8 + x * .02) * .16
        return [{ mesh: soldier, o: [x, y, z], m: basis(h), radius: 2.2 }, { mesh: rifle, o: [x + sin(h) * .48, y + 2.1, z + cos(h) * .48], m: basis(h), radius: 1.4 }, { mesh: grassMesh(), o: [x, y + stride, z], m: ident(), radius: 1.5 }]
      }
    }
  }

  root.AFScene = { build, helpers: { buildingMesh, treeMesh, roadMesh, box, roof, mesh, C } }
})(typeof self !== 'undefined' ? self : globalThis)
