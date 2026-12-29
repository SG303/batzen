/** Finance data and errors are never kept by a browser or proxy. */
const headers = { 'cache-control': 'no-store' };

export const answer = <T>(body: T): Response => Response.json(body, { headers });

/** An error for programs: the code is stable, the message is for people. */
export const apiError = (status: number, code: string, message: string): Response =>
	Response.json({ error: { code, message } }, { status, headers: status === 401 ? { ...headers, 'www-authenticate': 'Bearer' } : headers });
