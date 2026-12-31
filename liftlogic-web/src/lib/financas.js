// Regras de cálculo da aba Finanças. Tudo aqui é função pura (sem React nem
// banco), pra dar pra testar com `node`.

export const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
export const INVEST_TIPOS = [
  "Caixinha / CDB",
  "Tesouro IPCA+",
  "Fundos Imobiliários (FIIs)",
  "Bolsa de Valores",
  "Reserva de Emergência",
];
export const CATEGORIAS = [
  "Alimentação", "Transporte", "Moradia", "Lazer", "Saúde",
  "Educação", "Compras", "Assinaturas", "Outros",
];
export const SEM_DETALHE = "Fatura sem detalhe";
export const CORES_CATEGORIA = {
  Alimentação: "#f59e0b",
  Transporte: "#06b6d4",
  Moradia: "#a855f7",
  Lazer: "#ec4899",
  Saúde: "#10b981",
  Educação: "#3b82f6",
  Compras: "#f97316",
  Assinaturas: "#818cf8",
  Outros: "#64748b",
  [SEM_DETALHE]: "#94a3b8",
};

// ── Números e datas ──────────────────────────────────────────────────
export const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
export const soma = (lista, f) => r2(lista.reduce((s, x) => s + (Number(f(x)) || 0), 0));
export const fmtBRL = (v) =>
  (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Aceita "1.234,56", "1234,56" e "1234.56"
export function num(s) {
  let t = String(s ?? "").replace(/[R$\s]/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : 0;
}
export const paraCampo = (v) =>
  v === null || v === undefined || v === "" ? "" : r2(v).toFixed(2).replace(".", ",");

export function dataLocal(d = new Date()) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split("T")[0];
}
export const dataBR = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
export const idxMes = (ano, mes) => Number(ano) * 12 + Number(mes);
export const deIdx = (i) => ({ ano: Math.floor(i / 12), mes: i % 12 });
export const nomeMes = (i) => {
  const { ano, mes } = deIdx(i);
  return `${MESES[mes]}/${ano}`;
};
export const mesCurto = (i) => {
  const { ano, mes } = deIdx(i);
  return `${MESES[mes].slice(0, 3)}/${String(ano).slice(-2)}`;
};
export const idxDaData = (iso) => {
  const [a, m] = iso.split("-").map(Number);
  return idxMes(a, m - 1);
};
const doisDig = (n) => String(n).padStart(2, "0");

// Soma meses sem pular mês curto: 31/01 + 1 mês = 28/02 (e não 03/03)
export function adicionarMeses(dataStr, n) {
  const [y, m, d] = dataStr.split("-").map(Number);
  const { ano, mes } = deIdx(idxMes(y, m - 1) + n);
  const ultimo = new Date(ano, mes + 1, 0).getDate();
  return `${ano}-${doisDig(mes + 1)}-${doisDig(Math.min(d, ultimo))}`;
}

// ── Cartão ───────────────────────────────────────────────────────────
export function diaFechamentoDe(cartao) {
  const venc = cartao?.dia_vencimento || 10;
  let f = cartao?.dia_fechamento || venc - 7;
  if (f <= 0) f += 30;
  return f;
}

// Compra feita DEPOIS do fechamento cai na fatura do mês seguinte.
export function calcularMesFatura(dataCompraStr, diaFechamento) {
  const [a, m, d] = dataCompraStr.split("-").map(Number);
  return deIdx(idxMes(a, m - 1) + (d > diaFechamento ? 1 : 0));
}

// Divide em parcelas fechando nos centavos: 100 em 3x = 33,34 + 33,33 + 33,33
export function dividirParcelas(total, n) {
  const cent = Math.round(total * 100);
  const base = Math.floor(cent / n);
  const resto = cent - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i < resto ? 1 : 0)) / 100);
}

// ── "De quem é" ──────────────────────────────────────────────────────
// Fica nas colunas pessoa / valor_pessoa / valor_recebido / recebido_em
// (supabase/financas_pessoas.sql). Enquanto o SQL não for rodado, a mesma
// informação vai numa etiqueta no fim do nome: "Geladeira ⟦Mãe|50|0|⟧".
// O SQL converte as etiquetas em colunas. A leitura aceita os dois formatos.
const ETIQUETA = /\s*⟦([^|⟧]*)\|([^|⟧]*)\|([^|⟧]*)\|([^|⟧]*)⟧\s*$/;
export const limparPessoa = (p) =>
  String(p || "").replace(/[|⟦⟧]/g, "").replace(/\s+/g, " ").trim();

