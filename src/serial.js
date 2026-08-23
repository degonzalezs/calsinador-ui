export class SerialConnection {
  constructor(onData, onStatus) {
    this.port = null;
    this.reader = null;
    this.writer = null;
    this.onData = onData;
    this.onStatus = onStatus;
    this.connected = false;
  }

  get supported() {
    return 'serial' in navigator;
  }

  async connect(baudRate = 115200) {
    if (!this.supported) {
      this.onStatus('Web Serial no disponible en este navegador', 'warn');
      return false;
    }

    try {
      this.port = await navigator.serial.requestPort();
      await this.port.open({ baudRate });
      this.writer = this.port.writable.getWriter();
      this.connected = true;
      this.onStatus('Conectado al Arduino', 'ok');
      this.readLoop();
      return true;
    } catch (err) {
      if (err.name !== 'NotFoundError') {
        this.onStatus(`Error de conexión: ${err.message}`, 'error');
      }
      return false;
    }
  }

  async disconnect() {
    this.connected = false;
    if (this.reader) {
      try {
        await this.reader.cancel();
      } catch (_) {}
      this.reader = null;
    }
    if (this.writer) {
      try {
        this.writer.releaseLock();
      } catch (_) {}
      this.writer = null;
    }
    if (this.port) {
      try {
        await this.port.close();
      } catch (_) {}
      this.port = null;
    }
    this.onStatus('Desconectado', 'neutral');
  }

  async readLoop() {
    while (this.port?.readable && this.connected) {
      this.reader = this.port.readable.getReader();
      try {
        while (this.connected) {
          const { value, done } = await this.reader.read();
          if (done) break;
          const text = new TextDecoder().decode(value);
          this.onData(text);
        }
      } catch (err) {
        if (this.connected) this.onStatus(`Lectura: ${err.message}`, 'error');
      } finally {
        this.reader.releaseLock();
      }
    }
  }

  async send(command) {
    if (!this.writer || !this.connected) {
      this.onStatus('No conectado — comando en cola local', 'warn');
      return false;
    }
    const data = new TextEncoder().encode(`${command}\n`);
    await this.writer.write(data);
    return true;
  }

  /** Protocol: F=freq_khz,D=dead_us,V=voltage,P13=on,P12=on,C=cycle */
  buildCommand(params) {
    const freq = (1_000_000 / ((params.finCiclo * 62.5) / 1000)) / 1000;
    const dead = ((params.inicioPin12 - params.finPin13) * 62.5) / 1000;
    return `SET F=${freq.toFixed(3)} D=${dead.toFixed(2)} V=${params.voltaje} P13=${params.finPin13} P12=${params.finPin12 - params.inicioPin12} C=${params.finCiclo}`;
  }
}

export function parseTelemetry(text) {
  const result = {};
  const tempMatch = text.match(/T[=:]?\s*([\d.]+)/i);
  const voltMatch = text.match(/V[=:]?\s*([\d.]+)/i);
  if (tempMatch) result.temperatura = parseFloat(tempMatch[1]);
  if (voltMatch) result.voltaje = parseFloat(voltMatch[1]);
  return result;
}
