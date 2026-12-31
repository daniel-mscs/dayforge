// Plano do ano: projeção que o usuário preenche na mão. Funções puras.
// Formato: planos[ano] = { saldo, linhas: [{ id, tipo, nome, valores[12] }] }
// tipo: "entra" ou um dos GRUPOS da regra (essenciais, desejos, futuro).
import { MESES, REGRA_PADRAO, calcularMes, chavePessoa, deIdx, grupoDaCategoria, idxMes, r2, soma } from "./financas.js";

export const TIPOS_PLANO = [
  { id: "entra", nome: "Entra", titulo: "O que entra", cor: "#0ea5e9", vazio: "Salário, 13º, férias, extras." },
  { id: "essenciais", nome: "Essencial", titulo: "Essenciais e fixas", cor: "#6366f1", vazio: "Moradia, mercado, contas, transporte, IPVA." },
  { id: "desejos", nome: "Desejo", titulo: "Desejos", cor: "#d97706", vazio: "Lazer, viagem, compras, presentes." },
  { id: "futuro", nome: "Guardar", titulo: "Guardar e investir", cor: "#0d9f6e", vazio: "Reserva de emergência e aportes." },
];
export const SAIDAS = ["essenciais", "desejos", "futuro"];

// Sugestões de nome. `meses` já marca quando costuma acontecer.
export const SUGESTOES = {
  entra: [{ nome: "Salário" }, { nome: "13º salário", meses: [10, 11] }, { nome: "Férias (1/3)", meses: [0] }, { nome: "Extras" }],
  essenciais: [
    { nome: "Moradia" }, { nome: "Mercado" }, { nome: "Contas da casa" }, { nome: "Transporte" }, { nome: "Saúde" },
    { nome: "IPVA", meses: [0] }, { nome: "IPTU", meses: [1] }, { nome: "Seguro", meses: [0] },
  ],
  desejos: [{ nome: "Lazer" }, { nome: "Assinaturas" }, { nome: "Compras" }, { nome: "Viagem", meses: [6] }, { nome: "Natal", meses: [11] }],
  futuro: [{ nome: "Reserva de emergência" }, { nome: "Investimentos" }],
};

const DOZE = Array.from({ length: 12 }, (_, m) => m);
export const totalLinha = (l) => soma(l.valores, (v) => v);
export const valoresIguais = (valor, meses = DOZE) => DOZE.map((m) => (meses.includes(m) ? r2(valor) : 0));

// "Todo mês", "Nov, Dez" ou "10 meses"; avisa quando o valor varia
export function quando(l) {
  const com = DOZE.filter((m) => l.valores[m] > 0);
  const varia = new Set(com.map((m) => l.valores[m])).size > 1;
  const texto =
    com.length === 12 ? "Todo mês" : com.length <= 4 ? com.map((m) => MESES[m].slice(0, 3)).join(", ") : `${com.length} meses`;
  return { texto, varia, porMes: varia ? null : l.valores[com[0]] || 0 };
}

export function calcularPlano(plano) {
  const linhas = plano?.linhas || [];
  const saldo = Number(plano?.saldo) || 0;
  let acumulado = saldo;
  const meses = DOZE.map((m) => {
    const de = (t) => soma(linhas.filter((l) => l.tipo === t), (l) => l.valores[m]);
    const x = { m, entra: de("entra"), essenciais: de("essenciais"), desejos: de("desejos"), futuro: de("futuro") };
    x.sobra = r2(x.entra - x.essenciais - x.desejos - x.futuro);
    acumulado = r2(acumulado + x.sobra);
    return { ...x, acumulado };
  });
  const t = Object.fromEntries(["entra", ...SAIDAS, "sobra"].map((k) => [k, soma(meses, (x) => x[k])]));
  return {
    meses, saldo, ...t,
    gasto: r2(t.essenciais + t.desejos),
    final: acumulado,
    apertado: meses.reduce((a, b) => (b.sobra < a.sobra ? b : a)),
    vermelhos: meses.filter((x) => x.sobra < 0),
    acaba: meses.find((x) => x.acumulado < 0) || null,
  };
}

// O que aconteceu de verdade nos meses já fechados do ano que têm lançamento
export function realDoAno(d, ano, idxHoje, regra) {
  const ms = DOZE.filter((m) => idxMes(ano, m) < idxHoje)
    .map((m) => ({ m, r: calcularMes(d, idxMes(ano, m), regra) }))
    .filter((x) => x.r.temDados);
  if (!ms.length) return null;
  return {
    meses: ms.map((x) => x.m),
    entra: soma(ms, (x) => x.r.renda + x.r.deOutros),
    gasto: soma(ms, (x) => x.r.totalMeu + x.r.deOutros),
    futuro: soma(ms, (x) => x.r.totalInvest),
  };
}

