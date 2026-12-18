export function shuffle(values, random = Math.random) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

export function formatTime(seconds) {
  const time = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`;
}

export function tiltAction(beta, gamma, angle) {
  const value = angle === 90 ? beta : angle === -90 || angle === 270 ? -beta : gamma;
  if (!Number.isFinite(value)) return null;
  if (Math.abs(value) <= 15) return 'neutral';
  if (value >= 36) return 'correct';
  if (value <= -36) return 'skip';
  return null;
}
