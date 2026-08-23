/*
 * DIAGNOSTICO - Eco Serial1 (pin 19)
 *
 * Si llamas http://192.168.40.6/api/led?pwm=255
 * y NO ves "LED:255" aqui, el cable ESP TX -> Mega pin 19 esta mal.
 *
 * Subir al Mega, Monitor COM14 @ 115200, pulsa RESET.
 */

void setup() {
  Serial.begin(115200);
  Serial1.begin(115200);
  delay(800);

  Serial.println(F("=== ECO Serial1 (pin 19) ==="));
  Serial.println(F("Abre /api/led?pwm=255 en el navegador"));
  Serial.println(F("Debes ver: LED:255"));
  Serial.println(F("============================"));
}

void loop() {
  while (Serial1.available()) {
    Serial.write(Serial1.read());
  }
}
