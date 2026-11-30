/** Dia no fuso do aparelho, como `AAAA-MM-DD`: é o "hoje" que a criança vê. */
export function toDayKey(time: number): string {
  const date = new Date(time);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${date.getFullYear()}-${month}-${day}`;
}

/** Meia-noite da segunda-feira da semana de `time`, no fuso do aparelho. */
export function startOfWeek(time: number): number {
  const date = new Date(time);
  const daysSinceMonday = (date.getDay() + 6) % 7;

  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - daysSinceMonday);

  return date.getTime();
}

export function addDays(time: number, days: number): number {
  const date = new Date(time);

  date.setDate(date.getDate() + days);

  return date.getTime();
}
