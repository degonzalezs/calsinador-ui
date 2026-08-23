/*
 * Arduino Mega 2560 - Calcinador UART (ESP8266)
 *
 * Protocolos UART @ Serial1 115200 (pin 19 RX1):
 *   LED:0..255   -> PWM prueba LED en pin 8
 *   FREQ:20000..50000 -> Timer2, salida cuadrada pin 9
 *
 * Cableado: ESP TX -> Mega pin 19, GND comun
 */

#include <avr/io.h>
#include <stdint.h>

const int LED_PIN = 8;
const int FREQ_PIN = 9;

const uint32_t FREQ_MIN_HZ = 20000;
const uint32_t FREQ_MAX_HZ = 50000;

String rxBuffer = "";
uint32_t rxByteCount = 0;

uint32_t requestedFreqHz = 0;
uint32_t actualFreqHz = 0;

void setup() {
  Serial.begin(115200);
  Serial1.begin(115200);
  delay(800);

  pinMode(LED_PIN, OUTPUT);
  analogWrite(LED_PIN, 0);
  pinMode(FREQ_PIN, OUTPUT);
  digitalWrite(FREQ_PIN, LOW);

  Serial.println(F("=== Mega Calcinador UART listo ==="));
  Serial.println(F("LED: pin 8 (PWM prueba)"));
  Serial.println(F("FREQ: pin 9 (Timer2)"));
  Serial.println(F("Serial1 @ 115200, pin 19 (RX1)"));
  Serial.println(F("================================"));
}

void stopFrequencyOutput() {
  TCCR2A = 0;
  TCCR2B = 0;
  TCNT2 = 0;
  digitalWrite(FREQ_PIN, LOW);
  actualFreqHz = 0;
}

void applyFrequencyHz(uint32_t targetHz) {
  if (targetHz < FREQ_MIN_HZ || targetHz > FREQ_MAX_HZ) {
    Serial.print(F("FREQ fuera de rango: "));
    Serial.println(targetHz);
    return;
  }

  struct PrescalerOption {
    uint8_t csBits;
    uint16_t divisor;
  };

  static const PrescalerOption options[] = {
    {0b001, 1}, {0b010, 8}, {0b011, 32}, {0b100, 64},
    {0b101, 128}, {0b110, 256}, {0b111, 1024}
  };

  uint32_t bestDiff = 0xFFFFFFFFUL;
  uint8_t bestCs = 0;
  uint8_t bestOcr = 0;
  uint32_t bestActual = 0;

  for (uint8_t i = 0; i < sizeof(options) / sizeof(options[0]); i++) {
    uint32_t divisor = options[i].divisor;
    uint32_t ocrPlus1 = F_CPU / (2UL * divisor * targetHz);
    if (ocrPlus1 < 2 || ocrPlus1 > 256) {
      continue;
    }

    uint8_t ocr = (uint8_t)(ocrPlus1 - 1);
    uint32_t actual = F_CPU / (2UL * divisor * (ocr + 1UL));
    uint32_t diff = (actual > targetHz) ? (actual - targetHz) : (targetHz - actual);

    if (diff < bestDiff) {
      bestDiff = diff;
      bestCs = options[i].csBits;
      bestOcr = ocr;
      bestActual = actual;
    }
  }

  if (bestCs == 0) {
    Serial.println(F("Error: no se pudo configurar Timer2"));
    return;
  }

  stopFrequencyOutput();

  pinMode(FREQ_PIN, OUTPUT);
  OCR2A = bestOcr;
  OCR2B = bestOcr;
  // CTC (TOP=OCR2A), toggle OC2B en compare match
  TCCR2A = (1 << COM2B1) | (1 << WGM21);
  TCCR2B = bestCs;

  requestedFreqHz = targetHz;
  actualFreqHz = bestActual;

  Serial.print(F("Frecuencia solicitada: "));
  Serial.print(requestedFreqHz);
  Serial.println(F(" Hz"));
  Serial.print(F("Frecuencia REAL aproximada: "));
  Serial.print(actualFreqHz);
  Serial.println(F(" Hz"));
}

void applyPwm(int pwm) {
  pwm = constrain(pwm, 0, 255);
  analogWrite(LED_PIN, pwm);
  Serial.print(F(">>> PWM LED pin 8: "));
  Serial.println(pwm);
}

void processLine() {
  rxBuffer.trim();
  if (rxBuffer.length() == 0) {
    rxBuffer = "";
    return;
  }

  if (rxBuffer.startsWith(F("LED:"))) {
    applyPwm(rxBuffer.substring(4).toInt());
  } else if (rxBuffer.startsWith(F("FREQ:"))) {
    Serial.print(F("FREQ:"));
    Serial.println(rxBuffer.substring(5));
    applyFrequencyHz((uint32_t)rxBuffer.substring(5).toInt());
  } else {
    Serial.print(F("Ignorado: "));
    Serial.println(rxBuffer);
  }

  rxBuffer = "";
}

void readByte(char c) {
  Serial.write(c);

  if (c == '\n' || c == '\r') {
    processLine();
    return;
  }

  if (c >= 32 && c <= 126) {
    rxBuffer += c;
  }
}

void loop() {
  while (Serial1.available()) {
    rxByteCount++;
    readByte((char)Serial1.read());
  }

  while (Serial.available()) {
    readByte((char)Serial.read());
  }

  static unsigned long lastBeat = 0;
  if (millis() - lastBeat >= 10000) {
    lastBeat = millis();
    Serial.print(F("[heartbeat] RX1 bytes: "));
    Serial.print(rxByteCount);
    if (actualFreqHz > 0) {
      Serial.print(F(" | salida ~"));
      Serial.print(actualFreqHz);
      Serial.print(F(" Hz pin "));
      Serial.println(FREQ_PIN);
    } else {
      Serial.println();
    }
  }
}
