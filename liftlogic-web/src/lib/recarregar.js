// Depois de uma atualização, a página aberta ainda é a antiga e pede um arquivo
// que não existe mais. Recarregar traz a versão nova.
const CHAVE = "dayforge-recarregou";

export const faltouArquivo = (e) =>
  /dynamically imported module|importing a module script|error loading dynamically|preload CSS/i.test(e?.message || "");

// Recarrega uma vez só: se a falha for outra (sem internet, por exemplo), não
// fica recarregando sem parar
export function recarregarUmaVez() {
  try {
    if (Date.now() - Number(sessionStorage.getItem(CHAVE) || 0) < 60000) return false;
    sessionStorage.setItem(CHAVE, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}
