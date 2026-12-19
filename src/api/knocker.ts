import * as v from 'valibot'

// Regex for URL cleaning (at top level for performance)
const endpointSuffix = /(?:\/knock)?\/*$/

// Request schema
// Note: snake_case properties match the API specification
export const KnockRequest = v.object({
	// biome-ignore lint/style/useNamingConvention: API uses snake_case
	ip_address: v.nullish(v.string()),
	ttl: v.nullish(v.pipe(v.number(), v.integer(), v.minValue(1)))
})
export type KnockRequest = v.InferOutput<typeof KnockRequest>

// Response schemas
// Note: snake_case properties match the API specification
export const KnockResponse = v.object({
	// biome-ignore lint/style/useNamingConvention: API uses snake_case
	whitelisted_entry: v.string(),
	// biome-ignore lint/style/useNamingConvention: API uses snake_case
	expires_at: v.number(),
	// biome-ignore lint/style/useNamingConvention: API uses snake_case
	expires_in_seconds: v.number()
})
export type KnockResponse = v.InferOutput<typeof KnockResponse>

export const ErrorResponse = v.object({
	error: v.string()
})
export type ErrorResponse = v.InferOutput<typeof ErrorResponse>

const statusSchema = v.object({
	// biome-ignore lint/style/useNamingConvention: API field
	ip_address: v.string(),
	whitelisted: v.boolean(),
	// biome-ignore lint/style/useNamingConvention: API field
	expires_at: v.nullable(v.number()),
	// biome-ignore lint/style/useNamingConvention: API field
	expires_in_seconds: v.number()
})

export async function checkStatus(endpoint: string, token: string) {
	const response = await fetch(endpoint.replace(endpointSuffix, '/status'), {
		headers: {'X-Api-Key': token},
		cache: 'no-store',
		redirect: 'error',
		signal: AbortSignal.timeout(10_000)
	})
	if (response.status === 404 || response.status === 405)
		throw new Error('Status unavailable. You can still knock manually.')
	await checkResponse(response)
	const status = v.parse(statusSchema, await response.json())
	return {
		// biome-ignore lint/style/useNamingConvention: API field
		whitelisted_entry: status.ip_address,
		// biome-ignore lint/style/useNamingConvention: API field
		expires_at: status.whitelisted ? status.expires_at : null,
		// biome-ignore lint/style/useNamingConvention: API field
		expires_in_seconds: status.expires_in_seconds
	}
}

export async function knock(
	endpoint: string,
	token: string,
	request: KnockRequest = {}
): Promise<KnockResponse> {
	const url = endpoint.replace(endpointSuffix, '/knock')
	const response = await fetch(url, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			'X-Api-Key': token
		},
		body: JSON.stringify(request)
	})

	await checkResponse(response)
	const data = await response.json()
	return v.parse(KnockResponse, data)
}

async function checkResponse(response: Response) {
	if (response.status === 429)
		throw new Error('Too many requests. Wait before trying again.')
	if (!response.ok) {
		let errorMessage = `HTTP ${response.status}: ${response.statusText}`
		try {
			const errorData = await response.json()
			const parsed = v.safeParse(ErrorResponse, errorData)
			if (parsed.success) {
				errorMessage = parsed.output.error
			}
		} catch {
			// If parsing fails, use the default error message
		}
		throw new Error(errorMessage)
	}
}
