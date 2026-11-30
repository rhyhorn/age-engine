/** Мигание: period тиков «вкл», затем period тиков «выкл», и так по кругу. */
export function blink(ticks: number, period: number): boolean {
  return Math.floor(ticks / period) % 2 === 0;
}
