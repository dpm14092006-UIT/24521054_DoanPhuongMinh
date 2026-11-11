import { useCallback, useEffect, useRef, useState } from 'react';
import { PADS } from '../data/pads.js';

export function useDrumAudio() {
  const engineRef = useRef(null);
  const statusRef = useRef('idle');
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [levelDb, setLevelDb] = useState(-60);

  const setAudioStatus = useCallback((nextStatus) => {
    statusRef.current = nextStatus;
    setStatus(nextStatus);
  }, []);

  const startAudio = useCallback(async () => {
    if (statusRef.current === 'loading' || statusRef.current === 'ready') return;

    setAudioStatus('loading');
    setError('');

    try {
      let engine = engineRef.current;
      if (!engine) {
        const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextConstructor) throw new Error('Web Audio API is not available in this browser.');

        const context = new AudioContextConstructor();
        const master = context.createGain();
        const analyser = context.createAnalyser();
        master.gain.value = 0.7;
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.72;
        master.connect(analyser);
        analyser.connect(context.destination);
        engine = { context, master, analyser, buffers: new Map() };
        engineRef.current = engine;
      }

      if (engine.context.state === 'suspended') await engine.context.resume();

      const entries = await Promise.all(PADS.map(async (pad) => {
        const response = await fetch(pad.file);
        if (!response.ok) throw new Error(`Unable to load drum sample: ${pad.file}`);
        const buffer = await engine.context.decodeAudioData(await response.arrayBuffer());
        return [pad.id, buffer];
      }));

      engine.buffers = new Map(entries);
      setAudioStatus('ready');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Unable to start audio.';
      setError(message);
      setAudioStatus('error');
    }
  }, [setAudioStatus]);

  const playPad = useCallback((id) => {
    const engine = engineRef.current;
    const pad = PADS.find((item) => item.id === id);
    const buffer = engine?.buffers.get(id);
    if (!engine || !pad || !buffer) return;

    const source = engine.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pad.playbackRate;
    source.connect(engine.master);
    source.addEventListener('ended', () => source.disconnect(), { once: true });
    source.start();
  }, []);

  useEffect(() => {
    if (status !== 'ready') return undefined;

    const analyser = engineRef.current?.analyser;
    if (!analyser) return undefined;

    const samples = new Float32Array(analyser.fftSize);
    let frameId = 0;
    let lastUpdate = 0;

    const updateMeter = (timestamp) => {
      if (timestamp - lastUpdate >= 100) {
        analyser.getFloatTimeDomainData(samples);
        let squareSum = 0;
        for (const sample of samples) squareSum += sample * sample;
        const rms = Math.sqrt(squareSum / samples.length);
        const db = 20 * Math.log10(Math.max(rms, 0.001));
        setLevelDb(Math.round(Math.max(-60, Math.min(0, db))));
        lastUpdate = timestamp;
      }
      frameId = requestAnimationFrame(updateMeter);
    };

    frameId = requestAnimationFrame(updateMeter);
    return () => cancelAnimationFrame(frameId);
  }, [status]);

  useEffect(() => () => {
    const context = engineRef.current?.context;
    if (context && context.state !== 'closed') context.close();
    engineRef.current = null;
  }, []);

  return { status, error, levelDb, startAudio, playPad };
}
