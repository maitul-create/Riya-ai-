import { useCallback, useEffect, useRef, useState } from "react";
import { LanguageMode, VoiceCharacter, VoiceEngine } from "../types/riya";

interface UseRiyaAudioOptions {
  onSilenceDetected?: () => void;
  onSpeechEnded?: () => void;
  onError?: (message: string) => void;
}

function getSupportedRecordingMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return "";
}

function pickFemaleHindiBrowserVoice(language: LanguageMode): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const targetLangPrefix = language === "english" ? "en-IN" : "hi";
  const femaleKeywords = [
    "female",
    "swara",
    "lekha",
    "kalpana",
    "heera",
    "priya",
    "neerja",
    "aditi",
    "kanya",
    "google हिन्दी",
    "hindi",
    "samantha",
    "aria",
    "jenny",
    "zira",
  ];

  const langMatches = voices.filter((v) =>
    v.lang.toLowerCase().startsWith(targetLangPrefix.toLowerCase())
  );
  const pool =
    langMatches.length > 0
      ? langMatches
      : voices.filter((v) => v.lang.toLowerCase().startsWith("hi"));

  const searchPool = pool.length > 0 ? pool : voices;
  const femaleMatch = searchPool.find((v) => {
    const name = v.name.toLowerCase();
    return femaleKeywords.some((kw) => name.includes(kw));
  });

  return femaleMatch || searchPool[0] || null;
}

