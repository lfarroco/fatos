# Fatos

A lightweight, full-stack TypeScript temporal fact database with reactive queries, time travel, and incremental sync.

## Overview

Fatos stores application state as immutable append-only facts (`[eid, attribute, value, tx, op]`) rather than mutable objects. The same zero-dependency core engine runs in the browser and on Node.js.

- **Time travel & diffs** — inspect state at any transaction (`at(tx)`) or timestamp (`atTime(ms)`), and compute exact per-step diffs (`diff(txA, txB)`).
- **Schema as facts** — `db/ident`, `db/valueType`, `db/cardinality`, `db/unique`, and `db/ref` live in the fact log alongside data.
- **Querying** — object-criteria `find` with operators (`$eq`, `$ne`, `$gt`, `$gte`, `$lt`, `$lte`, `$in`, `$nin`, `$exists`, `$contains`), sorting/paging, `pull` dot-path ref traversal, and Datalog equi-joins.
- **Fine-grained reactivity** — access-tracking live queries and typed React hooks (`useQuery`, `useDatalogQuery`, `useEntity`, `useTransaction`, `useSyncedClient`).
- **Incremental sync & local persistence** — WebSocket catch-up (`afterTx` / `afterTime`) with durable local caches (`FileAdapter`, `IndexedDBAdapter`, `MemoryAdapter`).

## Packages

- **`@fatos/core`** — Shared zero-dependency database engine (fact log, EAVT/AEVT/AVET indexes, schema, queries, time travel, live queries)
- **`@fatos/client`** — Client API and `SyncingClient` (WebSocket incremental sync + durable mirror cache)
- **`@fatos/react`** — React provider and hooks (`FatosProvider`, `useQuery`, `useDatalogQuery`, `useEntity`, `useTransaction`, `useSyncedClient`)
- **`@fatos/server`** — Node.js HTTP and WebSocket sync server
- **`@fatos/persistence`** — Storage adapters (`FileAdapter`, `IndexedDBAdapter`, `MemoryAdapter`)
- **`@fatos/app-replay`** — Reference demo app: time-travel flow builder with scrub, diff, undo, and snapshot export/import

## Quick Start

### Prerequisites

- Node.js 18+
- npm 9+

### Setup & Verification

```bash
npm install
npm run build
npm run test:run
npm run types
npm run lint
```

### Reference Demo & E2E

```bash
# Run the Replay demo app on http://localhost:4175
npm run client --workspace @fatos/app-replay

# Run Playwright browser E2E tests
npm run test:e2e:install
npm run test:e2e
```

## Documentation

- [docs/README.md](./docs/README.md) — Documentation index
- [docs/client-guide.md](./docs/client-guide.md) — Using `@fatos/client`
- [docs/react-guide.md](./docs/react-guide.md) — Using `@fatos/react`
- [docs/sync-strategies.md](./docs/sync-strategies.md) — Client-server sync protocol and durable caches
- [docs/design/README.md](./docs/design/README.md) — Core API & architecture design series

## License

MIT — see [LICENSE](./LICENSE).
