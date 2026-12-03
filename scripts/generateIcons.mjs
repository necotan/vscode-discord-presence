// Discord は SVG の画像 URL を表示できないため、Material Icon Theme と devicon の SVG を PNG に変換して assets/icons/ に置き、
// ファイル名からアイコンを選ぶ対応表 src/fileIconMap.ts を書き出す (docs/requirements.md §6.3)。
// 依存パッケージを増やさないよう、インストール済みの Chrome（または Edge）をヘッドレスで起動し、DevTools Protocol で描画する
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix, resolve } from 'node:path';

const MATERIAL_VERSION = '5.40.0';
const MATERIAL_BASE_URL = `https://cdn.jsdelivr.net/npm/material-icon-theme@${MATERIAL_VERSION}`;
const DEVICON_VERSION = 'v2.17.0';
const DEVICON_BASE_URL = `https://cdn.jsdelivr.net/gh/devicons/devicon@${DEVICON_VERSION}`;

// Discord が角を丸めて表示しても欠けないよう、どちらも 1/16 ずつ余白を取る
const MATERIAL_SIZE = 256;
const MATERIAL_ICON_SIZE = 224;
const LOGO_SIZE = 512;
const LOGO_ICON_SIZE = 448;

const ICONS_DIR = resolve('assets/icons');
const MATERIAL_DIR = join(ICONS_DIR, 'material');
const MAP_FILE = resolve('src/fileIconMap.ts');
const FETCH_CONCURRENCY = 8;
const BROWSER_START_TIMEOUT_MS = 20_000;
const POLL_MS = 200;

