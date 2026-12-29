import {
	getAutoKnock,
	getLightTheme,
	setAutoKnock,
	setLightTheme
} from './preferences'

const auto = 'knocker_auto_knock'
const theme = 'knocker_theme'

afterEach(() => {
	localStorage.clear()
	sessionStorage.clear()
})

it('defaults to manual knocks and the dark theme', () => {
	expect(getAutoKnock()).toBe(false)
	expect(getLightTheme()).toBe(false)
})

it.each([
	['1', 'light', true],
	['0', 'dark', false]
] as const)('migrates auto-knock %s and theme %s', (value, color, enabled) => {
	// biome-ignore lint/suspicious/noDocumentCookie: Legacy auto-knock preference.
	document.cookie = `${auto}=${value}; path=/`
	// biome-ignore lint/suspicious/noDocumentCookie: Legacy theme preference.
	document.cookie = `${theme}=${color}; path=/`

	expect(getAutoKnock()).toBe(enabled)
	expect(getLightTheme()).toBe(enabled)
	expect(localStorage.getItem(auto)).toBe(value)
	expect(localStorage.getItem(theme)).toBe(color)
	expect(document.cookie).toBe('')
})

it('persists preference changes without creating cookies', () => {
	setAutoKnock(true)
	setLightTheme(true)
	expect(getAutoKnock()).toBe(true)
	expect(getLightTheme()).toBe(true)
	setAutoKnock(false)
	setLightTheme(false)
	expect(localStorage.getItem(auto)).toBe('0')
	expect(localStorage.getItem(theme)).toBe('dark')
	expect(document.cookie).toBe('')
})

it('does not re-enable auto-knock from a stale cookie', () => {
	setAutoKnock(false)
	// biome-ignore lint/suspicious/noDocumentCookie: Simulate an older tab.
	document.cookie = `${auto}=1; path=/`
	expect(getAutoKnock()).toBe(false)
	expect(document.cookie).toBe('')
})

it('drops unrecognized cookie values without saving them', () => {
	// biome-ignore lint/suspicious/noDocumentCookie: Simulate an invalid setting.
	document.cookie = `${auto}=other; path=/`
	// biome-ignore lint/suspicious/noDocumentCookie: Simulate an invalid setting.
	document.cookie = `${theme}=other; path=/`
	expect(getAutoKnock()).toBe(false)
	expect(getLightTheme()).toBe(false)
	expect(localStorage.getItem(auto)).toBeNull()
	expect(localStorage.getItem(theme)).toBeNull()
	expect(document.cookie).toBe('')
})
