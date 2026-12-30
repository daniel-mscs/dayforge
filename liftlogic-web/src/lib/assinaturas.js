// Assinaturas = recorrentes (gasto ou cartão) da categoria Assinaturas. Assim
// elas se lançam sozinhas pelo mesmo caminho dos outros recorrentes.
// Funções puras.
import { adivinharCategoria, calcularMesFatura, chavePessoa, deIdx, diaFechamentoDe, idxDaData, idxMes, soma } from "./financas.js";

const CATEGORIA = "Assinaturas";
const mesmo = (a, b) => chavePessoa(a) === chavePessoa(b);
const pareceUma = (nome, categoria) => categoria === CATEGORIA || adivinharCategoria(nome) === CATEGORIA;
export const ehAssinatura = (r) => ["gasto", "cartao"].includes(r.tipo || "gasto") && pareceUma(r.nome, r.categoria);

export function resumoAssinaturas(recorrentes, renda) {
  const lista = recorrentes.filter(ehAssinatura).sort((a, b) => Number(b.valor) - Number(a.valor));
  const minhas = lista.filter((r) => !r.pessoa);
  const mes = soma(minhas, (r) => r.valor);
  return { lista, mes, ano: soma(minhas, (r) => r.valor * 12), pct: renda > 0 ? (mes / renda) * 100 : null };
}

// Próxima vez que cobra. Dia 31 em mês curto cai no último dia do mês.
export function proximaCobranca(dia, hojeStr) {
  const data = (i) => {
    const { ano, mes } = deIdx(i);
    const ultimo = new Date(ano, mes + 1, 0).getDate();
    return `${ano}-${String(mes + 1).padStart(2, "0")}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
  };
  const i = idxDaData(hojeStr);
  return data(i) >= hojeStr ? data(i) : data(i + 1);
}

// As que têm dia, da mais perto pra mais longe, com o cartão e a fatura
export function agendaAssinaturas(lista, dias, cartoes, hojeStr) {
  return lista
    .filter((r) => dias?.[r.id])
    .map((r) => {
      const data = proximaCobranca(dias[r.id], hojeStr);
      const cartao = r.tipo === "cartao" ? cartoes.find((c) => c.id === r.cartao_id) || null : null;
      const f = cartao && calcularMesFatura(data, diaFechamentoDe(cartao));
      return { r, data, cartao, fatura: f ? idxMes(f.ano, f.mes) : null };
    })
    .sort((a, b) => a.data.localeCompare(b.data));
}

const lancados = (d) => [
  ...d.gastos.map((x) => ({ k: "gastos", nome: x.nome, x })),
  ...d.cartao.filter((x) => !(x.total_parcelas > 1)).map((x) => ({ k: "cartao", nome: x.item, x })),
];

// Assinaturas que já estão lançadas neste mês ou no próximo, mas ainda não
// foram cadastradas. O lançamento mais novo manda (é o preço atual).
export function acharAssinaturas(d, idxHoje, canceladas = {}) {
  const achadas = [];
  lancados(d)
    .map((l) => ({ ...l, i: idxMes(l.x.ano, l.x.mes) }))
    .filter((l) => l.i === idxHoje || l.i === idxHoje + 1)
    .sort((a, b) => b.i - a.i)
    .forEach(({ k, nome, x }) => {
      if (!pareceUma(nome, x.categoria) || Number(x.valor) <= 0 || canceladas[chavePessoa(nome)]) return;
      if (d.recorrentes.some((r) => mesmo(r.nome, nome)) || achadas.some((a) => mesmo(a.nome, nome))) return;
      achadas.push({
        nome, valor: Number(x.valor), categoria: CATEGORIA,
        tipo: k === "cartao" ? "cartao" : "gasto",
        cartao_id: k === "cartao" ? x.cartao_id : null,
        pessoa: k === "cartao" ? x.pessoa || null : null,
        invest_tipo: null,
      });
    });
  return achadas;
}

export const lancamentosDe = (d, nome, desde) =>
  lancados(d)
    .map((l) => ({ ...l, i: idxMes(l.x.ano, l.x.mes) }))
    .filter((l) => mesmo(l.nome, nome) && l.i >= desde)
    .sort((a, b) => a.i - b.i);

// Lançamentos dela do mês que vem em diante. O mês atual não muda: já pode
// ter sido cobrado.
export const futurosDe = (d, nome, idxHoje) =>
  lancados(d).filter((l) => mesmo(l.nome, nome) && idxMes(l.x.ano, l.x.mes) > idxHoje);

// Já está no mês, como gasto ou no cartão? (trocar a forma de pagar no meio
// do mês não pode lançar de novo)
export const jaNoMes = (d, r, i) =>
  ehAssinatura(r) && lancados(d).some((l) => mesmo(l.nome, r.nome) && idxMes(l.x.ano, l.x.mes) === i);
