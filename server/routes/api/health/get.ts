import { ok } from '@/server/routes/api/responses';

export function handleHealthGet(): Response {
	return ok({
		status: 'ok',
		time: new Date().toISOString()
	});
}
