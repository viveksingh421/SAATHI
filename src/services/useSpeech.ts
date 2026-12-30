/**
 * Voice input (expo-speech-recognition) and spoken responses (expo-speech).
 * Both degrade gracefully: if the device/OS lacks speech support, the UI keeps working with text.
 */
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';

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
  const [state, setState] = useState<SpeechState>({
    supported: Platform.OS !== 'web',
    listening: false,
    transcript: '',
    permissionDenied: false,
    error: null,
    ready: false,
    finalText: '',
  });

  const refreshPermission = useCallback(async () => {
    try {
      const response = await ExpoSpeechRecognitionModule.getPermissionsAsync();
      setState((prev) => ({
        ...prev,
        ready: Boolean(response.granted),
        permissionDenied: !response.granted,
      }));
      return response.granted;
    } catch {
      setState((prev) => ({ ...prev, ready: false, supported: false }));
      return false;
    }
  }, []);

  useEffect(() => {
    void refreshPermission();
  }, [refreshPermission]);

  useSpeechRecognitionEvent('result', (event) => {
    const text = (event.results ?? []).map((r) => r.transcript).join(' ').trim();
    if (event.isFinal) {
      setState((prev) => ({ ...prev, listening: false, transcript: text, finalText: text }));
      return;
    }
    setState((prev) => ({ ...prev, transcript: text }));
  });

  useSpeechRecognitionEvent('error', (event) => {
    const code = (event as unknown as { error?: string }).error ?? 'unknown';
    setState((prev) => ({
      ...prev,
      listening: false,
      error: errorLabel(code),
      permissionDenied: code === 'not-allowed',
    }));
  });

  const start = useCallback(async () => {
    setState((prev) => ({ ...prev, error: null }));
    const granted = await refreshPermission();
    if (!granted) {
      setState((prev) => ({ ...prev, permissionDenied: true, listening: false }));
      return;
    }
    setState((prev) => ({ ...prev, listening: true, transcript: '', finalText: '', permissionDenied: false }));
    try {
      ExpoSpeechRecognitionModule.start({
        lang: locale,
        interimResults: true,
        addsPunctuation: true,
        continuous: false,
        requiresOnDeviceRecognition: false,
      });
    } catch {
      setState((prev) => ({ ...prev, listening: false, supported: false }));
    }
  }, [locale, refreshPermission]);

  const stop = useCallback(() => {
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {
      // Already stopped.
    }
  }, []);

  const cancel = useCallback(() => {
    try {
      ExpoSpeechRecognitionModule.abort();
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