export function lerEtiqueta(texto) {
  const m = String(texto || "").match(ETIQUETA);
  if (!m) return { nome: texto || "" };
  return {
    nome: texto.replace(ETIQUETA, ""),
    pessoa: m[1],
    valor_pessoa: m[2] === "" ? null : Number(m[2]),
    valor_recebido: Number(m[3]) || 0,
    recebido_em: m[4] || null,
  };
}

export function camposPessoa(campoNome, v, temColunas) {
  const pessoa = limparPessoa(v.pessoa) || null;
  const vp = pessoa && v.valor_pessoa != null ? r2(v.valor_pessoa) : null;
  const vr = pessoa ? r2(v.valor_recebido) : 0;
  const em = pessoa && vr > 0 ? v.recebido_em || null : null;
  if (temColunas)
    return {
      [campoNome]: v.nome,
      pessoa,
      ...(campoNome === "item"
        ? { valor_pessoa: vp, valor_recebido: vr, recebido_em: em }
        : {}),
    };
  return { [campoNome]: pessoa ? `${v.nome} ⟦${pessoa}|${vp ?? ""}|${vr}|${em || ""}⟧` : v.nome };
}

export function lerCartao(row) {
  const e = lerEtiqueta(row.item);
  const f = row.pessoa ? row : e;
  const valor = Number(row.valor) || 0;
  const pessoa = f.pessoa || null;
  const parte = pessoa ? r2(f.valor_pessoa != null ? Math.min(Number(f.valor_pessoa), valor) : valor) : 0;
  return {
    ...row,
    item: e.nome,
    valor,
    pessoa,
    valor_pessoa: pessoa && f.valor_pessoa != null ? Number(f.valor_pessoa) : null,
    valor_recebido: pessoa ? Number(f.valor_recebido) || 0 : 0,
    recebido_em: pessoa ? f.recebido_em || null : null,
    parte, // o que a outra pessoa tem que pagar
    meu: r2(valor - parte),
  };
}
export function lerRecorrente(row) {
  const e = lerEtiqueta(row.nome);
  return { ...row, nome: e.nome, pessoa: row.pessoa || e.pessoa || null };
}

// Linhas de uma compra no cartão (1 por parcela)
export function montarCompra(c, cartaoObj) {
  const n = Math.max(1, c.parcelas || 1);
  const inicial = Math.min(Math.max(1, c.parcelaInicial || 1), n);
  const valores = c.valorEhParcela ? Array(n).fill(r2(c.valor)) : dividirParcelas(c.valor, n);
  const total = soma(valores, (v) => v);
  const partes =
    c.pessoa && c.parte > 0 && c.parte < total ? dividirParcelas(c.parte, n) : null;
  const f = calcularMesFatura(c.data, diaFechamentoDe(cartaoObj));
  const primeira = idxMes(f.ano, f.mes) + (c.ajusteFatura || 0);
  const linhas = [];
  for (let p = inicial; p <= n; p++) {
    linhas.push({
      ...deIdx(primeira + p - inicial),
      nome: c.nome,
      valor: valores[p - 1],
      categoria: c.categoria,
      cartao_id: cartaoObj?.id || null,
      parcela_atual: n > 1 ? p : null,
      total_parcelas: n > 1 ? n : null,
      pessoa: c.pessoa || null,
      valor_pessoa: partes ? partes[p - 1] : null,
    });
  }
  return linhas;
}

