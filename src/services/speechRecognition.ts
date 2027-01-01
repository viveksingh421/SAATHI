/**
 * Lazy access to `expo-speech-recognition`.
 *
 * This is a third-party **native** module that Expo Go does not bundle. Importing it eagerly runs
 * `requireNativeModule('ExpoSpeechRecognition')` while the app is still starting, which throws a
 * fatal `[runtime not ready]: Error: Cannot find native module 'ExpoSpeechRecognition'` before any
 * screen renders. Loading it on demand keeps the app runnable everywhere; when the module is
 * missing, voice input simply reports itself as unsupported.
 */

export type SpeechResultEvent = { isFinal?: boolean; results?: { transcript?: string }[] };
export type SpeechErrorEvent = { error?: string };

export type SpeechRecognitionModule = {
  getPermissionsAsync: () => Promise<{ granted: boolean; canAskAgain?: boolean }>;
  requestPermissionsAsync?: () => Promise<{ granted: boolean }>;
  start: (options: Record<string, unknown>) => void;
  stop: () => void;
  abort: () => void;
  addListener?: (
    event: 'result' | 'error' | 'end' | 'start',
    listener: (payload: SpeechResultEvent & SpeechErrorEvent) => void,
  ) => { remove?: () => void } | void;
};

export const SPEECH_UNAVAILABLE_MESSAGE =
  'Voice input needs a development build — Expo Go does not include the speech module. You can still type your question.';

let cached: SpeechRecognitionModule | null | undefined;

/**
 * Returns the native module, or `null` when this build does not contain it.
 * Never throws: a missing native module must not take the whole app down.
 */
export function getSpeechRecognition(): SpeechRecognitionModule | null {
  if (cached !== undefined) return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('expo-speech-recognition');
    cached = (mod?.ExpoSpeechRecognitionModule ?? null) as SpeechRecognitionModule | null;
  } catch {
    cached = null;
  }
  return cached;
}

/** True when this build can capture speech (a development build, or web). */
export function speechRecognitionAvailable(): boolean {
  return getSpeechRecognition() !== null;
}
