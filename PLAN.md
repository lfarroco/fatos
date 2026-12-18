# Project Plan: Fatos

## Status

Fatos is complete as a focused, full-stack TypeScript temporal fact database library across six packages:

- **`@fatos/core`** — Immutable fact store (`[eid, attribute, value, tx, op]`), transactions, EAVT/AEVT/AVET indexes, schema-as-facts (`db/ident`, `db/valueType`, `db/cardinality`, `db/unique`, `db/ref`), object authoring (`insert`, `upsert`, `set`, `patch`, `merge`), `find` operators, `pull`, Datalog equi-joins, time travel (`at`, `atTime`, `diff`), and access-tracking live queries.
- **`@fatos/client`** — Browser/JS client handle (`FatosClient`) and `SyncingClient` with incremental `afterTx`/`afterTime` catch-up, watermark resume, and durable local mirror caching.
- **`@fatos/react`** — `FatosProvider`, `useQuery` (with `orderBy`/`limit`/`offset`/`select`/`asOf`), `useDatalogQuery`, `useEntity`, `useTransaction`, and `useSyncedClient`.
- **`@fatos/server`** — Node.js HTTP and WebSocket server with chunked sync catch-up, single-serialization fan-out, and persistence wiring.
- **`@fatos/persistence`** — Zero-dependency storage adapters: `FileAdapter` (snapshot + JSONL append log), `IndexedDBAdapter`, and `MemoryAdapter`.
- **`@fatos/app-replay`** — Reference demo app with Playwright browser E2E coverage.

## Completed Phases

- [x] **Core Engine** — Fact log, transactions, EAVT/AEVT/AVET indexes, schema-as-facts, refs/upserts/tempids, `find` operators, `pull`, Datalog joins, time travel (`at`, `atTime`, `diff`), live queries.
- [x] **Client & React** — `FatosClient`, `SyncingClient` (incremental catch-up, watermark resume, durable mirror), and React hooks (`useQuery`, `useDatalogQuery`, `useEntity`, `useTransaction`, `useSyncedClient`).
- [x] **Server & Persistence** — Node HTTP/WS server, `FileAdapter`, `IndexedDBAdapter`, `MemoryAdapter`, append-only persistence, chunked catch-up, and broadcast optimizations (B1–B4).
- [x] **Reference Demo & E2E** — `@fatos/app-replay` flow builder with Playwright browser tests.

## Deliberate Non-Goals

- Distributed multi-server replication or sharding
- Offline-first multi-writer CRDT conflict resolution
- External SQL/NoSQL database adapters (PostgreSQL, MongoDB)
- Browser DevTools extension or visual schema designer
- Full-text search
