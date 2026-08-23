import {
  testConnection,
  testLedEndpoint,
  setLedPwm,
  setFrequency,
  isFrequencyInLabRange,
  percentageToPwm,
  getStoredIp,
  storeIp,
  getEffectiveBaseUrl,
  getEffectiveEspHost,
} from './services/espService.js';
import { getDefaultEspHost, ESP_KNOWN_HOSTS } from './config/espConfig.js';

const DEBOUNCE_MS = 150;
const FREQ_DEBOUNCE_MS = 150;

const espState = {
  ip: getEffectiveEspHost(),
  connectionStatus: 'disconnected',
  percentage: 0,
  pwm: 0,
  sending: false,
};

/** Frecuencia: seleccionada, pendiente de envío, confirmada por ESP */
const freqState = {
  selectedHz: null,
  pendingHz: null,
  confirmedHz: null,
  sending: false,
};

let debounceTimer = null;
let freqDebounceTimer = null;
let onLog = () => {};
let suppressSliderEvent = false;

export function getEspConnectionStatus() {
  return espState.connectionStatus;
}

export function getEspFrequencyState() {
  return { ...freqState };
}

/** Actualiza indicadores visuales del panel ESP (sin enviar HTTP) */
export function syncEspIntensityDisplay(percentage, pwm) {
  espState.percentage = percentage;
  espState.pwm = pwm;

  const pctEl = document.getElementById('esp-val-percent');
  const pwmEl = document.getElementById('esp-val-pwm');
  const sliderLabel = document.getElementById('esp-slider-label');
  const bar = document.getElementById('esp-led-bar');
  const icon = document.getElementById('esp-led-icon');
  const slider = document.getElementById('esp-led-slider');

  if (pctEl) pctEl.textContent = `${Math.round(percentage)} %`;
  if (pwmEl) pwmEl.textContent = String(Math.round(pwm));
  if (sliderLabel) sliderLabel.textContent = `${Math.round(percentage)} %`;
  if (bar) bar.style.width = `${percentage}%`;
  if (slider && Number(slider.value) !== Math.round(percentage)) {
    suppressSliderEvent = true;
    slider.value = String(Math.round(percentage));
    suppressSliderEvent = false;
  }
  if (icon) {
    icon.style.opacity = String(0.25 + (percentage / 100) * 0.75);
    icon.style.filter = `brightness(${0.6 + (percentage / 100) * 0.8})`;
  }
}

export function getEspPanelHtml() {
  return `
    <section class="panel esp-panel" id="esp-panel">
      <div class="panel-header">
        Prueba WiFi / LED
        <span class="esp-arch-hint">UI -&gt; ESP-01 -&gt; Mega -&gt; LED</span>
      </div>
      <div class="panel-body">
        <div class="esp-status-row">
          <div class="status-pill" id="esp-status-pill">
            <span class="status-dot" id="esp-status-dot"></span>
            <span id="esp-status-text">Desconectado</span>
          </div>
          <button class="btn btn-sm btn-primary" id="esp-btn-test">Probar conexión</button>
        </div>

        <div class="control-group">
          <div class="control-label">
            <span>IP ESP-01</span>
            <span id="esp-config-url" class="esp-url-hint"></span>
          </div>
          <input type="text" id="esp-ip-input" value="${espState.ip}" placeholder="${getDefaultEspHost()}" spellcheck="false" />
          <p class="esp-url-hint" style="margin-top:0.35rem;font-size:0.75rem">
            Dani Gonzalez: ${ESP_KNOWN_HOSTS.daniGonzalez} · Familia: ${ESP_KNOWN_HOSTS.familiaGonzalez}
          </p>
        </div>

        <div id="esp-message" class="alert alert-info" hidden></div>

        <div class="esp-led-display">
          <div class="esp-led-icon" id="esp-led-icon" aria-hidden="true">💡</div>
          <div class="esp-led-metrics">
            <div class="metric">
              <div class="metric-label">Intensidad</div>
              <div class="metric-value orange" id="esp-val-percent">0 %</div>
            </div>
            <div class="metric">
              <div class="metric-label">PWM</div>
              <div class="metric-value" id="esp-val-pwm">0</div>
            </div>
          </div>
        </div>

        <div class="temp-bar-wrap esp-led-bar-wrap">
          <div class="temp-bar esp-led-bar" id="esp-led-bar"></div>
        </div>

        <div class="control-group">
          <div class="control-label">
            <span>Intensidad LED</span>
            <span id="esp-slider-label">0 %</span>
          </div>
          <input type="range" id="esp-led-slider" min="0" max="100" step="1" value="0" />
        </div>

        <div class="btn-group esp-quick-btns">
          <button class="btn btn-sm" data-esp-pct="0">0 %</button>
          <button class="btn btn-sm" data-esp-pct="25">25 %</button>
          <button class="btn btn-sm" data-esp-pct="50">50 %</button>
          <button class="btn btn-sm" data-esp-pct="75">75 %</button>
          <button class="btn btn-sm" data-esp-pct="100">100 %</button>
        </div>

        <button class="btn btn-block btn-danger" id="esp-btn-off">Apagar LED</button>
      </div>
    </section>
  `;
}

