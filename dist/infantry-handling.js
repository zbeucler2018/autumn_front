/* Infantry feel adapter. input.js calls frame() once per render tick and the
 * viewmodel/characters consume the resulting state. */
'use strict';
(function (root) {
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  const mix = (a, b, t) => a + (b - a) * clamp(t);
  const exp = (rate, dt) => 1 - Math.exp(-rate * Math.max(0, dt));
  const H = {
    version: 'infantry-feel-1',
    frame(dt, input, game) {
      const p = game?.player;
      if (!p) return null;
      const now = Number(game.time) || 0;
      const s = p._afFeel || (p._afFeel = { swayX: 0, swayY: 0, swayRoll: 0, recoilKick: 0, recoilYaw: 0, aim: 0, speed: 0, acceleration: 0, momentum: 0, vehicle: !!p.vehicle, stance: p.crouch ? 'crouch' : 'stand', previousMuzzle: 0, previousLookX: 0, previousLookY: 0, previousAlive: p.alive !== false, transitionAt: now, shotCount: 0 });
      if (s.previousAlive === false && p.alive !== false) { s.swayX = s.swayY = s.swayRoll = s.recoilKick = s.recoilYaw = 0; s.speed = s.acceleration = s.momentum = 0; s.transitionAt = now; }
      if (s.vehicle !== !!p.vehicle) { s.speed = 0; s.acceleration = 0; s.momentum = 0; s.swayX = s.swayY = s.swayRoll = 0; s.vehicle = !!p.vehicle; s.transitionAt = now; }
      s.previousAlive = p.alive !== false;
      const speed = Number(p.speed) || 0;
      const weapon = game.weapon || {};
      const weaponSway = Number(weapon.sway) || 1;
      // Physics owns the actual character velocity. This presentation
      // filter gives the first-person rig a readable lead/settle
      // without changing collision, locomotion speed, or aim rays.
      const speedRate = exp(speed > s.speed ? 14 : 20, dt);
      const previousSpeed = s.speed;
      s.speed = mix(s.speed, speed, speedRate);
      s.acceleration = dt > 0 ? (s.speed - previousSpeed) / dt : 0;
      s.momentum = clamp(s.speed / 6.4, 0, 1);
      const forwardIntent=(+!!input?.down?.('KeyW'))-(+!!input?.down?.('KeyS'))+(Number(input?.pad?.y)||0)+(Number(input?.touch?.y)||0);
      const sprinting = forwardIntent>.12 && !!(input?.down?.('ShiftLeft') || input?.down?.('PadSprint')) && (Number(game.ads) || 0) < .2 && !p.crouch;
      const locomotion = !p.alive ? 'death' : p.reload > 0 ? 'reload' : !p.grounded ? 'air' : p.crouch ? (speed > .15 ? 'crouchWalk' : 'crouchIdle') : sprinting ? 'sprint' : speed > 2.8 ? 'jog' : speed > .15 ? 'walk' : 'idle';
      const stance = p.crouch ? 'crouch' : 'stand';
      if (stance !== s.stance) { s.stance = stance; s.transitionAt = now; }
      const transition = clamp((now - s.transitionAt) / .22);
      const mouseX = clamp(Number(input?.mx) || 0, -55, 55) / 55, mouseY = clamp(Number(input?.my) || 0, -55, 55) / 55;
      const lookX = Number(input?.pad?.lookX) || 0, lookY = Number(input?.pad?.lookY) || 0;
      const mx = mouseX + clamp(lookX - s.previousLookX, -1, 1) * .22, my = mouseY + clamp(lookY - s.previousLookY, -1, 1) * .22;
      s.previousLookX = lookX; s.previousLookY = lookY;
      // Weapon definitions carry their own handling scale. This keeps the
      // LMG's heavier settle and the pistol's quicker correction in the same
      // first-person rig instead of duplicating weapon-specific transforms.
      s.swayX = mix(s.swayX, (mx * .018 + Math.sin(now * 1.7) * s.momentum * .0035) * weaponSway, exp(12, dt));
      s.swayY = mix(s.swayY, (my * .012 + Math.cos(now * 2.1) * s.momentum * .003) * weaponSway, exp(12, dt));
      s.swayRoll = mix(s.swayRoll, (-mx * .012 + Math.sin(now * 1.2) * s.momentum * .002) * weaponSway, exp(10, dt));
      s.aim = mix(s.aim, Number(game.ads) || 0, exp(18, dt));
      const muzzle = Number(game.muzzle) || 0;
      if (muzzle > s.previousMuzzle + .005) { s.recoilKick = Math.min(1.35, s.recoilKick + (Number(weapon.recoil) || .6) * .28); s.recoilYaw += (s.shotCount++ % 2 ? -1 : 1) * (Number(weapon.recoil) || .6) * .006; }
      const recovery = Math.max(8, Number(weapon.recovery) || 15);
      s.previousMuzzle = muzzle; s.recoilKick *= Math.exp(-dt * recovery); s.recoilYaw *= Math.exp(-dt * (recovery + 4));
      const phase = Number(p.walk) || 0;
      p._afLocomotion = { name: locomotion, phase, transition, stance, sprinting };
      game.afInfantry = { sway: [s.swayX * (1 - s.aim * .78), s.swayY * (1 - s.aim * .86), s.swayRoll * (1 - s.aim * .72)], recoilKick: s.recoilKick, recoilYaw: s.recoilYaw, aim: s.aim, transition, locomotion, speed: s.speed, acceleration: s.acceleration, momentum: s.momentum, landing: Number(p._afMove?.landingImpulse) || 0, weapon: weapon.model || p.weapon || 'rifle' };
      if (root.AFInfantryCourse) {
        if (game.mode === 'play' && input?.take?.('KeyO')) root.AFInfantryCourse.start(game);
        root.AFInfantryCourse.update(game, dt, input);
      }
      return game.afInfantry;
    },
    reset(player) { if (player?._afFeel) delete player._afFeel; if (player) delete player._afLocomotion; }
  };
  root.AFInfantryHandling = H;
  if (typeof module !== 'undefined') module.exports = H;
})(typeof globalThis !== 'undefined' ? globalThis : self);