// Rascunho com o que o app já sabe: renda média, recorrentes, parcelas já
// feitas e a média do resto. Só a parte do usuário, sem a de outras pessoas.
export function rascunhoDoAno(d, ano, idxHoje, regra = REGRA_PADRAO, novoId) {
  const linhas = [];
  const por = (tipo, nome, valores) => valores.some((v) => v > 0) && linhas.push({ id: novoId(), tipo, nome, valores });
  const fechados = [1, 2, 3].map((k) => calcularMes(d, idxHoje - k, regra)).filter((m) => m.temDados);
  const media = (f) => (fechados.length ? r2(fechados.reduce((s, m) => s + f(m), 0) / fechados.length) : 0);
  por("entra", "Renda (média)", valoresIguais(media((m) => m.renda + m.deOutros)));

  const recs = d.recorrentes.filter((r) => !r.pessoa);
  const nomes = new Set(d.recorrentes.map((r) => r.nome));
  const investe = recs.filter((r) => r.tipo === "investimento");
  recs.forEach((r) => {
    const tipo =
      r.tipo === "investimento" ? "futuro" : r.tipo === "conta" ? "essenciais" : grupoDaCategoria(r.categoria, regra);
    por(tipo, r.nome, valoresIguais(r.valor));
  });
  if (!investe.length) por("futuro", "Investimentos (média)", valoresIguais(media((m) => m.investDaRenda)));

  const parcelas = d.cartao.filter((c) => Number(c.ano) === ano && c.total_parcelas > 1 && c.meu > 0);
  ["essenciais", "desejos"].forEach((g) => {
    por(
      g, g === "desejos" ? "Parcelas do cartão (desejos)" : "Parcelas do cartão (essenciais)",
      DOZE.map((m) => soma(parcelas.filter((c) => Number(c.mes) === m && grupoDaCategoria(c.categoria || "Outros", regra) === g), (c) => c.meu)),
    );
    const resto = (m) =>
      soma(m.destinos.filter((x) => x.grupo === g && !nomes.has(x.nome) && !(x.item?.total_parcelas > 1)), (x) => x.valor) + (g === "desejos" ? m.deOutros : 0);
    por(g, g === "desejos" ? "Outros desejos (média)" : "Outros essenciais (média)", valoresIguais(media(resto)));
  });
  return linhas;
}

// Em novembro e dezembro já faz sentido planejar o ano que vem
export function anoInicial(idxHoje) {
  const { ano, mes } = deIdx(idxHoje);
  return mes >= 10 ? ano + 1 : ano;
}

// ── Metas com mês pra chegar ─────────────────────────────────────────
// Quanto guardar por mês, do mês que vem até o mês anterior ao da meta (o
// dinheiro tem que estar pronto quando o mês dela começar).
export function ritmoMeta(meta, prazo, idxHoje) {
  const falta = r2(Math.max(0, (Number(meta.valor_meta) || 0) - (Number(meta.valor_atual) || 0)));
  if (!prazo || !falta) return null;
  if (prazo < idxHoje) return { falta, venceu: true };
  const de = Math.min(idxHoje + 1, Math.max(idxHoje, prazo - 1));
  const ate = Math.max(de, prazo - 1);
  const meses = ate - de + 1;
  // Arredonda pra cima pra não faltar centavo no fim
  return { falta, de, ate, meses, porMes: Math.ceil(r2((falta / meses) * 100)) / 100 };
}

// Coloca o ritmo da meta no plano, sem mexer nos meses que já passaram
export function metaNoPlano(plano, meta, ritmo, ano) {
  const id = `meta-${meta.id}`;
  const antiga = plano.linhas.find((l) => l.id === id);
  const valores = DOZE.map((m) => {
    const i = idxMes(ano, m);
    if (i < ritmo.de) return antiga?.valores[m] || 0;
    return i <= ritmo.ate ? ritmo.porMes : 0;
  });
  return { ...plano, linhas: [...plano.linhas.filter((l) => l.id !== id), { id, tipo: "futuro", nome: meta.nome, valores }] };
}

