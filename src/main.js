import './style.css';
import { Oscilloscope } from './oscilloscope.js';
import { SerialConnection, parseTelemetry } from './serial.js';
import { getEspPanelHtml, initEspPanel, sendEspIntensity, syncEspIntensityDisplay, scheduleEspFrequency } from './espPanel.js';
import { voltageToPwm, voltageToPercentage } from './services/espService.js';
import {
  DEFAULTS,
  buildWaveform,
  calcFrequency,
  calcDeadTime,
  validateParams,
  paramsFromFrequency,
  formatFreq,
  formatMicros,
  ticksToMicros,
} from './signalModel.js';

const state = {
  params: { ...DEFAULTS },
  running: false,
  simulating: true,
  tempHistory: [],
};

let voltEspDebounce = null;

function renderTimingDiagram(params) {
  const { finCiclo, finPin13, inicioPin12, finPin12 } = params;
  const w = 100;
  const scale = (t) => (t / finCiclo) * w;

  return `
    <svg viewBox="0 0 ${w} 80" preserveAspectRatio="none">
      <rect x="${scale(0)}" y="8" width="${scale(finPin13)}" height="14" fill="#f59e0b" opacity="0.9"/>
      <rect x="${scale(inicioPin12)}" y="32" width="${scale(finPin12 - inicioPin12)}" height="14" fill="#06b6d4" opacity="0.9"/>
      <line x1="0" y1="58" x2="${w}" y2="58" stroke="#243044" stroke-width="0.5"/>
      <line x1="${scale(finPin13)}" y1="4" x2="${scale(finPin13)}" y2="54" stroke="#ef4444" stroke-width="0.4" stroke-dasharray="1,1"/>
      <line x1="${scale(inicioPin12)}" y1="4" x2="${scale(inicioPin12)}" y2="54" stroke="#ef4444" stroke-width="0.4" stroke-dasharray="1,1"/>
      <line x1="${scale(finPin12)}" y1="4" x2="${scale(finPin12)}" y2="54" stroke="#ef4444" stroke-width="0.4" stroke-dasharray="1,1"/>
      <text x="2" y="20" fill="#f59e0b" font-size="4" font-family="monospace">P13</text>
      <text x="2" y="44" fill="#06b6d4" font-size="4" font-family="monospace">P12</text>
    </svg>
    <div class="timing-labels">
      <span>0 µs</span>
      <span>TM: ${formatMicros(calcDeadTime(inicioPin12, finPin13))}</span>
      <span>${formatMicros(ticksToMicros(finCiclo))}</span>
    </div>
  `;
}

function getDerivedMetrics() {
  const { params } = state;
  const freqKhz = calcFrequency(params.finCiclo) / 1000;
  const dead1 = calcDeadTime(params.inicioPin12, params.finPin13);
  const dead2 = calcDeadTime(params.finCiclo, params.finPin12);
  const on13 = ticksToMicros(params.finPin13);
  const on12 = ticksToMicros(params.finPin12 - params.inicioPin12);
  return { freqKhz, dead1, dead2, on13, on12 };
}

function updateUI() {
  const { params } = state;
  const m = getDerivedMetrics();
  const errors = validateParams(params);

  document.getElementById('temp-value').textContent = params.temperatura.toFixed(1);
  document.getElementById('temp-bar').style.width = `${Math.min(100, (params.temperatura / 500) * 100)}%`;

  document.getElementById('metric-freq').textContent = formatFreq(m.freqKhz);
  document.getElementById('metric-dead').textContent = formatMicros(m.dead1);
  document.getElementById('metric-on13').textContent = formatMicros(m.on13);
  document.getElementById('metric-on12').textContent = formatMicros(m.on12);

  document.getElementById('val-freq').textContent = formatFreq(m.freqKhz);
  document.getElementById('val-dead').textContent = formatMicros(m.dead1);
  document.getElementById('val-voltage').textContent = `${params.voltaje.toFixed(1)} V`;

  document.getElementById('timing-diagram').innerHTML = renderTimingDiagram(params);

  const errEl = document.getElementById('param-errors');
  if (errors.length) {
    errEl.className = 'alert alert-error';
    errEl.textContent = errors.join(' · ');
    errEl.hidden = false;
  } else {
    errEl.hidden = true;
  }

  const sysEl = document.getElementById('system-state');
  sysEl.className = `system-state ${state.running ? 'running' : ''}`;
  document.getElementById('system-status-text').textContent = state.running
    ? 'Sistema activo — generando PWM'
    : 'Sistema detenido';

  scope.setWaveform(buildWaveform(params, 4));
}

