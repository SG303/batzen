import { describe, expect, it } from 'vitest';
import { de } from './de.ts';
import { failureText, messageText, type Message } from './index.ts';

describe('German months, intervals and times', () => {
	it('labels months, optionally short', () => {
		expect(de.month('2026-03')).toBe('März 2026');
		expect(de.month('2026-03', true)).toBe('Mär 2026');
		expect(de.month('2025-12')).toBe('Dezember 2025');
	});

	it('describes the due months', () => {
		expect(de.due({ interval: 'yearly', dueMonth: 3 })).toBe('fällig im März');
		expect(de.due({ interval: 'quarterly', dueMonth: 2 })).toBe('fällig im Feb, Mai, Aug, Nov');
		expect(de.due({ interval: 'yearly', dueMonth: null })).toBeNull();
	});

	it('describes how long ago something was', () => {
		expect([0, 1, 5, 23, 24, 37].map(de.monthsAgo)).toEqual([
			'diesen Monat',
			'vor einem Monat',
			'vor 5 Monaten',
			'vor 23 Monaten',
			'vor 2 Jahren',
			'vor 3 Jahren'
		]);
	});
});

describe('messages from the server', () => {
	const cases: [Message, string][] = [
		[{ code: 'nameMissing' }, 'Der Name fehlt.'],
		[{ code: 'amountInvalid', example: '49.90' }, 'Gib einen Betrag ein, zum Beispiel 49.90.'],
		[{ code: 'tooManyAttempts', seconds: 60 }, 'Zu viele Fehlversuche. Versuche es in 60 Sekunden wieder.'],
		[{ code: 'passwordTooShort', min: 10 }, 'Das Passwort braucht mindestens 10 Zeichen.'],
		[{ code: 'userExists', username: 'neu' }, 'Den Benutzer «neu» gibt es schon.'],
		[{ code: 'userAdded', username: 'neu' }, 'Benutzer «neu» hinzugefügt.'],
		[{ code: 'exportDamaged', at: 'items[3].name' }, 'Der Export ist unvollständig oder beschädigt (items[3].name).'],
		[{ code: 'dataRestored', day: '2026-10-27', items: 27, incomes: 3, checkIns: 1 }, 'Stand vom 27. Oktober 2026 wiederhergestellt: 27 Posten, 3 Einkommen und 1 Check-in.'],
		[{ code: 'dataRestored', day: null, items: 1, incomes: 1, checkIns: 2 }, 'Stand wiederhergestellt: 1 Posten, 1 Einkommen und 2 Check-ins.'],
		[{ code: 'deletedNamed', name: 'Miete' }, '«Miete» gelöscht'],
		[{ code: 'deletedVersion', from: '2023-01' }, 'Eintrag ab Januar 2023 gelöscht'],
		[{ code: 'deletedCheckIn', asOf: '2023-02' }, 'Check-in Februar 2023 gelöscht']
	];

	it('become text with their values', () => {
		for (const [message, text] of cases) expect(messageText(de, message)).toBe(text);
	});

	it('explain why a form was not saved, with a general reason as fallback', () => {
		expect(failureText(de, { error: { code: 'monthInvalid' } })).toBe('Wähle einen gültigen Monat.');
		expect(failureText(de, undefined)).toBe('Speichern fehlgeschlagen.');
	});
});
