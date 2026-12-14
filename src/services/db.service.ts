/**
 * Database Service
 * Typed key-value storage on IndexedDB plus migration from
 * localStorage. Same database and store names as the previous
 * idb-keyval default store, so existing saved data is read as-is.
 *
 * Why not idb-keyval's default store: it opens the database with no
 * onblocked handler and caches the open promise for the life of the
 * tab. If that open is ever blocked, for example by an older tab or
 * window still holding the database during a delete or version
 * change, the promise never settles and every storage operation in
 * the tab hangs forever, which presented as an endless
 * "Memuat data...". It also never closes its connection on
 * versionchange, so this tab could be the one blocking another.
 *
 * This layer handles both: a blocked open rejects with an honest
 * error, the cached connection is dropped on close or versionchange
 * so the next operation reopens cleanly, and callers that need a
 * bound can still race a timeout around any operation.
 */

const DB_NAME = 'keyval-store';
const STORE_NAME = 'keyval';
const MIGRATION_FLAG_KEY = 'nizamy_migration_v2_complete';

let dbPromise: Promise<IDBDatabase> | null = null;

const openDatabase = (version?: number): Promise<IDBDatabase> => {
    if (dbPromise && version === undefined) return dbPromise;
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
        const request =
            version === undefined
                ? indexedDB.open(DB_NAME)
                : indexedDB.open(DB_NAME, version);
        request.onupgradeneeded = () => {
            if (!request.result.objectStoreNames.contains(STORE_NAME)) {
                request.result.createObjectStore(STORE_NAME);
            }
        };
        request.onblocked = () => {
            // Another tab or window holds the database. Reject instead
            // of hanging, and drop the cache so a retry can reopen
            // once the other connection is gone.
            dbPromise = null;
            reject(
                new Error(
                    'Penyimpanan browser sedang dipakai tab atau jendela Nizamy lain. Tutup tab lain itu lalu coba lagi.'
                )
            );
        };
        request.onerror = () => {
            dbPromise = null;
            reject(request.error || new Error('Penyimpanan browser tidak bisa dibuka.'));
        };
        request.onsuccess = () => {
            const db = request.result;
            // A database can exist without its object store, for
            // example when an earlier open was interrupted after
            // creating the database but before the upgrade finished.
            // Opening without a version never repairs that, and every
            // transaction then throws "object stores was not found".
            // Close and reopen one version higher so the upgrade
            // handler creates the missing store. Existing stores and
            // their data are untouched.
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                const nextVersion = db.version + 1;
                db.close();
                dbPromise = null;
                openDatabase(nextVersion).then(resolve, reject);
                return;
            }
            // If another tab needs a version change or deletion, close
            // promptly instead of blocking it, and reopen on demand.
            db.onversionchange = () => {
                db.close();
                if (dbPromise) dbPromise = null;
            };
            db.onclose = () => {
                dbPromise = null;
            };
            resolve(db);
        };
    });
    return dbPromise;
};

const runTransaction = async <T>(
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | undefined> => {
    const db = await openDatabase();
    return new Promise<T | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);
        let result: T | undefined;
        const request = operation(store);
        if (request) {
            request.onsuccess = () => {
                result = request.result;
            };
            request.onerror = () => reject(request.error);
        }
        tx.oncomplete = () => resolve(result);
        tx.onabort = () =>
            reject(tx.error || new Error('Penyimpanan browser dibatalkan.'));
        tx.onerror = () => reject(tx.error);
    });
};

/**
 * Migrates heavy data from localStorage to IndexedDB.
 * This runs once per version upgrade.
 */
export const migrateFromLocalStorage = async () => {
    const isMigrated = localStorage.getItem(MIGRATION_FLAG_KEY);
    if (isMigrated) return;

    console.log("Starting migration to IndexedDB...");

    const keysToMigratePrefix = ['nizamy_hafalan_'];
    const exactKeysToMigrate = [
        'faraidhHistory',
        'zakatHistory',
        'hede_history',
        'hede_last_result'
    ];

    const allKeysInLS: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k) allKeysInLS.push(k);
    }

    const migrationTargets = allKeysInLS.filter(key =>
        keysToMigratePrefix.some(prefix => key.startsWith(prefix)) ||
        exactKeysToMigrate.includes(key)
    );

    for (const key of migrationTargets) {
        try {
            const value = localStorage.getItem(key);
            if (value) {
                let parsed;
                try {
                    parsed = JSON.parse(value);
                } catch {
                    parsed = value;
                }

                await dbSet(key, parsed);
                localStorage.removeItem(key);
                console.log(`Migrated: ${key}`);
            }
        } catch (e) {
            console.error(`Failed to migrate key: ${key}`, e);
        }
    }

    localStorage.setItem(MIGRATION_FLAG_KEY, 'true');
    console.log("Migration to IndexedDB complete.");
};

// Typed wrapper functions
export const dbGet = async <T>(key: string): Promise<T | undefined> => {
    return runTransaction<T>('readonly', (store) => store.get(key));
};

export const dbSet = async (key: string, val: any): Promise<void> => {
    await runTransaction('readwrite', (store) => {
        store.put(val, key);
    });
};

export const dbDel = async (key: string): Promise<void> => {
    await runTransaction('readwrite', (store) => {
        store.delete(key);
    });
};

export const dbKeys = async (): Promise<IDBValidKey[]> => {
    return (await runTransaction<IDBValidKey[]>('readonly', (store) =>
        store.getAllKeys()
    )) || [];
};

export const dbClear = async (): Promise<void> => {
    await runTransaction('readwrite', (store) => {
        store.clear();
    });
    localStorage.removeItem(MIGRATION_FLAG_KEY);
};
