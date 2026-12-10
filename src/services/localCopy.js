// Copia de los datos de cada cuenta en este dispositivo (IndexedDB), para poder trabajar sin conexión.
// Cada clave se guarda como { v: valor, dirty: true|false, del: true|false }:
//  - dirty = cambio hecho aquí que todavía no se ha subido a la nube.
//  - del = la clave se ha borrado aquí y falta borrarla en la nube.
// Si el navegador no deja usar IndexedDB (modo privado antiguo, por ejemplo), se usa localStorage.
const DB = 'kmon-sin-conexion', STORE = 'datos';
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise(resolve => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => resolve(null);
      r.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbp;
}

const LS = 'kmon-sc:';
const lsGet = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

// Todas las claves guardadas de una cuenta → Map(clave → registro).
export async function loadAll(uid) {
  const out = new Map(), pre = uid + '|';
  const db = await open();
  if (db) {
    await new Promise(resolve => {
      try {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).openCursor(IDBKeyRange.bound(pre, pre + '￿'));
        req.onsuccess = () => {
          const c = req.result;
          if (!c) return resolve();
          out.set(String(c.key).slice(pre.length), c.value);
          c.continue();
        };
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return out;
  }
  const ls = lsGet();
  if (ls) {
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (k && k.startsWith(LS + pre)) {
        try {
          out.set(k.slice((LS + pre).length), JSON.parse(ls.getItem(k)));
        } catch {}
      }
    }
  }
  return out;
}

// Guarda (o borra, con rec = null) una clave. Devuelve una promesa que se cumple cuando queda escrita.
export async function put(uid, key, rec) {
  const id = uid + '|' + key;
  const db = await open();
  if (db) {
    return new Promise(resolve => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        if (rec === null) tx.objectStore(STORE).delete(id);
        else tx.objectStore(STORE).put(rec, id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = tx.onabort = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }
  const ls = lsGet();
  if (!ls) return false;
  try {
    if (rec === null) ls.removeItem(LS + id);
    else ls.setItem(LS + id, JSON.stringify(rec));
    return true;
  } catch {
    return false;
  }
}

// Borra del dispositivo todos los datos de una cuenta (al cerrar sesión con todo ya subido).
export async function clearUser(uid) {
  const keys = [...(await loadAll(uid)).keys()];
  await Promise.all(keys.map(k => put(uid, k, null)));
}
