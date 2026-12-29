import { currentMonth } from '#lib/domain.ts';
import { overview } from '#lib/server/api/answers.ts';
import { answer } from '#lib/server/api/respond.ts';
import { loadData } from '#lib/server/repo.ts';

export const GET = () => answer(overview(loadData(), currentMonth()));