// ── Categorias e regra 50/30/20 ──────────────────────────────────────
const semAcento = (s) =>
  String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const PISTAS = [
  ["Moradia", /\b(aluguel|condominio|luz|energia|agua|gas|internet|wifi|iptu|casa|celular|telefone|vivo|claro|tim|enel|sabesp|cemig|copel)\b/],
  ["Transporte", /\b(uber|99|gasolina|combustivel|etanol|posto|onibus|metro|moto|carro|ipva|estacionamento|pedagio|oficina|pneu)\b/],
  ["Saúde", /\b(farmacia|remedio|medico|dentista|consulta|exame|academia|plano de saude|creatina|whey|suplemento|psicologo)\b/],
  ["Educação", /\b(faculdade|curso|escola|livro|mensalidade|ingles|udemy|alura)\b/],
  ["Assinaturas", /\b(netflix|spotify|prime|disney|hbo|max|youtube|yt premium|icloud|google ?one|chatgpt|claude|crunch?y?roll|eleven ?labs|canva|assinatura|globoplay|deezer)\b/],
  ["Alimentação", /\b(mercado|supermercado|ifood|lanche|pizza|padaria|restaurante|almoco|janta|jantar|acai|hamburguer|acougue|feira|comida|cafe|marmita)\b/],
  ["Lazer", /\b(cinema|bar|cerveja|show|viagem|hotel|jogo|steam|festa|balada|ingresso|passeio)\b/],
  ["Compras", /\b(shopee|amazon|mercado livre|shein|aliexpress|magalu|roupa|tenis|camisa|geladeira|tv|presente)\b/],
];
// "Mercado Livre" tem que cair em Compras, não em Alimentação
export function adivinharCategoria(nome) {
  const n = semAcento(nome);
  if (/\bmercado livre\b/.test(n)) return "Compras";
  return PISTAS.find(([, re]) => re.test(n))?.[0] || null;
}

export const GRUPOS = [
  { id: "essenciais", nome: "Essenciais e fixas", cor: "#6366f1", dica: "moradia, contas, mercado, transporte" },
  { id: "desejos", nome: "Desejos", cor: "#d97706", dica: "lazer, compras, assinaturas" },
  { id: "futuro", nome: "Futuro", cor: "#0d9f6e", dica: "investimentos e reserva" },
];
export const REGRAS_PRONTAS = [
  { nome: "50/30/20", desc: "a clássica", v: { essenciais: 50, desejos: 30, futuro: 20 } },
  { nome: "60/20/20", desc: "custo fixo alto", v: { essenciais: 60, desejos: 20, futuro: 20 } },
  { nome: "70/20/10", desc: "mês apertado", v: { essenciais: 70, desejos: 20, futuro: 10 } },
  { nome: "50/15/35", desc: "acelerar investimento", v: { essenciais: 50, desejos: 15, futuro: 35 } },
];
export const MAPA_PADRAO = {
  Alimentação: "essenciais", Transporte: "essenciais", Moradia: "essenciais",
  Saúde: "essenciais", Educação: "essenciais", Lazer: "desejos",
  Compras: "desejos", Assinaturas: "desejos", Outros: "desejos",
};
export const REGRA_PADRAO = { essenciais: 50, desejos: 30, futuro: 20, mapa: {} };
// A renda que a pessoa fixou nas regras, ou a do próprio mês
export const rendaDaRegra = (m, regra) => Number(regra.rendaRef) || m.renda;
export const grupoDaCategoria = (cat, regra) =>
  regra?.mapa?.[cat] || MAPA_PADRAO[cat] || "desejos";

// ── Fatura x pagamento da fatura ─────────────────────────────────────
// Um gasto/conta "Fatura Nubank" é o pagamento das compras que já estão no
// cartão. Se contasse os dois, o dinheiro sairia duas vezes. Conta como
// pagamento: ter "fatura" no nome, ser exatamente o nome do cartão, ou ser
// só "cartão" / "cartão de crédito" / "cartão <nome>".
export function pagamentoDeFatura(nome, cartoes) {
  const n = semAcento(nome);
  const temPalavra = (c) => ` ${n.replace(/[^a-z0-9]+/g, " ")} `.includes(` ${c.replace(/[^a-z0-9]+/g, " ")} `);
  const lista = cartoes.map((c) => ({ id: c.id, n: semAcento(c.nome) })).filter((c) => c.n);
  const doCartao = lista.filter((c) => temPalavra(c.n)).sort((a, b) => b.n.length - a.n.length)[0];
  const ehFatura =
    /\bfatura\b/.test(n) ||
    lista.some((c) => c.n === n) ||
    /^(pagamento |pagar |pago )?(do |o )?cartao( de credito)?$/.test(n) ||
    (/^(pagamento |pagar )?(do |o )?cartao\b/.test(n) && !!doCartao);
  if (!ehFatura) return null;
  return { cartaoId: doCartao?.id || (lista.length === 1 ? lista[0].id : null) };
}

