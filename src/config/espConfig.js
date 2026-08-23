/**
 * Punto único de configuración del ESP8266.
 * Override con VITE_ESP_BASE_URL en .env
 *
 * Redes conocidas (DHCP — la IP puede variar; usar /api/status para confirmar):
 *   Dani Gonzalez              → ~192.168.40.6
 *   FAMILIA GONZALEZ GARCIA      → ~192.168.2.12
 */
export const ESP_KNOWN_HOSTS = {
  daniGonzalez: '192.168.40.6',
  familiaGonzalez: '192.168.2.12',
};

/** URL por defecto si no hay .env ni localStorage (red actual: Familia) */
export const ESP_BASE_URL =
  import.meta.env.VITE_ESP_BASE_URL || `http://${ESP_KNOWN_HOSTS.familiaGonzalez}`;

export const ESP_REQUEST_TIMEOUT_MS = 3000;

export function getDefaultEspHost() {
  try {
    return new URL(ESP_BASE_URL).hostname;
  } catch {
    return ESP_KNOWN_HOSTS.familiaGonzalez;
  }
}
