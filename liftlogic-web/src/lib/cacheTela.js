// Última versão dos dados de uma tela, pra ela abrir na hora enquanto o banco
// responde. Fica na memória (completa) e no aparelho (pode ser um resumo).
// É só pra mostrar rápido: quem usa SEMPRE busca de novo em seguida.
const PREFIXO = "dayforge-cache-";
const memoria = new Map();
const esperando = new Map();

export function lerCache(tela, userId) {
  const chave = `${PREFIXO}${tela}-${userId}`;
  if (memoria.has(chave)) return memoria.get(chave);
  try {
    return JSON.parse(localStorage.getItem(chave));
  } catch {
    return null;
  }
}

export function gravarCache(tela, userId, dados, resumo = dados) {
  const chave = `${PREFIXO}${tela}-${userId}`;
  memoria.set(chave, dados);
  clearTimeout(esperando.get(chave));
  // Junta várias mudanças seguidas em uma gravação só
  esperando.set(
    chave,
    setTimeout(() => {
      esperando.delete(chave);
      try {
        localStorage.setItem(chave, JSON.stringify(resumo));
      } catch {
        localStorage.removeItem(chave); // sem espaço: fica só na memória
      }
    }, 600),
  );
}

// Ao sair da conta não fica nada de ninguém no aparelho
export function limparCaches() {
  esperando.forEach((t) => clearTimeout(t));
  esperando.clear();
  memoria.clear();
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIXO))
    .forEach((k) => localStorage.removeItem(k));
}
