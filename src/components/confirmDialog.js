// Diálogo de confirmación para acciones que borran datos (por ejemplo, eliminar un evento).
const cdlg = document.getElementById('cdlg');
let onOk = null;

export function confirmDlg(title, text, okLabel, ok) {
  document.getElementById('cTitle').textContent = title;
  document.getElementById('cText').textContent = text;
  document.getElementById('cOk').textContent = okLabel || 'Eliminar';
  onOk = ok;
  try {
    cdlg.showModal();
  } catch (x) {
    cdlg.setAttribute('open', '');
  }
  document.getElementById('cCancel').focus();
}

export function init() {
  document.getElementById('cOk').onclick = () => {
    const f = onOk;
    onOk = null;
    cdlg.close();
    f && f();
  };
  document.getElementById('cCancel').onclick = () => cdlg.close();
}
