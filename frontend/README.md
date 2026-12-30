# PokéDuelist frontend

Angular app. Requires the Node version in `.nvmrc` (26).

For local development, the backend must run on port `8081`; the dev server proxies `/api` there. Later, API traffic will go through the gateway.

`http://localhost:4200/dev/board` shows the match board with fixtures and no server (`?fixture=knockout` opens one of them). Only development builds have it.

| Command         | Purpose                                   |
| --------------- | ----------------------------------------- |
| `npm ci`        | Install the locked dependencies           |
| `npm start`     | Serve locally at `http://localhost:4200/` |
| `npm run lint`  | Lint TypeScript and templates             |
| `npm test`      | Run the unit tests once                   |
| `npm run build` | Production build into `dist/`             |
| `npm run e2e`   | Type-check and run the end-to-end tests   |

## End-to-end tests

Playwright, Chromium only, in `e2e/`. Each test plays the host and the guest in two separate browser contexts.

Before the first run:

1. Have Java 21 available and create `.env` from `.env.example` at the repository root.
2. Install the browser from `frontend/`: `npx playwright install chromium`.
3. Start the data services from the repository root (Playwright does not start them):

   ```sh
   docker compose --env-file .env -f infra/docker-compose.yml up -d
   ```

Then run `npm run e2e` in `frontend/`. It builds and starts the backend (port `8081`) with the values of `.env`, starts the frontend (port `4200`), and stops both at the end. Outside CI, a server that is already running on one of those ports is reused, so make sure it runs the code you want to test. The first start of the backend imports the `xy1` cards and needs internet.

`npx playwright show-report` opens the last HTML report, with a trace of each failed test.

The full match test (`e2e/match.spec.ts`) is marked `test.fixme`: no match can start until the demo decks exist (#106). Remove the mark when they do.

In CI, the `e2e` job runs every night and on demand (`workflow_dispatch`), never on pull requests.