function bindControls() {
  const freqSlider = document.getElementById('freq-slider');
  const deadSlider = document.getElementById('dead-slider');
  const voltSlider = document.getElementById('volt-slider');
  const dutySlider = document.getElementById('duty-slider');

  freqSlider.addEventListener('input', () => {
    const khz = parseFloat(freqSlider.value);
    const dead = parseFloat(deadSlider.value);
    const duty = parseFloat(dutySlider.value);
    const timing = paramsFromFrequency(khz, duty, dead);
    Object.assign(state.params, timing);
    updateUI();
    scheduleEspFrequency(Math.round(khz * 1000));
  });

  deadSlider.addEventListener('input', () => {
    const khz = parseFloat(freqSlider.value);
    const dead = parseFloat(deadSlider.value);
    const duty = parseFloat(dutySlider.value);
    const timing = paramsFromFrequency(khz, duty, dead);
    Object.assign(state.params, timing);
    updateUI();
  });

  dutySlider.addEventListener('input', () => {
    const khz = parseFloat(freqSlider.value);
    const dead = parseFloat(deadSlider.value);
    const duty = parseFloat(dutySlider.value);
    const timing = paramsFromFrequency(khz, duty, dead);
    Object.assign(state.params, timing);
    updateUI();
  });

  voltSlider.addEventListener('input', () => {
    state.params.voltaje = parseFloat(voltSlider.value);
    updateUI();

    const percentage = voltageToPercentage(state.params.voltaje);
    const pwm = voltageToPwm(state.params.voltaje);
    syncEspIntensityDisplay(percentage, pwm);

    clearTimeout(voltEspDebounce);
    voltEspDebounce = setTimeout(() => {
      sendEspIntensity(percentage, false);
    }, 150);
  });

  document.getElementById('fin-ciclo').addEventListener('change', (e) => {
    state.params.finCiclo = parseInt(e.target.value, 10) || DEFAULTS.finCiclo;
    updateUI();
  });

  document.getElementById('fin-pin13').addEventListener('change', (e) => {
    state.params.finPin13 = parseInt(e.target.value, 10) || DEFAULTS.finPin13;
    updateUI();
  });

  document.getElementById('inicio-pin12').addEventListener('change', (e) => {
    state.params.inicioPin12 = parseInt(e.target.value, 10) || DEFAULTS.inicioPin12;
    updateUI();
  });

  document.getElementById('fin-pin12').addEventListener('change', (e) => {
    state.params.finPin12 = parseInt(e.target.value, 10) || DEFAULTS.finPin12;
    updateUI();
  });

  document.getElementById('btn-start').addEventListener('click', () => {
    if (validateParams(state.params).length) return;
    state.running = true;
    scope.setRunning(true);
    log('Sistema iniciado');
    updateUI();
  });

  document.getElementById('btn-stop').addEventListener('click', () => {
    state.running = false;
    scope.setRunning(false);
    log('Sistema detenido');
    updateUI();
  });

  document.getElementById('btn-apply').addEventListener('click', async () => {
    if (validateParams(state.params).length) return;
    const cmd = serial.buildCommand(state.params);
    log(`→ ${cmd}`);
    await serial.send(cmd);
  });

  document.getElementById('btn-connect').addEventListener('click', () => serial.connect());
  document.getElementById('btn-disconnect').addEventListener('click', () => serial.disconnect());

  document.getElementById('btn-reset').addEventListener('click', () => {
    Object.assign(state.params, { ...DEFAULTS });
    freqSlider.value = '32';
    deadSlider.value = '3';
    dutySlider.value = '40.4';
    voltSlider.value = '24';
    syncAdvancedInputs();
    updateUI();
    log('Parámetros restaurados a valores Arduino');
  });

  document.getElementById('scope-pause').addEventListener('click', (e) => {
    const paused = !scope.running;
    scope.setRunning(!paused);
    e.target.classList.toggle('active', paused);
    e.target.textContent = paused ? '▶ Reanudar' : '⏸ Pausar';
  });

  document.getElementById('toggle-advanced').addEventListener('click', (e) => {
    const panel = document.getElementById('advanced-panel');
    const visible = panel.hidden;
    panel.hidden = !visible;
    e.target.textContent = visible ? 'Ocultar avanzado' : 'Mostrar avanzado';
  });
}

