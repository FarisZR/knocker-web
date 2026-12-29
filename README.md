# Knocker Web

![Test workflow](https://github.com/FarisZR/knocker-web/actions/workflows/test.yml/badge.svg) [![License](https://img.shields.io/badge/license-MIT-green.svg)](https://github.com/FarisZR/knocker-web/blob/main/LICENSE)

Knocker Web is a browser client for [Knocker](https://github.com/FarisZR/knocker). Send an authenticated HTTP knock to grant temporary IP access through firewalld or a reverse proxy.

![Knocker Web](public/screenshot.png)

## Tech Stack

- [Vite 7](https://vitejs.dev) with [React 19](https://reactjs.org), [TypeScript 5](https://www.typescriptlang.org) and [absolute imports](https://github.com/aleclarson/vite-tsconfig-paths).
- [Tailwind CSS v4](https://tailwindcss.com) for styling with custom accent color (#fde562).
- [TanStack Query](https://tanstack.com/query) for API state management.
- [Valibot](https://valibot.dev) for runtime type validation.
- [Biome V2](https://next.biomejs.dev) for linting, formatting and automatic import sorting.
- Comprehensive testing with [Vitest 3](https://vitest.dev/), [Testing Library 16](https://testing-library.com/), and [MSW](https://mswjs.io).
- E2E tests with [Playwright](https://playwright.dev).

## Getting started

Clone the repository and install dependencies:

```bash
git clone https://github.com/FarisZR/knocker-web.git
cd knocker-web
pnpm install
```

## Self-hosting

Run `pnpm build` and serve `dist/` over HTTPS. This is the client-only build. Set the server's `cors.allowed_origin` to the origin serving the client. Run `pnpm preview` to try the built files locally. Development mode uses a mock API.

The project homepage and PR previews use `pnpm build --mode site`. This adds the static discovery page, public canonical URL and sitemap. Installed standalone windows hide the discovery section.

## Usage

1. Select **Set up a server** or press the dial. Enter a base URL or a URL ending in `/knock` and an API token.
2. Optionally enter a TTL in seconds or an IP/CIDR. Remote grants require permission on the key.
3. Choose **Save and knock**. The dial shows the granted duration and warns when the server caps your request. Press **Renew** to extend an active grant.

Knocker Web remembers your last successful connection, including the API key, in `localStorage`. The browser does not attach it to page requests as a cookie. The client sends the key to your configured Knocker API for knocks and status checks. Scripts running on the client site can read it, so use a trusted device and origin. Clear site data to remove the saved connection. Other servers used in the same open page are available in Settings until you reload.

On the first visit after upgrading, Knocker Web imports the old connection, auto-knock setting and theme, then expires its three cookies. The initial page request can still carry the old cookies before the client runs. A valid local value takes precedence over a stale cookie. If persistent storage is blocked, the client tries tab storage and otherwise keeps the values only for the open page.

### Knocker v2

Route `GET /status` alongside `POST /knock` and allow CORS preflights for both. With auto-knock off, a saved connection checks the current IP on load without extending access. **Check current IP** refreshes that status. It covers dynamic grants only. Remote IP/CIDR targets skip this check.

**Auto-knock on page load** sends one knock instead. Older servers without status support still accept manual and automatic knocks. Failed requests, including HTTP 429 responses, require a manual retry.

## Scripts

- `pnpm dev` - start a development server with hot reload.
- `pnpm build` - build for production. The generated files will be on the `dist` folder.
- `pnpm preview` - locally preview the production build.
- `pnpm test` - run unit and integration tests related to changed files based on git.
- `pnpm test:ci` - run all unit and integration tests in CI mode.
- `pnpm test:e2e` - run all e2e tests with Playwright.
- `pnpm test:e2e:ci` - run all e2e tests headlessly.
- `pnpm format` - format all files with Biome Formatter.
- `pnpm lint` - runs TypeScript and Biome.
- `pnpm validate` - runs `lint`, `test:ci` and `test:e2e:ci`.
