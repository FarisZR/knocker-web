/// <reference types="vitest/config" />

import {readFileSync} from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import {defineConfig} from 'vite'

const clientMetadata =
	/<!-- client metadata -->[\s\S]*?<!-- end client metadata -->/
const shareImage = 'knocker-v2.png'
// The PR preview serves its own image before the homepage is deployed.
const preview = /^refs\/pull\/(\d+)\/merge$/.exec(
	process.env.GITHUB_REF ?? ''
)?.[1]
const shareBase = preview ? `/pr-preview/pr-${preview}/` : '/'
const shareUrl = `https://knocker.fariszr.com${shareBase}${shareImage}`

export default defineConfig(({mode}) => ({
	base: './',
	plugins: [
		react(),
		tailwindcss(),
		mode === 'site' && {
			name: 'knocker-public-site',
			transformIndexHtml: {
				order: 'pre',
				handler(html) {
					const fragment = (name: string) =>
						readFileSync(path.resolve(__dirname, 'site', name), 'utf8')
					return html
						.replace(
							clientMetadata,
							fragment('head.html').replaceAll('{{shareImage}}', shareUrl)
						)
						.replace(
							'<!-- discovery -->',
							fragment('landing.html') +
								'<script type="module" src="./site/landing.js"></script>'
						)
				}
			},
			generateBundle() {
				for (const fileName of ['sitemap.xml', shareImage]) {
					this.emitFile({
						type: 'asset',
						fileName,
						source: readFileSync(path.resolve(__dirname, 'site', fileName))
					})
				}
			}
		}
	],
	resolve: {
		alias: {
			'@': path.resolve(__dirname, './src')
		}
	},
	test: {
		bail: 1,
		clearMocks: true,
		coverage: {
			enabled: true,
			exclude: ['src/main.tsx', 'src/mocks/browser.ts'],
			include: ['src/**/*'],
			reporter: ['text', 'lcov'],
			reportsDirectory: 'coverage',
			thresholds: {
				branches: 95,
				functions: 90,
				lines: 99,
				statements: 99
			}
		},
		css: false,
		environment: 'happy-dom',
		globals: true,
		include: ['src/**/*.test.ts?(x)'],
		setupFiles: 'src/test-setup.ts'
	}
}))
