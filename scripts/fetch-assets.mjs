// Package the local MediaPipe runtime; the landmarker is a tracked repository asset.
import { cpSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const dest = join(root, 'public', 'mediapipe-wasm');
const model = join(root, 'public', 'models', 'hand_landmarker.task');
const runtime = [
  'vision_wasm_internal.js',
  'vision_wasm_internal.wasm',
  'vision_wasm_module_internal.js',
  'vision_wasm_module_internal.wasm'
];

function requireFile(path, minBytes = 1) {
  if (!existsSync(path) || !statSync(path).isFile() || statSync(path).size < minBytes) {
    throw new Error(`Required offline tracking asset is missing or incomplete: ${path}`);
  }
}

requireFile(model, 1_000_000);
for (const file of runtime) requireFile(join(source, file));
mkdirSync(dest, { recursive: true });
for (const file of runtime) cpSync(join(source, file), join(dest, file));
process.stdout.write('[assets] MediaPipe WASM and hand model ready for offline use.\n');
