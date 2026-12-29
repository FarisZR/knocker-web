import * as v from 'valibot'
import {clearValue, loadValue, saveValue} from './storage'

const STORAGE_KEY = 'knocker_session'

const sessionSchema = v.object({
	endpoint: v.pipe(v.string(), v.regex(/^https?:\/\/.+/i)),
	token: v.pipe(v.string(), v.nonEmpty()),
	ttl: v.nullish(v.number(), null),
	ip: v.nullish(v.string(), null)
})

export type KnockerSession = v.InferOutput<typeof sessionSchema>

export function saveSession(session: KnockerSession): void {
	saveValue(STORAGE_KEY, JSON.stringify(session))
}

export function loadSession(): KnockerSession | null {
	return loadValue(STORAGE_KEY, value =>
		v.parse(sessionSchema, JSON.parse(value))
	)
}

export function clearSession(): void {
	clearValue(STORAGE_KEY)
}
