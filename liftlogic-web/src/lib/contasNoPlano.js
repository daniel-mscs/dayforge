// Leva pro plano do ano o que já está lançado em cada mês: contas, gastos e
// cartão. Funções puras. As linhas têm id "conta-...", então puxar de novo
// troca as antigas em vez de somar.
import { MESES, adivinharCategoria, calcularMes, chavePessoa, grupoDaCategoria, idxMes, r2, soma } from "./financas.js";

const DOZE = Array.from({ length: 12 }, (_, m) => m);
export const PREFIXO = "conta-";
const doCartao = (g) => ({ id: `${PREFIXO}cartao-${g}`, nome: g === "essenciais" ? "Cartão (essenciais)" : "Cartão (resto da fatura)" });

export function contasDoAno(d, ano, idxHoje, regra) {
  const mapa = new Map();
  const por = (id, nome, tipo, m, valor) => {
    const l = mapa.get(id) || { id, nome, tipo, valores: Array(12).fill(0) };
    // "Aluguel" às vezes é conta (essencial) e às vezes gasto sem categoria
    if (tipo === "essenciais") l.tipo = tipo;
    l.valores[m] = r2(l.valores[m] + valor);
    mapa.set(id, l);
  };
  const idDe = (nome) => PREFIXO + chavePessoa(nome);
  const grupoDe = (nome, cat) => grupoDaCategoria(cat && cat !== "Outros" ? cat : adivinharCategoria(nome) || "Outros", regra);

  const cheios = [];
  DOZE.forEach((m) => {
    const i = idxMes(ano, m);
    const x = calcularMes(d, i, regra);
    if (x.gastos.length || x.contas.length) cheios.push(m);
    // destinos já vem sem a parte dos outros e sem contar a fatura duas vezes
    x.destinos.forEach((t) => {
      if (t.tipo === "cartao" || t.tipo === "fatura") {
        const c = doCartao(t.grupo === "essenciais" ? "essenciais" : "desejos");
        return por(c.id, c.nome, t.grupo === "essenciais" ? "essenciais" : "desejos", m, t.valor);
      }
      const essencial = t.grupo === "essenciais" || grupoDe(t.nome, t.categoria) === "essenciais";
      por(idDe(t.nome), String(t.nome).trim(), essencial ? "essenciais" : "desejos", m, t.valor);
    });
    // Recorrentes ainda não lançados nos meses pra frente
    if (i <= idxHoje) return;
    d.recorrentes.forEach((r) => {
      if (r.pessoa || r.tipo === "investimento") return;
      const tem = [...x.gastos, ...x.contas].some((g) => chavePessoa(g.nome) === chavePessoa(r.nome)) || x.cartao.some((c) => chavePessoa(c.item) === chavePessoa(r.nome));
      if (tem) return;
      const g = r.tipo === "conta" ? "essenciais" : grupoDe(r.nome, r.categoria);
      if (r.tipo !== "cartao") return por(idDe(r.nome), r.nome, g, m, Number(r.valor));
      if (x.pagamentos.length) return; // já está dentro da fatura lançada inteira
      const c = doCartao(g);
      por(c.id, c.nome, g, m, Number(r.valor));
    });
  });

  // Meses à frente sem nada lançado: repete o que vinha todo mês
  const ultimo = cheios.at(-1);
  const repetidos = ultimo === undefined ? [] : DOZE.filter((m) => m > ultimo && idxMes(ano, m) > idxHoje);
  let repetiu = false;
  mapa.forEach((l) => {
    if (l.id.startsWith(`${PREFIXO}cartao-`) || !l.valores[ultimo]) return;
    if (l.valores.filter((v) => v > 0).length < 3) return;
    repetidos.forEach((m) => {
      if (l.valores[m]) return;
      l.valores[m] = l.valores[ultimo];
      repetiu = true;
    });
  });
  const linhas = [...mapa.values()].filter((l) => soma(l.valores, (v) => v) > 0).sort((a, b) => soma(b.valores, (v) => v) - soma(a.valores, (v) => v));
  return { linhas, repetidos: repetiu ? repetidos.map((m) => MESES[m]) : [] };
}

// Linhas feitas à mão que parecem a mesma coisa: mesmo nome, ou mesmo valor na
// maioria dos meses ("Moradia 800" e "Aluguel 800")
export function repetidasNoPlano(plano, novas) {
  return plano.linhas.filter((l) => !l.id.startsWith(PREFIXO) && (l.tipo === "essenciais" || l.tipo === "desejos")).map((l) => {
    const com = DOZE.filter((m) => l.valores[m] > 0);
    const igual = novas.find(
      (n) => chavePessoa(n.nome) === chavePessoa(l.nome) || com.filter((m) => Math.abs(n.valores[m] - l.valores[m]) <= l.valores[m] * 0.02).length > com.length / 2,
    );
    return { linha: l, igual: igual || null };
  });
}

export const juntarNoPlano = (plano, novas, tirar) => ({
  ...plano,
  linhas: [...plano.linhas.filter((l) => !l.id.startsWith(PREFIXO) && !tirar.includes(l.id)), ...novas],
});
