/** Log lines like "2026-12-29T08:00:00.000Z ERROR Backup failed: …": UTC time, level, one line per event. */

export type Level = 'INFO' | 'WARN' | 'ERROR';

/** An error with its stack on one line, or any other value as text */
function text(value: unknown): string {
	const full = value instanceof Error ? (value.stack ?? value.message) : String(value);
	return full.trim().replace(/\s*\n\s*/g, ' | ');
}

export function formatLine(level: Level, message: string, error?: unknown, now = new Date()): string {
	return `${now.toISOString()} ${level} ${text(message)}${error === undefined ? '' : `: ${text(error)}`}`;
}

export const log = {
	info: (message: string) => console.log(formatLine('INFO', message)),
	warn: (message: string) => console.warn(formatLine('WARN', message)),
	error: (message: string, error?: unknown) => console.error(formatLine('ERROR', message, error))
};
