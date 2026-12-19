import {HttpResponse, http} from 'msw'
import {App} from './App'
import {server} from './mocks/server'
import {queryClient, render, screen, waitFor} from './test-utils'
import {clearSession} from './utils/sessionStorage'

beforeEach(() => {
	clearSession()
	sessionStorage.clear()
	queryClient.clear()
})

const widths = [360, 1280]

it.each(widths)('renders knocker form with %o viewport', async width => {
	window.happyDOM?.setViewport({width, height: 720})
	const {user} = render(<App />, {route: '/'})
	await user.click(screen.getByRole('button', {name: 'Settings'}))
	expect(screen.getByAltText('Knocker Web')).toBeInTheDocument()
	expect(screen.getByLabelText(/endpoint url/i)).toBeInTheDocument()
	expect(screen.getByLabelText(/token/i)).toBeInTheDocument()
	expect(
		screen.getByRole('button', {name: /save and knock/i})
	).toBeInTheDocument()
})

it('performs successful knock', async () => {
	const {user} = render(<App />)
	await user.click(screen.getByRole('button', {name: 'Settings'}))

	await user.type(screen.getByLabelText(/endpoint url/i), 'https://example.com')
	await user.type(screen.getByLabelText(/token/i), 'test-token-123')
	await user.click(screen.getByRole('button', {name: /save and knock/i}))

	await waitFor(() => {
		expect(screen.getByText(/success/i)).toBeInTheDocument()
	})
})

it('handles knock error', async () => {
	queryClient.clear()
	server.use(
		http.post('*/knock', () =>
			HttpResponse.json({error: 'Invalid API key'}, {status: 401})
		)
	)

	const {user} = render(<App />)
	await user.click(screen.getByRole('button', {name: 'Settings'}))

	await user.type(screen.getByLabelText(/endpoint url/i), 'https://example.com')
	await user.type(screen.getByLabelText(/token/i), 'bad-token')
	await user.click(screen.getByRole('button', {name: /save and knock/i}))

	await waitFor(() => {
		expect(screen.getByText(/invalid api key/i)).toBeInTheDocument()
	})
})

it('renders the client header', () => {
	render(<App />)
	expect(screen.getByAltText('Knocker Web')).toBeInTheDocument()
})

it('renders on nested paths when hosted in a subdirectory', async () => {
	const {user} = render(<App />, {route: '/knocker-web/pr-preview/pr-1/'})
	await user.click(screen.getByRole('button', {name: 'Settings'}))

	expect(screen.getByAltText('Knocker Web')).toBeInTheDocument()
	expect(screen.getByLabelText(/endpoint url/i)).toBeInTheDocument()
})

it('remembers the selected client theme', async () => {
	const {user, unmount} = render(<App />)
	await user.click(screen.getByRole('button', {name: 'Light theme'}))
	unmount()
	render(<App />)
	const theme = screen.getByRole('button', {name: 'Light theme'})
	expect(theme).toHaveAttribute('aria-pressed', 'true')
	await user.click(theme)
	expect(theme).toHaveAttribute('aria-pressed', 'false')
})