export function useRiyaAudio(options: UseRiyaAudioOptions = {}) {
  const { onSilenceDetected, onSpeechEnded, onError } = options;

  const [audioEnergy, setAudioEnergy] = useState(0);
  const [frequencyBands, setFrequencyBands] = useState<number[]>(() =>
    new Array(24).fill(0)
  );
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number | null>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const currentObjectUrlRef = useRef<string | null>(null);
  const speechTickerRef = useRef<number | null>(null);

  const onSilenceRef = useRef(onSilenceDetected);
  const onSpeechEndedRef = useRef(onSpeechEnded);
  const onErrorRef = useRef(onError);
  onSilenceRef.current = onSilenceDetected;
  onSpeechEndedRef.current = onSpeechEnded;
  onErrorRef.current = onError;

  const ensureAudioContext = useCallback(async () => {
    if (!audioCtxRef.current) {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new AudioContextCtor();
    }
    if (audioCtxRef.current.state === "suspended") {
      await audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }, []);

  const stopMetering = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (speechTickerRef.current !== null) {
      window.clearInterval(speechTickerRef.current);
      speechTickerRef.current = null;
    }
    setAudioEnergy(0);
    setFrequencyBands(new Array(24).fill(0));
  }, []);

  const stopPlayback = useCallback(() => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current.src = "";
      currentAudioRef.current = null;
    }
    if (currentObjectUrlRef.current) {
      URL.revokeObjectURL(currentObjectUrlRef.current);
      currentObjectUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    stopMetering();
  }, [stopMetering]);

  const stopMicrophoneStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startRecording = useCallback(
    async (enableSilenceAutoStop: boolean): Promise<boolean> => {
      try {
        stopPlayback();
        await ensureAudioContext();

        if (!navigator.mediaDevices?.getUserMedia) {
          onErrorRef.current?.("Microphone access is not supported in this browser.");
          return false;
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        streamRef.current = stream;

        const ctx = audioCtxRef.current!;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.78;
        source.connect(analyser);

        const mimeType = getSupportedRecordingMimeType();
        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

        chunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            chunksRef.current.push(ev.data);
          }
        };

        recorderRef.current = recorder;
        recorder.start(150);
        setIsRecording(true);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const startTime = performance.now();
        let heardVoice = false;
        let lastSoundTime = performance.now();
        let silenceTriggered = false;

        const tick = () => {
          if (!recorderRef.current || recorderRef.current.state !== "recording") {
            return;
          }
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          const bands: number[] = [];
          const step = Math.max(1, Math.floor(dataArray.length / 24));
          for (let i = 0; i < 24; i++) {
            const val = dataArray[Math.min(dataArray.length - 1, i * step)] / 255;
            bands.push(val);
            sum += val;
          }
          const avg = sum / 24;
          setAudioEnergy(Math.min(1, avg * 1.8));
          setFrequencyBands(bands);

          const now = performance.now();
          if (avg > 0.085) {
            heardVoice = true;
            lastSoundTime = now;
          }

          if (
            enableSilenceAutoStop &&
            !silenceTriggered &&
            heardVoice &&
            now - startTime > 900 &&
            now - lastSoundTime > 1450
          ) {
            silenceTriggered = true;
            onSilenceRef.current?.();
            return;
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
        return true;
      } catch (err) {
        stopMicrophoneStream();
        setIsRecording(false);
        const msg =
          err instanceof Error && err.name === "NotAllowedError"
            ? "Microphone permission was denied. Please allow mic access in your browser settings."
            : "Could not access microphone. You can still type your question below.";
        onErrorRef.current?.(msg);
        return false;
      }
    },
    [ensureAudioContext, stopMicrophoneStream, stopPlayback]
  );

  const stopRecording = useCallback((): Promise<{ base64: string; mimeType: string } | null> => {
    return new Promise((resolve) => {
      const recorder = recorderRef.current;
      stopMetering();
      setIsRecording(false);

      if (!recorder || recorder.state === "inactive") {
        stopMicrophoneStream();
        resolve(null);
        return;
      }

      const activeMime = recorder.mimeType || "audio/webm";

      recorder.onstop = async () => {
        stopMicrophoneStream();
        const blob = new Blob(chunksRef.current, { type: activeMime });
        chunksRef.current = [];
        recorderRef.current = null;

        if (blob.size < 800) {
          resolve(null);
          return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
          const result = typeof reader.result === "string" ? reader.result : "";
          const base64 = result.includes(",") ? result.split(",")[1] : result;
          resolve(base64 ? { base64, mimeType: activeMime } : null);
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      };

      try {
        recorder.stop();
      } catch {
        stopMicrophoneStream();
        resolve(null);
      }
    });
  }, [stopMetering, stopMicrophoneStream]);

  const speakWithDeviceVoice = useCallback(
    (text: string, language: LanguageMode) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setIsSpeaking(false);
        onSpeechEndedRef.current?.();
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const chosenVoice = pickFemaleHindiBrowserVoice(language);
      if (chosenVoice) {
        utterance.voice = chosenVoice;
        utterance.lang = chosenVoice.lang;
      } else {
        utterance.lang = language === "english" ? "en-IN" : "hi-IN";
      }
      utterance.pitch = 1.08;
      utterance.rate = 0.98;

      setIsSpeaking(true);
      let phase = 0;
      speechTickerRef.current = window.setInterval(() => {
        phase += 0.35;
        const energy = 0.35 + Math.abs(Math.sin(phase)) * 0.45;
        setAudioEnergy(energy);
        setFrequencyBands(
          Array.from({ length: 24 }, (_, idx) =>
            Math.max(0.12, Math.min(0.95, 0.3 + Math.sin(phase + idx * 0.45) * 0.35 + Math.cos(phase * 1.4 - idx * 0.25) * 0.25))
          )
        );
      }, 60);

      utterance.onend = () => {
        setIsSpeaking(false);
        stopMetering();
        onSpeechEndedRef.current?.();
      };

      utterance.onerror = () => {
        setIsSpeaking(false);
        stopMetering();
        onSpeechEndedRef.current?.();
      };

      window.speechSynthesis.speak(utterance);
    },
    [stopMetering]
  );

  const playBase64Wav = useCallback(
    async (base64Wav: string) => {
      stopPlayback();
      const binary = atob(base64Wav);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: "audio/wav" });
      const url = URL.createObjectURL(blob);
      currentObjectUrlRef.current = url;

      const audio = new Audio(url);
      audio.crossOrigin = "anonymous";
      currentAudioRef.current = audio;
      setIsSpeaking(true);

      let analyser: AnalyserNode | null = null;
      try {
        const ctx = await ensureAudioContext();
        const source = ctx.createMediaElementSource(audio);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.75;
        source.connect(analyser);
        analyser.connect(ctx.destination);
      } catch {
        analyser = null;
      }

      if (analyser) {
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!currentAudioRef.current || currentAudioRef.current.paused) return;
          analyser!.getByteFrequencyData(dataArray);
          let sum = 0;
          const bands: number[] = [];
          const step = Math.max(1, Math.floor(dataArray.length / 24));
          for (let i = 0; i < 24; i++) {
            const val = dataArray[Math.min(dataArray.length - 1, i * step)] / 255;
            bands.push(val);
            sum += val;
          }
          setAudioEnergy(Math.min(1, (sum / 24) * 1.9));
          setFrequencyBands(bands);
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } else {
        let phase = 0;
        speechTickerRef.current = window.setInterval(() => {
          phase += 0.35;
          setAudioEnergy(0.4 + Math.abs(Math.sin(phase)) * 0.4);
          setFrequencyBands(
            Array.from({ length: 24 }, (_, idx) =>
              Math.max(0.15, Math.min(0.9, 0.35 + Math.sin(phase + idx * 0.4) * 0.35))
            )
          );
        }, 60);
      }

      const cleanup = () => {
        setIsSpeaking(false);
        stopMetering();
        if (currentObjectUrlRef.current) {
          URL.revokeObjectURL(currentObjectUrlRef.current);
          currentObjectUrlRef.current = null;
        }
        currentAudioRef.current = null;
      };

      audio.onended = () => {
        cleanup();
        onSpeechEndedRef.current?.();
      };

      audio.onerror = () => {
        cleanup();
        onErrorRef.current?.("Audio playback failed on this device.");
        onSpeechEndedRef.current?.();
      };

      await audio.play();
    },
    [ensureAudioContext, stopMetering, stopPlayback]
  );

  const speak = useCallback(
    async (
      text: string,
      opts: {
        engine: VoiceEngine;
        voiceCharacter: VoiceCharacter;
        language: LanguageMode;
      }
    ) => {
      if (!text.trim()) return;
      stopPlayback();

      if (opts.engine === "device-hi") {
        speakWithDeviceVoice(text, opts.language);
        return;
      }

      try {
        const res = await fetch("/api/riya/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            voiceName: opts.voiceCharacter,
            language: opts.language,
          }),
        });

        const data = (await res.json()) as { audioBase64?: string; error?: string };
        if (!res.ok || !data.audioBase64) {
          throw new Error(data.error || "Failed to generate Hindi speech.");
        }

        await playBase64Wav(data.audioBase64);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Speech synthesis error.";
        onErrorRef.current?.(`${msg} Switched to device Hindi voice for playback.`);
        speakWithDeviceVoice(text, opts.language);
      }
    },
    [playBase64Wav, speakWithDeviceVoice, stopPlayback]
  );

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
    return () => {
      stopPlayback();
      stopMicrophoneStream();
    };
  }, [stopMicrophoneStream, stopPlayback]);

  return {
    audioEnergy,
    frequencyBands,
    isRecording,
    isSpeaking,
    ensureAudioContext,
    startRecording,
    stopRecording,
    speak,
    stopPlayback,
  };
}
