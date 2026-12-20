import {HttpResponse, http} from 'msw'
import {vi} from 'vitest'
import {server} from '../mocks/server'
import {queryClient, render, screen, waitFor} from '../test-utils'
import {setAutoKnock} from '../utils/cookie'
import {clearSession, loadSession, saveSession} from '../utils/sessionStorage'
import {KnockerPage} from './KnockerPage'

beforeEach(() => {
	setAutoKnock(false)
	sessionStorage.clear()
	queryClient.clear()
	clearSession()
})

describe('KnockerPage', () => {
	it('renders form with required inputs', async () => {
		const {user} = render(<KnockerPage />)
		await user.click(screen.getByRole('button', {name: 'Settings'}))

		expect(screen.getByLabelText(/endpoint url/i)).toBeInTheDocument()
		expect(screen.getByLabelText(/token/i)).toBeInTheDocument()
		expect(
			screen.getByRole('button', {name: /save and knock/i})
		).toBeInTheDocument()
	})

	it('renders optional inputs', async () => {
		const {user} = render(<KnockerPage />)
		await user.click(screen.getByRole('button', {name: 'Settings'}))

		expect(screen.getByLabelText(/ttl/i)).toBeInTheDocument()
		expect(screen.getByLabelText(/ip.*cidr/i)).toBeInTheDocument()
	})

	it('successfully knocks with valid credentials', async () => {
		const {user} = render(<KnockerPage />)
		await user.click(screen.getByRole('button', {name: 'Settings'}))

		const endpointInput = screen.getByLabelText(/endpoint url/i)
		const tokenInput = screen.getByLabelText(/token/i)
		const knockButton = screen.getByRole('button', {name: /save and knock/i})

		await user.type(endpointInput, 'https://example.com')
		await user.type(tokenInput, 'test-token-123')
		await user.click(knockButton)

		await waitFor(() => {
			expect(screen.getByText(/success/i)).toBeInTheDocument()
		})

		expect(screen.getByText(/192\.168\.1\.100/)).toBeInTheDocument()
	})

	it('shows error message on failed knock', async () => {
		server.use(
			http.post('*/knock', () =>
				HttpResponse.json({error: 'Invalid API key'}, {status: 401})
			)
		)

		const {user} = render(<KnockerPage />)
		await user.click(screen.getByRole('button', {name: 'Settings'}))

		await user.type(
			screen.getByLabelText(/endpoint url/i),
			'https://example.com'
		)
		await user.type(screen.getByLabelText(/token/i), 'invalid-token')
		await user.click(screen.getByRole('button', {name: /save and knock/i}))

		await waitFor(() => {
			expect(screen.getByText(/invalid api key/i)).toBeInTheDocument()
		})
	})

	it('saves inputs to cookie on successful knock', async () => {
		const {user} = render(<KnockerPage />)
		await user.click(screen.getByRole('button', {name: 'Settings'}))

		await user.type(
			screen.getByLabelText(/endpoint url/i),
			'https://example.com'
		)
		await user.type(screen.getByLabelText(/token/i), 'test-token-123')
		await user.type(screen.getByLabelText(/ttl/i), '1800')
		await user.click(screen.getByRole('button', {name: /save and knock/i}))

		await waitFor(() => {
			expect(screen.getByText(/success/i)).toBeInTheDocument()
		})

		const session = loadSession()
		expect(session?.endpoint).toBe('https://example.com')
		expect(session?.token).toBe('test-token-123')
		expect(session?.ttl).toBe(1800)
	})

	it('loads inputs from session on mount', async () => {
		saveSession({
			endpoint: 'https://saved.com',
			token: 'saved-token',
			ttl: 7200,
			ip: '10.0.0.1'
		})

		const {user} = render(<KnockerPage />)
		await user.click(screen.getByRole('button', {name: 'Settings'}))

		expect(screen.getByLabelText(/endpoint url/i)).toHaveValue(
			'https://saved.com'
		)
		expect(screen.getByLabelText(/token/i)).toHaveValue('saved-token')
		expect(screen.getByLabelText(/ttl/i)).toHaveValue(7200)
		expect(screen.getByLabelText(/ip.*cidr/i)).toHaveValue('10.0.0.1')
	})

	it('automatically knocks on mount when autoKnock cookie is enabled', async () => {
		saveSession({
			endpoint: 'https://example.com',
			token: 'test-token-123',
			ttl: null,
			ip: null
		})

		// Use cookie-based auto-knock in tests
		setAutoKnock(true)
		render(<KnockerPage />)

		await waitFor(() => {
			expect(screen.getByText(/success/i)).toBeInTheDocument()
		})
	})

	it('shows warning when TTL is capped by server', async () => {
		server.use(
			http.post('*/knock', async ({request}) => {
				const body = (await request.json()) as {ttl?: number}
				const requestedTTL = body.ttl || 3600
				const actualTTL = Math.min(requestedTTL, 3600)
				const now = Math.floor(Date.now() / 1000)

				return HttpResponse.json({
					whitelisted_entry: '192.168.1.100',
					expires_at: now + actualTTL,
					expires_in_seconds: actualTTL
				})
			})
		)

		const {user} = render(<KnockerPage />)
		await user.click(screen.getByRole('button', {name: 'Settings'}))

		await user.type(
			screen.getByLabelText(/endpoint url/i),
			'https://example.com'
		)
		await user.type(screen.getByLabelText(/token/i), 'test-token-123')
		await user.type(screen.getByLabelText(/ttl/i), '7200') // Request 2 hours
		await user.click(screen.getByRole('button', {name: /save and knock/i}))

		await waitFor(() => {
			expect(screen.getByText(/ttl.*capped/i)).toBeInTheDocument()
		})
	})

	it('toggles auto-knock cookie when switch is clicked', async () => {
		saveSession({
			endpoint: 'https://example.com',
			token: 'test-token-123',
			ttl: null,
			ip: null
		})

		// Use cookie-based auto-knock in tests
		setAutoKnock(true)
		const {user} = render(<KnockerPage />)

		const toggle = await screen.findByRole('switch', {
			name: /auto-knock on page load/i
		})

		// Cookie should be set initially
		expect(document.cookie.includes('knocker_auto_knock=1')).toBe(true)
		await user.click(toggle)
		// Toggle should set cookie value to '0' when disabled
		expect(document.cookie.includes('knocker_auto_knock=0')).toBe(true)

		await user.click(toggle)
		expect(document.cookie.includes('knocker_auto_knock=1')).toBe(true)
	})

	it('shows friendly network error message when fetch fails', async () => {
		const originalFetch = globalThis.fetch
		globalThis.fetch = vi.fn(() =>
			Promise.reject(new TypeError('Failed to fetch'))
		) as unknown as typeof fetch

		try {
			const {user} = render(<KnockerPage />)
			await user.click(screen.getByRole('button', {name: 'Settings'}))

			await user.type(
				screen.getByLabelText(/endpoint url/i),
				'https://example.com'
			)
			await user.type(screen.getByLabelText(/token/i), 'test-token-123')
			await user.click(screen.getByRole('button', {name: /save and knock/i}))

			await waitFor(() => {
				expect(screen.getByText(/failed to reach knocker/i)).toBeInTheDocument()
			})
		} finally {
			globalThis.fetch = originalFetch
		}
	})

	it('validates required fields', async () => {
		const {user} = render(<KnockerPage />)
		await user.click(screen.getByRole('button', {name: 'Settings'}))

		await user.click(screen.getByRole('button', {name: /save and knock/i}))

		// HTML5 validation should prevent submission
		const endpointInput = screen.getByLabelText(/endpoint url/i)
		expect(endpointInput).toBeInvalid()
	})
})

