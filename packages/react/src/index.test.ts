/**
 * React integration tests
 */

import { describe, it, expect } from 'vitest';
import { createElement, type ReactElement } from 'react';
import { act, create as createTestRenderer, type ReactTestRenderer } from 'react-test-renderer';
import {
	FatosProvider,
	createClient,
	useDatalogQuery,
	useEntity,
	useFatosClient,
	useQuery,
	useSyncedClient,
	useTransaction,
	version
} from './index';
import type { EntityState, QueryTerm, TransactionRecord } from './index';

// react-test-renderer drives hooks without a DOM (no jsdom); opt into act().
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function render(element: ReactElement): ReactTestRenderer {
	let renderer: ReactTestRenderer = null as never;
	act(() => {
		renderer = createTestRenderer(element);
	});
	return renderer;
}

describe('@fatos/react', () => {
	it('should export version', () => {
		expect(version).toBeDefined();
	});

	it('exports phase 2 react integration primitives', () => {
		expect(typeof createClient).toBe('function');
		expect(typeof FatosProvider).toBe('function');
		expect(typeof useFatosClient).toBe('function');
		expect(typeof useQuery).toBe('function');
		expect(typeof useDatalogQuery).toBe('function');
		expect(typeof useEntity).toBe('function');
		expect(typeof useTransaction).toBe('function');
	});

	it('throws when data hooks are used outside FatosProvider', () => {
		function Probe() {
			useQuery({ 'user/role': 'admin' });
			return null;
		}

		expect(() => createTestRenderer(createElement(Probe))).toThrow(
			'useFatosClient must be used within FatosProvider'
		);
	});

	it('useQuery(selector) keeps snapshot identity across unrelated writes and updates on relevant ones', () => {
		const client = createClient();
		client.add(1, 'user/role', 'admin');
		client.add(1, 'user/name', 'Alice');

		const snapshots: EntityState[][] = [];
		let renderCount = 0;
		function Probe() {
			renderCount += 1;
			const admins = useQuery((db) => db.find({ 'user/role': 'admin' }));
			snapshots.push(admins);
			return createElement('div', null, String(admins.length));
		}

		render(createElement(FatosProvider, { client }, createElement(Probe)));
		expect(renderCount).toBe(1);
		expect(snapshots).toHaveLength(1);
		const initial = snapshots[0];

		// Unrelated write: useSyncExternalStore bails out, identical snapshot.
		act(() => {
			client.add(1, 'user/age', 30);
		});
		expect(renderCount).toBe(1);
		expect(snapshots).toHaveLength(1);
		expect(snapshots[0]).toBe(initial);

		// Relevant write: re-render with a fresh snapshot.
		act(() => {
			client.add(2, 'user/role', 'admin');
		});
		expect(renderCount).toBe(2);
		expect(snapshots).toHaveLength(2);
		expect(snapshots[1]).not.toBe(initial);
		expect(snapshots[1]).toEqual([
			{ id: 1, 'user/role': 'admin', 'user/name': 'Alice', 'user/age': 30 },
			{ id: 2, 'user/role': 'admin' }
		]);

		// The updated snapshot stays stable across further unrelated writes.
		const updated = snapshots[1];
		act(() => {
			client.add(2, 'user/name', 'Bob');
		});
		expect(renderCount).toBe(2);
		expect(snapshots[1]).toBe(updated);
	});

	it('useQuery(criteria) keeps snapshot identity across unrelated writes', () => {
		const client = createClient();
		client.add(1, 'user/role', 'admin');
		client.add(1, 'user/name', 'Alice');

		const snapshots: EntityState[][] = [];
		let renderCount = 0;
		function Probe() {
			renderCount += 1;
			// A fresh criteria object per render maps to the same query key,
			// so the memoized snapshot is reused.
			const admins = useQuery({ 'user/role': 'admin' });
			snapshots.push(admins);
			return createElement('div', null, String(admins.length));
		}

		render(createElement(FatosProvider, { client }, createElement(Probe)));
		expect(renderCount).toBe(1);
		expect(snapshots).toHaveLength(1);
		const initial = snapshots[0];

		// Unrelated attribute: no re-render, identical snapshot.
		act(() => {
			client.add(1, 'user/age', 30);
		});
		expect(renderCount).toBe(1);
		expect(snapshots[0]).toBe(initial);

		// Relevant write: fresh snapshot with the new match.
		act(() => {
			client.add(2, 'user/role', 'admin');
		});
		expect(renderCount).toBe(2);
		expect(snapshots[1]).not.toBe(initial);
		expect(snapshots[1]).toEqual([
			{ id: 1, 'user/role': 'admin', 'user/name': 'Alice', 'user/age': 30 },
			{ id: 2, 'user/role': 'admin' }
		]);
	});

	it('useQuery(criteria, { orderBy }) returns ordered results and re-sorts live on order writes', () => {
		const client = createClient();
		client.transact([
			['add', 1, 'card/column', 'todo'],
			['add', 1, 'card/order', 3],
			['add', 2, 'card/column', 'todo'],
			['add', 2, 'card/order', 1]
		]);

		const snapshots: EntityState[][] = [];
		let renderCount = 0;
		function Probe() {
			renderCount += 1;
			const cards = useQuery({ 'card/column': 'todo' }, { orderBy: ['card/order', 'asc'] });
			snapshots.push(cards);
			return createElement('div', null, String(cards.map((card) => card.id).join(',')));
		}

		render(createElement(FatosProvider, { client }, createElement(Probe)));
		expect(renderCount).toBe(1);
		expect(snapshots[0].map((card) => card.id)).toEqual([2, 1]);

		// A write to the sort key on a matching entity re-orders live: the
		// orderBy attribute is a tracked live dependency, not just the criteria.
		act(() => {
			client.transact([
				['retract', 1, 'card/order', 3],
				['add', 1, 'card/order', 0]
			]);
		});
		expect(renderCount).toBe(2);
		expect(snapshots[1].map((card) => card.id)).toEqual([1, 2]);

		// An unrelated write does not re-render.
		act(() => {
			client.add(1, 'card/color', 'red');
		});
		expect(renderCount).toBe(2);
	});

	it('useQuery(criteria, { asOf }) reads historical state and stays stable across later writes', () => {
		const client = createClient();
		client.add(1, 'item/status', 'draft');
		client.set(1, 'item/status', 'published');

		const snapshots: EntityState[][] = [];
		let renderCount = 0;
		function Probe({ asOf }: { asOf?: number | null }) {
			renderCount += 1;
			const items = useQuery({ 'item/status': { $exists: true } }, { asOf });
			snapshots.push(items);
			return createElement('div', null, String(items[0]?.['item/status'] ?? 'none'));
		}

		const renderer = render(createElement(FatosProvider, { client }, createElement(Probe, { asOf: 1 })));
		expect(renderCount).toBe(1);
		expect(snapshots[0]).toEqual([{ id: 1, 'item/status': 'draft' }]);

		act(() => {
			client.set(1, 'item/status', 'archived');
		});
		expect(renderCount).toBe(1);

		act(() => {
			renderer.update(createElement(FatosProvider, { client }, createElement(Probe, { asOf: null })));
		});
		expect(renderCount).toBe(2);
		expect(snapshots[1]).toEqual([{ id: 1, 'item/status': 'archived' }]);
	});

	it('useDatalogQuery memoizes rows across unrelated writes', () => {
		const client = createClient();
		client.add(1, 'user/role', 'admin');
		client.add(1, 'user/name', 'Alice');

		const snapshots: QueryTerm[][][] = [];
		let renderCount = 0;
		function Probe() {
			renderCount += 1;
			const rows = useDatalogQuery({ find: ['?e'], where: [['?e', 'user/role', 'admin']] });
			snapshots.push(rows);
			return createElement('div', null, String(rows.length));
		}

		render(createElement(FatosProvider, { client }, createElement(Probe)));
		expect(renderCount).toBe(1);
		expect(snapshots[0]).toEqual([[1]]);
		const initial = snapshots[0];

		act(() => {
			client.add(1, 'user/age', 30); // unrelated attribute
		});
		expect(renderCount).toBe(1);
		expect(snapshots[0]).toBe(initial);

		act(() => {
			client.add(2, 'user/role', 'admin'); // relevant write
		});
		expect(renderCount).toBe(2);
		expect(snapshots[1]).toEqual([[1], [2]]);
	});

	it('useEntity memoizes the entity snapshot across unrelated writes', () => {
		const client = createClient();
		client.add(1, 'user/name', 'Alice');
		client.add(2, 'user/name', 'Bob');

		const snapshots: (EntityState | null)[] = [];
		let renderCount = 0;
		function Probe() {
			renderCount += 1;
			const entity = useEntity(1);
			snapshots.push(entity);
			return createElement('div', null, String(entity?.id ?? 'none'));
		}

		render(createElement(FatosProvider, { client }, createElement(Probe)));
		expect(renderCount).toBe(1);
		expect(snapshots[0]).toEqual({ id: 1, 'user/name': 'Alice' });
		const initial = snapshots[0];

		// A write to a different entity re-evaluates the live handle but the
		// memoized snapshot is unchanged, so React bails out.
		act(() => {
			client.add(2, 'user/age', 30);
		});
		expect(renderCount).toBe(1);
		expect(snapshots[0]).toBe(initial);

		act(() => {
			client.add(1, 'user/age', 30);
		});
		expect(renderCount).toBe(2);
		expect(snapshots[1]).not.toBe(initial);
		expect(snapshots[1]).toEqual({ id: 1, 'user/name': 'Alice', 'user/age': 30 });
	});

	it('useEntity handles missing entities, retractions, and changing eid props', () => {
		const client = createClient();
		client.add(1, 'user/name', 'Alice');
		client.add(2, 'user/name', 'Bob');

		const snapshots: (EntityState | null)[] = [];
		function Probe({ eid }: { eid: number }) {
			const entity = useEntity(eid);
			snapshots.push(entity);
			return createElement('div', null, String(entity?.['user/name'] ?? 'none'));
		}

		const renderer = render(createElement(FatosProvider, { client }, createElement(Probe, { eid: 99 })));
		expect(snapshots[0]).toBeNull();

		act(() => {
			renderer.update(createElement(FatosProvider, { client }, createElement(Probe, { eid: 1 })));
		});
		expect(snapshots.at(-1)).toEqual({ id: 1, 'user/name': 'Alice' });

		act(() => {
			client.retract(1, 'user/name', 'Alice');
		});
		expect(snapshots.at(-1)).toBeNull();

		act(() => {
			renderer.update(createElement(FatosProvider, { client }, createElement(Probe, { eid: 2 })));
		});
		expect(snapshots.at(-1)).toEqual({ id: 2, 'user/name': 'Bob' });
	});

	it('useTransaction returns the memoized transaction history', () => {
		const client = createClient();
		client.add(1, 'user/name', 'Alice'); // transaction 1

		const snapshots: readonly (readonly TransactionRecord[])[] = [];
		let renderCount = 0;
		function Probe() {
			renderCount += 1;
			const transactions = useTransaction();
			snapshots.push(transactions);
			return createElement('div', null, String(transactions.length));
		}

		render(createElement(FatosProvider, { client }, createElement(Probe)));
		expect(renderCount).toBe(1);
		expect(snapshots[0]).toHaveLength(1);
		const initial = snapshots[0];

		act(() => {
			client.add(1, 'user/age', 30); // transaction 2
		});
		expect(renderCount).toBe(2);
		expect(snapshots[1]).not.toBe(initial);
		expect(snapshots[1]).toHaveLength(2);

		// Prior records keep their identity inside the new snapshot.
		expect(snapshots[1]?.[0]).toBe(initial[0]);
	});
});

