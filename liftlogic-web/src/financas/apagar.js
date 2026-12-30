import { toast } from "../lib/toast";
import { askConfirm } from "../lib/confirm";

export const TABELA = { gasto: "gastos", cartao: "cartao", entrada: "entradas", conta: "contas", divida: "dividas", investimento: "investimentos" };

// lista = [{ tipo, x }]. Pergunta, apaga e avisa. Devolve se apagou tudo.
export async function apagarLancamentos(fin, lista, pergunta) {
  if (!lista.length || !(await askConfirm(pergunta, { textoConfirmar: "Apagar" }))) return false;
  const porTabela = new Map();
  lista.forEach(({ tipo, x }) => porTabela.set(TABELA[tipo], [...(porTabela.get(TABELA[tipo]) || []), x]));
  let ok = true;
  for (const [k, itens] of porTabela) {
    if (await fin.apagar(k, itens.map((x) => x.id))) itens.forEach((x) => fin.pularRecorrente(k, x));
    else ok = false;
  }
  if (ok) toast(lista.length > 1 ? `${lista.length} lançamentos apagados.` : "Apagado.", "success");
  return ok;
}
