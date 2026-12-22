// Copyright 2024 Xiaomi Corporation (Apache 2.0). Versão reduzida: só o que o ManhwaVoz usa.
package com.k2fsa.sherpa.onnx;

public class OfflineTts {
    private long ptr;

    public OfflineTts(OfflineTtsConfig config) {
        ptr = newFromFile(config);
        if (ptr == 0) throw new IllegalArgumentException("voz");
    }

    public int getSampleRate() { return getSampleRate(ptr); }

    public GeneratedAudio generate(String text, GenerationConfig config) { return generateWithConfigImpl(ptr, text, config, null); }

    public void release() { if (ptr != 0) { delete(ptr); ptr = 0; } }

    private native void delete(long ptr);
    private native int getSampleRate(long ptr);
    private native GeneratedAudio generateWithConfigImpl(long ptr, String text, GenerationConfig config, OfflineTtsCallback callback);
    private native long newFromFile(OfflineTtsConfig config);
}
