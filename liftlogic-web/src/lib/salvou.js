import { toast } from "./toast";

const semRede = (e) => /fetch|network|load failed/i.test(e?.message || "");

// Roda uma ou mais gravações e diz se deu certo. Se falhar avisa, e a tela não
// deve mudar: `if (!(await salvou(supabase.from(...).delete()...))) return;`
export async function salvou(...pedidos) {
  let erro;
  try {
    erro = (await Promise.all(pedidos)).find((r) => r?.error)?.error;
  } catch (e) {
    erro = e;
  }
  if (!erro) return true;
  console.error("Não salvou:", erro.message);
  toast(semRede(erro) ? "Sem internet: essa mudança não foi salva." : "Não consegui salvar. Tente de novo.", "error");
  return false;
}
