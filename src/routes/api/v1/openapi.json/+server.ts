import { describeApi } from '#lib/server/api/openapi.ts';
import { answer } from '#lib/server/api/respond.ts';

export const GET = () => answer(describeApi());
