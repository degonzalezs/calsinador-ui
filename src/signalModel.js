/** Timer1 tick duration at 16 MHz, no prescaler (62.5 ns) */
export const TICK_NS = 62.5;

export const DEFAULTS = {
  finCiclo: 500,
  finPin13: 202,
  inicioPin12: 250,
  finPin12: 452,
  voltaje: 24,
  temperatura: 25,
};

export function ticksToMicros(ticks) {
  return (ticks * TICK_NS) / 1000;
}

export function microsToTicks(micros) {
  return Math.round((micros * 1000) / TICK_NS);
}

export function calcFrequency(finCiclo) {
  const periodMicros = ticksToMicros(finCiclo);
  return periodMicros > 0 ? 1_000_000 / periodMicros : 0;
}

export function calcDeadTime(inicio, fin) {
  return ticksToMicros(inicio - fin);
}

export function validateParams(p) {
  const errors = [];
  if (p.finPin13 >= p.inicioPin12) {
    errors.push('Pin 13 debe apagarse antes de iniciar Pin 12');
  }
  if (p.inicioPin12 >= p.finPin12) {
    errors.push('Pin 12 debe encenderse antes de apagarse');
  }
  if (p.finPin12 >= p.finCiclo) {
    errors.push('El ciclo debe terminar después de Pin 12');
  }
  if (p.finCiclo < 10) errors.push('Ciclo demasiado corto');
  return errors;
}

export function buildWaveform(params, cycles = 3) {
  const { finCiclo, finPin13, inicioPin12, finPin12 } = params;
  const totalTicks = finCiclo * cycles;
  const pin13 = new Array(totalTicks).fill(0);
  const pin12 = new Array(totalTicks).fill(0);

  for (let c = 0; c < cycles; c++) {
    const base = c * finCiclo;
    for (let t = 0; t < finPin13; t++) pin13[base + t] = 1;
    for (let t = inicioPin12; t < finPin12; t++) pin12[base + t] = 1;
  }

  return { pin13, pin12, periodMicros: ticksToMicros(finCiclo), cycles };
}

export function paramsFromFrequency(freqKhz, dutyPercent = 40.5, deadTimeMicros = 3) {
  const periodMicros = 1_000_000 / (freqKhz * 1000);
  const finCiclo = microsToTicks(periodMicros);
  const onTicks = Math.round(finCiclo * (dutyPercent / 100));
  const deadTicks = microsToTicks(deadTimeMicros);

  const finPin13 = onTicks;
  const inicioPin12 = finPin13 + deadTicks;
  const finPin12 = inicioPin12 + onTicks;

  return {
    finCiclo,
    finPin13,
    inicioPin12,
    finPin12: Math.min(finPin12, finCiclo - deadTicks),
  };
}

export function formatFreq(khz) {
  if (khz >= 1) return `${khz.toFixed(2)} kHz`;
  return `${(khz * 1000).toFixed(0)} Hz`;
}

export function formatMicros(us) {
  if (us >= 1000) return `${(us / 1000).toFixed(2)} ms`;
  return `${us.toFixed(2)} µs`;
}
