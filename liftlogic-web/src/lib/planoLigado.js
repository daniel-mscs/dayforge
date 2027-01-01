// Liga os itens de dinheiro da tela Planos ao que está nas Finanças.
// A escolha fica em financeiro_config.regra.ligas (id do item → fonte):
//   "aportes"      tudo que foi aportado
//   "tipo:<tipo>"  só os aportes daquele tipo
//   "meta:<id>"    o guardado numa meta de Finanças
// O valor é lido na hora: plano_itens.valor_atual não muda.
const total = (l) => Math.round(l.reduce((s, a) => s + Number(a.valor || 0), 0) * 100) / 100;

const aportesDe = (fonte, investimentos) =>
  fonte === "aportes" ? investimentos : investimentos.filter((a) => `tipo:${a.tipo}` === fonte);

// null quando a fonte não existe mais (meta apagada): o item volta ao valor anotado
function lerFonte(fonte, { investimentos, metas }) {
  if (!fonte) return null;
  if (fonte.startsWith("meta:")) {
    const m = metas.find((x) => `meta:${x.id}` === fonte);
    return m ? { nome: `meta ${m.nome}`, valor: Number(m.valor_atual || 0) } : null;
  }
  return {
    nome: fonte === "aportes" ? "todos os aportes" : `aportes em ${fonte.slice(5)}`,
    valor: total(aportesDe(fonte, investimentos)),
    aportes: aportesDe(fonte, investimentos),
  };
}

export const temValor = (i) => i.valor_alvo !== null && i.valor_alvo !== undefined;

// Itens com o valor das Finanças no lugar do anotado (`anotado` guarda o original)
// e os aportes do mês no formato de plano_aportes
export function ligarItens(itens, aportes, fin) {
  const ligas = fin?.ligas || {};
  const novos = [];
  const ligados = new Set();
  const lista = itens.map((i) => {
    const f = fin && temValor(i) ? lerFonte(ligas[i.id], fin) : null;
    if (!f) return i;
    ligados.add(i.id);
    f.aportes?.forEach((a) => novos.push({ item_id: i.id, mes: a.mes, ano: a.ano, valor: a.valor }));
    return { ...i, anotado: i.valor_atual, valor_atual: f.valor, fonte: f.nome, semMes: !f.aportes };
  });
  return { itens: lista, aportes: [...aportes.filter((a) => !ligados.has(a.item_id)), ...novos] };
}

// O que dá pra escolher num item, sem contar o mesmo dinheiro duas vezes no plano
export function fontesLivres(item, itensDoPlano, { investimentos, metas, ligas }) {
  const usadas = itensDoPlano.filter((i) => i.id !== item && temValor(i)).map((i) => ligas[i.id]).filter(Boolean);
  const tipos = [...new Set(investimentos.map((a) => a.tipo).filter(Boolean))];
  return [
    ...(usadas.some((u) => u === "aportes" || u.startsWith("tipo:")) ? [] : [{ id: "aportes", nome: "Todos os aportes" }]),
    ...(usadas.includes("aportes") ? [] : tipos.map((t) => ({ id: `tipo:${t}`, nome: `Aportes: ${t}` }))),
    ...metas.map((m) => ({ id: `meta:${m.id}`, nome: `Meta: ${m.nome}` })),
  ]
    .filter((o) => !usadas.includes(o.id))
    .map((o) => ({ ...o, valor: lerFonte(o.id, { investimentos, metas }).valor }));
}

// Quanto falta juntar no plano e quanto dá por mês até o prazo
export function ritmoDoPlano(itens, prazo, hoje = new Date()) {
  const comMeta = itens.filter((i) => temValor(i) && Number(i.valor_alvo) > 0);
  const alvo = comMeta.reduce((s, i) => s + Number(i.valor_alvo), 0);
  // Passar da meta num item não paga o outro
  const tem = comMeta.reduce((s, i) => s + Math.min(Number(i.valor_alvo), Number(i.valor_atual || 0)), 0);
  const falta = Math.max(0, Math.round((alvo - tem) * 100) / 100);
  if (!prazo) return { alvo, tem, falta, meses: null, porMes: null };
  const [a, m] = prazo.split("-").map(Number);
  const meses = (a - hoje.getFullYear()) * 12 + (m - 1 - hoje.getMonth());
  return { alvo, tem, falta, meses, porMes: meses > 0 ? Math.ceil(falta / meses) : null };
}