// ── Salário, férias e 13º de quem é CLT ──────────────────────────────
// Estimativa em cima do líquido que a pessoa informa, sem tabela de INSS/IR
// (muda todo ano). Com o bruto fica mais perto: a 1ª parcela do 13º e os dias
// vendidos são calculados sobre ele, sem desconto.
export const OPCOES_FERIAS = [
  { id: "30", nome: "30 dias", dias: 30 },
  { id: "20v", nome: "20 e vendo 10", dias: 20, vende: true },
  { id: "20", nome: "20 dias", dias: 20 },
  { id: "15", nome: "15 dias", dias: 15 },
];
const NOMES_CLT = ["Salário", "Férias", "Férias (1/3)", "13º salário", "Renda (média)"];
// Linhas que o cálculo troca, pra renda não contar duas vezes
export const ehDoCLT = (l) => l.tipo === "entra" && NOMES_CLT.includes(l.nome);

// f = { liquido, bruto, mes (0 a 11 ou null = sem férias), opcao, decimoNasFerias }
export function calcularCLT(f) {
  const L = r2(f.liquido);
  const B = Math.max(L, r2(f.bruto));
  const salario = valoresIguais(L);
  const ferias = Array(12).fill(0);
  const decimo = Array(12).fill(0);
  const temFerias = f.mes !== null && f.mes !== undefined;
  const o = OPCOES_FERIAS.find((x) => x.id === f.opcao) || OPCOES_FERIAS[0];
  const parte = o.dias / 30;
  const adiantado = temFerias ? r2(L * parte) : 0;
  const terco = temFerias ? r2((L / 3) * parte) : 0;
  const vendidos = temFerias && o.vende ? r2((B / 3) * (4 / 3)) : 0;
  if (temFerias) {
    ferias[f.mes] = r2(adiantado + terco + vendidos);
    // Os dias de férias já foram pagos: o salário seguinte vem menor
    if (f.mes < 11) salario[f.mes + 1] = r2(L - adiantado);
  }
  const primeira = r2(Math.min(L, B / 2));
  decimo[temFerias && f.decimoNasFerias ? f.mes : 10] += primeira;
  decimo[11] = r2(decimo[11] + L - primeira);
  return {
    linhas: [
      { nome: "Salário", valores: salario },
      ...(temFerias ? [{ nome: "Férias", valores: ferias }] : []),
      { nome: "13º salário", valores: decimo },
    ].map((l) => ({ ...l, tipo: "entra" })),
    adiantado, terco, vendidos, primeira, segunda: r2(L - primeira),
  };
}

// Os aportes registrados no ano, ao lado do que foi planejado em "Guardar".
// Com uma linha só, tudo é dela. Com várias, cada aporte vai pra linha de mesmo
// nome ou de mesmo valor no mês; o que não dá pra saber fica em `soltos`.
// O que passa do plano num mês cobre o que faltou em outro, do primeiro em diante
// (`veio`). `saldo` = guardado menos planejado até `ate`, o último mês que conta.
export function guardadoNoAno(plano, d, ano, idxHoje) {
  const linhas = (plano?.linhas || []).filter((l) => l.tipo === "futuro");
  const porLinha = Object.fromEntries(linhas.map((l) => [l.id, Array(12).fill(0)]));
  const meses = DOZE.map((m) => ({ m, plano: soma(linhas, (l) => l.valores[m]), feito: 0 }));
  let soltos = 0;
  d.investimentos.filter((a) => Number(a.ano) === ano).forEach((a) => {
    const m = Number(a.mes), v = Number(a.valor) || 0;
    meses[m].feito = r2(meses[m].feito + v);
    const dela = linhas.length === 1 ? linhas[0]
      : linhas.find((l) => chavePessoa(l.nome) === chavePessoa(a.tipo)) || linhas.find((l) => !porLinha[l.id][m] && Math.abs(l.valores[m] - v) < 0.01);
    if (dela) porLinha[dela.id][m] = r2(porLinha[dela.id][m] + v);
    else soltos = r2(soltos + v);
  });
  let extra = soma(meses, (x) => Math.max(0, r2(x.feito - x.plano)));
  meses.forEach((x) => {
    x.veio = r2(Math.min(extra, Math.max(0, x.plano - x.feito)));
    extra = r2(extra - x.veio);
  });
  const conta = meses.filter((x) => x.feito > 0 || (x.plano > 0 && idxMes(ano, x.m) < idxHoje));
  const ate = conta.length ? conta.at(-1).m : null;
  const saldo = ate === null ? 0 : r2(soma(meses.slice(0, ate + 1), (x) => x.feito) - soma(meses.slice(0, ate + 1), (x) => x.plano));
  return { meses, porLinha, soltos, ate, saldo, feito: soma(meses, (x) => x.feito), plano: soma(meses, (x) => x.plano) };
}
