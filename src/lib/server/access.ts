/**
 * Who may use a route. `open`: everybody, `key`: an API key or a login, `session`: only a login. A route that
 * is missing here counts as `session`, so it is closed to keys; access.test.ts fails until it is listed.
 */
export type Access = 'open' | 'key' | 'session';

/** By the id of the route: its folder in src/routes */
export const ACCESS: Record<string, Access> = {
	'/anmelden': 'open',
	'/einrichten': 'open',
	'/sitzung': 'open',
	'/api/health': 'open',

	'/api/v1/overview': 'key',
	'/api/v1/bills': 'key',
	'/api/v1/check-in': 'key',
	'/api/v1/openapi.json': 'key',

	'/(app)': 'session',
	'/(app)/check-in': 'session',
	'/(app)/einstellungen': 'session',
	'/(app)/export': 'session',
	'/(app)/mehr': 'session',
	'/(app)/planen': 'session',
	'/(app)/planen/[id]': 'session',
	'/(app)/posten': 'session',
	'/(app)/rueckgaengig': 'session',
	'/(app)/verlauf': 'session',
	'/(app)/verlauf/[jahr]': 'session',
	'/(app)/vermoegen': 'session'
};

export const accessTo = (route: string | null): Access => (route !== null && Object.hasOwn(ACCESS, route) ? ACCESS[route] : 'session');
