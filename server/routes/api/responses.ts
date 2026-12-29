/**
 * The response envelope every API route returns. The builders below are the
 * single source of truth for the shape, so routes never hand-roll one.
 *
 * `errors` is opt-in per call site: endpoints that must not reveal which
 * validation rule failed (the contact form, against spam bots) never pass it.
 */

export type ApiResponse<T = undefined> = {
	success: boolean;
	message: string;
	statusCode: number;
	data?: T;
	errors?: unknown;
};

export const API_ENVELOPE_SCHEMA = {
	type: 'object',
	required: ['success', 'message', 'statusCode'],
	properties: {
		success: { type: 'boolean' },
		message: { type: 'string' },
		statusCode: { type: 'integer' },
		data: { description: 'Endpoint-specific payload.' },
		errors: { description: 'Optional error details.' }
	}
} as const;

function envelope<T>(body: ApiResponse<T>): Response {
	return Response.json(body, { status: body.statusCode });
}

export const ok = <T>(data?: T, message = 'Request succeeded'): Response =>
	envelope({ success: true, message, statusCode: 200, data });

export const badRequest = (message = 'Malformed request', errors?: unknown): Response =>
	envelope({ success: false, message, statusCode: 400, errors });

export const notFound = <T>(message = 'Resource not found', data?: T): Response =>
	envelope({ success: false, message, statusCode: 404, data });

export const unprocessable = (message = 'Unprocessable entity', errors?: unknown): Response =>
	envelope({ success: false, message, statusCode: 422, errors });

export const tooManyRequests = (message = 'Too many requests', errors?: unknown): Response =>
	envelope({ success: false, message, statusCode: 429, errors });

export const internalError = (message = 'Internal server error', errors?: unknown): Response =>
	envelope({ success: false, message, statusCode: 500, errors });