const BROWSER_CANDIDATES = [
	process.env.CHROME_PATH,
	'C:/Program Files/Google/Chrome/Application/chrome.exe',
	'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];

function findBrowser() {
	const browser = BROWSER_CANDIDATES.find((candidate) => candidate && existsSync(candidate));
	if (!browser) {
		throw new Error('Chrome or Edge was not found. Set CHROME_PATH.');
	}
	return browser;
}

async function fetchText(url) {
	const response = await fetch(url);
	if (!response.ok) {
		throw new Error(`${response.status} ${url}`);
	}
	return response.text();
}

async function mapConcurrent(items, limit, fn) {
	const results = new Array(items.length);
	let next = 0;
	const worker = async () => {
		while (next < items.length) {
			const index = next++;
			results[index] = await fn(items[index]);
		}
	};
	await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
	return results;
}

// VS Code はファイル名と拡張子を小文字にして照合するため、キーも小文字にそろえる。
// 小文字にして重なったキーは先に出てきたほうを残す
function lowerKeys(record) {
	const result = new Map();
	for (const [key, icon] of Object.entries(record ?? {})) {
		const lower = key.toLowerCase();
		if (!result.has(lower)) {
			result.set(lower, icon);
		}
	}
	return result;
}

function buildMap(theme) {
	return {
		file: theme.file,
		fileNames: lowerKeys(theme.fileNames),
		fileExtensions: lowerKeys(theme.fileExtensions),
		languageIds: new Map(Object.entries(theme.languageIds ?? {})),
	};
}

function usedIcons(map) {
	return [...new Set([map.file, ...map.fileNames.values(), ...map.fileExtensions.values(), ...map.languageIds.values()])].sort();
}

function formatEntries(map) {
	const entries = [...map.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
	return entries.map(([key, icon]) => `\t[${JSON.stringify(key)}, ${JSON.stringify(icon)}],`).join('\n');
}

function writeMap(map) {
	// オブジェクトリテラルにすると __proto__ などのキーがプロトタイプとして解釈されるため、Map で持つ
	writeFileSync(MAP_FILE, `// npm run generate:icons が Material Icon Theme ${MATERIAL_VERSION} の dist/material-icons.json から生成する。手で編集しない
// キーは小文字 (docs/requirements.md §6.2)

export const DEFAULT_FILE_ICON = ${JSON.stringify(map.file)};

export const FILE_NAME_ICONS: ReadonlyMap<string, string> = new Map([
${formatEntries(map.fileNames)}
]);

export const FILE_EXTENSION_ICONS: ReadonlyMap<string, string> = new Map([
${formatEntries(map.fileExtensions)}
]);

export const LANGUAGE_ID_ICONS: ReadonlyMap<string, string> = new Map([
${formatEntries(map.languageIds)}
]);
`);
}

async function waitFor(check, message) {
	const deadline = Date.now() + BROWSER_START_TIMEOUT_MS;
	while (Date.now() < deadline) {
		const value = check();
		if (value) {
			return value;
		}
		await new Promise((resolveWait) => setTimeout(resolveWait, POLL_MS));
	}
	throw new Error(message);
}

class Renderer {
	static async launch(browserPath, workDir) {
		const profile = join(workDir, 'profile');
		const browser = spawn(browserPath, [
			'--headless=new',
			'--disable-gpu',
			'--hide-scrollbars',
			'--no-first-run',
			'--no-default-browser-check',
			// ポートを 0 にすると空いているポートが選ばれ、DevToolsActivePort に書き出される
			'--remote-debugging-port=0',
			// 普段使っているブラウザのプロファイルに触れないよう使い捨てのプロファイルで起動する
			`--user-data-dir=${profile}`,
			'about:blank',
		], { stdio: 'ignore' });
		try {
			const portFile = join(profile, 'DevToolsActivePort');
			// 1 行目がポート、2 行目がブラウザの WebSocket のパス。書きかけを読まないよう 2 行そろうまで待つ
			const [port, path] = await waitFor(() => {
				const lines = existsSync(portFile) ? readFileSync(portFile, 'utf8').trim().split('\n') : [];
				return lines.length === 2 && lines;
			}, 'The browser did not open the DevTools port');
			const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`);
			await new Promise((resolveOpen, reject) => {
				socket.addEventListener('open', resolveOpen, { once: true });
				socket.addEventListener('error', () => reject(new Error('Could not connect to the DevTools port')), { once: true });
			});
			const renderer = new Renderer(browser, socket);
			await renderer.openPage();
			return renderer;
		} catch (error) {
			browser.kill();
			throw error;
		}
	}

	constructor(browser, socket) {
		this.browser = browser;
		this.socket = socket;
		this.nextId = 1;
		this.pending = new Map();
		this.size = 0;
		socket.addEventListener('message', (event) => {
			const message = JSON.parse(event.data);
			const callback = message.id && this.pending.get(message.id);
			if (callback) {
				this.pending.delete(message.id);
				if (message.error) {
					callback.reject(new Error(message.error.message));
				} else {
					callback.resolve(message.result);
				}
			}
		});
	}

	send(method, params = {}, sessionId) {
		const id = this.nextId++;
		this.socket.send(JSON.stringify({ id, method, params, sessionId }));
		return new Promise((resolveSend, reject) => this.pending.set(id, { resolve: resolveSend, reject }));
	}

	async openPage() {
		const { targetId } = await this.send('Target.createTarget', { url: 'about:blank' });
		({ sessionId: this.sessionId } = await this.send('Target.attachToTarget', { targetId, flatten: true }));
		await this.page('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
		await this.evaluate(`document.documentElement.innerHTML = '<head><style>'
			+ 'html, body { margin: 0; width: 100%; height: 100%; background: transparent; }'
			+ 'body { display: flex; align-items: center; justify-content: center; }'
			+ 'img { object-fit: contain; }'
			+ '</style></head><body><img></body>'`);
	}

	page(method, params) {
		return this.send(method, params, this.sessionId);
	}

	async evaluate(expression) {
		const { exceptionDetails } = await this.page('Runtime.evaluate', { expression, awaitPromise: true });
		if (exceptionDetails) {
			throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
		}
	}

	async render(svg, size, iconSize) {
		if (size !== this.size) {
			await this.page('Emulation.setDeviceMetricsOverride', { width: size, height: size, deviceScaleFactor: 1, mobile: false });
			this.size = size;
		}
		const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
		// 前のアイコンが写り込まないよう、新しい画像のデコードが終わってから撮影する
		await this.evaluate(`(async () => {
			const img = document.querySelector('img');
			img.style.width = img.style.height = '${iconSize}px';
			img.src = ${JSON.stringify(dataUrl)};
			await img.decode();
		})()`);
		const { data } = await this.page('Page.captureScreenshot', { format: 'png' });
		return Buffer.from(data, 'base64');
	}

	async close() {
		try {
			await this.send('Browser.close');
		} catch {
			this.browser.kill();
		}
		this.socket.close();
		await new Promise((resolveExit) => (this.browser.exitCode === null ? this.browser.once('exit', resolveExit) : resolveExit()));
	}
}

async function main() {
	const theme = JSON.parse(await fetchText(`${MATERIAL_BASE_URL}/dist/material-icons.json`));
	const map = buildMap(theme);
	const icons = usedIcons(map);
	const svgs = await mapConcurrent(icons, FETCH_CONCURRENCY, (icon) => {
		const iconPath = theme.iconDefinitions[icon]?.iconPath;
		if (!iconPath) {
			throw new Error(`material-icons.json has no iconPath for "${icon}"`);
		}
		return fetchText(`${MATERIAL_BASE_URL}/icons/${posix.basename(iconPath)}`);
	});
	const logoSvg = await fetchText(`${DEVICON_BASE_URL}/icons/vscode/vscode-original.svg`);
	// MIT ライセンスは複製物に著作権表示と許諾文を含めることを求めるため、変換した画像と一緒に置く
	const materialLicense = await fetchText(`${MATERIAL_BASE_URL}/LICENSE`);
	const deviconLicense = await fetchText(`${DEVICON_BASE_URL}/LICENSE`);

	// 対応表から外れたアイコンが残らないよう作り直す
	rmSync(MATERIAL_DIR, { recursive: true, force: true });
	mkdirSync(MATERIAL_DIR, { recursive: true });
	for (const name of readdirSync(ICONS_DIR)) {
		if (name.endsWith('.png') && name !== 'vscode.png') {
			rmSync(join(ICONS_DIR, name));
		}
	}

	const workDir = mkdtempSync(join(tmpdir(), 'generate-icons-'));
	let renderer;
	try {
		renderer = await Renderer.launch(findBrowser(), workDir);
		for (const [index, icon] of icons.entries()) {
			writeFileSync(join(MATERIAL_DIR, `${icon}.png`), await renderer.render(svgs[index], MATERIAL_SIZE, MATERIAL_ICON_SIZE));
		}
		writeFileSync(join(ICONS_DIR, 'vscode.png'), await renderer.render(logoSvg, LOGO_SIZE, LOGO_ICON_SIZE));
	} finally {
		await renderer?.close();
		// ブラウザの補助プロセスが終了直後もプロファイルを掴んでいて EPERM になることがあるため、待って再試行する
		try {
			rmSync(workDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
		} catch (error) {
			console.warn(`Could not remove ${workDir}: ${error.message}`);
		}
	}

	writeFileSync(join(MATERIAL_DIR, 'LICENSE-material-icon-theme.txt'), materialLicense);
	writeFileSync(join(ICONS_DIR, 'LICENSE-devicon.txt'), deviconLicense);
	writeMap(map);
	console.log(`${icons.length} file icons, vscode.png, and src/fileIconMap.ts`);
}

await main();
