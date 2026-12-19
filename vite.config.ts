/// <reference types="vitest/config" />

import {readFileSync} from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import {defineConfig} from 'vite'

const clientMetadata =
	/<!-- client metadata -->[\s\S]*?<!-- end client metadata -->/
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
						.replace(clientMetadata, fragment('head.html'))
						.replace(
							'<!-- discovery -->',
							fragment('landing.html') +
								'<script type="module" src="./site/landing.js"></script>'
						)
				}
			},
			generateBundle() {
				this.emitFile({
					type: 'asset',
					fileName: 'sitemap.xml',
					source: readFileSync(path.resolve(__dirname, 'site/sitemap.xml'))
				})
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
