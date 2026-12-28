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
