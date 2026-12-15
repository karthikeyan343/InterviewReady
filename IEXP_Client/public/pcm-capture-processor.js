class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.bufferSize = 2048;
    this.buffer = new Float32Array(this.bufferSize);
    this.writeIndex = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0) {
      return true;
    }

    const channelData = input[0];
    if (!channelData || channelData.length === 0) {
      return true;
    }

    for (let i = 0; i < channelData.length; i++) {
      this.buffer[this.writeIndex++] = channelData[i];

      if (this.writeIndex >= this.bufferSize) {
        let sumSquares = 0;
        const int16 = new Int16Array(this.bufferSize);

        for (let j = 0; j < this.bufferSize; j++) {
          const raw = this.buffer[j];
          sumSquares += raw * raw;
          const clamped = raw < -1 ? -1 : raw > 1 ? 1 : raw;
          int16[j] = clamped < 0 ? clamped * 32768 : clamped * 32767;
        }

        const rms = Math.sqrt(sumSquares / this.bufferSize);
        this.port.postMessage(
          { pcmBuffer: int16.buffer, rms },
          [int16.buffer]
        );
        this.writeIndex = 0;
      }
    }

    return true;
  }
}

registerProcessor("pcm-capture-processor", PcmCaptureProcessor);
