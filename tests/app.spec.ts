import {expect, test} from '@playwright/test'

test('renders knocker web form and performs successful knock', async ({
	page
}) => {
	await page.goto('/')
	await page.getByRole('button', {name: 'Knock', exact: true}).click()

	// Check that the form is visible
	await expect(
		page.getByRole('heading', {name: 'Server settings'})
	).toBeVisible()
	await expect(page.getByRole('textbox', {name: /endpoint url/i})).toBeVisible()
	await expect(page.getByLabel(/token/i)).toBeVisible()
	await expect(
		page.getByRole('button', {name: /save and knock/i})
	).toBeVisible()

	// Fill in the form
	await page
		.getByRole('textbox', {name: /endpoint url/i})
		.fill('https://knocker.example.com')
	await page.getByLabel(/token/i).fill('test-token-123')
	await page.getByRole('spinbutton', {name: /ttl/i}).fill('1800')

	// Submit the form
	await page.getByRole('button', {name: /save and knock/i}).click()

	// Check for success message
	await expect(page.getByText(/success/i)).toBeVisible()
	await expect(page.getByText(/192\.168\.1\.100/)).toBeVisible()
	await expect(page.getByText(/1800 seconds/)).toBeVisible()
})

test('shows error message on failed knock', async ({page}) => {
	await page.goto('/')
	await page.getByRole('button', {name: 'Knock', exact: true}).click()

	// Fill in the form with invalid token
	await page
		.getByRole('textbox', {name: /endpoint url/i})
		.fill('https://knocker.example.com')
	await page.getByLabel(/token/i).fill('invalid-token')

	// Submit the form
	await page.getByRole('button', {name: /save and knock/i}).click()

	// Check for error message
	await expect(page.getByText(/error/i)).toBeVisible()
	await expect(page.getByText(/invalid api key/i)).toBeVisible()
})

test('self-hosted client reloads using status and preserves explicit auto-knock', async ({
	page
}) => {
	const requests: string[] = []
	page.on('request', req => {
		if (req.url().startsWith('https://knocker.example.com/'))
			requests.push(req.method())
	})
	await page.goto('/')
	await expect(page.locator('#about')).toHaveCount(0)
	await page.getByRole('button', {name: 'Settings'}).click()
	await page
		.getByLabel(/endpoint url/i)
		.fill('https://knocker.example.com/knock')
	await page.getByLabel(/token/i).fill('test-token-123')
	await page.getByRole('button', {name: 'Save and knock'}).click()
	await expect(page.getByText(/success/i)).toBeVisible()
	await page.reload()
	await expect(page.getByText('No active grant')).toBeVisible()
	await page.getByRole('switch').check()
	await page.reload()
	await expect(page.getByText(/success/i)).toBeVisible()
	expect(requests).toEqual(['POST', 'GET', 'POST'])
})