export const PREFIXO_REEMBOLSO = "Reembolso · ";
export const ehReembolso = (e) => String(e.nome || "").startsWith(PREFIXO_REEMBOLSO);
export const contaPaga = (c) => c.valor_pago !== null && c.valor_pago !== undefined;
export const valorConta = (c) => Number(contaPaga(c) ? c.valor_pago : c.planejado) || 0;
const doMes = (l, i) => l.filter((x) => idxMes(x.ano, x.mes) === i);

// "Sobra", "Saldo anterior", "Sobrou de dezembro": é dinheiro que a pessoa já
// tinha, não renda nova. Vale como o saldo com que aquele mês começou.
export const ehSobra = (nome) =>
  /^(o que )?(sobra|sobras|sobrou|restou|resto do mes)\b|^saldo( (anterior|inicial|passado|do mes|de (janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro))\b.*)?$/.test(chavePessoa(nome));

// Marca (`repetido`) o gasto sem dia que também está em Contas no mesmo mês:
// mesmo nome e valor, ou a fatura do mesmo cartão. Ele aparece, mas não soma.
export function marcarRepetidos(d) {
  const contas = new Map();
  d.contas.forEach((c) => {
    const k = idxMes(c.ano, c.mes);
    contas.set(k, [...(contas.get(k) || []), c]);
  });
  let achou = false;
  const usadas = new Set();
  const gastos = d.gastos.map((g) => {
    const doMesmoMes = !g.data && contas.get(idxMes(g.ano, g.mes));
    if (!doMesmoMes) return g;
    const cartao = pagamentoDeFatura(g.nome, d.cartoes)?.cartaoId;
    const igual = doMesmoMes.find((c) => {
      if (usadas.has(c.id)) return false;
      if (cartao) return pagamentoDeFatura(c.nome, d.cartoes)?.cartaoId === cartao;
      return chavePessoa(c.nome) === chavePessoa(g.nome) && [c.planejado, c.valor_pago].some((v) => Number(v) > 0 && Math.abs(v - g.valor) < 0.01);
    });
    if (!igual) return g;
    usadas.add(igual.id);
    achou = true;
    return { ...g, repetido: true };
  });
  return achou ? { ...d, gastos } : d;
}

// Quem anota a fatura inteira em Contas e depois lança compra por compra: as
// marcadas em `novas` (id → "sim") ainda não estavam no valor anotado e somam nele.
export const contaDaFatura = (contas, cartoes, cartaoId, i) => {
  const l = contas.filter((c) => idxMes(c.ano, c.mes) === i && cartaoId && pagamentoDeFatura(c.nome, cartoes)?.cartaoId === cartaoId);
  return l.find((c) => !contaPaga(c)) || l[0] || null;
};
export function somarNovas(d, novas) {
  const mais = new Map();
  d.cartao.filter((c) => novas?.[c.id]).forEach((c) => {
    const conta = contaDaFatura(d.contas, d.cartoes, c.cartao_id, idxMes(c.ano, c.mes));
    if (conta) mais.set(conta.id, r2((mais.get(conta.id) || 0) + Number(c.valor)));
  });
  if (!mais.size) return d;
  return { ...d, contas: d.contas.map((c) => (mais.has(c.id) ? { ...c, planejado: r2(Number(c.planejado) + mais.get(c.id)) } : c)) };
}

