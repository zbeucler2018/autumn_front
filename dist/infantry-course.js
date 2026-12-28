/* Optional hands-on infantry course. Progression uses the live player
 * transform and never teleports between tasks. */
'use strict';
(function (root) {
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const course = {
    id: 'meridian-infantry-course-v1', active: false, complete: false, index: 0, startedAt: 0, finishedAt: 0, teleports: 0,
    route: [
      { id: 'cover', label: 'MOVE TO COVER', x: -287, z: 103, radius: 7, requirement: 'walk' },
      { id: 'entry', label: 'CROSS THE ENTRY STEPS', x: 28, z: 77, radius: 5, requirement: 'stairs' },
      { id: 'upper', label: 'TAKE THE UPPER FLOOR', x: 24, z: 68, radius: 4, requirement: 'stairs' },
      { id: 'fire', label: 'AIM FROM COVER', x: 52, z: 95, radius: 6, requirement: 'aim' }
    ],
    start(game) {
      if (!game?.player || game.mode !== 'play') return false;
      this.active = true; this.complete = false; this.index = 0; this.startedAt = Number(game.time) || 0; this.finishedAt = 0; this.teleports = 0;
      this._last = { x: game.player.x, z: game.player.z };
      if (typeof root.notice === 'function') root.notice('INFANTRY COURSE • ' + this.route[0].label, 2.5);
      return true;
    },
    stop() { this.active = false; },
    update(game, dt, input) {
      if (!this.active || this.complete || !game?.player?.alive) return;
      const p = game.player, task = this.route[this.index]; if (!task) { this.complete = true; this.finishedAt = Number(game.time) || 0; return; }
      const moved = !this._last || Math.hypot(p.x - this._last.x, p.z - this._last.z) > .01, near = dist(p, task) <= task.radius, walking = moved && (Number(p.speed) || 0) > .12;
      const crouched = !!p.crouch, aiming = !!game.ads || !!input?.aim || !!input?.padAim;
      const valid = near && (task.requirement === 'walk' ? walking : task.requirement === 'stairs' ? walking && (crouched || p.y > (root.ground?.(p.x, p.z) || 0) + .72) : aiming);
      if (valid) { this.index++; if (this.index >= this.route.length) { this.complete = true; this.finishedAt = Number(game.time) || 0; if (typeof root.notice === 'function') root.notice('INFANTRY COURSE COMPLETE', 3); } else if (typeof root.notice === 'function') root.notice('COURSE • ' + this.route[this.index].label, 2.2); }
      this._last = { x: p.x, z: p.z };
    },
    status(game) { return { id: this.id, active: this.active, complete: this.complete, index: this.index, total: this.route.length, elapsed: this.startedAt ? (Number(game?.time) || 0) - this.startedAt : 0, teleports: this.teleports }; }
  };
  root.AFInfantryCourse = course;
  const install = () => { if (!root.AFDebug) return; root.AFDebug.startInfantryCourse = () => course.start(root.AFGame); root.AFDebug.stopInfantryCourse = () => course.stop(); root.AFDebug.infantryCourse = () => course.status(root.AFGame); };
  install(); const timer = setInterval(() => { install(); if (root.AFDebug?.startInfantryCourse) clearInterval(timer); }, 100); timer.unref?.();
  if (typeof module !== 'undefined') module.exports = course;
})(typeof globalThis !== 'undefined' ? globalThis : self);
