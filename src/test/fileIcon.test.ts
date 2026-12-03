import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import { DEFAULT_FILE_ICON, FILE_EXTENSION_ICONS, FILE_NAME_ICONS, LANGUAGE_ID_ICONS } from '../fileIconMap';
import { FileIconMap, resolveFileIcon } from '../presence/fileIcon';

// テストは out/test/ から実行される
const ICONS_DIR = path.resolve(__dirname, '../../assets/icons');

const MAP: FileIconMap = {
	defaultIcon: 'file',
	fileNames: new Map([['package.json', 'nodejs'], ['dockerfile', 'docker']]),
	fileExtensions: new Map([['test.ts', 'test-ts'], ['ts', 'typescript'], ['json', 'json'], ['env', 'tune']]),
	languageIds: new Map([['typescript', 'typescript'], ['plaintext', 'document']]),
};

suite('fileIcon', () => {
	test('prefers the file name, then the extension, then the languageId, then the default', () => {
		assert.strictEqual(resolveFileIcon('package.json', 'json', true, MAP), 'nodejs');
		assert.strictEqual(resolveFileIcon('data.json', 'plaintext', true, MAP), 'json');
		assert.strictEqual(resolveFileIcon('Untitled-1', 'typescript', true, MAP), 'typescript');
		assert.strictEqual(resolveFileIcon('a.unknown', 'unknown', true, MAP), 'file');
	});

	test('tries the longest extension first', () => {
		assert.strictEqual(resolveFileIcon('a.test.ts', 'typescript', true, MAP), 'test-ts');
		assert.strictEqual(resolveFileIcon('a.b.ts', 'typescript', true, MAP), 'typescript');
	});

	test('ignores case in names and extensions', () => {
		assert.strictEqual(resolveFileIcon('Dockerfile', 'dockerfile', true, MAP), 'docker');
		assert.strictEqual(resolveFileIcon('A.TS', 'typescript', true, MAP), 'typescript');
	});

	test('treats a leading dot as an extension, like VS Code', () => {
		assert.strictEqual(resolveFileIcon('.env', 'dotenv', true, MAP), 'tune');
	});

	test('uses only the languageId when the file name must not be used', () => {
		assert.strictEqual(resolveFileIcon('package.json', 'plaintext', false, MAP), 'document');
		assert.strictEqual(resolveFileIcon('a.test.ts', 'typescript', false, MAP), 'typescript');
		assert.strictEqual(resolveFileIcon('package.json', 'json', false, MAP), 'file');
	});

	test('does not pick up prototype keys', () => {
		assert.strictEqual(resolveFileIcon('constructor', 'constructor', true), DEFAULT_FILE_ICON);
		assert.strictEqual(resolveFileIcon('__proto__', '__proto__', true), DEFAULT_FILE_ICON);
	});

	test('matches the generated Material Icon Theme map', () => {
		assert.strictEqual(resolveFileIcon('package.json', 'json', true), 'nodejs');
		assert.strictEqual(resolveFileIcon('tsconfig.json', 'jsonc', true), 'tsconfig');
		assert.strictEqual(resolveFileIcon('App.tsx', 'typescriptreact', true), 'react_ts');
		assert.strictEqual(resolveFileIcon('Untitled-1', 'typescript', true), 'typescript');
	});

	test('has a PNG in assets/icons for every icon in the map, and the VS Code logo', () => {
		const icons = new Set([DEFAULT_FILE_ICON, ...FILE_NAME_ICONS.values(), ...FILE_EXTENSION_ICONS.values(), ...LANGUAGE_ID_ICONS.values()]);
		const files = [...icons].map((icon) => path.join('material', `${icon}.png`));
		files.push('vscode.png');
		const missing = files.filter((file) => !fs.existsSync(path.join(ICONS_DIR, file)));
		assert.deepStrictEqual(missing, [], 'run npm run generate:icons');
	});
});
