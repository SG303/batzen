import { beforeAll, describe, expect, it } from 'vitest';
import { addUser, createFirstUser, listUsers, login, otherSessions, validateSession, type SignedIn } from '#lib/server/auth.ts';
import { deleteCategory, loadData, resetAll, saveCategory, saveItem, saveScenario, setScenarioChanges } from '#lib/server/repo.ts';
import { parseExport, restoreData } from '#lib/server/restore.ts';
import { actions } from './+page.server';

/** Calls a form action the way SvelteKit does, signed in as `user`. */
function post(
	action: keyof typeof actions,
	user: SignedIn,
	fields: Record<string, string>,
	client = '10.2.0.1'
) {
	const body = new FormData();
	for (const [k, v] of Object.entries(fields)) body.set(k, v);
	const request = new Request('http://localhost/einstellungen', { method: 'POST', body });
	const locals = { lang: 'de', user };
	return (actions[action] as (e: unknown) => unknown)({ request, locals, getClientAddress: () => client });
}

const names = () => listUsers().map((u) => u.username);

describe('Benutzer form actions', () => {
	let admin: SignedIn;
	const signIn = async (username: string) => validateSession((await login(username, 'correct-horse-1'))!)!;
	const add = async (username: string) => {
		await addUser(admin, '10.2.0.9', 'correct-horse-1', username, 'correct-horse-1');
		return signIn(username);
	};
	beforeAll(async () => {
		admin = validateSession((await createFirstUser('admin', 'correct-horse-1'))!.token)!;
	});

	it('signs out other devices, but not this one', async () => {
		await signIn('admin');
		expect(otherSessions(admin)).toBe(1);
		await post('signOutOthers', admin, {});
		expect(otherSessions(admin)).toBe(0);
	});

	it('adds a user only with the own password', async () => {
		const fields = { username: 'neu', password: 'start-password-1' };
		expect(await post('addUser', admin, { ...fields, current: 'wrong-password' })).toMatchObject({
			status: 400,
			data: { users: { code: 'ownPasswordWrong' } }
		});
		expect(await post('addUser', admin, fields)).toMatchObject({ status: 400 });
		expect(names()).toEqual(['admin']);

		expect(await post('addUser', admin, { ...fields, current: 'correct-horse-1' })).toEqual({
			usersDone: { code: 'userAdded', username: 'neu' }
		});
		expect(names()).toEqual(['admin', 'neu']);
	});

	it('deletes a user only with the own password and keeps the confirmation open', async () => {
		const { id } = await add('weg');
		expect(await post('deleteUser', admin, { id: String(id), current: 'wrong-password' })).toMatchObject({
			status: 400,
			data: { users: { code: 'ownPasswordWrong' }, deleting: id }
		});
		expect(names()).toContain('weg');

		expect(await post('deleteUser', admin, { id: String(id), current: 'correct-horse-1' })).toBeUndefined();
		expect(names()).not.toContain('weg');
	});

	it('locks the confirmation after five wrong passwords', async () => {
		const user = await add('locked');
		const fields = { username: 'versuch', password: 'start-password-1' };
		for (let i = 0; i < 5; i++) await post('addUser', user, { ...fields, current: `wrong-${i}` }, '10.2.0.2');
		expect(await post('addUser', user, { ...fields, current: 'correct-horse-1' }, '10.2.0.2')).toMatchObject({
			status: 400,
			data: { users: { code: 'tooManyAttempts', seconds: 60 } }
		});
		expect(names()).not.toContain('versuch');
	});
});

describe('category deletion', () => {
	it('keeps categories used by scenario additions and preserves export round trips', async () => {
		resetAll();
		saveCategory({ name: 'Scenario category', color: 1 });
		const category = loadData().categories[0];
		const scenario = saveScenario({ name: 'Move', note: null });
		setScenarioChanges(scenario, [{ type: 'addItem', name: 'Rent', categoryId: category.id, kind: 'fixed', amount: 100_000, interval: 'monthly', share: 100 }]);
		expect(await post('deleteCategory', { id: 1, username: 'admin', sessionId: 'test' }, { id: String(category.id) })).toMatchObject({
			status: 400, data: { category: { code: 'categoryInUse' } }
		});
		expect(loadData().categories).toContainEqual(category);
		const exported = JSON.parse(JSON.stringify(loadData()));
		restoreData(parseExport(exported));
		expect(loadData()).toEqual(exported);
		setScenarioChanges(scenario, []);
		expect(deleteCategory(category.id)).toBe(true);
	});

	it('still protects real items and allows unused categories to be deleted', () => {
		resetAll();
		saveCategory({ name: 'Used', color: 1 });
		saveCategory({ name: 'Unused', color: 2 });
		const [used, unused] = loadData().categories;
		saveItem({ name: 'Rent', categoryId: used.id, kind: 'fixed' });
		expect(deleteCategory(used.id)).toBe(false);
		expect(deleteCategory(unused.id)).toBe(true);
	});
});
