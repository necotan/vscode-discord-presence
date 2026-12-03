export interface LanguageInfo {
	name: string;
}

// アイコンはファイル名からも選ぶため、ここには持たない (presence/fileIcon.ts)
export const LANGUAGES: Record<string, LanguageInfo> = {
	astro: { name: 'Astro' },
	bat: { name: 'Batch' },
	c: { name: 'C' },
	cpp: { name: 'C++' },
	csharp: { name: 'C#' },
	css: { name: 'CSS' },
	dart: { name: 'Dart' },
	dockercompose: { name: 'Docker Compose' },
	dockerfile: { name: 'Dockerfile' },
	go: { name: 'Go' },
	html: { name: 'HTML' },
	java: { name: 'Java' },
	javascript: { name: 'JavaScript' },
	javascriptreact: { name: 'JavaScript React' },
	json: { name: 'JSON' },
	jsonc: { name: 'JSON with Comments' },
	kotlin: { name: 'Kotlin' },
	lua: { name: 'Lua' },
	markdown: { name: 'Markdown' },
	php: { name: 'PHP' },
	plaintext: { name: 'Plain Text' },
	powershell: { name: 'PowerShell' },
	python: { name: 'Python' },
	r: { name: 'R' },
	ruby: { name: 'Ruby' },
	rust: { name: 'Rust' },
	sass: { name: 'Sass' },
	scss: { name: 'SCSS' },
	shellscript: { name: 'Shell Script' },
	sql: { name: 'SQL' },
	svelte: { name: 'Svelte' },
	swift: { name: 'Swift' },
	typescript: { name: 'TypeScript' },
	typescriptreact: { name: 'TypeScript React' },
	vue: { name: 'Vue' },
	xml: { name: 'XML' },
	yaml: { name: 'YAML' },
};

export function getLanguage(languageId: string): LanguageInfo {
	// languageId が constructor などのプロトタイプのキーと一致しても誤って拾わないようにする
	return Object.hasOwn(LANGUAGES, languageId) ? LANGUAGES[languageId] : { name: languageId };
}
