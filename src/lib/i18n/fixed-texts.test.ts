import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'svelte/compiler';
import { describe, expect, it } from 'vitest';

/**
 * Finds texts written directly into a component instead of the language files (de.ts): text between
 * tags, attributes people read or hear, and strings in the code that look like German.
 */

/** The same in every language */
const ALLOWED = new Set(['Batzen', '· Batzen', 'CHF', ': CHF']);

/** Attributes and component properties that end up on the screen or in a screen reader */
const READABLE = /^(aria-(label|description|placeholder|roledescription|valuetext)|title|placeholder|alt|label|answer|intro|backLabel)$/;

const WORD = /\p{L}{2,}/u;

/** A string in the code that is text: umlauts, guillemets, or several words starting with a capital */
const looksLikeText = (s: string) => /[äöüÄÖÜ«»]/.test(s) || /^\p{Lu}\p{Ll}+(\s+\p{L}|[.?!…]$)/u.test(s);

type Node = Record<string, unknown> & { type?: string; start: number };

export function fixedTexts(source: string): string[] {
	const found: string[] = [];
	const report = (raw: string, node: Node) => {
		const text = raw.replace(/\s+/g, ' ').trim();
		if (!WORD.test(text) || ALLOWED.has(text)) return;
		found.push(`${source.slice(0, node.start).split('\n').length}: ${text}`);
	};

	const visit = (value: unknown, attribute: string | null) => {
		if (Array.isArray(value)) return value.forEach((v) => visit(v, attribute));
		if (!value || typeof value !== 'object') return;
		const node = value as Node;
		if (node.type === 'ImportDeclaration' || node.type === 'StyleSheet' || node.type === 'Comment') return;
		if (node.type === 'Attribute') attribute = node.name as string;

		const readable = attribute === null || READABLE.test(attribute);
		if (node.type === 'Text' && readable) report(node.data as string, node);
		if (node.type === 'Literal' && typeof node.value === 'string') {
			if (looksLikeText(node.value) || (attribute !== null && readable && /^\p{Lu}/u.test(node.value))) report(node.value, node);
		}
		if (node.type === 'TemplateElement') {
			const { raw } = node.value as { raw: string };
			if (looksLikeText(raw.trim()) || (attribute !== null && readable)) report(raw, node);
		}
		for (const [key, child] of Object.entries(node)) {
			if (!/^(loc|parent|metadata|.*[cC]omments)$/.test(key)) visit(child, attribute);
		}
	};

	const { instance, module, fragment } = parse(source, { modern: true });
	visit([instance?.content, module?.content, fragment], null);
	return found;
}

const src = join(import.meta.dirname, '../..');
const files = (ending: string) => readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith(ending));

describe('texts belong into the language files', () => {
	it('no component has a fixed text', () => {
		const components = files('.svelte');
		expect(components.length).toBeGreaterThan(40);
		const found = components.flatMap((f) => fixedTexts(readFileSync(join(src, f), 'utf8')).map((t) => `${f}:${t}`));
		expect(found, 'Move these texts to src/lib/i18n/de.ts').toEqual([]);
	});

	it('no component shows a message from the server without turning it into text', () => {
		const shown = files('.svelte').flatMap((f) =>
			[...readFileSync(join(src, f), 'utf8').matchAll(/[>}]\s*\{form\??\.\w+\}/g)].map((m) => `${f}: ${m[0]}`)
		);
		expect(shown, 'Use messageText(), otherwise the page shows "[object Object]"').toEqual([]);
	});

	it('no other module has a German text, apart from the content of the budget', () => {
		// Sample data, the names of the first categories and the note in the export are data, not interface
		const data = ['lib/server/sample.ts', 'lib/server/repo.ts', 'routes/(app)/export/+server.ts'];
		const found = files('.ts')
			.filter((f) => !f.endsWith('.test.ts') && !f.startsWith('lib/i18n/') && !data.includes(f))
			.flatMap((f) =>
				readFileSync(join(src, f), 'utf8')
					.replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '')
					.split('\n')
					.filter((line) => /['"`][^'"`]*[äöüÄÖÜ«»]/.test(line))
					.map((line) => `${f}: ${line.trim()}`)
			);
		expect(found, 'Send a code from the server (see Message), or move the text to src/lib/i18n/de.ts').toEqual([]);
	});

	it('notices new fixed texts of every kind', () => {
		const found = (code: string) => fixedTexts(code).map((t) => t.replace(/^\d+: /, ''));
		expect(found('<p>Neuer Text {name}</p>')).toEqual(['Neuer Text']);
		expect(found('<button aria-label="Schliessen" class="btn">{t.common.save}</button>')).toEqual(['Schliessen']);
		expect(found('<input placeholder="z. B. {name}" />')).toEqual([]);
		expect(found('<input placeholder="Betrag {name}" />')).toEqual(['Betrag']);
		expect(found("<p>{open ? 'Alles schliessen' : 'Öffnen'}</p>")).toEqual(['Alles schliessen', 'Öffnen']);
		expect(found("<Topic title={open ? 'Offen' : ''} />")).toEqual(['Offen']);
		expect(found("<script>notify('Gespeichert und geprüft');</script>")).toEqual(['Gespeichert und geprüft']);
		expect(found('<script>const s = `Seit ${year} mehr`;</script>')).toEqual([]);
		expect(found('<p class="Some Class" data-x="Other">{t.x}</p> CHF {amount}')).toEqual([]);
	});
});
