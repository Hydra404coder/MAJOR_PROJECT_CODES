// Convert recordings to normalized mono PCM before transcription.
export async function wavData(blob) {
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    const signal = decoded.getChannelData(0);
    let peak = 0;
    for (const sample of signal) peak = Math.max(peak, Math.abs(sample));
    if (peak < 0.004 || decoded.duration < 0.24) throw Error("quiet");
    const gain = Math.min(8, 0.94 / peak);
    const bytes = new Uint8Array(44 + signal.length * 2);
    const v = new DataView(bytes.buffer);
    function tag(i, s) {
      bytes.set(new TextEncoder().encode(s), i);
    }
    tag(0, "RIFF");
    v.setUint32(4, bytes.length - 8, true);
    tag(8, "WAVEfmt ");
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, decoded.sampleRate, true);
    v.setUint32(28, 2 * decoded.sampleRate, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    tag(36, "data");
    v.setUint32(40, signal.length * 2, true);
    for (let i = 0; i < signal.length; i++)
      v.setInt16(
        44 + i * 2,
        Math.max(-1, Math.min(1, signal[i] * gain)) * 32767,
        true,
      );
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192)
      binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(binary);
  } finally {
    await ctx.close();
  }
}
