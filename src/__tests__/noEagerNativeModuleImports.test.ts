/**
 * Regression guard for native modules that Expo Go does not bundle.
 *
 * A static `import ... from 'expo-speech-recognition'` runs `requireNativeModule()` while the app
 * is still starting and crashes it with
 * `[runtime not ready]: Error: Cannot find native module 'ExpoSpeechRecognition'`.
 * These modules must only be reached through a lazy, guarded loader.
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

const SRC_DIR = join(__dirname, '..');

/** module → the only file allowed to import it (the lazy loader). */
const LAZY_ONLY: Record<string, string> = {
  'expo-speech-recognition': 'src/services/speechRecognition.ts',
};

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => (line.trimStart().startsWith('//') ? '' : line))
    .join('\n');
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(entry) ? [full] : [];
  });
}

describe('native module imports', () => {
  it('never statically imports an Expo-Go-incompatible native module', () => {
    const offenders: string[] = [];

    for (const file of sourceFiles(SRC_DIR)) {
      const relative = file.replace(SRC_DIR, 'src');
      const contents = stripComments(readFileSync(file, 'utf8'));

      for (const [moduleName, allowedFile] of Object.entries(LAZY_ONLY)) {
        if (relative === allowedFile) continue;
        // Matches `import x from 'm'`, `import { x } from "m"` and `export … from 'm'`.
        const staticImport = new RegExp(`^\\s*(import|export)[^;]*from\\s+['"]${moduleName}['"]`, 'm');
        if (staticImport.test(contents)) {
          const line = contents.split('\n').findIndex((l) => l.includes(moduleName)) + 1;
          offenders.push(`${relative}:${line} -> ${moduleName}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('loads the speech module through require(), guarded by try/catch', () => {
    const loader = readFileSync(join(SRC_DIR, 'services', 'speechRecognition.ts'), 'utf8');
    expect(loader).toContain("require('expo-speech-recognition')");
    expect(loader).toMatch(/try\s*{[\s\S]*require\('expo-speech-recognition'\)[\s\S]*}\s*catch/);
  });
});
