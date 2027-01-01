/**
 * Guards the Expo Go crash:
 *
 *   ERROR [runtime not ready]: Error: Cannot find native module 'ExpoSpeechRecognition'
 *
 * `expo-speech-recognition` is a native module Expo Go does not ship. The loader must swallow the
 * failure and report "unavailable" instead of throwing while the app is starting.
 */
describe('getSpeechRecognition', () => {
  afterEach(() => {
    jest.resetModules();
    jest.dontMock('expo-speech-recognition');
  });

  it('returns null instead of throwing when the native module is missing (Expo Go)', () => {
    jest.doMock('expo-speech-recognition', () => {
      throw new Error("Cannot find native module 'ExpoSpeechRecognition'");
    });

    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { getSpeechRecognition, speechRecognitionAvailable, SPEECH_UNAVAILABLE_MESSAGE } =
      require('../speechRecognition');

    expect(() => getSpeechRecognition()).not.toThrow();
    expect(getSpeechRecognition()).toBeNull();
    expect(speechRecognitionAvailable()).toBe(false);
    expect(SPEECH_UNAVAILABLE_MESSAGE).toContain('development build');
  });

  it('returns the module when this build contains it (dev build / web)', () => {
    const start = jest.fn();
    jest.doMock('expo-speech-recognition', () => ({ ExpoSpeechRecognitionModule: { start } }));

    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { getSpeechRecognition, speechRecognitionAvailable } = require('../speechRecognition');

    expect(speechRecognitionAvailable()).toBe(true);
    expect(getSpeechRecognition()).toMatchObject({ start });
  });

  it('caches the lookup, so the module is required only once', () => {
    const factory = jest.fn(() => ({ ExpoSpeechRecognitionModule: {} }));
    jest.doMock('expo-speech-recognition', factory);

    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { getSpeechRecognition } = require('../speechRecognition');

    getSpeechRecognition();
    getSpeechRecognition();
    expect(factory).toHaveBeenCalledTimes(1);
  });
});