const saved = {
	endpoint: 'https://example.com/api/knock',
	ip: null,
	token: 'test-token-123',
	ttl: 3600
}
it('checks v2 status without renewing or reporting a false cap, then supports renewal', async () => {
	saveSession(saved)
	const calls = vi.fn()
	server.use(
		http.get('https://example.com/api/status', ({request}) => {
			calls(request.headers.get('X-Api-Key'))
			return HttpResponse.json({
				ip_address: '203.0.113.1',
				whitelisted: true,
				expires_at: Math.ceil(Date.now() / 1000) + 1,
				expires_in_seconds: 1
			})
		})
	)
	const {user} = render(<KnockerPage />)
	expect(await screen.findByText('Access active')).toBeVisible()
	expect(calls).toHaveBeenCalledExactlyOnceWith(saved.token)
	expect(screen.queryByText(/capped/i)).toBeNull()
	expect(
		await screen.findByText('Access expired', {}, {timeout: 3000})
	).toBeVisible()
	await user.click(screen.getByRole('button', {name: 'Knock'}))
	expect(await screen.findByText(/success/i)).toBeVisible()
	await user.click(screen.getByText('Check current IP'))
	expect(await screen.findByText('Access active')).toBeVisible()
})
it('supports checking an inactive IP and switching servers without saving cancelled edits', async () => {
	saveSession(saved)
	const {user} = render(<KnockerPage />)
	expect(await screen.findByText('No active grant')).toBeVisible()
	await user.click(screen.getByRole('button', {name: 'Server settings'}))
	const servers = screen.getByRole('combobox')
	await user.selectOptions(servers, '')
	expect(screen.getByLabelText(/token/i)).toHaveValue('')
	await user.selectOptions(servers, saved.endpoint)
	expect(screen.getByLabelText(/token/i)).toHaveValue(saved.token)
	await user.click(screen.getByText('Cancel'))
	expect(screen.queryByRole('dialog')).toBeNull()
	expect(loadSession()).toEqual(saved)
})
it('does not use source-IP status for a remote CIDR', async () => {
	saveSession({...saved, ip: '192.0.2.0/24', token: 'admin-token-456'})
	const {user} = render(<KnockerPage />)
	expect(screen.queryByText('Check current IP')).toBeNull()
	await user.click(screen.getByRole('button', {name: 'Knock'}))
	expect(await screen.findByText(/192\.0\.2\.0/)).toBeVisible()
})
it('opens setup from an empty dial', async () => {
	const {user} = render(<KnockerPage />)
	await user.click(screen.getByRole('button', {name: 'Knock'}))
	expect(screen.getByRole('dialog')).toBeVisible()
})
it('does not repeatedly auto-knock when rate limited', async () => {
	saveSession(saved)
	setAutoKnock(true)
	const calls = vi.fn()
	server.use(
		http.post('*/knock', () => {
			calls()
			return new HttpResponse(null, {status: 429})
		})
	)
	render(<KnockerPage />)
	expect(await screen.findByText(/too many requests/i)).toBeVisible()
	expect(calls).toHaveBeenCalledTimes(1)
})
it('allows a manual knock if status is unavailable on an older server', async () => {
	saveSession(saved)
	server.use(http.get('*/status', () => new HttpResponse(null, {status: 404})))
	const {user} = render(<KnockerPage />)
	expect(await screen.findByText(/status unavailable/i)).toBeVisible()
	await user.click(screen.getByRole('button', {name: 'Knock'}))
	expect(await screen.findByText(/success/i)).toBeVisible()
})

