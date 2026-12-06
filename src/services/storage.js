// Adaptador de almacenamiento.
// Hoy guarda los datos en el navegador (localStorage), igual que el prototipo.
// Para pasar a una base de datos (por ejemplo Supabase), basta con cambiar esta
// implementación por otra con la misma interfaz: getItem(clave) y setItem(clave, valor).
// Ver docs/ARQUITECTURA.md.

const memory = new Map();

function safeLocalStorage() {
  try {
    const k = '__test__';
    window.localStorage.setItem(k, k);
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    return null;
  }
}

const ls = safeLocalStorage();

export const storage = {
  getItem(key) {
    return ls ? ls.getItem(key) : (memory.has(key) ? memory.get(key) : null);
  },
  setItem(key, value) {
    if (ls) ls.setItem(key, value); // puede lanzar si se llena el espacio: quien llama lo controla
    else memory.set(key, value);
  },
  removeItem(key) {
    if (ls) ls.removeItem(key);
    else memory.delete(key);
  },
};
