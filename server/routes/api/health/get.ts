import { ok } from '@/server/routes/api/responses';

export function handleHealthGet(): Response {
	return ok({ time: new Date().toISOString() });
}