// Saldo que vem dos meses anteriores: parte do último valor que o usuário
// travou na mão e soma tudo de lá pra cá.
export function saldoTrazido(d, i) {
  // A sobra lançada como entrada vale como saldo, a não ser que a pessoa tenha
  // acertado o saldo daquele mesmo mês
  const sobras = new Map();
  d.entradas.filter((e) => ehSobra(e.nome)).forEach((e) => {
    const k = idxMes(e.ano, e.mes);
    sobras.set(k, { ano: e.ano, mes: e.mes, valor: r2((sobras.get(k)?.valor || 0) + Number(e.valor)) });
  });
  const manuais = d.saldos.filter((s) => s.manual);
  manuais.forEach((s) => sobras.delete(idxMes(s.ano, s.mes)));
  const travados = [...manuais, ...sobras.values()]
    .filter((s) => idxMes(s.ano, s.mes) <= i)
    .sort((a, b) => idxMes(b.ano, b.mes) - idxMes(a.ano, a.mes));
  const anc = travados[0];
  const de = anc ? idxMes(anc.ano, anc.mes) : -Infinity;
  const entre = (l) => l.filter((x) => idxMes(x.ano, x.mes) >= de && idxMes(x.ano, x.mes) < i);
  return r2(
    (anc ? Number(anc.valor) : 0) +
      soma(entre(d.entradas).filter((x) => !ehSobra(x.nome)), (x) => x.valor) -
      soma(entre(d.gastos).filter((x) => !x.repetido), (x) => x.valor) -
      soma(entre(d.investimentos).filter((x) => !x.deFora), (x) => x.valor) -
      soma(entre(d.contas), valorConta),
  );
}

// "Mãe" em Entradas é ela devolvendo a parte dela da fatura: quem lança a
// fatura inteira separa assim o que é seu. Vale pra parente; o resto a pessoa
// marca na entrada (regra.partes: nome → "sim" ou "nao").
const PARENTES = new Set("mae mamae pai papai vo avo irma irmao tio tia primo prima sogra sogro cunhado cunhada esposa esposo marido namorada namorado noiva noivo filho filha".split(" "));
export function ehParteDeOutro(nome, partes, pessoas = []) {
  const k = chavePessoa(nome);
  if (partes?.[k]) return partes[k] === "sim";
  return PARENTES.has(k) || pessoas.some((p) => chavePessoa(p) === k);
}

// Quanto do cartão do mês é de cada um: as compras marcadas e o que a pessoa
// paga em Entradas. Se tem os dois, é a mesma dívida: vale o maior.
function partesDosOutros(cartao, entradas, totalCartao, regra) {
  const m = new Map();
  const somar = (nome, campo, v) => {
    const k = chavePessoa(nome);
    const n = limparPessoa(nome);
    const a = m.get(k) || { chave: k, nome: n.charAt(0).toUpperCase() + n.slice(1), compras: 0, entradas: 0 };
    a[campo] = r2(a[campo] + (Number(v) || 0));
    m.set(k, a);
  };
  const marcadas = cartao.filter((c) => c.pessoa && c.parte > 0);
  marcadas.forEach((c) => somar(c.pessoa, "compras", c.parte));
  const nomes = marcadas.map((c) => c.pessoa);
  entradas.filter((e) => ehParteDeOutro(e.nome, regra.partes, nomes)).forEach((e) => somar(e.nome, "entradas", e.valor));
  let cabe = r2(Math.max(0, totalCartao - soma(marcadas, (c) => c.parte)));
  return [...m.values()]
    .map((p) => {
      const extra = Math.min(cabe, Math.max(0, r2(p.entradas - p.compras)));
      cabe = r2(cabe - extra);
      return { chave: p.chave, nome: p.nome, valor: r2(p.compras + extra), extra };
    })
    .filter((p) => p.valor > 0)
    .sort((a, b) => b.valor - a.valor);
}

