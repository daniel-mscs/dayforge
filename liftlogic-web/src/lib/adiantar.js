// Adiantar parcela do cartão pra quem lança a fatura inteira em Contas.
// Funções puras.
import { calcularMes, contaPaga, idxMes, pagamentoDeFatura, r2, soma } from "./financas.js";

// Quanto cada cartão custa no mês: a fatura lançada ou, sem ela, as compras
export function cartoesDoMes(m) {
  const lista = m.faturas
    .map((f) => ({ id: f.id, nome: f.cartao?.nome || "Sem cartão", valor: r2(f.pago + f.previsto + f.aberto), falta: r2(f.previsto + f.aberto) }))
    .filter((f) => f.valor > 0);
  // Pagamento de fatura que não diz de qual cartão é
  const solto = m.pagamentos.filter((p) => !p.cartaoId);
  const semDono = r2(soma(solto, (p) => p.valor) - Math.max(0, r2(soma(m.faturas, (f) => f.aberto) - m.faltaFatura)));
  if (semDono > 0) lista.push({ id: "solto", nome: "Fatura", valor: semDono, falta: soma(solto.filter((p) => !p.pago), (p) => p.valor) });
  return lista;
}

// Faturas que já estão lançadas nos meses seguintes
export function proximasFaturas(d, i, regra, meses = 12) {
  return Array.from({ length: meses }, (_, k) => {
    const m = calcularMes(d, i + 1 + k, regra);
    const cartoes = cartoesDoMes(m);
    const total = soma(cartoes, (c) => c.valor);
    return { i: i + 1 + k, cartoes, total, partes: m.partes, meu: r2(total - soma(m.partes, (p) => p.valor)) };
  }).filter((x) => x.total > 0);
}

// O que cada um paga em Entradas, deste mês em diante
export function partesNasEntradas(d, i, regra, meses = 13) {
  const m = new Map();
  for (let k = i; k < i + meses; k++)
    calcularMes(d, k, regra).partes.filter((p) => p.extra > 0).forEach((p) => {
      if (!m.has(p.chave)) m.set(p.chave, { chave: p.chave, nome: p.nome, meses: [] });
      m.get(p.chave).meses.push({ i: k, valor: p.extra });
    });
  return [...m.values()];
}

const contaDoCartao = (d, i, cartaoId) =>
  d.contas.find((c) => idxMes(c.ano, c.mes) === i && !contaPaga(c) && pagamentoDeFatura(c.nome, d.cartoes)?.cartaoId === cartaoId);

// Meses seguidos em que dá pra tirar a parcela daquele cartão
export function planoDeAdiantar(d, i, cartaoId, parcela, vezes) {
  const meses = [];
  for (let k = i + 1; k <= i + vezes; k++) {
    const conta = contaDoCartao(d, k, cartaoId);
    if (!conta || Number(conta.planejado) < parcela - 0.004) return { meses, total: r2(parcela * meses.length), parou: k };
    meses.push({ i: k, conta, fica: r2(Number(conta.planejado) - parcela) });
  }
  return { meses, total: r2(parcela * meses.length), parou: null, atual: contaDoCartao(d, i, cartaoId) || null };
}
export const podeAdiantar = (d, i) =>
  d.cartoes.filter((c) => contaDoCartao(d, i + 1, c.id));
