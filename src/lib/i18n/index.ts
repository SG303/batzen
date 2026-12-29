import { getContext, setContext } from 'svelte';
import { de, type Texts } from './de.ts';
import { en } from './en.ts';

export type { Texts };

/**
 * All languages. Another one is a file with the same keys (like `en: Texts`), entered here;
 * a missing text then fails the type check.
 */
export const languages = { de, en } satisfies Record<string, Texts>;

export type Lang = keyof typeof languages;

export const DEFAULT_LANG: Lang = 'de';

/** The choice per device, see requestLang() in server/lang.ts */
export const LANG_COOKIE = 'lang';

const KEY = Symbol('texts');

/** Sets the language for everything below the root layout. Per request, so never in a global variable. */
export function provideTexts(lang: Lang) {
	setContext(KEY, languages[lang]);
}

/** The texts in the language of this request, while a component is created. */
export function useTexts(): Texts {
	return getContext<Texts>(KEY);
}

type Messages = Texts['messages'];

/** What the server sends instead of a text: the key in `messages`, with the values it needs. */
export type Message = {
	[K in keyof Messages]: Messages[K] extends (values: infer V) => string ? { code: K } & V : { code: K };
}[keyof Messages];

/** The text of a message from the server */
export function messageText(t: Texts, message: Message): string {
	const text = t.messages[message.code] as string | ((values: Message) => string);
	return typeof text === 'function' ? text(message) : text;
}

/** The reason why a form was not saved, from the data of the failed action */
export function failureText(t: Texts, data: { error?: Message } | undefined): string {
	return data?.error ? messageText(t, data.error) : t.common.saveFailed;
}
