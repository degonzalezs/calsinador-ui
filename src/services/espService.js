import { ESP_BASE_URL, ESP_REQUEST_TIMEOUT_MS, getDefaultEspHost } from '../config/espConfig.js';

const STORAGE_KEY_IP = 'calsinador-esp-ip';
const STORAGE_KEY_ENV_SYNC = 'calsinador-esp-env-sync';

export function percentageToPwm(percentage) {
  return Math.round((percentage * 255) / 100);
}

export function pwmToPercentage(pwm) {
  return Math.round((pwm / 255) * 100);
}

/** Voltaje objetivo 0-48 V → porcentaje 0-100 */
export function voltageToPercentage(voltage) {
  return Math.max(0, Math.min(100, (voltage / 48) * 100));
}

/** Voltaje objetivo 0-48 V → PWM 0-255 */
export function voltageToPwm(voltage) {
  return percentageToPwm(voltageToPercentage(voltage));
}

export function getStoredIp(defaultIp = getDefaultEspHost()) {
  try {
    return localStorage.getItem(STORAGE_KEY_IP) || defaultIp;
  } catch {
    return defaultIp;
  }
}

export function storeIp(ip) {
  try {
    const normalized = ip.trim();
    localStorage.setItem(STORAGE_KEY_IP, normalized);
    localStorage.setItem(STORAGE_KEY_ENV_SYNC, normalized);
  } catch {
    /* localStorage no disponible */
  }
}