// Retrato completo de um mês
export function calcularMes(d, i, regra = REGRA_PADRAO) {
  const gastos = doMes(d.gastos, i).filter((g) => !g.repetido);
  const cartao = doMes(d.cartao, i);
  const entradas = doMes(d.entradas, i);
  const investimentos = doMes(d.investimentos, i);
  const contas = doMes(d.contas, i);

  const pagamentos = [];
  const separar = (l, tipo, valor, pago) =>
    l.filter((x) => {
      const f = pagamentoDeFatura(x.nome, d.cartoes);
      if (f) pagamentos.push({ ...f, tipo, item: x, valor: valor(x), pago: pago(x) });
      return !f;
    });
  const gastosReais = separar(gastos, "gasto", (g) => Number(g.valor) || 0, () => true);
  const contasReais = separar(contas, "conta", valorConta, contaPaga);

  // Uma fatura por cartão + as compras sem cartão (ou de cartão apagado)
  const ids = new Set(d.cartoes.map((c) => c.id));
  const montarFatura = (id, cartaoObj, itens) => {
    const pags = pagamentos.filter((p) => p.cartaoId === id && id);
    const total = soma(itens, (c) => c.valor);
    const pago = soma(pags.filter((p) => p.pago), (p) => p.valor);
    const previsto = soma(pags.filter((p) => !p.pago), (p) => p.valor);
    return {
      id, cartao: cartaoObj, itens, total, pago, previsto,
      meu: soma(itens, (c) => c.meu),
      outros: soma(itens, (c) => c.parte),
      contaPendente: pags.find((p) => !p.pago)?.item || null,
      aberto: r2(Math.max(0, total - pago - previsto)),
    };
  };
  const faturas = d.cartoes.map((c) => montarFatura(c.id, c, cartao.filter((x) => x.cartao_id === c.id)));
  const avulsas = cartao.filter((x) => !ids.has(x.cartao_id));
  if (avulsas.length) faturas.push(montarFatura(null, null, avulsas));

  const totalCartao = soma(cartao, (c) => c.valor);
  const meuCartao = soma(cartao, (c) => c.meu);
  const pagoSemCartao = soma(pagamentos.filter((p) => !p.cartaoId), (p) => p.valor);
  const faltaFatura = r2(Math.max(0, soma(faturas, (f) => f.aberto) - pagoSemCartao));

  const totalEntradas = soma(entradas.filter((e) => !ehSobra(e.nome)), (e) => e.valor);
  const reembolsos = soma(entradas.filter(ehReembolso), (e) => e.valor);
  const totalInvest = soma(investimentos, (x) => x.valor);
  // Aporte que já tinha saído da conta, ou de freela, não sai do dinheiro do mês
  const investDaRenda = soma(investimentos.filter((x) => !x.deFora), (x) => x.valor);
  const pendentes = contas.filter((c) => !contaPaga(c));
  const totalPendente = soma(pendentes, (c) => c.planejado);
  const saiu = r2(
    soma(gastos, (g) => g.valor) + investDaRenda + soma(contas.filter(contaPaga), (c) => c.valor_pago),
  );

  // Pra onde foi o MEU dinheiro (sem a parte dos outros, sem contar fatura 2x)
  const destinos = [
    ...gastosReais.map((g) => {
      const categoria = g.categoria || "Outros";
      return {
        id: g.id, tipo: "gasto", nome: g.nome, valor: Number(g.valor) || 0, categoria, data: g.data, item: g,
        grupo: g.essencial === false ? "desejos" : grupoDaCategoria(categoria, regra),
      };
    }),
    ...contasReais.map((c) => ({
      id: c.id, tipo: "conta", nome: c.nome, valor: valorConta(c),
      categoria: adivinharCategoria(c.nome) || "Outros", data: c.data_pago, item: c,
      grupo: "essenciais",
    })),
    ...cartao.filter((c) => c.meu > 0).map((c) => {
      const categoria = c.categoria || "Outros";
      return {
        id: c.id, tipo: "cartao", nome: c.item, valor: c.meu, categoria, data: c.data_compra || null, item: c,
        grupo: grupoDaCategoria(categoria, regra),
      };
    }),
  ];
  // Pagou mais fatura do que detalhou em compras: mostra a diferença
  const pagoTotal = soma(pagamentos, (p) => p.valor);
  const faturaSemCompras = r2(Math.max(0, pagoTotal - totalCartao));
  const partes = partesDosOutros(cartao, entradas, Math.max(pagoTotal, soma(faturas, (f) => f.pago + f.previsto + f.aberto)), regra);
  // O que os outros pagam dessa fatura não é gasto nem renda da pessoa
  const deOutros = Math.min(faturaSemCompras, soma(partes, (p) => p.extra));
  const semDetalhe = r2(faturaSemCompras - deOutros);
  if (semDetalhe >= 0.01)
    destinos.push({
      id: "sem-detalhe", tipo: "fatura", nome: "Fatura paga sem as compras lançadas",
      valor: semDetalhe, categoria: SEM_DETALHE, grupo: "desejos",
    });

  const categorias = {};
  destinos.forEach((x) => {
    categorias[x.categoria] = r2((categorias[x.categoria] || 0) + x.valor);
  });
  const grupos = {
    essenciais: soma(destinos.filter((x) => x.grupo === "essenciais"), (x) => x.valor),
    desejos: soma(destinos.filter((x) => x.grupo === "desejos"), (x) => x.valor),
    futuro: totalInvest,
  };

  const trazido = saldoTrazido(d, i);
  const naConta = r2(trazido + totalEntradas - saiu);
  const aindaSai = r2(totalPendente + faltaFatura);
  return {
    i, gastos, cartao, entradas, investimentos, contas, pendentes, faturas, pagamentos,
    destinos, categorias, grupos,
    totalEntradas, reembolsos, renda: r2(totalEntradas - reembolsos - deOutros), totalInvest, investDaRenda, partes, deOutros,
    totalCartao, meuCartao, outrosCartao: r2(totalCartao - meuCartao),
    // A sobra do mês anterior entra como entrada. sobraAuto = o que veio e ainda não está na lista
    entrou: r2(trazido + totalEntradas),
    sobraAuto: r2(trazido - soma(entradas.filter((e) => ehSobra(e.nome)), (e) => e.valor)),
    totalPendente, faltaFatura, saiu, trazido, naConta, aindaSai,
    livre: r2(naConta - aindaSai),
    totalMeu: soma(destinos, (x) => x.valor),
    temDados: gastos.length + cartao.length + entradas.length + investimentos.length + contas.length > 0,
  };
}