function setConnectionStatus(status) {
  espState.connectionStatus = status;
  const dot = document.getElementById('esp-status-dot');
  const text = document.getElementById('esp-status-text');
  if (!dot || !text) return;

  dot.className = 'status-dot';
  const labels = {
    disconnected: 'Desconectado',
    connecting: 'Conectando...',
    connected: 'Conectado',
    error: 'Error',
  };
  text.textContent = labels[status] || status;

  if (status === 'connected') dot.classList.add('ok');
  else if (status === 'connecting') dot.classList.add('live');
  else if (status === 'error') dot.classList.add('error');
}

function showMessage(msg, type = 'info') {
  const el = document.getElementById('esp-message');
  if (!el) return;

  if (!msg) {
    el.hidden = true;
    return;
  }

  el.hidden = false;
  el.textContent = msg;
  el.className = 'alert';
  if (type === 'error') el.classList.add('alert-error');
  else if (type === 'ok') el.classList.add('alert-ok');
  else el.classList.add('alert-info');
}

function syncVoltageFromPercentage(percentage) {
  const volt = (percentage / 100) * 48;
  const voltSlider = document.getElementById('volt-slider');
  if (voltSlider) voltSlider.value = String(volt);
  const valVoltage = document.getElementById('val-voltage');
  if (valVoltage) valVoltage.textContent = `${volt.toFixed(1)} V`;
  window.dispatchEvent(new CustomEvent('calsinador:volt-sync', { detail: { volt } }));
}

/** Envía intensidad al ESP — exportado para uso desde main.js (Voltaje objetivo) */
export async function sendEspIntensity(percentage, syncVoltage = false) {
  const pwm = percentageToPwm(percentage);
  syncEspIntensityDisplay(percentage, pwm);

  if (syncVoltage) {
    syncVoltageFromPercentage(percentage);
  }

  if (espState.sending) return { success: false, error: 'Envio en progreso' };

  espState.sending = true;
  const result = await setLedPwm(pwm, percentage);
  espState.sending = false;

  if (result.success) {
    const confirmedPwm = result.pwm ?? pwm;
    const confirmedPct = result.percentage ?? percentage;
    syncEspIntensityDisplay(confirmedPct, confirmedPwm);
    showMessage(`LED actualizado — PWM ${confirmedPwm}`, 'ok');
    onLog(`GET ${result.url ?? '/api/led'} -> LED:${confirmedPwm}`);
    if (espState.connectionStatus !== 'connected') {
      setConnectionStatus('connected');
    }
  } else {
    showMessage(result.error, 'error');
    onLog(`ESP error: ${result.error}`);
    if (espState.connectionStatus === 'connected') {
      setConnectionStatus('error');
    }
  }

  return result;
}

/** Envía frecuencia al ESP — conectado desde main.js (slider Frecuencia) */
export async function sendEspFrequency(frequencyHz) {
  const hz = Math.round(frequencyHz);
  freqState.selectedHz = hz;

  if (!isFrequencyInLabRange(hz)) {
    return { success: false, error: 'Fuera de rango de laboratorio', frequency: hz, skipped: true };
  }

  if (freqState.sending) {
    freqState.pendingHz = hz;
    return { success: false, error: 'Envio de frecuencia en progreso', frequency: hz };
  }

  freqState.pendingHz = hz;
  freqState.sending = true;

  if (import.meta.env.DEV) {
    console.log('[ESP] Enviando frecuencia:', hz, 'Hz');
  }
  onLog(`Enviando frecuencia: ${hz} Hz`);

  const result = await setFrequency(hz);
  freqState.sending = false;

  if (result.success) {
    const confirmed = result.frequency ?? hz;
    freqState.confirmedHz = confirmed;
    freqState.pendingHz = null;
    if (import.meta.env.DEV) {
      console.log('[ESP] Frecuencia confirmada:', confirmed, 'Hz');
    }
    onLog(`Frecuencia confirmada: ${confirmed} Hz`);
    if (espState.connectionStatus !== 'connected') {
      setConnectionStatus('connected');
    }
  } else if (!result.skipped) {
    onLog(`ESP frecuencia error: ${result.error}`);
    if (espState.connectionStatus === 'connected') {
      setConnectionStatus('error');
    }
  }

  if (freqState.pendingHz != null && freqState.pendingHz !== hz) {
    const next = freqState.pendingHz;
    freqState.pendingHz = null;
    sendEspFrequency(next);
  }

  return result;
}

