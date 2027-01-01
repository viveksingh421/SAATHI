/**
 * Voice input (expo-speech-recognition) and spoken responses (expo-speech).
 *
 * Speech **recognition** is a native module that Expo Go does not bundle, so it is loaded lazily
 * through `./speechRecognition` — a static import would crash the app at startup with
 * "Cannot find native module 'ExpoSpeechRecognition'". When it is unavailable the hook reports
 * `supported: false` and the assistant stays text-only. `expo-speech` (spoken replies) *is*
 * bundled in Expo Go, so read-aloud keeps working everywhere.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Speech from 'expo-speech';

import {
  SPEECH_UNAVAILABLE_MESSAGE,
  getSpeechRecognition,
  type SpeechErrorEvent,
  type SpeechResultEvent,
} from './speechRecognition';

export type SpeechState = {
  /** Whether the module can be used at all (native module present). */
  supported: boolean;
  listening: boolean;
  transcript: string;
  permissionDenied: boolean;
  error: string | null;
  /** Microphone permission granted. */
  ready: boolean;
  /** Final transcript, ready to be placed in the text input. */
  finalText: string;
};

const ERROR_LABELS: Record<string, string> = {
  'not-allowed': 'Microphone permission was denied. Enable it in your device settings to use voice input.',
  'language-not-supported': 'Voice input is not available in this language on this device.',
  'no-speech': 'No speech was detected. Try again.',
  'service-not-allowed': 'The device speech recogniser is unavailable.',
  busy: 'The speech recogniser is busy. Try again in a moment.',
  network: 'Voice input needs a network connection for this language.',
  'speech-timeout': 'Voice input timed out. Please try again.',
  'too-many-requests': 'Too many voice requests. Please wait a moment.',
};

function errorLabel(code: string): string {
  return ERROR_LABELS[code] ?? 'Voice input could not be used right now. Please type your question.';
}

/** Microphone/speech-recognition permission + live partial transcript handling. */
export function useSpeechInput(locale: string) {
  const recognition = getSpeechRecognition();
  // `expo-speech-recognition` has no usable microphone capture on web either.
  const available = Platform.OS !== 'web' && recognition !== null;

  const [state, setState] = useState<SpeechState>({
    supported: available,
    listening: false,
    transcript: '',
    permissionDenied: false,
    error: Platform.OS === 'web' ? null : available ? null : SPEECH_UNAVAILABLE_MESSAGE,
    ready: false,
    finalText: '',
  });

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Events are subscribed manually: the package's `useSpeechRecognitionEvent` hook touches the
  // native module while rendering, and hooks cannot be called conditionally.
  useEffect(() => {
    if (!recognition?.addListener) return;
    const onResult = recognition.addListener('result', (event: SpeechResultEvent) => {
      if (!mounted.current) return;
      const text = (event?.results ?? []).map((result) => result?.transcript ?? '').join(' ').trim();
      setState((prev) =>
        event?.isFinal
          ? { ...prev, listening: false, transcript: text, finalText: text }
          : { ...prev, transcript: text },
      );
    });
    const onError = recognition.addListener('error', (event: SpeechErrorEvent) => {
      if (!mounted.current) return;
      const code = event?.error ?? 'unknown';
      setState((prev) => ({
        ...prev,
        listening: false,
        error: errorLabel(code),
        permissionDenied: code === 'not-allowed',
      }));
    });
    return () => {
      onResult?.remove?.();
      onError?.remove?.();
    };
  }, [recognition]);

  const refreshPermission = useCallback(async () => {
    const current = getSpeechRecognition();
    if (!current) {
      setState((prev) => ({ ...prev, ready: false, supported: false, error: SPEECH_UNAVAILABLE_MESSAGE }));
      return false;
    }
    try {
      let response = await current.getPermissionsAsync();
      if (!response.granted && current.requestPermissionsAsync) {
        response = await current.requestPermissionsAsync();
      }
      setState((prev) => ({
        ...prev,
        ready: Boolean(response.granted),
        permissionDenied: !response.granted,
        supported: true,
        error: response.granted ? null : prev.error,
      }));
      return Boolean(response.granted);
    } catch {
      setState((prev) => ({ ...prev, ready: false, supported: false }));
      return false;
    }
  }, []);

  useEffect(() => {
    if (available) void refreshPermission();
  }, [available, refreshPermission]);

  const start = useCallback(async () => {
    setState((prev) => ({ ...prev, error: null }));
    const current = getSpeechRecognition();
    const granted = await refreshPermission();
    if (!current || !granted) {
      setState((prev) => ({
        ...prev,
        listening: false,
        permissionDenied: current ? true : prev.permissionDenied,
      }));
      return;
    }
    setState((prev) => ({ ...prev, listening: true, transcript: '', finalText: '', permissionDenied: false }));
    try {
      current.start({
        lang: locale,
        interimResults: true,
        addsPunctuation: true,
        continuous: false,
        requiresOnDeviceRecognition: false,
      });
    } catch {
      setState((prev) => ({
        ...prev,
        listening: false,
        supported: false,
        error: SPEECH_UNAVAILABLE_MESSAGE,
      }));
    }
  }, [locale, refreshPermission]);

  const stop = useCallback(() => {
    try {
      getSpeechRecognition()?.stop();
    } catch {
      // Already stopped.
    }
  }, []);

  const cancel = useCallback(() => {
    try {
      getSpeechRecognition()?.abort();
    } catch {
      // Already stopped.
    }
    setState((prev) => ({ ...prev, listening: false, transcript: '', finalText: '' }));
  }, []);

  const clearFinalText = useCallback(() => {
    setState((prev) => ({ ...prev, finalText: '' }));
  }, []);

  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  return { ...state, start, stop, cancel, clearFinalText, clearError, refreshPermission };
}

/** Spoken responses. `enabled=false` (or unsupported language) simply does nothing. */
export function useSpeechOutput() {
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const stop = useCallback(() => {
    Speech.stop();
    setSpeakingId(null);
  }, []);

  const speak = useCallback((id: string, text: string, language?: string) => {
    Speech.stop();
    if (!language) {
      setSpeakingId(id);
      return;
    }
    setSpeakingId(id);
    Speech.speak(text, {
      language,
      rate: 0.95,
      pitch: 1.0,
      onDone: () => setSpeakingId((current) => (current === id ? null : current)),
      onStopped: () => setSpeakingId((current) => (current === id ? null : current)),
      onError: () => setSpeakingId((current) => (current === id ? null : current)),
    });
  }, []);

  useEffect(() => () => { Speech.stop(); }, []);

  return { speakingId, speak, stop };
}
