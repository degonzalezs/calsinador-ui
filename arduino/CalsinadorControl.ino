/*
 * Calsinador — Control por Serial
 * Compatible con la interfaz web (Web Serial API)
 *
 * Comando: SET F=32.000 D=3.00 V=24.0 P13=202 P12=202 C=500
 * Respuesta periódica: T=125.3 V=24.0
 *
 * Pines: 12 = PB4, 13 = PB5 (Arduino Uno)
 */

#include <avr/io.h>
#include <avr/interrupt.h>
#include <Arduino.h>

volatile uint16_t FIN_PIN_13   = 202;
volatile uint16_t INICIO_PIN_12 = 250;
volatile uint16_t FIN_PIN_12   = 452;
volatile uint16_t FIN_CICLO    = 500;

float voltajeObjetivo = 24.0f;
float temperatura     = 25.0f;
bool  sistemaActivo   = true;

String serialBuffer;

void aplicarPines()
{
  DDRB |= _BV(DDB4) | _BV(DDB5);
  PORTB &= ~(_BV(PORTB4) | _BV(PORTB5));
  cli();
  TCCR1A = 0;
  TCCR1B = _BV(CS10);
  TCNT1 = 0;
}

void parseSetCommand(const String& cmd)
{
  // SET F=32.000 D=3.00 V=24.0 P13=202 P12=202 C=500
  int cIdx = cmd.indexOf("C=");
  int p13Idx = cmd.indexOf("P13=");
  int p12Idx = cmd.indexOf("P12=");
  int dIdx = cmd.indexOf("D=");
  int vIdx = cmd.indexOf("V=");

  if (cIdx >= 0) FIN_CICLO = cmd.substring(cIdx + 2).toInt();
  if (p13Idx >= 0) FIN_PIN_13 = cmd.substring(p13Idx + 4).toInt();
  if (p12Idx >= 0) {
    uint16_t on12 = cmd.substring(p12Idx + 4).toInt();
    INICIO_PIN_12 = FIN_PIN_13 + (dIdx >= 0 ? (uint16_t)(cmd.substring(dIdx + 2).toFloat() * 1000.0f / 62.5f) : 48);
    FIN_PIN_12 = INICIO_PIN_12 + on12;
  }
  if (vIdx >= 0) voltajeObjetivo = cmd.substring(vIdx + 2).toFloat();

  Serial.println(F("OK parametros aplicados"));
}

void procesarSerial()
{
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n' || c == '\r') {
      if (serialBuffer.length() > 0) {
        if (serialBuffer.startsWith("SET")) parseSetCommand(serialBuffer);
        else if (serialBuffer == "START") sistemaActivo = true;
        else if (serialBuffer == "STOP")  sistemaActivo = false;
        serialBuffer = "";
      }
    } else {
      serialBuffer += c;
    }
  }
}

void enviarTelemetria()
{
  static unsigned long last = 0;
  if (millis() - last < 500) return;
  last = millis();

  // Simular temperatura según voltaje (reemplazar con sensor real)
  float target = 80.0f + voltajeObjetivo * 4.0f;
  temperatura += (target - temperatura) * 0.05f;

  Serial.print(F("T="));
  Serial.print(temperatura, 1);
  Serial.print(F(" V="));
  Serial.println(voltajeObjetivo, 1);
}

void cicloPwm()
{
  TCNT1 = 0;
  PORTB = (PORTB & ~_BV(PORTB4)) | _BV(PORTB5);
  while (TCNT1 < FIN_PIN_13) { procesarSerial(); }
  PORTB &= ~_BV(PORTB5);
  while (TCNT1 < INICIO_PIN_12) { procesarSerial(); }
  PORTB |= _BV(PORTB4);
  while (TCNT1 < FIN_PIN_12) { procesarSerial(); }
  PORTB &= ~_BV(PORTB4);
  while (TCNT1 < FIN_CICLO) { procesarSerial(); }
}

void setup()
{
  Serial.begin(115200);
  aplicarPines();
  Serial.println(F("Calsinador listo"));
}

void loop()
{
  if (sistemaActivo) {
    cicloPwm();
  } else {
    PORTB &= ~(_BV(PORTB4) | _BV(PORTB5));
    procesarSerial();
    enviarTelemetria();
    delay(10);
  }
}
