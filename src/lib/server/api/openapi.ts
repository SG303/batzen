import { z } from 'zod';
import { ACCESS } from '../access.ts';
import * as s from './schemas.ts';

interface Description {
	summary: string;
	response: z.ZodType;
	query?: Record<string, { schema: z.ZodType; description: string }>;
}

/** Every route for other programs; who may use it comes from access.ts. All of them are GET. */
export const DESCRIPTIONS: Record<string, Description> = {
	'/api/health': { summary: 'Whether Batzen is running, and its version', response: s.health },
	'/api/v1/overview': { summary: 'What is left of the income per month', response: s.overview },
	'/api/v1/bills': {
		summary: 'The next bills that are not monthly',
		query: { months: { schema: s.months, description: 'How many months to look ahead, starting with the current one' } },
		response: s.bills
	},
	'/api/v1/check-in': { summary: 'Whether a check-in is due', response: s.checkIn },
	'/api/v1/openapi.json': { summary: 'This description', response: z.looseObject({}) }
};

type Json = Record<string, unknown>;

function schemaOf(schema: z.ZodType, io: 'input' | 'output' = 'output'): Json {
	const json = z.toJSONSchema(schema, {
		io,
		override: ({ jsonSchema }) => {
			// Fields may be added within v1
			delete jsonSchema.additionalProperties;
			if (jsonSchema.minimum === Number.MIN_SAFE_INTEGER) delete jsonSchema.minimum;
			if (jsonSchema.maximum === Number.MAX_SAFE_INTEGER) delete jsonSchema.maximum;
		}
	}) as Json;
	delete json.$schema;
	return json;
}

const content = (schema: Json) => ({ 'application/json': { schema } });

/** OpenAPI 3.1 description of every route that a key, or anybody, may use. */
export function describeApi(): Json {
	const paths: Json = {};
	for (const [path, { summary, query, response }] of Object.entries(DESCRIPTIONS)) {
		const open = ACCESS[path] === 'open';
		paths[path] = {
			get: {
				summary,
				...(open && { security: [] }),
				...(query && {
					parameters: Object.entries(query).map(([name, { schema, description }]) => ({ name, in: 'query', description, schema: schemaOf(schema, 'input') }))
				}),
				responses: {
					200: { description: 'Done', content: content(schemaOf(response)) },
					...(query && { 400: { $ref: '#/components/responses/Error' } }),
					...(!open && { 401: { $ref: '#/components/responses/InvalidKey' } })
				}
			}
		};
	}
	const failure = (description: string) => ({ description, content: content({ $ref: '#/components/schemas/Error' }) });
	return {
		openapi: '3.1.0',
		info: {
			title: 'Batzen',
			version: 'v1',
			description: [
				'What other programs can read with an API key (Settings > API keys). They cannot change anything.',
				'Income, sums of spending and saving, assets, check-ins and notes are left out on purpose.',
				'Amounts are whole numbers in Rappen. Within v1 fields are only added, never removed or renamed: ignore fields you do not know.'
			].join('\n\n')
		},
		servers: [{ url: '/', description: 'The address of your Batzen' }],
		security: [{ apiKey: [] }],
		paths,
		components: {
			securitySchemes: { apiKey: { type: 'http', scheme: 'bearer', description: 'API key, starts with `batzen_`' } },
			responses: {
				Error: failure('The request failed'),
				InvalidKey: failure('`invalid_key`: the key is wrong or revoked. `not_signed_in`: there was no key')
			},
			schemas: { Error: schemaOf(s.error) }
		}
	};
}
