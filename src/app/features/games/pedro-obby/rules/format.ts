/** "1:05" para 65 segundos: o tempo do obby como aparece no relógio da partida. */
export function formatRunTime(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const seconds = String(totalSeconds % 60).padStart(2, '0');

  return `${Math.floor(totalSeconds / 60)}:${seconds}`;
}
