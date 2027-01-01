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

### Container image

```bash
docker run -d --name knocker-web -p 8080:8080 ghcr.io/fariszr/knocker-web:v2
```

The image serves the client over plain HTTP on port 8080 as a non-root user. It has no settings. You enter the server URL and API key in the browser. Put it behind a reverse proxy that handles HTTPS, because browsers block an HTTPS page from calling an HTTP server and the API key should not travel unencrypted.

| Tag | Contents |
| --- | --- |
| `latest` | Latest release |
| `v2` | Latest v2 release |
| `v2.0.0` | One specific release |
| `main` | Development build |

Images support `linux/amd64`, `linux/arm64` and `linux/arm/v7`.

#### With the Knocker server

Add the client to the [server's Compose file](https://github.com/FarisZR/knocker/blob/main/docker-compose.yml), on the same network as your proxy:

```yaml
services:
  knocker-web:
    image: ghcr.io/fariszr/knocker-web:v2
    restart: unless-stopped
    read_only: true
    tmpfs:
      - /tmp
    cap_drop:
      - ALL
    networks:
      - caddy_net
```

Then serve both from one domain. In Caddy:

```caddyfile
knock.your-domain.com {
  @api path /knock /status
  handle @api {
    request_body {
      max_size 4KB
    }
    reverse_proxy knocker:8000
  }
  handle {
    reverse_proxy knocker-web:8080
  }
}
```

Open `https://knock.your-domain.com` and enter the same address as the server URL. Requests stay on one origin, so CORS does not apply. Do not put the client behind Knocker's own `forward_auth` check, or you will need access before you can knock.

If you give the client its own domain instead, set `cors.allowed_origin` in `knocker.yaml` to that origin, for example `https://knocker-web.your-domain.com`.

### Static files

Download `knocker-web-<version>.tar.gz` from the [latest release](https://github.com/FarisZR/knocker-web/releases/latest), or run `pnpm build` and use `dist/`. Serve the files over HTTPS from any path. Run `pnpm preview` to try a local build. Development mode uses a mock API.

### Releasing

Add `docs/releases/v<version>.md`, with the release title as its first heading, and update the version in `package.json`. After merging, push a `v<version>` tag. The [container workflow](.github/workflows/container.yml) publishes the signed image, then creates the GitHub release.

### Public website

[Open Knocker Web](https://knocker.fariszr.com/web/) or bookmark `/web/` for direct access. The [homepage](https://knocker.fariszr.com/) lives in [FarisZR/knocker](https://github.com/FarisZR/knocker/tree/main/site). Reading it does not check status or trigger auto-knock. The two pages share a browser origin, so moving to `/web/` preserves saved connections. Existing installed windows that launch at the root are forwarded to the client.

For the combined Pages build, run `bash scripts/build-pages.sh ../knocker/site` with a local checkout of Knocker, Bash and jq. Then use `pnpm preview`. The output contains the homepage at `dist/index.html` and the PWA at `dist/web/`. Relative URLs support PR previews and nested installs.

The [Publish website workflow](.github/workflows/deploy.yml) assembles the site on pushes to `main` and checks for changes to Knocker's homepage every six hours. It publishes the built files to the `cloudflare-pages` branch. Cloudflare Pages automatically deploys that branch to `knocker.fariszr.com`. It needs no Cloudflare token in GitHub Actions.

For a coordinated preview, push a branch of the same name to both repositories. The [PR workflow](.github/workflows/pr-preview.yml) updates `pr-preview/pr-<number>/` on the same publishing branch. See the [publishing guide](https://github.com/FarisZR/knocker/blob/main/docs/website.md). Forks continue to deploy the standalone client to GitHub Pages.

## Usage

1. Select **Set up a server** or press the dial. Enter a base URL or a URL ending in `/knock` and an API token.
2. Optionally enter a TTL in seconds or an IP/CIDR. Remote grants require permission on the key.
3. Choose **Save and knock**. The dial shows the granted duration and warns when the server caps your request. Press **Renew** to extend an active grant.

Knocker Web remembers your last successful connection, including the API key, in `localStorage`. The browser does not attach it to page requests as a cookie. The client sends the key to your configured Knocker API for knocks and status checks. Scripts running on the client site can read it, so use a trusted device and origin. Clear site data to remove the saved connection. Other servers used in the same open page are available in Settings until you reload.

On the first visit to the client after upgrading, Knocker Web imports the old connection, auto-knock setting and theme, then expires its three cookies. Requests to the site can still carry the old cookies until the client first runs. A valid local value takes precedence over a stale cookie. If persistent storage is blocked, the client tries tab storage and otherwise keeps the values only for the open page.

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