// ── Quem me deve ─────────────────────────────────────────────────────
export const chavePessoa = (p) => semAcento(limparPessoa(p));

// De quem é a meta. O nome fica em regra.donos (id da meta → nome); a coluna
// "pessoa" só é lida, por causa das metas antigas. Vazio = da própria pessoa.
export function donoDaMeta(meta, donos) {
  if (donos?.[meta.id]) return donos[meta.id];
  const p = limparPessoa(meta.pessoa);
  return !p || p === "eu" ? "" : p[0].toUpperCase() + p.slice(1);
}

export function itensDePessoas(d, idxHoje, hojeStr) {
  return [
    ...d.cartao.filter((c) => c.pessoa && c.parte > 0).map((c) => {
      const i = idxMes(c.ano, c.mes);
      return {
        id: c.id, origem: "cartao", pessoa: c.pessoa, nome: c.item, valor: c.parte,
        recebido: Math.min(c.valor_recebido, c.parte), recebidoEm: c.recebido_em,
        aberto: r2(Math.max(0, c.parte - c.valor_recebido)),
        idx: i, futuro: i > idxHoje, parcela: c.parcela_atual, parcelas: c.total_parcelas,
        grupo: c.grupo_parcela_id, dividido: c.meu > 0, item: c,
      };
    }),
    ...d.dividas.map((x) => {
      const i = x.data ? idxDaData(x.data) : idxHoje;
      const valor = Number(x.valor) || 0;
      return {
        id: x.id, origem: "divida", pessoa: limparPessoa(x.pessoa) || "Sem nome", nome: x.descricao || "Empréstimo", valor,
        recebido: x.recebido ? valor : 0, recebidoEm: x.data_recebido, aberto: x.recebido ? 0 : valor,
        idx: i, data: x.data, futuro: !!x.data && x.data > hojeStr,
        parcela: x.parcela_atual, parcelas: x.total_parcelas, grupo: x.grupo_parcela_id, item: x,
      };
    }),
  ].sort((a, b) => a.idx - b.idx || String(a.data || "").localeCompare(String(b.data || "")));
}

