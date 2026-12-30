// O plano do ano lê o que já está lançado em cada mês (entradas, contas, gastos
// e cartão) e usa o que foi preenchido à mão no que ainda falta. Funções puras.
// As linhas que vêm dos lançamentos têm id "conta-..." e nunca são salvas.
import { CATEGORIAS, MESES, PREFIXO_REEMBOLSO, adivinharCategoria, calcularMes, chavePessoa, ehSobra, grupoDaCategoria, idxMes, pagamentoDeFatura, r2, soma } from "./financas.js";

const DOZE = Array.from({ length: 12 }, (_, m) => m);
const PREFIXO = "conta-";
const doCartao = (g) => ({ id: `${PREFIXO}cartao-${g}`, nome: g === "essenciais" ? "Cartão (essenciais)" : "Cartão (resto da fatura)" });

export { ehSobra };
export const ehDosLancamentos = (l) => l.id.startsWith(PREFIXO);

function contasDoAno(d, ano, idxHoje, regra) {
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
    // Aqui a entrada "Mãe" soma no que entra, então a fatura vai inteira
    if (x.deOutros > 0) por(doCartao("desejos").id, doCartao("desejos").nome, "desejos", m, x.deOutros);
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

// Entradas lançadas, por nome. O que alguém devolve só conta além da parte dele
// que já ficou fora da fatura daquele mês.
function entradasDoAno(d, ano, regra) {
  const mapa = new Map();
  let sobras = 0;
  let sobraJaneiro = 0;
  DOZE.forEach((m) => {
    const x = calcularMes(d, idxMes(ano, m), regra);
    const fora = {};
    x.cartao.forEach((c) => c.pessoa && c.parte > 0 && (fora[chavePessoa(c.pessoa)] = (fora[chavePessoa(c.pessoa)] || 0) + c.parte));
    x.entradas.forEach((e) => {
      let v = Number(e.valor) || 0;
      if (ehSobra(e.nome)) {
        sobras++;
        if (m === 0) sobraJaneiro = r2(sobraJaneiro + v);
        return;
      }
      const limpo = String(e.nome || "Entrada").replace(PREFIXO_REEMBOLSO, "").trim();
      const palavras = chavePessoa(limpo).split(/[^a-z0-9]+/);
      Object.keys(fora).forEach((p) => {
        if (chavePessoa(limpo) !== p && !palavras.includes(p)) return;
        const desconto = Math.min(v, fora[p]);
        v = r2(v - desconto);
        fora[p] = r2(fora[p] - desconto);
      });
      const id = `${PREFIXO}entra-${chavePessoa(limpo)}`;
      const l = mapa.get(id) || { id, nome: limpo, tipo: "entra", valores: Array(12).fill(0) };
      l.valores[m] = r2(l.valores[m] + v);
      mapa.set(id, l);
    });
  });
  return { linhas: [...mapa.values()].filter((l) => l.valores.some((v) => v > 0)), sobras, sobraJaneiro };
}

const perto = (a, b) => a > 0 && Math.abs(a - b) <= b * 0.02;
const mesmoNome = (lancado, planejado) => chavePessoa(lancado) === chavePessoa(planejado) || chavePessoa(lancado).startsWith(`${chavePessoa(planejado)} `);
const categoriaDe = (nome) => CATEGORIAS.find((c) => chavePessoa(c) === chavePessoa(nome)) || adivinharCategoria(nome);
const ehMedia = (l) => /\(média\)$|^Parcelas do cartão/.test(l.nome);

// Junta o plano preenchido à mão com os lançamentos, sem contar duas vezes
export function planoVivo(guardado, d, ano, idxHoje, regra) {
  const base = guardado || { saldo: 0, linhas: [] };
  const aMao = base.linhas.filter((l) => !ehDosLancamentos(l));
  if (base.soManual) return { plano: { ...base, linhas: aMao }, repetidos: [], sobras: 0, cobertas: {} };
  const { linhas: saidas, repetidos } = contasDoAno(d, ano, idxHoje, regra);
  const { linhas: entradas, sobras, sobraJaneiro } = entradasDoAno(d, ano, regra);
  const usadas = new Set(); // entrada lançada que já foi pra linha feita à mão
  const cobertas = {}; // id da linha à mão → nome do que a cobre

  const linhas = aMao.map((l) => {
    if (l.tipo === "futuro") return l;
    const valores = l.valores.map((v, m) => {
      const passou = idxMes(ano, m) < idxHoje;
      if (l.tipo === "entra") {
        if (ehMedia(l)) return r2(Math.max(0, v - soma(entradas, (e) => e.valores[m])));
        const iguais = entradas.filter((e) => e.valores[m] > 0 && !usadas.has(`${e.id}${m}`) && (mesmoNome(e.nome, l.nome) || perto(e.valores[m], v)));
        if (!iguais.length) return v;
        iguais.forEach((e) => usadas.add(`${e.id}${m}`));
        return soma(iguais, (e) => e.valores[m]);
      }
      if (!v) return v;
      if (ehMedia(l)) return r2(Math.max(0, v - soma(saidas.filter((s) => s.tipo === l.tipo), (s) => s.valores[m])));
      const cat = categoriaDe(l.nome);
      const iguais = saidas.filter((s) => s.valores[m] > 0 && (mesmoNome(s.nome, l.nome) || (cat && categoriaDe(s.nome) === cat && perto(s.valores[m], v))));
      if (!iguais.length) return v;
      cobertas[l.id] = iguais[0].nome;
      return passou ? 0 : r2(Math.max(0, v - soma(iguais, (s) => s.valores[m])));
    });
    return { ...l, valores };
  });
  const soltas = entradas
    .map((e) => ({ ...e, valores: e.valores.map((v, m) => (usadas.has(`${e.id}${m}`) ? 0 : v)) }))
    .filter((e) => e.valores.some((v) => v > 0));
  return {
    plano: { ...base, saldo: Number(base.saldo) || sobraJaneiro, linhas: [...linhas, ...soltas, ...saidas] },
    repetidos, sobras, cobertas,
  };
}

// O que forma uma linha "conta-...": cada lançamento do ano, pra editar ou apagar
export function lancamentosDaLinha(d, ano, id, regra) {
  return DOZE.flatMap((m) => {
    const i = idxMes(ano, m);
    const x = calcularMes(d, i, regra);
    const vira = (tipo, item, nome, valor) => ({ tipo, x: item, nome, valor: Number(valor) || 0, i });
    if (id.startsWith(`${PREFIXO}entra-`))
      return x.entradas
        .filter((e) => !ehSobra(e.nome) && id === `${PREFIXO}entra-${chavePessoa(String(e.nome || "Entrada").replace(PREFIXO_REEMBOLSO, "").trim())}`)
        .map((e) => vira("entrada", e, e.nome, e.valor));
    if (id.startsWith(`${PREFIXO}cartao-`)) {
      const doGrupo = x.destinos.filter((t) => ["cartao", "fatura"].includes(t.tipo) && doCartao(t.grupo === "essenciais" ? "essenciais" : "desejos").id === id);
      const compras = doGrupo.filter((t) => t.item).map((t) => vira("cartao", t.item, t.nome, t.valor));
      // Fatura lançada inteira, sem as compras: o que existe é o pagamento
      const faturas = doGrupo.some((t) => !t.item) || (x.deOutros > 0 && id === doCartao("desejos").id)
        ? [...x.contas.map((c) => ["conta", c, c.valor_pago ?? c.planejado]), ...x.gastos.map((g) => ["gasto", g, g.valor])]
            .filter(([, c]) => pagamentoDeFatura(c.nome, d.cartoes))
            .map(([tipo, c, v]) => vira(tipo, c, c.nome, v))
        : [];
      return [...compras, ...faturas];
    }
    const igual = (nome) => PREFIXO + chavePessoa(nome) === id;
    return [
      ...x.destinos.filter((t) => t.item && t.tipo !== "cartao" && igual(t.nome)).map((t) => vira(t.tipo, t.item, t.nome, t.valor)),
      ...d.gastos.filter((g) => g.repetido && idxMes(g.ano, g.mes) === i && igual(g.nome)).map((g) => vira("gasto", g, g.nome, g.valor)),
    ];
  });
}
