import * as assert from 'assert';
import { getLanguage } from '../languages';

suite('languages', () => {
	test('returns the display name for a known languageId', () => {
		assert.deepStrictEqual(getLanguage('typescriptreact'), { name: 'TypeScript React' });
	});

	test('falls back to the languageId', () => {
		assert.deepStrictEqual(getLanguage('fortran-modern'), { name: 'fortran-modern' });
	});

	test('does not pick up prototype keys', () => {
		assert.deepStrictEqual(getLanguage('constructor'), { name: 'constructor' });
	});
});
