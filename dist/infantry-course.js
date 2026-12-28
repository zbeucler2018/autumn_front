/* Optional hands-on infantry course. Progression uses the live player
 * transform and never teleports between tasks. */
'use strict';
(function (root) {
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const course = {
    id: 'meridian-infantry-course-v2', active: false, complete: false, invalid: false, index: 0, startedAt: 0, finishedAt: 0, teleports: 0,
    route: [
      { id: 'cover', label: 'MOVE TO FARMHOUSE COVER', x: -350, z: 160, radius: 7, requirement: 'walk' },
      { id: 'entry', label: 'CROSS THE FARMHOUSE ENTRY STEPS', x: -341.4, z: 166, radius: 5, requirement: 'stairs', minRise: .7 },
      { id: 'upper', label: 'TAKE THE FARMHOUSE UPPER FLOOR', x: -331.7, z: 174.3, radius: 4, requirement: 'stairs', minRise: 2.5 },
      { id: 'fire', label: 'AIM FROM FARMHOUSE COVER', x: -320, z: 165, radius: 6, requirement: 'aim' }
    ],
    start(game) {
      if (!game?.player || game.mode !== 'play') return false;
      this.active = true; this.complete = false; this.invalid = false; this.index = 0; this.startedAt = Number(game.time) || 0; this.finishedAt = 0; this.teleports = 0;
      this._last = { x: game.player.x, z: game.player.z };
      if (typeof root.notice === 'function') root.notice('INFANTRY COURSE • ' + this.route[0].label, 2.5);
      return true;
    },
    stop() { this.active = false; },
    update(game, dt, input) {
      if (!this.active || this.complete || !game?.player?.alive) return;
      const p = game.player, task = this.route[this.index]; if (!task) { this.complete = true; this.finishedAt = Number(game.time) || 0; return; }
      const jump = this._last && Math.hypot(p.x - this._last.x, p.z - this._last.z);
      if (jump > 3) { this.teleports++; this.invalid = true; this.active = false; if (typeof root.notice === 'function') root.notice('INFANTRY COURSE INVALID • START AGAIN WITH NORMAL MOVEMENT', 3); return; }
      const moved = !this._last || Math.hypot(p.x - this._last.x, p.z - this._last.z) > .01, near = dist(p, task) <= task.radius, walking = moved && (Number(p.speed) || 0) > .12;
      const crouched = !!p.crouch, aiming = !!game.ads || !!input?.aim || !!input?.padAim;
      const localGround = Number(root.ground?.(p.x, p.z));
      const rise = Number.isFinite(localGround) ? p.y - localGround : 0;
      const valid = near && (task.requirement === 'walk' ? walking : task.requirement === 'stairs' ? walking && rise > task.minRise : aiming);
      if (valid) { this.index++; if (this.index >= this.route.length) { this.complete = true; this.finishedAt = Number(game.time) || 0; if (typeof root.notice === 'function') root.notice('INFANTRY COURSE COMPLETE', 3); } else if (typeof root.notice === 'function') root.notice('COURSE • ' + this.route[this.index].label, 2.2); }
      this._last = { x: p.x, z: p.z };
    },
    status(game) { return { id: this.id, active: this.active, complete: this.complete, invalid: this.invalid, index: this.index, total: this.route.length, elapsed: this.startedAt ? (Number(game?.time) || 0) - this.startedAt : 0, teleports: this.teleports }; }
  };
  root.AFInfantryCourse = course;
  const install = () => {
    if (!root.AFDebug) return;
    root.AFDebug.startInfantryCourse = () => course.start(root.AFGame);
    root.AFDebug.stopInfantryCourse = () => course.stop();
    root.AFDebug.infantryCourse = () => course.status(root.AFGame);
    if (!course._ui) {
      const panel = document.querySelector('#pausePanel .panelButtons');
      if (panel) {
        const b = document.createElement('button'); b.id = 'startInfantryCourse'; b.textContent = 'START INFANTRY COURSE';
        b.title = 'Normal movement route: cover, entry steps, upper floor, firing position';
        b.addEventListener('click', () => { if (root.AFGame.mode === 'paused') root.pause?.(); course.start(root.AFGame); }); panel.appendChild(b);
        course._ui = b;
      }
    }
  };
  install(); const timer = setInterval(() => { install(); if (root.AFDebug?.startInfantryCourse) clearInterval(timer); }, 100); timer.unref?.();
  if (typeof module !== 'undefined') module.exports = course;
})(typeof globalThis !== 'undefined' ? globalThis : self);