function syncAdvancedInputs() {
  document.getElementById('fin-ciclo').value = state.params.finCiclo;
  document.getElementById('fin-pin13').value = state.params.finPin13;
  document.getElementById('inicio-pin12').value = state.params.inicioPin12;
  document.getElementById('fin-pin12').value = state.params.finPin12;
}

function log(msg) {
  const el = document.getElementById('log-output');
  const time = new Date().toLocaleTimeString('es');
  el.innerHTML = `<div><span class="log-line time">[${time}]</span> ${msg}</div>` + el.innerHTML;
}

function clearLog() {
  const el = document.getElementById('log-output');
  if (el) el.innerHTML = '';
}

function setConnectionStatus(msg, type = 'neutral') {
  const dot = document.getElementById('conn-dot');
  const text = document.getElementById('conn-text');
  text.textContent = msg;
  dot.className = 'status-dot';
  if (type === 'ok') dot.classList.add('ok');
  else if (type === 'warn') dot.classList.add('warn');
  else if (type === 'error') dot.classList.add('error');
}

function simulateTemperature() {
  if (!state.running) return;
  const target = 180 + (state.params.voltaje / 48) * 120;
  const noise = (Math.random() - 0.5) * 2;
  state.params.temperatura += (target - state.params.temperatura) * 0.02 + noise;
  state.params.temperatura = Math.max(25, Math.min(450, state.params.temperatura));
  document.getElementById('temp-value').textContent = state.params.temperatura.toFixed(1);
  document.getElementById('temp-bar').style.width = `${Math.min(100, (state.params.temperatura / 500) * 100)}%`;
}

const serial = new SerialConnection(
  (text) => {
    log(`← ${text.trim()}`);
    const telem = parseTelemetry(text);
    if (telem.temperatura != null) {
      state.params.temperatura = telem.temperatura;
      state.simulating = false;
    }
    if (telem.voltaje != null) state.params.voltaje = telem.voltaje;
    updateUI();
  },
  setConnectionStatus
);

