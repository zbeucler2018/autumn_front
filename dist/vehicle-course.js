/*
 * Autumn Front ground vehicle course.
 *
 * The course is opt-in and sandbox-only.  It adds a short loop beside the
 * Raven vehicle park, using the same Rapier static-box API and the same
 * terrain sampler used by the live jeep and tank.  The render hook is kept
 * here so the production scene is untouched until a run is started.
 */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const courseId = 'vehicle-course';
  const start = { x: -530, z: -410, heading: 0 };
  const checkpoints = [
    { id: 'gate', label: 'GATE', x: -530, z: -395, radius: 11 },
    { id: 'bump', label: 'BUMP RUN', x: -530, z: -376, radius: 11 },
    { id: 'turn', label: 'WEST TURN', x: -580, z: -380, radius: 28 },
    { id: 'return', label: 'RETURN GATE', x: -550, z: -350, radius: 22 },
    { id: 'finish', label: 'FINISH', x: -600, z: -352, radius: 20 }
  ];

  // Every physical piece is described once.  The visual mesh is generated
  // from these exact dimensions and terrain bases below.
  const pieces = [
    { id: 'gate-left', x: -537, z: -395, w: 1.1, h: 3.2, d: 1.1 },
    { id: 'gate-right', x: -523, z: -395, w: 1.1, h: 3.2, d: 1.1 },
    { id: 'bump-1', x: -530, z: -390, w: 8.4, h: .12, d: 1.4 },
    { id: 'bump-2', x: -530, z: -385, w: 8.4, h: .18, d: 1.4 },
    { id: 'bump-3', x: -530, z: -380, w: 8.4, h: .24, d: 1.4 },
    { id: 'bump-4', x: -530, z: -375, w: 8.4, h: .18, d: 1.4 },
    { id: 'bump-5', x: -530, z: -370, w: 8.4, h: .12, d: 1.4 },
  ];

  const state = {
    active: false,
    started: false,
    checkpoint: 0,
    startedAt: 0,
    elapsed: 0,
    lastDistance: 0,
    lastGameTime: 0,
    best: null,
    physicsIds: [],
    panel: null,
    renderInstalled: false,
    resetInstalled: false,
    renderPoll: null,
    previousDrawBattle: null
  };

  const color = {
    asphalt: [.11, .15, .18],
    edge: [.34, .39, .38],
    amber: [.94, .58, .19],
    cyan: [.22, .82, .78],
    green: [.34, .88, .48],
    white: [.82, .84, .78],
    steel: [.25, .28, .31]
  };

  const groundAt = (x, z) => {
    const fn = root.ground;
    try {
      const y = typeof fn === 'function' ? fn(x, z) : 0;
      return Number.isFinite(y) ? y : 0;
    } catch (_) { return 0; }
  };

  const vehicle = () => root.AFGame?.vehicle || null;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const ident = () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

  function makeBox(w, h, d, tint) {
    const helper = root.AFScene?.helpers?.box;
    if (!helper) return null;
    const out = [];
    helper(out, 0, 0, 0, w, h, d, tint);
    return new Float32Array(out);
  }

  function makeCourseMesh() {
    const helper = root.AFScene?.helpers?.box;
    if (!helper) return null;
    const out = [];
    const add = (x, y, z, w, h, d, tint) => helper(out, x, y, z, w, h, d, tint);
    for (const p of pieces) {
      const y = groundAt(p.x, p.z);
      add(p.x, y, p.z, p.w, p.h, p.d, p.id.startsWith('gate') ? color.amber : color.steel);
    }
    // Checkpoint posts are deliberately visible from the chase camera.
    for (const cp of checkpoints) {
      const y = groundAt(cp.x, cp.z);
      add(cp.x - 5.5, y, cp.z, .34, 5.2, .34, color.cyan);
      add(cp.x + 5.5, y, cp.z, .34, 5.2, .34, color.cyan);
      add(cp.x, y + 4.7, cp.z, 11.3, .28, .34, color.cyan);
    }
    return new Float32Array(out);
  }

  function beaconMesh(tint) {
    const helper = root.AFScene?.helpers?.box;
    if (!helper) return null;
    const out = [];
    for (const cp of checkpoints) {
      const y = groundAt(cp.x, cp.z);
      helper(out, cp.x, y + 5.5, cp.z, .55, 1.0, .55, tint);
    }
    return new Float32Array(out);
  }

  function staticVisual() {
    return makeCourseMesh();
  }

  function ensureRenderHook() {
    if (state.renderInstalled || !root.Renderer?.prototype?.drawBattle) return;
    state.previousDrawBattle = root.Renderer.prototype.drawBattle;
    const previous = state.previousDrawBattle;
    const pending = {
      route: null,
      active: null,
      complete: null
    };
    root.Renderer.prototype.drawBattle = function (sceneState, camera, use) {
      previous.call(this, sceneState, camera, use);
      if (!state.active || root.AFGame?.gameMode !== 'sandbox' || !this.battleP) return;
      if (!pending.route) {
        pending.route = staticVisual();
        pending.active = beaconMesh(color.cyan);
        pending.complete = beaconMesh(color.green);
      }
      if (!pending.route) return;
      use(this.battleP);
      this.object(pending.route, [0, 0, 0], ident(), [1, 1, 1]);
      this.object(state.checkpoint >= checkpoints.length ? pending.complete : pending.active, [0, 0, 0], ident(), [1, 1, 1]);
    };
    state.renderInstalled = true;
  }

  function removePhysics() {
    const P = root.AFPhysics;
    for (const id of state.physicsIds.splice(0)) P?.remove?.(id);
  }

  function mountPhysics() {
    const P = root.AFPhysics;
    if (!P?.createStaticBox) throw new Error('Vehicle course requires AFPhysics.createStaticBox');
    removePhysics();
    for (const p of pieces) {
      const id = `${courseId}-${p.id}`;
      P.createStaticBox(id, [p.x, groundAt(p.x, p.z) + p.h / 2, p.z], [p.w / 2, p.h / 2, p.d / 2], 0, { kind: 'vehicle-course', course: courseId });
      state.physicsIds.push(id);
    }
  }

  function setText() {
    if (!state.panel) return;
    const v = vehicle();
    const current = checkpoints[state.checkpoint];
    const speed = Math.round(Math.abs(v?.speed || 0) * 3.6);
    const progress = state.checkpoint >= checkpoints.length ? 'COURSE COMPLETE' : `${state.checkpoint}/${checkpoints.length} · NEXT ${current.label}`;
    const status = state.started ? progress : 'READY · press VISIBLE START';
    const telemetry = v ? `${speed} KM/H  ${v.grounded ? 'CONTACT' : 'AIRBORNE'}  PITCH ${((v.pitch || 0) * 180 / Math.PI).toFixed(1)}°  ROLL ${((v.roll || 0) * 180 / Math.PI).toFixed(1)}°` : 'ENTER A JEEP OR TANK';
    state.panel.querySelector('[data-course-status]').textContent = status;
    state.panel.querySelector('[data-course-telemetry]').textContent = telemetry;
    state.panel.querySelector('[data-course-time]').textContent = state.started ? `${state.elapsed.toFixed(1)} S` : '—';
  }

  function closePanel() {
    state.panel?.remove();
    state.panel = null;
  }

  function openPanel() {
    if (!state.active && !activate()) return false;
    if (!state.panel) {
      const panel = document.createElement('section');
      panel.id = 'vehicleCoursePanel';
      panel.className = 'panel';
      panel.style.cssText = 'position:fixed;left:18px;top:18px;transform:none;z-index:110;min-width:310px;width:auto;max-height:90vh;overflow:auto;padding:14px 16px;background:#172534ee;color:#f7dfaa;font:12px monospace;box-shadow:0 8px 28px #07111dcc';
      panel.innerHTML = '<b>GROUND VEHICLE COURSE</b><div data-course-status style="margin-top:8px;color:#78e1d5"></div><div data-course-telemetry style="margin-top:6px"></div><div style="margin-top:6px">TIME <span data-course-time>—</span> · 5 CHECKPOINTS · NORMAL INPUTS</div><div style="display:flex;gap:7px;margin-top:12px"><button data-course-start>VISIBLE START</button><button data-course-close>CLOSE</button></div>';
      document.body.append(panel);
      state.panel = panel;
      panel.querySelector('[data-course-start]').onclick = () => visibleStart();
      panel.querySelector('[data-course-close]').onclick = () => closePanel();
    }
    setText();
    return true;
  }

  function visibleStart() {
    const v = vehicle();
    if (!v || !['jeep', 'tank'].includes(v.type) || !root.AFPhysics?.setPosition) return false;
    const pose = root.AFVehicleGround?.pose?.(v.type, start.x, start.z, start.heading);
    const y = Number.isFinite(pose?.y) ? pose.y : groundAt(start.x, start.z) + .06;
    v.x = start.x; v.y = y; v.z = start.z; v.heading = start.heading; v.pitch = pose?.pitch || 0; v.roll = pose?.roll || 0; v.speed = 0; v.throttle = 0; v.steer = 0; v.brake = true;
    root.AFPhysics.setPosition(v.id, [v.x, v.y + (v.half?.[1] || .65), v.z], { x: 0, y: 0, z: 0, w: 1 });
    root.AFPhysics.setHeading?.(v.id, start.heading);
    if (root.AFGame?.player) {
      const p = root.AFGame.player;
      p.x = v.x; p.y = v.y + (v.seat || 1.4); p.z = v.z; p.heading = start.heading;
      root.AFPhysics.setPosition(p.id, [p.x, p.y, p.z]);
    }
    state.checkpoint = 0;
    state.started = true;
    state.startedAt = root.AFGame?.time || performance.now() / 1000;
    state.elapsed = 0;
    setText();
    root.notice?.('COURSE START', 1.5);
    return true;
  }

  function activate() {
    if (root.AFGame && root.AFGame.gameMode !== 'sandbox') return false;
    ensureRenderHook();
    mountPhysics();
    state.active = true;
    state.started = false;
    state.checkpoint = 0;
    state.elapsed = 0;
    state.lastGameTime = root.AFGame?.time || 0;
    return openPanel();
  }

  function deactivate() {
    removePhysics();
    state.active = false;
    state.started = false;
    state.checkpoint = 0;
    state.elapsed = 0;
    state.lastGameTime = 0;
    closePanel();
  }

  function update() {
    if (!state.active) return;
    if (root.AFGame?.gameMode !== 'sandbox') { deactivate(); return; }
    const v = vehicle();
    const gameTime = root.AFGame?.time || 0;
    if (!v || gameTime + .5 < state.lastGameTime) { deactivate(); return; }
    state.lastGameTime = gameTime;
    if (state.started && v) {
      state.elapsed = Math.max(0, (root.AFGame?.time || performance.now() / 1000) - state.startedAt);
      const cp = checkpoints[state.checkpoint];
      if (cp && distance(v, cp) <= cp.radius) {
        state.checkpoint++;
        root.notice?.(state.checkpoint >= checkpoints.length ? 'COURSE COMPLETE' : `${cp.label} CLEAR`, 1.2);
        if (state.checkpoint >= checkpoints.length) {
          if (!state.best || state.elapsed < state.best) state.best = state.elapsed;
        }
      }
    }
    setText();
  }

  function installMenuButton() {
    const tools = document.querySelector('#sandboxTools');
    if (!tools || tools.querySelector('[data-vehicle-course]')) return false;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.vehicleCourse = 'true';
    button.textContent = 'GROUND VEHICLE COURSE';
    button.onclick = () => { if (root.AFGame?.mode === 'paused') root.pause?.(); openPanel(); };
    tools.append(button);
    return true;
  }

  function installResetHook() {
    if (state.resetInstalled) return;
    const patch = () => {
      const debug = root.AFDebug;
      if (!debug?.setupMatch || debug.setupMatch.__vehicleCourse) return false;
      const original = debug.setupMatch;
      const wrapped = function (...args) { deactivate(); return original.apply(this, args); };
      wrapped.__vehicleCourse = true;
      debug.setupMatch = wrapped;
      state.resetInstalled = true;
      return true;
    };
    if (!patch()) {
      const timer = setInterval(() => { if (patch()) clearInterval(timer); }, 250);
      setTimeout(() => clearInterval(timer), 30000);
    }
  }

  function install() {
    ensureRenderHook();
    // The root integration may load this module before battle-render.js. Keep
    // trying briefly so a late renderer still gets the sandbox-only hook.
    if (!state.renderInstalled && !state.renderPoll) {
      state.renderPoll = setInterval(() => {
        ensureRenderHook();
        if (state.renderInstalled) {
          clearInterval(state.renderPoll);
          state.renderPoll = null;
        }
      }, 250);
      setTimeout(() => {
        if (state.renderPoll) {
          clearInterval(state.renderPoll);
          state.renderPoll = null;
        }
      }, 30000);
    }
    installMenuButton();
    installResetHook();
    if (!state.updateTimer) state.updateTimer = setInterval(update, 50);
    return api;
  }

  const api = { courseId, start, checkpoints, pieces, state, activate, deactivate, open: openPanel, close: closePanel, visibleStart, update, install, installMenuButton, mountPhysics, removePhysics };
  root.AFVehicleCourse = api;
  install();
})(globalThis);
