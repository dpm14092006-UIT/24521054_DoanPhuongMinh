import type { Draft } from './api';

const STORE = 'drafts';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('lab6-offline', 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'clientRequestId' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const saveDraft = (draft: Draft) => run('readwrite', (s) => s.put(draft));
export const deleteDraft = (id: string) => run('readwrite', (s) => s.delete(id));
export async function listDrafts(uid: string): Promise<Draft[]> {
  const all = await run('readonly', (s) => s.getAll() as IDBRequest<Draft[]>);
  return all.filter((d) => d.uid === uid).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