function normalizeHost(ip) {
  return ip.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

/** Sincroniza IP guardada cuando cambia VITE_ESP_BASE_URL en .env */
function syncIpWithEnv() {
  const envHost = getDefaultEspHost();
  try {
    const synced = localStorage.getItem(STORAGE_KEY_ENV_SYNC);
    if (synced !== envHost) {
      localStorage.setItem(STORAGE_KEY_IP, envHost);
      localStorage.setItem(STORAGE_KEY_ENV_SYNC, envHost);
      return envHost;
    }
    const stored = localStorage.getItem(STORAGE_KEY_IP);
    return stored?.trim() || envHost;
  } catch {
    return envHost;
  }
}

/** URL base efectiva: .env (si cambió) > localStorage > fallback */
export function getEffectiveBaseUrl() {
  const host = syncIpWithEnv();
  return `http://${normalizeHost(host)}`;
}

export function getEffectiveEspHost() {
  return normalizeHost(syncIpWithEnv());
}

async function fetchWithTimeout(url, options = {}, timeoutMs = ESP_REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function parseJsonResponse(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function clampPwm(pwm) {
  return Math.max(0, Math.min(255, Math.round(pwm)));
}

/** Rango de laboratorio para salida Timer2 en Mega pin 9 */
export const FREQ_MIN_HZ = 20000;
export const FREQ_MAX_HZ = 50000;

export function khzToHz(khz) {
  return Math.round(khz * 1000);
}

export function clampFrequencyHz(hz) {
  return Math.max(FREQ_MIN_HZ, Math.min(FREQ_MAX_HZ, Math.round(hz)));
}

export function isFrequencyInLabRange(hz) {
  const rounded = Math.round(hz);
  return rounded >= FREQ_MIN_HZ && rounded <= FREQ_MAX_HZ;
}

/**
 * GET /api/status — valida comunicación con ESP8266
 */
export async function testConnection(timeoutMs = ESP_REQUEST_TIMEOUT_MS) {
  const base = getEffectiveBaseUrl();
  if (!base) {
    return { success: false, error: 'URL del ESP no configurada' };
  }

  try {
    const response = await fetchWithTimeout(
      `${base}/api/status`,
      { method: 'GET', headers: { Accept: 'application/json' } },
      timeoutMs
    );

    if (!response.ok) {
      return { success: false, error: `Error HTTP ${response.status}` };
    }

    const data = await parseJsonResponse(response);
    if (!data || data.status !== 'ok') {
      return { success: false, error: 'Respuesta JSON inválida del ESP8266' };
    }

    return { success: true, data, baseUrl: base };
  } catch (err) {
    if (err.name === 'AbortError') {
      return { success: false, error: 'Timeout — el ESP8266 no respondió a tiempo' };
    }
    return { success: false, error: 'No fue posible comunicarse con el ESP8266' };
  }
}

/**
 * GET /api/led?pwm=VALOR — envía intensidad PWM al ESP8266
 */
export async function setLedPwm(pwm, percentage, timeoutMs = ESP_REQUEST_TIMEOUT_MS) {
  const base = getEffectiveBaseUrl();
  if (!base) {
    return { success: false, error: 'URL del ESP no configurada' };
  }

  const clampedPwm = clampPwm(pwm);
  const clampedPct = Math.max(0, Math.min(100, Math.round(percentage)));

  try {
    const url = `${base}/api/led?pwm=${clampedPwm}`;
    let response = await fetchWithTimeout(
      url,
      { method: 'GET', headers: { Accept: 'application/json' } },
      timeoutMs
    );

    // Fallback POST: firmware ESP puede registrar solo HTTP_POST
    if (response.status === 404 || response.status === 405) {
      response = await fetchWithTimeout(
        url,
        { method: 'POST', headers: { Accept: 'application/json' } },
        timeoutMs
      );
    }

    if (!response.ok) {
      return {
        success: false,
        error: `Error HTTP ${response.status} al enviar PWM — verifique GET/POST /api/led en el ESP`,
      };
    }

    const data = await parseJsonResponse(response);
    if (!data || data.success !== true) {
      return { success: false, error: 'El ESP8266 no confirmó el cambio de PWM' };
    }

    return {
      success: true,
      data,
      pwm: data.pwm ?? clampedPwm,
      percentage: data.percentage ?? clampedPct,
      url,
    };
  } catch (err) {
    if (err.name === 'AbortError') {
      return { success: false, error: 'Timeout al enviar PWM al ESP8266' };
    }
    const detail = err?.message || String(err);
    if (detail.includes('Failed to fetch') || detail.includes('NetworkError')) {
      return {
        success: false,
        error:
          `El endpoint GET /api/led no responde. Abra ${getEffectiveBaseUrl()}/api/led?pwm=128 en el navegador. Si falla, suba el firmware ESP con ese endpoint y CORS.`,
        cause: detail,
      };
    }
    return { success: false, error: `Error enviando PWM: ${detail}` };
  }
}

/**
 * Verifica si GET /api/led?pwm=0 responde (diagnóstico)
 */
export async function testLedEndpoint(timeoutMs = ESP_REQUEST_TIMEOUT_MS) {
  const base = getEffectiveBaseUrl();
  try {
    let response = await fetchWithTimeout(
      `${base}/api/led?pwm=0`,
      { method: 'GET', headers: { Accept: 'application/json' } },
      timeoutMs
    );
    if (response.status === 404 || response.status === 405) {
      response = await fetchWithTimeout(
        `${base}/api/led?pwm=0`,
        { method: 'POST', headers: { Accept: 'application/json' } },
        timeoutMs
      );
    }
    const data = await parseJsonResponse(response);
    if (response.ok && data?.success === true) {
      return { success: true, data };
    }
    return {
      success: false,
      error: `GET /api/led respondió HTTP ${response.status}. El ESP necesita el handler GET /api/led?pwm=`,
    };
  } catch (err) {
    return {
      success: false,
      error:
        'GET /api/led no disponible. Suba al ESP el firmware con GET /api/led?pwm= (archivo arduino/esp8266/CalsinadorEspServer/)',
    };
  }
}

/**
 * POST /api/frequency { frequency: Hz } — envía frecuencia al ESP8266
 * Fallback GET /api/frequency?hz= para diagnóstico
 */
export async function setFrequency(frequencyHz, timeoutMs = ESP_REQUEST_TIMEOUT_MS) {
  const base = getEffectiveBaseUrl();
  if (!base) {
    return { success: false, error: 'URL del ESP no configurada' };
  }

  const hz = Math.round(frequencyHz);
  if (!isFrequencyInLabRange(hz)) {
    return {
      success: false,
      error: `Frecuencia fuera de rango (${FREQ_MIN_HZ}–${FREQ_MAX_HZ} Hz)`,
      frequency: hz,
    };
  }

  try {
    const postUrl = `${base}/api/frequency`;
    let response = await fetchWithTimeout(
      postUrl,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ frequency: hz }),
      },
      timeoutMs
    );

    if (response.status === 404 || response.status === 405) {
      const getUrl = `${base}/api/frequency?hz=${hz}`;
      response = await fetchWithTimeout(
        getUrl,
        { method: 'GET', headers: { Accept: 'application/json' } },
        timeoutMs
      );
    }

    if (response.status === 400) {
      const data = await parseJsonResponse(response);
      return {
        success: false,
        error: data?.error || 'Frecuencia rechazada por el ESP8266',
        frequency: hz,
      };
    }

    if (!response.ok) {
      return {
        success: false,
        error: `Error HTTP ${response.status} al enviar frecuencia`,
        frequency: hz,
      };
    }

    const data = await parseJsonResponse(response);
    if (!data || data.success !== true) {
      return { success: false, error: 'El ESP8266 no confirmó el cambio de frecuencia', frequency: hz };
    }

    const confirmed = data.frequency ?? hz;
    return {
      success: true,
      data,
      frequency: confirmed,
      url: postUrl,
    };
  } catch (err) {
    if (err.name === 'AbortError') {
      return { success: false, error: 'Timeout al enviar frecuencia al ESP8266', frequency: hz };
    }
    return {
      success: false,
      error: 'No fue posible comunicarse con el ESP8266',
      frequency: hz,
    };
  }
}

export async function setCalcinadorParams(params, timeoutMs = ESP_REQUEST_TIMEOUT_MS) {
  const base = getEffectiveBaseUrl();
  if (!base) {
    return { success: false, error: 'URL del ESP no configurada' };
  }

  try {
    const response = await fetchWithTimeout(
      `${base}/api/calcinador`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(params),
      },
      timeoutMs
    );

    if (!response.ok) {
      return { success: false, error: `Error HTTP ${response.status}` };
    }

    const data = await parseJsonResponse(response);
    return { success: true, data };
  } catch (err) {
    if (err.name === 'AbortError') {
      return { success: false, error: 'Timeout al enviar parámetros del calcinador' };
    }
    return { success: false, error: 'No fue posible enviar parámetros al ESP8266' };
  }
}