/** Wire-tagged sync frame helper. */
function syncJson(message: unknown): string {
	return JSON.stringify(message);
}

/** Minimal WebSocket surface the syncing client drives (mirrors the client test double). */
class FakeSyncSocket {
	readyState = 0;
	sent: string[] = [];
	private listeners = new Map<string, Array<(event: unknown) => void>>();

	addEventListener(type: string, listener: (event: unknown) => void): void {
		const set = this.listeners.get(type) ?? [];
		set.push(listener);
		this.listeners.set(type, set);
	}

	removeEventListener(type: string, listener: (event: unknown) => void): void {
		const set = this.listeners.get(type);
		if (!set) {
			return;
		}
		this.listeners.set(
			type,
			set.filter((existing) => existing !== listener)
		);
	}

	send(data: string): void {
		this.sent.push(data);
	}

	close(): void {
		if (this.readyState === 3) {
			return;
		}
		this.readyState = 3;
		this.emit('close', {});
	}

	open(): void {
		this.readyState = 1;
		this.emit('open', {});
	}

	message(data: string): void {
		this.emit('message', { data });
	}

	private emit(type: string, event: unknown): void {
		for (const listener of this.listeners.get(type) ?? []) {
			listener(event);
		}
	}
}

describe('useSyncedClient', () => {
	it('mirrors the syncing client lifecycle into React state', () => {
		const snapshots: string[] = [];
		let fakeSocket: FakeSyncSocket | null = null;

		function Probe() {
			const { client, sync, status } = useSyncedClient('ws://test/ws', {
				createSocket: () => {
					fakeSocket = new FakeSyncSocket();
					return fakeSocket;
				},
				fetch: (async () => {
					throw new Error('not used in this test');
				}) as unknown as typeof fetch
			});
			snapshots.push(`${status}:${client !== null ? 'client' : '-'}:${sync !== null ? 'sync' : '-'}`);
			return null;
		}

		const renderer = render(createElement(Probe));
		// initial render, then the effect creates + starts the syncing client
		expect(snapshots).toEqual(['idle:-:-', 'connecting:client:sync']);
		expect(fakeSocket).not.toBeNull();

		// socket opens and the server answers the sync frame → status synced
		act(() => {
			fakeSocket?.open();
		});
		const syncMessage = JSON.parse(fakeSocket?.sent[0] ?? '') as { id: string };
		act(() => {
			fakeSocket?.message(syncJson({ type: 'synced', id: syncMessage.id }));
		});
		expect(snapshots.at(-1)).toBe('synced:client:sync');

		act(() => {
			renderer.unmount();
		});
		expect(fakeSocket?.readyState).toBe(3);
	});

	it('surfaces errors and updates client reference on full snapshot replacement', () => {
		let fakeSocket: FakeSyncSocket | null = null;
		const seenClients: unknown[] = [];
		let lastError: Error | null = null;

		function Probe() {
			const { client, error } = useSyncedClient('ws://test/ws', {
				createSocket: () => {
					fakeSocket = new FakeSyncSocket();
					return fakeSocket;
				},
				fetch: (async () => {
					throw new Error('not used in this test');
				}) as unknown as typeof fetch
			});
			if (client !== null && seenClients.at(-1) !== client) {
				seenClients.push(client);
			}
			lastError = error;
			return null;
		}

		const renderer = render(createElement(Probe));
		expect(seenClients).toHaveLength(1);

		act(() => {
			fakeSocket?.open();
		});
		const syncMessage = JSON.parse(fakeSocket?.sent[0] ?? '') as { id: string };
		act(() => {
			fakeSocket?.message(
				syncJson({
					type: 'snapshot',
					id: syncMessage.id,
					facts: [[1, 'item/name', 'Widget', 1, 'add']],
					transactions: [[1, 1000, {}]]
				})
			);
			fakeSocket?.message(syncJson({ type: 'synced', id: syncMessage.id }));
		});
		expect(seenClients).toHaveLength(2);

		act(() => {
			fakeSocket?.message('not-valid-json');
		});
		expect(lastError).toBeInstanceOf(Error);

		act(() => {
			renderer.unmount();
		});
	});
});

