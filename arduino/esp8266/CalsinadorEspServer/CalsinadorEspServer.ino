/*
 * ESP8266 ESP-01S — Calcinador
 *
 * Endpoints:
 *   GET  /api/status
 *   GET/POST /api/led?pwm=N        -> UART LED:N
 *   GET/POST /api/frequency        -> UART FREQ:Hz
 *
 * UART hacia Mega @ 115200: ESP TX -> Mega RX1 pin 19
 */

#include <ESP8266WiFi.h>
#include <ESP8266WiFiMulti.h>
#include <ESP8266WebServer.h>

// Red 1 — Dani Gonzalez (IP habitual ~192.168.40.6)
const char* WIFI_SSID_1 = "Dani Gonzalez";
const char* WIFI_PASS_1 = "Previsor1*";

// Red 2 — FAMILIA GONZALEZ GARCIA (IP habitual ~192.168.2.12)
const char* WIFI_SSID_2 = "FAMILIA GONZALEZ GARCIA";
const char* WIFI_PASS_2 = "CAMBIAR_PASSWORD";  // ← pon aqui la clave Wi-Fi de esta red

ESP8266WiFiMulti wifiMulti;

const int FREQ_MIN_HZ = 20000;
const int FREQ_MAX_HZ = 50000;

ESP8266WebServer server(80);

void agregarCors() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type, Accept");
}

void handleStatus() {
  agregarCors();

  String json = "{";
  json += "\"status\":\"ok\",";
  json += "\"device\":\"ESP8266-01S\",";
  json += "\"wifi\":\"connected\",";
  json += "\"ip\":\"";
  json += WiFi.localIP().toString();
  json += "\"";
  json += "}";

  server.send(200, "application/json", json);
}

void handleLed() {
  agregarCors();

  if (!server.hasArg("pwm")) {
    server.send(400, "application/json",
      "{\"success\":false,\"error\":\"Falta parametro pwm\"}");
    return;
  }

  int pwm = constrain(server.arg("pwm").toInt(), 0, 255);
  int pct = (pwm * 100 + 127) / 255;

  Serial.print("LED:");
  Serial.println(pwm);

  String json = "{";
  json += "\"success\":true,";
  json += "\"pwm\":";
  json += String(pwm);
  json += ",\"percentage\":";
  json += String(pct);
  json += "}";

  server.send(200, "application/json", json);
}

int parseFrequencyFromBody() {
  if (server.hasArg("plain")) {
    String body = server.arg("plain");
    int key = body.indexOf("\"frequency\"");
    if (key >= 0) {
      int colon = body.indexOf(':', key);
      if (colon >= 0) {
        return body.substring(colon + 1).toInt();
      }
    }
  }
  if (server.hasArg("frequency")) {
    return server.arg("frequency").toInt();
  }
  if (server.hasArg("hz")) {
    return server.arg("hz").toInt();
  }
  return -1;
}

void handleFrequency() {
  agregarCors();

  int freq = parseFrequencyFromBody();
  if (freq < 0) {
    server.send(400, "application/json",
      "{\"success\":false,\"error\":\"Falta parametro frequency\"}");
    return;
  }

  if (freq < FREQ_MIN_HZ || freq > FREQ_MAX_HZ) {
    server.send(400, "application/json",
      "{\"success\":false,\"error\":\"Frecuencia fuera de rango 20000-50000 Hz\"}");
    return;
  }

  Serial.print("FREQ:");
  Serial.println(freq);

  String json = "{";
  json += "\"success\":true,";
  json += "\"frequency\":";
  json += String(freq);
  json += "}";

  server.send(200, "application/json", json);
}

void handleOptions() {
  agregarCors();
  server.send(204, "text/plain", "");
}

void setup() {
  Serial.begin(115200);
  delay(1000);

  Serial.println();
  Serial.println("INICIANDO ESP8266-01S");

  WiFi.mode(WIFI_STA);
  wifiMulti.addAP(WIFI_SSID_1, WIFI_PASS_1);
  wifiMulti.addAP(WIFI_SSID_2, WIFI_PASS_2);

  Serial.println("Conectando Wi-Fi (Dani Gonzalez o FAMILIA GONZALEZ GARCIA)...");

  int intentos = 0;
  while (wifiMulti.run() != WL_CONNECTED && intentos < 60) {
    delay(500);
    Serial.print(".");
    intentos++;
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("WIFI CONECTADO");
    Serial.print("SSID: ");
    Serial.println(WiFi.SSID());
    Serial.print("IP ESP-01: ");
    Serial.println(WiFi.localIP());
    Serial.print("Gateway: ");
    Serial.println(WiFi.gatewayIP());
    Serial.print("Mascara: ");
    Serial.println(WiFi.subnetMask());
    Serial.print("RSSI: ");
    Serial.print(WiFi.RSSI());
    Serial.println(" dBm");
  } else {
    Serial.println("ERROR: NO SE PUDO CONECTAR A NINGUNA RED WIFI");
  }

  server.on("/api/status", HTTP_GET, handleStatus);
  server.on("/api/status", HTTP_OPTIONS, handleOptions);

  server.on("/api/led", HTTP_GET, handleLed);
  server.on("/api/led", HTTP_POST, handleLed);
  server.on("/api/led", HTTP_OPTIONS, handleOptions);

  server.on("/api/frequency", HTTP_GET, handleFrequency);
  server.on("/api/frequency", HTTP_POST, handleFrequency);
  server.on("/api/frequency", HTTP_OPTIONS, handleOptions);

  server.on("/", HTTP_GET, []() {
    agregarCors();
    String html = "<!DOCTYPE html><html><head><meta charset='UTF-8'>"
      "<title>ESP8266 Calcinador</title></head><body>"
      "<h1>ESP8266 Calcinador</h1>"
      "<p>ESP funcionando correctamente</p><p>IP: ";
    html += WiFi.localIP().toString();
    html += "</p><p><a href='/api/status'>/api/status</a></p>"
      "<p><a href='/api/led?pwm=128'>/api/led?pwm=128</a></p>"
      "<p><a href='/api/frequency?hz=32000'>/api/frequency?hz=32000</a></p>"
      "</body></html>";
    server.send(200, "text/html", html);
  });

  server.begin();
  Serial.println("Servidor HTTP listo");
  Serial.println("  GET /api/led?pwm=0..255");
  Serial.println("  POST /api/frequency { \"frequency\": 32000 }");
}

void loop() {
  server.handleClient();
}
