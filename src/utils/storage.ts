type StorageKey = 'knocker_session' | 'knocker_auto_knock' | 'knocker_theme'

// Accessing the storage object itself can throw when browser storage is blocked.
function attempt<T>(operation: () => T): T | null {
	try {
		return operation()
	} catch {
		return null
	}
}

function legacyCookie(key: StorageKey) {
	return attempt(
		() =>
			document.cookie
				.split('; ')
				.find(entry => entry.startsWith(`${key}=`))
				?.slice(key.length + 1) ?? null
	)
}

function expireCookie(key: StorageKey) {
	attempt(() => {
		// biome-ignore lint/suspicious/noDocumentCookie: Expire the original host-only cookie at its root path.
		document.cookie = `${key}=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; SameSite=Lax`
	})
}

function persist(key: StorageKey, value: string) {
	try {
		localStorage.setItem(key, value)
	} catch {
		// If quota is exhausted, don't let an older local value shadow this save.
		attempt(() => {
			sessionStorage.setItem(key, value)
			localStorage.removeItem(key)
		})
		return
	}
	attempt(() => sessionStorage.removeItem(key))
}

export function loadValue<T>(
	key: StorageKey,
	parse: (value: string) => T
): T | null {
	const local = attempt(() => localStorage.getItem(key))
	const cookie = legacyCookie(key)
	const tab = attempt(() => sessionStorage.getItem(key))
	try {
		if (local !== null) {
			const current = attempt(() => parse(local))
			if (current !== null) {
				if (tab !== null) attempt(() => sessionStorage.removeItem(key))
				return current
			}
		}

		const decoded =
			cookie === null ? null : attempt(() => decodeURIComponent(cookie))
		for (const value of [decoded, tab]) {
			if (value === null) continue
			const migrated = attempt(() => parse(value))
			if (migrated !== null) {
				persist(key, value)
				return migrated
			}
		}
		return null
	} finally {
		// Even a stale or malformed cookie can expose a key on later requests.
		if (cookie !== null) expireCookie(key)
	}
}

export function saveValue(key: StorageKey, value: string) {
	persist(key, value)
	if (legacyCookie(key) !== null) expireCookie(key)
}

export function clearValue(key: StorageKey) {
	attempt(() => localStorage.removeItem(key))
	attempt(() => sessionStorage.removeItem(key))
	if (legacyCookie(key) !== null) expireCookie(key)
}
