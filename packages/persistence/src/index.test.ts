import { describe, it, expect } from 'vitest';
import {
	version,
	FileAdapter,
	IndexedDBAdapter,
	MemoryAdapter
} from './index';

describe('@fatos/persistence', () => {
	it('should export version', () => {
		expect(version).toBeDefined();
	});

	it('exports every adapter with the StorageAdapter shape (load/save/close)', () => {
		const adapters: unknown[] = [
			new FileAdapter('/tmp/fatos-test.json'),
			new IndexedDBAdapter(),
			new MemoryAdapter()
		];

		for (const adapter of adapters) {
			expect(typeof (adapter as { load: unknown }).load).toBe('function');
			expect(typeof (adapter as { save: unknown }).save).toBe('function');
			expect(typeof (adapter as { close: unknown }).close).toBe('function');
		}
	});
});

