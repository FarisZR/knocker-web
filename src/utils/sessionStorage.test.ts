import {clearSession, loadSession, saveSession} from './sessionStorage'

const key = 'knocker_session'
const session = {
	endpoint: 'https://example.com/api/knock',
	token: 'test+key%/==',
	ttl: 1800,
	ip: '2001:db8::/64'
}
const json = JSON.stringify(session)

function seedCookie(value = encodeURIComponent(json)) {
	// biome-ignore lint/suspicious/noDocumentCookie: Reproduce the legacy host-only cookie.
	document.cookie = `${key}=${value}; path=/; SameSite=Lax`
}

afterEach(() => {
	vi.restoreAllMocks()
	vi.unstubAllGlobals()
	clearSession()
})

it('only saves the connection to localStorage', () => {
	saveSession(session)
	expect(localStorage.getItem(key)).toBe(json)
	expect(sessionStorage.getItem(key)).toBeNull()
	expect(document.cookie).not.toContain(key)
	expect(loadSession()).toEqual(session)
})

it('migrates the encoded cookie once and leaves unrelated cookies alone', () => {
	// biome-ignore lint/suspicious/noDocumentCookie: A different app can share the host.
	document.cookie = 'knocker_session_other=untouched; path=/'
	seedCookie()
	expect(loadSession()).toEqual(session)
	expect(localStorage.getItem(key)).toBe(json)
	expect(document.cookie).toBe('knocker_session_other=untouched')
	expect(loadSession()).toEqual(session)
	// biome-ignore lint/suspicious/noDocumentCookie: Remove the test cookie.
	document.cookie =
		'knocker_session_other=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
})

it('prefers an existing local connection and discards stale copies', () => {
	const current = {...session, token: 'newer'}
	localStorage.setItem(key, JSON.stringify(current))
	seedCookie()
	sessionStorage.setItem(key, json)
	expect(loadSession()).toEqual(current)
	expect(localStorage.getItem(key)).toBe(JSON.stringify(current))
	expect(document.cookie).not.toContain(key)
	expect(sessionStorage.getItem(key)).toBeNull()
})

it('recovers from invalid local data using the cookie before the older tab data', () => {
	localStorage.setItem(key, 'invalid')
	sessionStorage.setItem(key, JSON.stringify({...session, token: 'older'}))
	seedCookie()
	expect(loadSession()).toEqual(session)
	expect(localStorage.getItem(key)).toBe(json)
	expect(document.cookie).not.toContain(key)
	expect(sessionStorage.getItem(key)).toBeNull()
})

it('replaces an unmigrated cookie when saving a new connection', () => {
	seedCookie()
	const current = {...session, ip: null, ttl: null}
	saveSession(current)
	expect(document.cookie).not.toContain(key)
	expect(loadSession()).toEqual(current)
})

it.each([
	'invalid%json',
	encodeURIComponent('bad json'),
	encodeURIComponent('{"token":"partial"}')
])('removes an invalid cookie without persisting it (%s)', value => {
	seedCookie(value)
	expect(loadSession()).toBeNull()
	expect(document.cookie).not.toContain(key)
	expect(localStorage.getItem(key)).toBeNull()
})

it('migrates legacy tab data even if the cookie is corrupt', () => {
	seedCookie('bad%')
	sessionStorage.setItem(key, json)
	expect(loadSession()).toEqual(session)
	expect(localStorage.getItem(key)).toBe(json)
	expect(sessionStorage.getItem(key)).toBeNull()
	expect(document.cookie).not.toContain(key)
})

it('clears all saved copies independently', () => {
	seedCookie()
	localStorage.setItem(key, json)
	sessionStorage.setItem(key, json)
	clearSession()
	expect(document.cookie).not.toContain(key)
	expect(localStorage.getItem(key)).toBeNull()
	expect(sessionStorage.getItem(key)).toBeNull()
	expect(loadSession()).toBeNull()
})

it('uses tab storage if localStorage cannot accept the cookie', () => {
	seedCookie()
	const write = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
		throw new Error('Quota exceeded')
	})
	expect(loadSession()).toEqual(session)
	expect(document.cookie).not.toContain(key)
	expect(sessionStorage.getItem(key)).toBe(json)
	write.mockRestore()
	expect(loadSession()).toEqual(session)
	expect(localStorage.getItem(key)).toBe(json)
	expect(sessionStorage.getItem(key)).toBeNull()
})

it('does not reload an older key after falling back to tab storage', () => {
	saveSession({...session, token: 'older'})
	vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
		throw new Error('Quota exceeded')
	})
	saveSession(session)
	expect(loadSession()).toEqual(session)
	expect(localStorage.getItem(key)).toBeNull()
	expect(sessionStorage.getItem(key)).toBe(json)
})

it('still clears legacy storage when localStorage is unavailable', () => {
	vi.stubGlobal('localStorage', undefined)
	seedCookie()
	sessionStorage.setItem(key, json)
	clearSession()
	expect(document.cookie).not.toContain(key)
	expect(sessionStorage.getItem(key)).toBeNull()
})

it('keeps working without cookies or tab storage', () => {
	vi.stubGlobal('document', undefined)
	vi.stubGlobal('sessionStorage', undefined)
	saveSession(session)
	expect(loadSession()).toEqual(session)
	clearSession()
	expect(loadSession()).toBeNull()
})

it('returns the migrated connection for this page even if both stores are blocked', () => {
	vi.stubGlobal('localStorage', undefined)
	vi.stubGlobal('sessionStorage', undefined)
	seedCookie()
	expect(loadSession()).toEqual(session)
	expect(document.cookie).not.toContain(key)
	saveSession(session)
	expect(document.cookie).not.toContain(key)
	expect(loadSession()).toBeNull()
	expect(() => clearSession()).not.toThrow()
})

it('returns a local connection even if deleting a stale cookie fails', () => {
	seedCookie()
	localStorage.setItem(key, json)
	vi.spyOn(document, 'cookie', 'set').mockImplementation(() => {
		throw new Error('Cookies unavailable')
	})
	expect(loadSession()).toEqual(session)
	expect(() => clearSession()).not.toThrow()
	expect(localStorage.getItem(key)).toBeNull()
})
