import { currentMonth } from '#lib/domain.ts';
import { checkIn } from '#lib/server/api/answers.ts';
import { answer } from '#lib/server/api/respond.ts';
import { firstUserMonth } from '#lib/server/auth.ts';
import { loadData } from '#lib/server/repo.ts';

export const GET = () => answer(checkIn(loadData(), currentMonth(), firstUserMonth()));
