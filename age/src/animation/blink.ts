/** Мигание: period тиков «вкл», затем period тиков «выкл», и так по кругу. */
export function blink(ticks: number, period: number): boolean {
  return Math.floor(ticks / period) % 2 === 0;
}

/** Туда и обратно: от 0 линейно до 1 к середине `period` и обратно к 0, и так по кругу. */
export function pingPong(ticks: number, period: number): number {
  const phase = (((ticks % period) + period) % period) / period;
  return 1 - Math.abs(1 - phase * 2);
}
