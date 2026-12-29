import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { and, eq, gte, sql } from 'drizzle-orm';
import type { Message } from '#lib/i18n/index.ts';
import { db, schema } from './db';

/**
 * Undo for the last deletion of a session. The rows a deletion removes or changes (its history, links
 * from other entries) are kept in memory only: nothing is marked in the database, and after ten
 * minutes, a restart or the next deletion nothing is left of them.
 */

/** Every table a deletion can touch, parents before children so rows can be put back in this order */
const TABLES = {
	categories: schema.categories,
	assets: schema.assets,
	items: schema.items,
	itemVersions: schema.itemVersions,
	incomeSources: schema.incomeSources,
	incomeVersions: schema.incomeVersions,
	assetVersions: schema.assetVersions,
	goals: schema.goals,
	scenarios: schema.scenarios,
	checkIns: schema.checkIns
};
type Name = keyof typeof TABLES;
type Row = { id: number } & Record<string, unknown>;

interface Deletion {
	token: string;
	/** What was deleted */
	label: Message;
	removed: { table: Name; row: Row }[];
	/** Rows that stayed but lost something, such as a link: the changed columns before and after */
	changed: { table: Name; id: number; before: Partial<Row>; after: Partial<Row> }[];
	/** Expected rows after deleting the last category, initially empty */
	replacementCategories?: Map<number, Row>;
	timer: NodeJS.Timeout;
}

const KEEP_FOR = 10 * 60 * 1000;
const deletions = new Map<string, Deletion>();

const names = Object.keys(TABLES) as Name[];
const read = (name: Name) =>
	new Map((db.select().from(TABLES[name]).all() as Row[]).map((row) => [row.id, row]));

/** Runs a deletion and remembers how to take it back. Nothing is remembered if it changed nothing. */
export function undoable<T>(sessionId: string, label: Message, run: () => T): T {
	const before = names.map(read);
	const result = run();
	const removed: Deletion['removed'] = [];
	const changed: Deletion['changed'] = [];
	names.forEach((table, i) => {
		const now = read(table);
		for (const row of before[i].values()) {
			const left = now.get(row.id);
			if (!left) {
				removed.push({ table, row });
				continue;
			}
			const columns = Object.keys(row).filter((key) => row[key] !== left[key]);
			if (columns.length) {
				const pick = (r: Row) => Object.fromEntries(columns.map((key) => [key, r[key]]));
				changed.push({ table, id: row.id, before: pick(row), after: pick(left) });
			}
		}
	});
	if (!removed.length && !changed.length) return result;

	dropUndo(sessionId);
	deletions.set(sessionId, {
		token: randomUUID(),
		label,
		removed,
		changed,
		replacementCategories: removed.some((r) => r.table === 'categories') && !read('categories').size ? new Map() : undefined,
		timer: setTimeout(() => deletions.delete(sessionId), KEEP_FOR).unref()
	});
	return result;
}

/** The deletion this session can still take back, for the message in the layout */
export function pendingUndo(sessionId: string): { token: string; label: Message } | null {
	const deletion = deletions.get(sessionId);
	return deletion ? { token: deletion.token, label: deletion.label } : null;
}

const isRunning = (sessionId: string) =>
	!!db.select({ id: schema.sessions.id }).from(schema.sessions).where(and(eq(schema.sessions.id, sessionId), gte(schema.sessions.expiresAt, Date.now()))).get();

class Conflict extends Error {}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Remember only the first set of defaults created after each deletion, including their IDs. */
export function rememberDefaultCategories() {
	for (const deletion of deletions.values()) {
		if (deletion.replacementCategories?.size === 0) deletion.replacementCategories = read('categories');
	}
}

/** Items added in scenarios whose category does not exist: the JSON has no foreign key that would fail */
const lostScenarioCategories = (tx: Transaction) =>
	tx.get<{ count: number }>(sql`
		select count(*) as count
		from scenarios, json_each(case when json_valid(changes) then changes else '[]' end) as change
		where change.value ->> 'type' = 'addItem'
			and change.value ->> 'categoryId' not in (select id from categories)
	`)!.count;

/**
 * Puts everything back exactly as it was. `gone`: there is nothing to take back any more; `conflict`:
 * something it belongs to has changed since, then nothing is written.
 */
export function undo(sessionId: string, token: string): 'restored' | 'gone' | 'conflict' {
	const [owner, deletion] = [...deletions].find(([, d]) => d.token === token) ?? [];
	// Only the own session, or one that has ended: after logging in again it is a new one
	if (!owner || !deletion || (owner !== sessionId && isRunning(owner))) return 'gone';
	dropUndo(owner);
	try {
		db.transaction((tx) => {
			const lost = lostScenarioCategories(tx);
			if (deletion.replacementCategories) {
				if (!isDeepStrictEqual(read('categories'), deletion.replacementCategories)) throw new Conflict();
				tx.delete(schema.categories).run();
			}
			for (const { table, row } of deletion.removed) {
				if (table === 'categories') {
					// Categories moved in the meantime are numbered without a gap: make room again
					const { categories } = schema;
					const sort = row.sort as number;
					if (tx.select().from(categories).where(eq(categories.sort, sort)).get()) {
						tx.update(categories).set({ sort: sql`${categories.sort} + 1` }).where(gte(categories.sort, sort)).run();
					}
				}
				tx.insert(TABLES[table]).values(row as never).run();
			}
			for (const { table, id, before, after } of deletion.changed) {
				const target = TABLES[table];
				const now = tx.select().from(target).where(eq(target.id, id)).get() as Row | undefined;
				if (!now || Object.keys(after).some((key) => now[key] !== after[key])) throw new Conflict();
				tx.update(target).set(before as never).where(eq(target.id, id)).run();
			}
			if (lostScenarioCategories(tx) > lost) throw new Conflict();
		});
		return 'restored';
	} catch (e) {
		// A constraint fails when e.g. the category is gone or the month has a new amount
		if (e instanceof Conflict || String((e as { code?: unknown }).code).startsWith('SQLITE_CONSTRAINT')) return 'conflict';
		throw e;
	}
}

/** Forgets the deletion, e.g. when its message is closed. With a token only that one. */
export function dropUndo(sessionId: string, token?: string) {
	const deletion = deletions.get(sessionId);
	if (!deletion || (token && deletion.token !== token)) return;
	clearTimeout(deletion.timer);
	deletions.delete(sessionId);
}

/** Forgets the deletions of every session, when all data is replaced. */
export function dropAllUndo() {
	for (const sessionId of [...deletions.keys()]) dropUndo(sessionId);
}