it('keeps the confirmed countdown through a slow renewal and failure', async () => {
	saveSession(saved)
	let release = () => {}
	const waiting = new Promise<void>(resolve => {
		release = resolve
	})
	server.use(
		http.get('*/status', () =>
			HttpResponse.json({
				ip_address: '203.0.113.12',
				whitelisted: true,
				expires_at: 1000,
				expires_in_seconds: 240
			})
		),
		http.post('*/knock', async () => {
			await waiting
			return new HttpResponse(null, {status: 429})
		})
	)
	const {user} = render(<KnockerPage />)
	await user.click(await screen.findByRole('button', {name: 'Renew'}))
	const busy = await screen.findByRole('button', {name: 'Renewing'})
	expect(busy).toBeDisabled()
	expect(busy).toHaveAttribute('aria-busy', 'true')
	expect(screen.getByText(/203\.0\.113\.12/)).toBeVisible()
	expect(screen.getByText(/left$/)).toBeVisible()
	release()
	expect(await screen.findByText(/previous grant/i)).toBeVisible()
	expect(screen.getByRole('button', {name: 'Retry'})).toBeEnabled()
})

it('distinguishes a pending status check from a knock', async () => {
	saveSession(saved)
	let release = () => {}
	const waiting = new Promise<void>(resolve => {
		release = resolve
	})
	server.use(
		http.get('*/status', async () => {
			await waiting
			return HttpResponse.json({
				ip_address: '203.0.113.12',
				whitelisted: false,
				expires_at: null,
				expires_in_seconds: 0
			})
		})
	)
	render(<KnockerPage />)
	expect(await screen.findByRole('button', {name: 'Checking'})).toBeDisabled()
	release()
	expect(await screen.findByText('No active grant')).toBeVisible()
})