export function scheduleEspFrequency(frequencyHz) {
  const hz = Math.round(frequencyHz);
  freqState.selectedHz = hz;

  if (!isFrequencyInLabRange(hz)) {
    return;
  }

  clearTimeout(freqDebounceTimer);
  freqDebounceTimer = setTimeout(() => {
    sendEspFrequency(hz);
  }, FREQ_DEBOUNCE_MS);
}

function scheduleSend(percentage, syncVoltage = true) {
  syncEspIntensityDisplay(percentage, percentageToPwm(percentage));
  if (syncVoltage) syncVoltageFromPercentage(percentage);

  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    sendEspIntensity(percentage, false);
  }, DEBOUNCE_MS);
}

async function runConnectionTest() {
  const ipInput = document.getElementById('esp-ip-input');
  const ip = ipInput?.value?.trim() ?? espState.ip;
  storeIp(ip);
  espState.ip = ip;

  setConnectionStatus('connecting');
  showMessage('Probando conexion con ESP8266...', 'info');
  onLog(`GET ${getEffectiveBaseUrl()}/api/status`);

  const result = await testConnection();

  if (result.success) {
    setConnectionStatus('connected');
    onLog(`ESP status ok (${result.data?.device ?? 'ESP8266'})`);

    const ledTest = await testLedEndpoint();
    if (ledTest.success) {
      showMessage('ESP-01 conectado — endpoint LED listo', 'ok');
      onLog('GET /api/led?pwm=0 OK');
    } else {
      showMessage(
        'ESP conectado, pero falta GET /api/led?pwm= en el firmware. Vea instrucciones abajo.',
        'error'
      );
      onLog(`ESP /api/led: ${ledTest.error}`);
    }
  } else {
    setConnectionStatus('error');
    showMessage(result.error || 'No fue posible comunicarse con el ESP-01', 'error');
    onLog(`ESP fallo: ${result.error}`);
  }

  return result;
}

function bindEspPanel() {
  const ipInput = document.getElementById('esp-ip-input');
  const slider = document.getElementById('esp-led-slider');
  const urlHint = document.getElementById('esp-config-url');

  if (urlHint) {
    urlHint.textContent = getEffectiveBaseUrl();
  }

  ipInput?.addEventListener('change', () => {
    espState.ip = ipInput.value.trim();
    storeIp(espState.ip);
    setConnectionStatus('disconnected');
    showMessage('');
    if (urlHint) urlHint.textContent = getEffectiveBaseUrl();
    onLog(`ESP IP guardada: ${espState.ip}`);
  });

  ipInput?.addEventListener('blur', () => {
    espState.ip = ipInput.value.trim();
    storeIp(espState.ip);
    if (urlHint) urlHint.textContent = getEffectiveBaseUrl();
  });

  document.getElementById('esp-btn-test')?.addEventListener('click', runConnectionTest);

  slider?.addEventListener('input', () => {
    if (suppressSliderEvent) return;
    const percentage = parseInt(slider.value, 10);
    scheduleSend(percentage, true);
  });

  document.querySelectorAll('[data-esp-pct]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const percentage = parseInt(btn.dataset.espPct, 10);
      clearTimeout(debounceTimer);
      sendEspIntensity(percentage, true);
    });
  });

  document.getElementById('esp-btn-off')?.addEventListener('click', () => {
    clearTimeout(debounceTimer);
    sendEspIntensity(0, true);
  });

  syncEspIntensityDisplay(0, 0);
  setConnectionStatus('disconnected');
}

export function initEspPanel(logCallback) {
  if (typeof logCallback === 'function') onLog = logCallback;

  const host = getEffectiveEspHost();
  espState.ip = host;
  const ipInput = document.getElementById('esp-ip-input');
  if (ipInput) ipInput.value = host;

  bindEspPanel();
  runConnectionTest();
}
