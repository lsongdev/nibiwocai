const neutralTime = 260;
const rearmTime = 290;
const lockTime = 360;
const holdTime = { correct: 155, skip: 145 };

export function screenElevation(beta, gamma) {
  if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return null;
  // World-up component of the device's +z axis (the outward screen normal).
  // Unlike picking beta or gamma, this does not depend on landscape handedness.
  const rad = Math.PI / 180;
  const vertical = Math.cos(beta * rad) * Math.cos(gamma * rad);
  return Math.asin(Math.max(-1, Math.min(1, vertical))) / rad;
}

export function createTiltDetector() {
  let base = null, steady = null, candidate = null, blockedUntil = null;
  const state = (phase, nextAt = null, action = null) => ({ phase, nextAt, action });
  return {
    update(value, now) {
      if (base === null) {
        if (Math.abs(value) > 24) { steady = null; return state('calibrating'); }
        if (!steady || Math.abs(steady.value - value) > 4) steady = { value, at: now };
        const ready = steady.at + neutralTime;
        if (now < ready) return state('calibrating', ready);
        base = (steady.value + value) / 2;
        steady = null;
        return state('ready');
      }
      const delta = value - base;
      if (blockedUntil !== null) {
        if (Math.abs(delta) > 8) { steady = null; return state('return'); }
        steady ??= { at: now };
        const ready = Math.max(blockedUntil, steady.at + rearmTime);
        if (now < ready) return state('return', ready);
        steady = null;
        blockedUntil = null;
        return state('ready');
      }

      // A small lift is relative to the resting grip; it need not cross level.
      const next = delta <= -28 && value <= -13 ? 'correct' :
        delta >= 15 ? 'skip' : null;
      if (!next) { candidate = null; return state('ready'); }
      if (candidate?.action !== next) candidate = { action: next, at: now };
      const ready = candidate.at + holdTime[next];
      if (now < ready) return state('ready', ready);
      candidate = null;
      blockedUntil = now + lockTime;
      return state('return', null, next);
    },
  };
}
