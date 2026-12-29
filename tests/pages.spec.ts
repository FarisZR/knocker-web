import {expect, test} from '@playwright/test'

// Serve the assembled static files at a nested Pages URL without a dev server fallback.
const home = 'https://knocker.test/pr-preview/pr-17/'
const client = `${home}web/`

test.beforeEach(async ({page}) => {
	await page.route(`${home}**`, async route => {
		const file = route.request().url().slice(home.length)
		const path = file.endsWith('/') || !file ? `${file}index.html` : file
		await route.fulfill({path: `dist/${path}`})
	})
})

test('the client chooser is public and only Web can auto-knock', async ({
	page
}) => {
	const requests: string[] = []
	await page.route(/^https:\/\/knocker\.test\/(knock|status)$/, async route => {
		requests.push(route.request().method())
		await route.fulfill({
			json: {
				whitelisted_entry: '203.0.113.42',
				expires_at: Date.now() / 1000 + 300,
				expires_in_seconds: 300
			}
		})
	})
	await page.addInitScript(url => {
		if (location.href !== url) return
		localStorage.setItem(
			'knocker_session',
			JSON.stringify({
				endpoint: 'https://knocker.test/knock',
				token: 'test-token-123',
				ttl: 300,
				ip: null
			})
		)
		localStorage.setItem('knocker_auto_knock', '1')
	}, home)
	await page.goto(home)
	await expect(page.locator('#root')).toHaveCount(0)
	await page.getByRole('button', {name: /Let access expire/}).click()
	await expect(page.locator('.demo .status')).toContainText('Expired')
	await page.getByRole('link', {name: 'Install Knocker'}).click()
	await expect(page).toHaveURL(`${home}#clients`)
	await expect(page.locator('#clients a')).toHaveCount(4)
	expect(requests).toEqual([])

	await page.getByRole('link', {name: /^Web /}).click()
	await expect(page).toHaveURL(client)
	await expect(page.getByText('203.0.113.42')).toBeVisible()
	await expect(page.locator('#clients')).toHaveCount(0)
	expect(requests).toEqual(['POST'])
	await page.getByRole('link', {name: 'About Knocker'}).click()
	await expect(page).toHaveURL(`${home}#about`)
	await page.goto(`${home}#privacy`)
	await expect(page.locator('#privacy')).toHaveAttribute('open', '')
	expect(requests).toEqual(['POST'])
})

test('old and new home-screen launches reach the client', async ({page}) => {
	await page.goto(home)
	const startUrl = await page.evaluate(async () => {
		const url =
			document.querySelector<HTMLLinkElement>('link[rel=manifest]')?.href
		if (!url) throw new Error('Missing manifest')
		const manifest = await (await fetch(url)).json()
		return new URL(manifest.start_url, url).href
	})
	expect(startUrl).toBe(client)
	await page.addInitScript(() =>
		Object.defineProperty(navigator, 'standalone', {value: true})
	)
	await page.reload()
	await expect(page).toHaveURL(client)
	await expect(
		page.getByRole('button', {name: 'Set up a server'})
	).toBeVisible()
	await page.getByRole('link', {name: 'About Knocker'}).click()
	await expect(page).toHaveURL(`${home}#about`)
})
