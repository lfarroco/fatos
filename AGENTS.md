# AGENTS

## Project

Fatos is a TypeScript monorepo for a lightweight temporal fact database that stores immutable facts and transaction history.

Primary goals:
- Temporal, append-only data model (facts are `[eid, attribute, value, tx, op]`, never mutated)
- Deterministic queries and indexing (EAVT / AEVT / AVET indexes, `find` operators, `pull`, Datalog equi-joins)
- Full-stack usage (browser + Node.js server) with incremental WebSocket sync

**The same engine runs in the browser and on the server** — `@fatos/core` is the shared
core, `@fatos/client` wraps it for the browser, `@fatos/server` wraps it for Node. Keep
`@fatos/core` environment-agnostic (no `node:*`, `ws`, `fs`, or DOM APIs).

## Monorepo Packages

- `packages/core`: shared database engine — facts, transactions, EAVT/AEVT/AVET indexes, Datalog query execution, live queries, schema. Runs in browser + Node.
- `packages/client`: client API (`FatosClient extends EventTarget`, reactive `observe*`/`live`, WebSocket sync via `sync.ts`).
- `packages/server`: Node.js server — HTTP API, WebSocket fan-out, synchronization, persistence wiring.
- `packages/persistence`: storage adapters implementing `StorageAdapter` — `FileAdapter` (snapshot + append log), `IndexedDBAdapter`, `MemoryAdapter`.
- `packages/react`: React bindings and hooks (`FatosProvider`, `useQuery`, `useDatalogQuery`, `useEntity`, `useTransaction`, `useSyncedClient`).
- `packages/app-replay`: reference demo app (time-travel flow builder with Playwright E2E coverage).

## Documentation

- [PLAN.md](PLAN.md) — completed scope and deliberate non-goals.
- [docs/design/](docs/design/README.md) — design series: 01 data model, 02 transact/query, 03 reactivity/wire protocol, 04 phasing, 05 interned keys.
- [docs/performance-bottlenecks.md](docs/performance-bottlenecks.md) — server-side performance hardening (B1–B4).
- [docs/sync-strategies.md](docs/sync-strategies.md), [docs/client-guide.md](docs/client-guide.md), [docs/react-guide.md](docs/react-guide.md) — usage guides.

## Working Guidance

- Keep changes focused and package-scoped; preserve package boundaries.
- Preserve TypeScript strictness (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`) and type-aware lint (`@typescript-eslint`).
- Add or update tests with behavior changes (vitest, per package).
- `@fatos/core` is shared by browser and server: never add Node-only or browser-only imports there.

## Commands

Run from the repo root:

| Task | Command |
|---|---|
| Tests (one-shot) | `npm run test:run` (or `npx vitest run packages/core`) |
| Tests (watch) | `npm run test --workspace @fatos/core` |
| Browser E2E | `npm run test:e2e` |
| Type-check | `npm run types` |
| Lint | `npm run lint` |
| Build (all) | `npm run build` |
| Build (one package) | `npm run build --workspace @fatos/persistence` |
| Core benchmark | `npm run benchmark --workspace @fatos/core` |

Cross-package dependencies (`@fatos/*`) resolve through each package's built `dist/`. After changing a package's public API, rebuild it before type-checking or testing dependents.
