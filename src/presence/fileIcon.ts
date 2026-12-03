import { DEFAULT_FILE_ICON, FILE_EXTENSION_ICONS, FILE_NAME_ICONS, LANGUAGE_ID_ICONS } from '../fileIconMap';

export interface FileIconMap {
	defaultIcon: string;
	fileNames: ReadonlyMap<string, string>;
	fileExtensions: ReadonlyMap<string, string>;
	languageIds: ReadonlyMap<string, string>;
}

const MATERIAL_ICONS: FileIconMap = {
	defaultIcon: DEFAULT_FILE_ICON,
	fileNames: FILE_NAME_ICONS,
	fileExtensions: FILE_EXTENSION_ICONS,
	languageIds: LANGUAGE_ID_ICONS,
};

/**
 * Material Icon Theme のアイコン名 (assets/icons/material/<名前>.png) を返す。必ず何かのアイコン名を返す。
 * useFileName が false のときはファイル名と拡張子を見ない。showFileName がオフなのにアイコンからファイル名が推測できてしまうため
 */
export function resolveFileIcon(fileName: string, languageId: string, useFileName: boolean, map: FileIconMap = MATERIAL_ICONS): string {
	if (useFileName) {
		// VS Code のファイルアイコンテーマと同じく、小文字のファイル名、長い拡張子から順に照合する
		const name = fileName.toLowerCase();
		const byName = map.fileNames.get(name);
		if (byName) {
			return byName;
		}
		for (let dot = name.indexOf('.'); dot !== -1; dot = name.indexOf('.', dot + 1)) {
			const byExtension = map.fileExtensions.get(name.slice(dot + 1));
			if (byExtension) {
				return byExtension;
			}
		}
	}
	return map.languageIds.get(languageId) ?? map.defaultIcon;
}