export function resumoPessoas(itens) {
  const m = new Map();
  itens.forEach((it) => {
    const k = chavePessoa(it.pessoa);
    if (!m.has(k)) m.set(k, { chave: k, nome: it.pessoa, itens: [] });
    m.get(k).itens.push(it);
  });
  return [...m.values()]
    .map((p) => ({
      ...p,
      agora: soma(p.itens.filter((x) => !x.futuro), (x) => x.aberto),
      depois: soma(p.itens.filter((x) => x.futuro), (x) => x.aberto),
      pago: soma(p.itens, (x) => x.recebido),
      ultimo: Math.max(...p.itens.filter((x) => x.aberto > 0).map((x) => x.idx), 0),
    }))
    .sort((a, b) => b.agora - a.agora || b.depois - a.depois || a.nome.localeCompare(b.nome));
}

// Distribui um pagamento do mais antigo pro mais novo
export function distribuirPagamento(itens, valor) {
  let resta = r2(valor);
  const partes = [];
  for (const it of itens) {
    if (resta <= 0) break;
    if (it.aberto <= 0) continue;
    const v = Math.min(it.aberto, resta);
    partes.push({ it, valor: r2(v), quita: v >= it.aberto - 0.004 });
    resta = r2(resta - v);
  }
  return { partes, sobra: resta };
}

export function mensagemCobranca({ nome, itens, futuros = [], pix }) {
  const l = [`Oi, ${nome}! Segue o que ficou comigo:`];
  const grupos = new Map();
  itens.forEach((it) => {
    const t = it.origem === "cartao" ? `Fatura de ${nomeMes(it.idx)}` : "Emprestado";
    if (!grupos.has(t)) grupos.set(t, []);
    grupos.get(t).push(it);
  });
  grupos.forEach((lista, titulo) => {
    l.push("", `*${titulo}*`);
    lista.forEach((it) =>
      l.push(
        `• ${it.nome}${it.parcelas > 1 ? ` (parcela ${it.parcela}/${it.parcelas})` : ""}: ${fmtBRL(it.aberto)}` +
          (it.recebido > 0 ? ` (já descontei ${fmtBRL(it.recebido)})` : ""),
      ),
    );
  });
  l.push("", `*Total: ${fmtBRL(soma(itens, (x) => x.aberto))}*`);
  if (pix) l.push(`Pix: ${pix}`);
  if (futuros.length)
    l.push(
      "",
      `Pra depois ainda ficam ${fmtBRL(soma(futuros, (x) => x.aberto))} em parcelas, até ${nomeMes(Math.max(...futuros.map((x) => x.idx)))}.`,
    );
  return l.join("\n").replace(/\u00a0/g, " ");
}

// Compras parceladas ainda em andamento a partir do mês visto
export function comprasParceladas(cartao, i) {
  const m = new Map();
  cartao.forEach((c) => {
    if (!c.grupo_parcela_id) return;
    if (!m.has(c.grupo_parcela_id)) m.set(c.grupo_parcela_id, []);
    m.get(c.grupo_parcela_id).push(c);
  });
  return [...m.entries()]
    .map(([id, linhas]) => {
      const l = linhas.sort((a, b) => idxMes(a.ano, a.mes) - idxMes(b.ano, b.mes));
      const rest = l.filter((c) => idxMes(c.ano, c.mes) >= i);
      const ref = rest[0] || l[l.length - 1];
      return {
        id, ref, linhas: l, restantes: rest.length, falta: soma(rest, (c) => c.valor),
        fim: idxMes(l[l.length - 1].ano, l[l.length - 1].mes),
        comecou: idxMes(l[0].ano, l[0].mes) <= i,
      };
    })
    .filter((g) => g.restantes > 0)
    .sort((a, b) => a.fim - b.fim);
}

// Juros compostos com aporte mensal
export function projetar(inicial, aporte, taxaAno, meses) {
  const t = Math.pow(1 + taxaAno / 100, 1 / 12) - 1;
  let v = inicial;
  for (let k = 0; k < meses; k++) v = v * (1 + t) + aporte;
  return v;
}

// Pedaço pago de um empréstimo, guardado como linha recebida
export const camposPagamentoDivida = (x, valor, data) => ({
  pessoa: x.pessoa, descricao: x.descricao, valor, data: x.data,
  parcela_atual: x.parcela_atual, total_parcelas: x.total_parcelas,
  grupo_parcela_id: x.grupo_parcela_id, recebido: true, data_recebido: data,
});

// Funciona também sem https (rede local), onde não existe crypto.randomUUID
export function gerarUUID() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}