document.getElementById('app').innerHTML = `
<div class="app">
  <header class="header">
    <div class="logo">
      <div class="logo-icon">⚡</div>
      <div>
        <h1>Calsinador</h1>
        <span>Panel de control PWM · Arduino Uno · Timer1</span>
      </div>
    </div>
    <div class="header-actions">
      <div class="status-pill">
        <span class="status-dot live" id="conn-dot"></span>
        <span id="conn-text">Modo simulación</span>
      </div>
      <button class="btn btn-sm" id="btn-connect">Conectar Serial</button>
      <button class="btn btn-sm" id="btn-disconnect">Desconectar</button>
    </div>
  </header>

  <main class="main">
    <section class="panel">
      <div class="panel-header">Monitoreo</div>
      <div class="panel-body">
        <div class="temp-display">
          <div>
            <span class="temp-value" id="temp-value">25.0</span>
            <span class="temp-unit">°C</span>
          </div>
          <div class="temp-bar-wrap">
            <div class="temp-bar" id="temp-bar"></div>
          </div>
          <div class="temp-labels">
            <span>0°C</span>
            <span>250°C</span>
            <span>500°C</span>
          </div>
        </div>
        <div class="metrics">
          <div class="metric">
            <div class="metric-label">Frecuencia</div>
            <div class="metric-value" id="metric-freq">32.00 kHz</div>
          </div>
          <div class="metric">
            <div class="metric-label">Tiempo muerto</div>
            <div class="metric-value orange" id="metric-dead">3.00 µs</div>
          </div>
          <div class="metric">
            <div class="metric-label">Pin 13 ON</div>
            <div class="metric-value" id="metric-on13">12.63 µs</div>
          </div>
          <div class="metric">
            <div class="metric-label">Pin 12 ON</div>
            <div class="metric-value" id="metric-on12">12.63 µs</div>
          </div>
        </div>
        <div class="system-state" id="system-state">
          <div class="system-indicator"></div>
          <div class="system-text">
            <strong id="system-status-text">Sistema detenido</strong>
            <span>Pines 12 (PB4) y 13 (PB5)</span>
          </div>
        </div>
      </div>
    </section>

    <section class="panel scope-panel">
      <div class="panel-header">
        Osciloscopio
        <span style="font-weight:400;text-transform:none;letter-spacing:0">Vista en tiempo real</span>
      </div>
      <div class="panel-body">
        <div class="scope-wrap">
          <canvas id="scope-canvas"></canvas>
        </div>
        <div class="scope-toolbar">
          <button class="btn btn-sm" id="scope-pause">⏸ Pausar</button>
          <div class="scope-legend">
            <span class="legend-item"><span class="legend-swatch p13"></span> Pin 13</span>
            <span class="legend-item"><span class="legend-swatch p12"></span> Pin 12</span>
          </div>
        </div>
        <div class="timing-diagram" id="timing-diagram"></div>
      </div>
    </section>

    <section class="panel">
      <div class="panel-header">Control</div>
      <div class="panel-body">
        <div class="control-group">
          <div class="control-label">
            <span>Frecuencia</span>
            <span id="val-freq">32.00 kHz</span>
          </div>
          <input type="range" id="freq-slider" min="1" max="100" step="0.1" value="32" />
        </div>
        <div class="control-group">
          <div class="control-label">
            <span>Tiempo muerto</span>
            <span id="val-dead">3.00 µs</span>
          </div>
          <input type="range" id="dead-slider" min="0.5" max="10" step="0.1" value="3" />
        </div>
        <div class="control-group">
          <div class="control-label">
            <span>Ciclo activo (duty)</span>
            <span id="val-duty">40.4%</span>
          </div>
          <input type="range" id="duty-slider" min="10" max="45" step="0.1" value="40.4" />
        </div>
        <div class="control-group">
          <div class="control-label">
            <span>Voltaje objetivo</span>
            <span id="val-voltage">24.0 V</span>
          </div>
          <input type="range" id="volt-slider" min="0" max="48" step="0.5" value="24" />
        </div>

        <div id="param-errors" hidden></div>

        <div class="btn-group">
          <button class="btn btn-primary" id="btn-start">▶ Iniciar</button>
          <button class="btn btn-danger" id="btn-stop">■ Detener</button>
        </div>
        <button class="btn btn-block" id="btn-apply">Enviar al Arduino</button>
        <button class="btn btn-block" id="btn-reset">Restaurar defaults</button>

        <button class="btn btn-block btn-sm" id="toggle-advanced" style="margin-top:0.75rem">
          Mostrar avanzado
        </button>
        <div id="advanced-panel" hidden style="margin-top:0.75rem">
          <p class="alert alert-info">Contadores Timer1 directos (como en tu sketch)</p>
          <div class="control-row" style="margin-top:0.5rem">
            <div class="control-group">
              <div class="control-label"><span>FIN_CICLO</span></div>
              <input type="number" id="fin-ciclo" value="500" min="50" max="65535" />
            </div>
            <div class="control-group">
              <div class="control-label"><span>FIN_PIN_13</span></div>
              <input type="number" id="fin-pin13" value="202" min="1" />
            </div>
            <div class="control-group">
              <div class="control-label"><span>INICIO_PIN_12</span></div>
              <input type="number" id="inicio-pin12" value="250" min="1" />
            </div>
            <div class="control-group">
              <div class="control-label"><span>FIN_PIN_12</span></div>
              <input type="number" id="fin-pin12" value="452" min="1" />
            </div>
          </div>
        </div>
      </div>
    </section>
  </main>

  <div class="esp-section">
    ${getEspPanelHtml()}
  </div>

  <section class="panel log-panel">
    <div class="panel-header">
      Registro
      <button class="btn btn-sm" id="btn-clear-log" type="button">Borrar registro</button>
    </div>
    <div class="panel-body log-output" id="log-output"></div>
  </section>
</div>
`;

const scope = new Oscilloscope(document.getElementById('scope-canvas'));
bindControls();
syncAdvancedInputs();
updateUI();
initEspPanel((msg) => log(`[WiFi] ${msg}`));
document.getElementById('btn-clear-log')?.addEventListener('click', clearLog);
window.addEventListener('calsinador:volt-sync', (e) => {
  state.params.voltaje = e.detail.volt;
});
log('Interfaz lista — valores iniciales: 32 kHz, 3 µs dead time');

function animLoop() {
  scope.tick(state.running ? 3 : 0.5);
  if (state.simulating) simulateTemperature();
  requestAnimationFrame(animLoop);
}
animLoop();

document.getElementById('duty-slider').addEventListener('input', (e) => {
  document.getElementById('val-duty').textContent = `${parseFloat(e.target.value).toFixed(1)}%`;
});
