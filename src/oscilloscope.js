export class Oscilloscope {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = window.devicePixelRatio || 1;
    this.timeOffset = 0;
    this.running = true;
    this.waveform = null;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setWaveform(waveform) {
    this.waveform = waveform;
  }

  setRunning(running) {
    this.running = running;
  }

  drawGrid() {
    const { ctx, width, height } = this;
    ctx.fillStyle = '#0a0e14';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#1a2332';
    ctx.lineWidth = 1;

    const gridX = 40;
    const gridY = 30;
    for (let x = 0; x <= width; x += gridX) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += gridY) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    ctx.strokeStyle = '#243044';
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();
  }

  drawChannel(yBase, height, data, color, label) {
    const { ctx, width } = this;
    const len = data.length;
    if (len === 0) return;

    const samplesVisible = Math.min(len, 800);
    const start = Math.floor(this.timeOffset) % len;
    const step = width / samplesVisible;

    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();

    let prevY = yBase + height - data[start] * height;
    ctx.moveTo(0, prevY);

    for (let i = 1; i < samplesVisible; i++) {
      const idx = (start + i) % len;
      const x = i * step;
      const y = yBase + height - data[idx] * height;
      ctx.lineTo(x, y);
      prevY = y;
    }
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.font = '600 11px JetBrains Mono, monospace';
    ctx.fillText(label, 8, yBase + 14);
  }

  draw() {
    this.drawGrid();

    if (!this.waveform) {
      this.ctx.fillStyle = '#4a5568';
      this.ctx.font = '14px Outfit, sans-serif';
      this.ctx.fillText('Sin señal — ajuste parámetros', 20, this.height / 2);
      return;
    }

    const channelH = (this.height - 40) / 2;
    this.drawChannel(10, channelH - 10, this.waveform.pin13, '#f59e0b', 'PIN 13 (PB5)');
    this.drawChannel(channelH + 20, channelH - 10, this.waveform.pin12, '#06b6d4', 'PIN 12 (PB4)');

    const { ctx, width, height } = this;
    ctx.fillStyle = '#64748b';
    ctx.font = '10px JetBrains Mono, monospace';
    ctx.fillText(
      `Periodo: ${this.waveform.periodMicros.toFixed(2)} µs`,
      width - 130,
      height - 8
    );
  }

  tick(speed = 2) {
    if (this.running && this.waveform) {
      this.timeOffset += speed;
    }
    this.draw();
  }
}
