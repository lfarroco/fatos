export const version = '1.0.0';

export type { DatabaseSnapshot, StorageAdapter } from './types';

export { FileAdapter } from './adapters/file';
export { IndexedDBAdapter, type IndexedDBAdapterOptions } from './adapters/indexeddb';
export { MemoryAdapter } from './adapters/memory';

