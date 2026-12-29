import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScenarioChange } from '#lib/domain.ts';
import { db, schema } from './db';
import * as repo from './repo';
import { loadSample } from './sample';
import { dropUndo, pendingUndo, undo, undoable } from './undo';

const ME = 'session';

/** Every row of every budget table, in the order the database returns them */
const dump = () =>
	Object.fromEntries(
		Object.entries(schema)
			.filter(([name]) => !['users', 'sessions'].includes(name))
			.map(([name, table]) => [name, db.select().from(table).all()])
	);

const remove = (run: () => unknown) => undoable(ME, { code: 'deleted' }, run);
const takeBack = () => undo(ME, pendingUndo(ME)!.token);
const byName = <T extends { name: string }>(list: T[], name: string) => list.find((x) => x.name === name)!;

beforeEach(() => {
	loadSample();
	db.delete(schema.users).run();
	db.insert(schema.users).values({ id: 1, username: 'me', passwordHash: '-', createdAt: '2026-01-01' }).run();
	db.insert(schema.sessions).values({ id: ME, userId: 1, expiresAt: Date.now() + 60_000 }).run();
});
afterEach(() => {
	dropUndo(ME);
	vi.useRealTimers();
});

describe('undo', () => {
	const data = () => repo.loadData();
	const cases: [string, () => void][] = [
		['an item with its history, notes and asset', () => repo.deleteItem(byName(data().items, '3. Säule a').id)],
		['an item that scenarios change', () => repo.deleteItem(byName(data().items, 'Auto').id)],
		['an entry in the history of an item', () => repo.deleteItemVersion(byName(data().items, 'Internet & Fernsehen').versions[0].id)],
		['an income with its history', () => repo.deleteIncomeSource(byName(data().incomes, 'Lohn').id)],
		['an entry in the history of an income', () => repo.deleteIncomeVersion(byName(data().incomes, 'Lohn').versions[0].id)],
		['an asset with its balances and the item that feeds it', () => repo.deleteAsset(byName(data().assets, 'Säule 3a').id)],
		['an asset with the goal measured on it', () => repo.deleteAsset(byName(data().assets, 'Sparkonto').id)],
		['a balance', () => repo.deleteAssetVersion(byName(data().assets, 'Sparkonto').versions[1].id)],
		['a goal', () => repo.deleteGoal(data().goals[0].id)],
		['a scenario with its changes', () => repo.deleteScenario(data().scenarios[1].id)],
		['a change in the middle of a scenario', () => {
			const { id, changes } = data().scenarios[1];
			repo.setScenarioChanges(id, changes.filter((_, i) => i !== 1));
		}],
		['a check-in with its snapshot and note', () => repo.deleteCheckIn(data().checkIns[2].id)]
	];

	it.each(cases)('puts back %s exactly', (_, run) => {
		const before = dump();
		const shown = repo.loadData();
		remove(run);
		expect(dump()).not.toEqual(before);
		expect(takeBack()).toBe('restored');
		expect(dump()).toEqual(before);
		// The same order on every page, too
		expect(repo.loadData()).toEqual(shown);
		expect(pendingUndo(ME)).toBeNull();
	});

	it('puts a category back in its place, also after moving others', () => {
		for (const name of ['Haustier', 'Garten', 'Kinder']) repo.saveCategory({ name, color: 1 });
		const order = () => repo.loadData().categories.map((c) => c.name);
		const id = byName(repo.loadData().categories, 'Garten').id;
		const before = dump();
		remove(() => repo.deleteCategory(id));
		expect(takeBack()).toBe('restored');
		expect(dump()).toEqual(before);

		remove(() => repo.deleteCategory(id));
		repo.moveCategory(byName(repo.loadData().categories, 'Kinder').id, -1);
		expect(order().slice(-2)).toEqual(['Kinder', 'Haustier']);
		expect(takeBack()).toBe('restored');
		expect(order().slice(-3)).toEqual(['Kinder', 'Garten', 'Haustier']);
	});

	it('removes the default categories that replaced the last one', () => {
		repo.resetAll();
		repo.saveCategory({ name: 'Alles', color: 3 });
		const before = dump();
		remove(() => repo.deleteCategory(repo.loadData().categories[0].id));
		repo.ensureCategories();
		expect(repo.loadData().categories).toHaveLength(8);
		expect(takeBack()).toBe('restored');
		expect(dump()).toEqual(before);
	});

	describe('after the last category, with the default ones in its place', () => {
		const added = (categoryId: number): ScenarioChange => ({
			type: 'addItem', name: 'Rent', categoryId, kind: 'fixed', amount: 100_000, interval: 'monthly', share: 100
		});
		const categories = () => repo.loadData().categories;

		beforeEach(() => {
			repo.resetAll();
			repo.saveCategory({ name: 'Alles', color: 3 });
		});

		// What another session does before the deletion is taken back
		it.each<[string, () => void]>([
			['a new category', () => repo.saveCategory({ name: 'Garten', color: 1 })],
			['a renamed one', () => repo.saveCategory({ ...categories()[0], name: 'Garten' })],
			['another colour', () => repo.saveCategory({ ...categories()[0], color: 8 })],
			['another order', () => repo.moveCategory(categories()[0].id, 1)],
			['a deleted one', () => repo.deleteCategory(categories()[0].id)],
			['identical defaults created again in another session', () => {
				undoable('other', { code: 'deleted' }, () => {
					for (const category of categories()) repo.deleteCategory(category.id);
				});
				repo.ensureCategories();
				dropUndo('other');
			}],
			['an item in one', () => repo.saveItem({ name: 'Rent', categoryId: categories()[0].id, kind: 'fixed' })],
			['a scenario that uses one', () => {
				repo.setScenarioChanges(repo.saveScenario({ name: 'Move', note: null }), [added(categories()[0].id)]);
			}]
		])('keeps everything with %s', (_, change) => {
			remove(() => repo.deleteCategory(categories()[0].id));
			repo.ensureCategories();
			change();
			const now = dump();
			expect(takeBack()).toBe('conflict');
			expect(dump()).toEqual(now);
		});

		it('removes them in every language', () => {
			const before = dump();
			remove(() => repo.deleteCategory(categories()[0].id));
			repo.ensureCategories('en');
			expect(takeBack()).toBe('restored');
			expect(dump()).toEqual(before);
		});
	});

	it('does not bring back a scenario whose category is gone', () => {
		const scenario = repo.loadData().scenarios.find((s) => s.changes.some((c) => c.type === 'addItem'))!;
		repo.saveCategory({ name: 'Garten', color: 1 });
		const id = byName(repo.loadData().categories, 'Garten').id;
		repo.setScenarioChanges(scenario.id, scenario.changes.map((c) => (c.type === 'addItem' ? { ...c, categoryId: id } : c)));
		remove(() => repo.deleteScenario(scenario.id));
		repo.deleteCategory(id);
		const now = dump();
		expect(takeBack()).toBe('conflict');
		expect(dump()).toEqual(now);
	});

	it('writes nothing when something it belongs to has changed', () => {
		const item = byName(repo.loadData().items, 'Strom');
		const { id: _, ...version } = item.versions[0];
		remove(() => repo.deleteItemVersion(item.versions[0].id));
		repo.upsertItemVersion(item.id, { ...version, amount: 1 });
		let now = dump();
		expect(takeBack()).toBe('conflict');
		expect(dump()).toEqual(now);

		// The link of the item was set to another asset in the meantime
		const asset = byName(repo.loadData().assets, 'Säule 3a');
		remove(() => repo.deleteAsset(asset.id));
		const saving = byName(repo.loadData().items, '3. Säule a');
		db.update(schema.items).set({ assetId: byName(repo.loadData().assets, 'Sparkonto').id }).where(eq(schema.items.id, saving.id)).run();
		now = dump();
		expect(takeBack()).toBe('conflict');
		expect(dump()).toEqual(now);
	});

	it('works once, for the last deletion and only for the session that deleted', () => {
		const [first, second] = repo.loadData().goals;
		remove(() => repo.deleteGoal(first.id));
		const old = pendingUndo(ME)!.token;
		remove(() => repo.deleteGoal(second.id));
		const { token } = pendingUndo(ME)!;

		expect(pendingUndo('other')).toBeNull();
		expect(undo('other', token)).toBe('gone');
		expect(undo(ME, old)).toBe('gone');
		expect(undo(ME, token)).toBe('restored');
		expect(undo(ME, token)).toBe('gone');
		expect(repo.loadData().goals.map((g) => g.name)).toEqual([second.name]);
	});

	it('still works from a new session once the one that deleted has ended', () => {
		const names = () => repo.loadData().goals.map((g) => g.name);
		const before = names();
		remove(() => repo.deleteGoal(repo.loadData().goals[0].id));
		const { token } = pendingUndo(ME)!;
		expect(undo('new', token)).toBe('gone');
		db.update(schema.sessions).set({ expiresAt: Date.now() - 1 }).run();
		expect(undo('new', 'another-token')).toBe('gone');
		expect(undo('new', token)).toBe('restored');
		expect(names()).toEqual(before);
	});

	it('forgets the deletion after ten minutes, when closed and when all data is replaced', () => {
		const deleteGoal = () => remove(() => repo.deleteGoal(repo.loadData().goals[0].id));
		vi.useFakeTimers();
		deleteGoal();
		vi.advanceTimersByTime(10 * 60 * 1000 - 1);
		expect(pendingUndo(ME)).not.toBeNull();
		vi.advanceTimersByTime(1);
		expect(pendingUndo(ME)).toBeNull();

		deleteGoal();
		dropUndo(ME, 'another-token');
		expect(pendingUndo(ME)).not.toBeNull();
		dropUndo(ME, pendingUndo(ME)!.token);
		expect(pendingUndo(ME)).toBeNull();

		loadSample();
		deleteGoal();
		repo.resetAll();
		expect(pendingUndo(ME)).toBeNull();
	});

	it('offers nothing when nothing was deleted', () => {
		remove(() => repo.deleteItem(999_999));
		remove(() => repo.deleteCategory(repo.loadData().categories[0].id)); // still in use
		expect(pendingUndo(ME)).toBeNull();
	});
});

describe('deletedLabel', () => {
	it('names what was deleted', () => {
		const data = repo.loadData();
		expect(repo.deletedLabel('items', byName(data.items, 'Strom').id)).toEqual({ code: 'deletedNamed', name: 'Strom' });
		expect(repo.deletedLabel('assetVersions', byName(data.assets, 'Sparkonto').versions[0].id)).toEqual({ code: 'deletedVersion', from: '2023-01' });
		expect(repo.deletedLabel('checkIns', data.checkIns[0].id)).toEqual({ code: 'deletedCheckIn', asOf: '2023-02' });
	});
});
