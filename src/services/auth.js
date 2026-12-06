// Autenticación (pendiente).
// Hoy la app funciona con un único usuario local (ver S.USER en state/store.js).
// Aquí se conectará el proveedor de login (recomendado: Supabase Auth).
// Reglas de negocio ya decididas:
//  - El correo de registro no se puede cambiar.
//  - Una sola prueba gratis de 7 días por correo, aunque la cuenta se elimine y se vuelva a crear.
// Ver docs/ARQUITECTURA.md.

export async function getCurrentUser() {
  return null; // pendiente: devolver la sesión del proveedor de autenticación
}

export async function signIn(/* email */) {
  throw new Error('Autenticación todavía no conectada');
}

export async function signOut() {
  throw new Error('Autenticación todavía no conectada');
}
