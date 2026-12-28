// Packs the extension for the Chrome Web Store: dist/subtitle-it-yourself-<version>.zip with exactly
// what is in extension/. Needs the zip command.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(path.join(root, 'extension/manifest.json'), 'utf8'));
const own = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
if (manifest.version !== own.version) throw new Error(`manifest.json says ${manifest.version}, package.json says ${own.version}`);

const zip = path.join(root, `dist/subtitle-it-yourself-${manifest.version}.zip`);
mkdirSync(path.dirname(zip), { recursive: true });
rmSync(zip, { force: true });
execFileSync('zip', ['-qrX', zip, '.', '-x', '.*', '*/.*'], { cwd: path.join(root, 'extension') });
console.log(execFileSync('unzip', ['-l', zip], { encoding: 'utf8' }));
