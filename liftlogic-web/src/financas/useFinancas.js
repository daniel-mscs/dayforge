import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { supabase } from "../lib/supabase";
import { toast } from "../lib/toast";
import { gravarCache, lerCache } from "../lib/cacheTela";
import { temColunasPessoa } from "../lib/financasDB";
import { pagamentoDeFatura, somarNovas,
  REGRA_PADRAO, idxMes, deIdx, lerCartao, lerRecorrente, camposPessoa, dataLocal, r2,
  PREFIXO_REEMBOLSO, idxDaData, chavePessoa, marcarRepetidos,
} from "../lib/financas";
import { ehAssinatura, jaNoMes } from "../lib/assinaturas";

const TABELAS = {
  gastos: "financeiro_gastos",
  cartao: "financeiro_cartao",
  entradas: "financeiro_entradas",
  investimentos: "financeiro_investimentos",
  contas: "financeiro_contas",
  dividas: "financeiro_dividas",
  metas: "financeiro_metas",
  cartoes: "financeiro_cartoes",
  limites: "financeiro_limites",
  recorrentes: "financeiro_recorrentes",
  saldos: "financeiro_saldo_inicial",
};
const LEITOR = { cartao: lerCartao, recorrentes: lerRecorrente };
const ler = (k, linhas) => (LEITOR[k] ? (linhas || []).map(LEITOR[k]) : linhas || []);
const VAZIO = Object.fromEntries(Object.keys(TABELAS).map((k) => [k, []]));

function lerLocal(chave, padrao) {
  try {
    return JSON.parse(localStorage.getItem(chave)) ?? padrao;
  } catch {
    return padrao;
  }
}
function gravarLocal(chave, v) {
  try {
    localStorage.setItem(chave, JSON.stringify(v));
  } catch {
    // sem espaço/bloqueado: segue só na memória
  }
}

// Carrega tudo do usuário uma vez (trocar de mês é instantâneo) e oferece as
// operações de gravar. Toda operação devolve true/false e já avisa o erro.
export function useFinancas(user) {
  // Abre com o que estava no aparelho e atualiza por trás
  const [salvo] = useState(() => lerCache("financas", user.id));
  const [dados, setDados] = useState(() => ({ ...VAZIO, ...salvo?.d }));
  const [config, setConfig] = useState(salvo?.config || { dia_fechamento_cartao: 5, meta_investimento_mensal: 0 });
  const [colunas, setColunas] = useState(!!salvo?.colunas);
  const [estado, setEstado] = useState(salvo ? "pronto" : "carregando"); // carregando | pronto | erro
  // nao = mostrando o que estava salvo | sim = veio do banco | falhou = sem conexão
  const [atualizado, setAtualizado] = useState("nao");
  const mudancas = useRef(0);
  const setD = (f) => {
    mudancas.current++;
    setDados(f);
  };
  const chaveRegra = `dayforge-fin-regra-${user.id}`;
  const chavePulos = `dayforge-fin-pulos-${user.id}`;
  const [regra, setRegra] = useState(() => ({ ...REGRA_PADRAO, ...lerLocal(chaveRegra, {}) }));
  const d = useMemo(() => {
    const x = somarNovas(marcarRepetidos(dados), regra.novas);
    if (!regra.deFora) return x;
    return { ...x, investimentos: x.investimentos.map((a) => (regra.deFora[a.id] ? { ...a, deFora: true } : a)) };
  }, [dados, regra.deFora, regra.novas]);

  // Plano do ano. Vai no mesmo jsonb "regra" da conta, na chave "planos"
  const chavePlanos = `dayforge-fin-planos-${user.id}`;
  const [planos, setPlanos] = useState(() => lerLocal(chavePlanos, {}));

  const carregar = useCallback(async () => {
    const chaves = Object.keys(TABELAS);
    const buscar = () => Promise.all([
      temColunasPessoa(),
      supabase.from("financeiro_config").select("*").eq("user_id", user.id).maybeSingle(),
      ...chaves.map((k) => {
        // order por id: sem ordem fixa a paginação pode repetir ou pular linha
        const q = supabase.from(TABELAS[k]).select("*").eq("user_id", user.id);
        if (k === "cartoes" || k === "recorrentes") q.eq("ativo", true);
        if (k === "saldos") return q.order("ano").order("mes");
        if (["cartoes", "limites", "recorrentes"].includes(k)) return q.order("id");
        return q.order("created_at", { ascending: false }).order("id");
      }),
    ]);
    // Lançou algo enquanto carregava: a resposta pode não ter esse lançamento,
    // então busca de novo
    let antes, resposta;
    for (let n = 0; n < 5; n++) {
      antes = mudancas.current;
      resposta = await buscar();
      if (mudancas.current === antes) break;
    }
    const [temCol, cfg, ...res] = resposta;
    const erro = res.find((r) => r.error)?.error || cfg.error;
    if (erro) {
      // Nunca segue com lista vazia: os recorrentes seriam lançados de novo
      toast("Não consegui carregar as finanças: " + erro.message, "error");
      setEstado((e) => (e === "pronto" ? e : "erro"));
      setAtualizado((a) => (a === "sim" ? a : "falhou"));
      return;
    }
    setDados(Object.fromEntries(chaves.map((k, n) => [k, ler(k, res[n].data)])));
    setColunas(temCol);
    if (cfg.data) {
      setConfig(cfg.data);
      const { planos: daConta, ...regraConta } = cfg.data.regra || {};
      if (cfg.data.regra) {
        setRegra({ ...REGRA_PADRAO, ...regraConta });
        gravarLocal(chaveRegra, regraConta);
      }
      if (daConta) {
        setPlanos(daConta);
        gravarLocal(chavePlanos, daConta);
      } else if (temCol) {
        // O SQL foi rodado depois: sobe o plano que só existia neste aparelho
        const locais = lerLocal(chavePlanos, {});
        if (Object.keys(locais).length)
          await supabase
            .from("financeiro_config")
            .update({ regra: { ...REGRA_PADRAO, ...lerLocal(chaveRegra, {}), ...regraConta, planos: locais } })
            .eq("user_id", user.id);
      }
    }
    setEstado("pronto");
    setAtualizado("sim");
  }, [user.id, chavePlanos, chaveRegra]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  useEffect(() => {
    if (atualizado === "sim") gravarCache("financas", user.id, { d: dados, config, colunas });
  }, [atualizado, dados, config, colunas, user.id]);

  const falhou = (error) => {
    if (error) toast(error.message, "error");
    return !!error;
  };

  // `linhas` do cartão usam { nome, pessoa, valor_pessoa, ... }
  const prepararCartao = (l) => {
    const { nome, pessoa, valor_pessoa, valor_recebido, recebido_em, data_compra, ...resto } = l;
    return {
      ...resto,
      ...camposPessoa("item", { nome, pessoa, valor_pessoa, valor_recebido, recebido_em }, colunas),
      ...(colunas && data_compra ? { data_compra } : {}),
    };
  };

  const inserir = async (k, linhas) => {
    const prontas = linhas.map((l) => ({
      user_id: user.id,
      ...(k === "cartao"
        ? prepararCartao(l)
        : k === "recorrentes"
          ? { ...l, ...camposPessoa("nome", l, colunas) }
          : l),
    }));
    // Sem a coluna, "pessoa" do recorrente vai só na etiqueta
    if (k === "recorrentes" && !colunas) prontas.forEach((l) => delete l.pessoa);
    const { data, error } = await supabase.from(TABELAS[k]).insert(prontas).select();
    if (falhou(error)) return false;
    const ids = new Set(data.map((x) => x.id));
    setD((p) => ({ ...p, [k]: [...ler(k, data), ...p[k].filter((x) => !ids.has(x.id))] }));
    return data;
  };

  const atualizar = async (k, id, campos) => {
    const { data, error } = await supabase.from(TABELAS[k]).update(campos).eq("id", id).select();
    if (falhou(error)) return false;
    if (!data?.length) {
      toast("Esse lançamento não existe mais. Atualizei a tela.", "error");
      carregar();
      return false;
    }
    const [nova] = ler(k, data);
    setD((p) => ({ ...p, [k]: p[k].map((x) => (x.id === id ? nova : x)) }));
    // Mudou o valor da fatura à mão: ele já vale com tudo que foi lançado até aqui
    const cartaoId = k === "contas" && "planejado" in campos && pagamentoDeFatura(nova.nome, d.cartoes)?.cartaoId;
    if (cartaoId) await salvarNovas(d.cartao.filter((c) => c.cartao_id === cartaoId && idxMes(c.ano, c.mes) === idxMes(nova.ano, nova.mes)).map((c) => c.id), false);
    return true;
  };

  // Junta as mudanças com o que a compra já tem e regrava a pessoa por inteiro
  const atualizarCompra = (c, mud) => {
    const { extra = {}, ...m } = mud;
    const j = {
      nome: c.item, pessoa: c.pessoa, valor_pessoa: c.valor_pessoa,
      valor_recebido: c.valor_recebido, recebido_em: c.recebido_em, ...m,
    };
    // Mudou de dono: o que o dono antigo pagou não vale pro novo
    if (mud.valor_recebido === undefined && chavePessoa(j.pessoa) !== chavePessoa(c.pessoa)) {
      j.valor_recebido = 0;
      j.recebido_em = null;
    }
    return atualizar("cartao", c.id, { ...extra, ...camposPessoa("item", j, colunas) });
  };
  const atualizarCompras = async (lista, f) => {
    let ok = true;
    for (let n = 0; n < lista.length; n += 8) {
      const r = await Promise.all(lista.slice(n, n + 8).map((c) => atualizarCompra(c, f(c))));
      ok = ok && r.every(Boolean);
    }
    return ok;
  };

  const apagar = async (k, ids) => {
    for (let n = 0; n < ids.length; n += 100) {
      const bloco = new Set(ids.slice(n, n + 100));
      const { error } = await supabase.from(TABELAS[k]).delete().in("id", [...bloco]);
      if (falhou(error)) return false;
      setD((p) => ({ ...p, [k]: p[k].filter((x) => !bloco.has(x.id)) }));
    }
    return true;
  };

  const salvarLimite = async (categoria, valor) => {
    const { data, error } = await supabase
      .from(TABELAS.limites)
      .upsert({ user_id: user.id, categoria, valor_limite: valor }, { onConflict: "user_id,categoria" })
      .select();
    if (falhou(error)) return false;
    setD((p) => ({ ...p, limites: [...p.limites.filter((l) => l.categoria !== categoria), ...data] }));
    return true;
  };

  const salvarSaldo = async (i, valor) => {
    const { data, error } = await supabase
      .from(TABELAS.saldos)
      .upsert({ user_id: user.id, ...deIdx(i), valor: r2(valor), manual: true }, { onConflict: "user_id,mes,ano" })
      .select();
    if (falhou(error)) return false;
    setD((p) => ({
      ...p,
      saldos: [...p.saldos.filter((s) => idxMes(s.ano, s.mes) !== i), ...data],
    }));
    return true;
  };

  const gravarConfig = async (campos) => {
    // Regrava a configuração inteira: em cima de dado velho apagaria mudança
    // feita em outro aparelho
    if (atualizado !== "sim") {
      toast("Ainda estou atualizando seus dados. Tente de novo em instantes.", "error");
      return false;
    }
    mudancas.current++;
    const { error } = await supabase.from("financeiro_config").upsert(
      {
        user_id: user.id,
        dia_fechamento_cartao: config.dia_fechamento_cartao ?? 5,
        meta_investimento_mensal: config.meta_investimento_mensal ?? 0,
        ...campos,
      },
      { onConflict: "user_id" },
    );
    return !falhou(error);
  };
  const salvarMetaInvest = async (v) => {
    if (!(await gravarConfig({ meta_investimento_mensal: v }))) return false;
    setConfig((c) => ({ ...c, meta_investimento_mensal: v }));
    return true;
  };
  // A mais nova, pra dois salvamentos seguidos não se apagarem
  const regraRef = useRef(regra);
  useEffect(() => {
    regraRef.current = regra;
  }, [regra]);
  const planosRef = useRef(planos);
  useEffect(() => {
    planosRef.current = planos;
  }, [planos]);
  const salvarRegra = async (nova) => {
    if (colunas && !(await gravarConfig({ regra: { ...nova, planos: planosRef.current } }))) return false;
    regraRef.current = nova;
    setRegra(nova);
    gravarLocal(chaveRegra, nova);
    return true;
  };
  const salvarPlano = async (ano, plano) => {
    const atual = planosRef.current;
    const novos = { ...atual, [ano]: typeof plano === "function" ? plano(atual[ano] || { saldo: 0, linhas: [] }) : plano };
    if (colunas && !(await gravarConfig({ regra: { ...regraRef.current, planos: novos } }))) return false;
    planosRef.current = novos;
    setPlanos(novos);
    gravarLocal(chavePlanos, novos);
    return true;
  };

  // Guardados junto da regra na conta: mês e dono de cada meta (`prazos`, `donos`) e dia de
  // cobrança de cada assinatura (`dias`), pelo id
  const salvarNaRegra = async (grupo, id, valor) => {
    const atual = regraRef.current;
    if ((atual[grupo]?.[id] || null) === (valor || null)) return true;
    const { [id]: _antigo, ...resto } = atual[grupo] || {};
    return salvarRegra({ ...atual, [grupo]: valor ? { ...resto, [id]: valor } : resto });
  };
  const salvarPrazo = (id, prazo) => salvarNaRegra("prazos", id, prazo);
  const salvarDono = (id, nome) => salvarNaRegra("donos", id, nome);
  const salvarDia = (id, dia) => salvarNaRegra("dias", id, dia);
  // A entrada com esse nome é a parte da pessoa no cartão?
  const salvarParte = (nome, sim) => salvarNaRegra("partes", chavePessoa(nome), sim ? "sim" : "nao");
  // Compras que somam na fatura já anotada em Contas
  const salvarNovas = async (ids, sim) => {
    const novas = { ...regraRef.current.novas };
    const mudam = ids.filter((id) => !!novas[id] !== sim);
    if (!mudam.length) return true;
    mudam.forEach((id) => (sim ? (novas[id] = "sim") : delete novas[id]));
    return salvarRegra({ ...regraRef.current, novas });
  };
  // Aportes que não saem da sobra do mês: já tinham saído da conta ou são de freela
  const salvarDeFora = (ids, sim) => {
    const deFora = { ...regraRef.current.deFora };
    ids.forEach((id) => (sim ? (deFora[id] = "sim") : delete deFora[id]));
    return salvarRegra({ ...regraRef.current, deFora });
  };
  const salvarRecebido = (id, r) => salvarNaRegra("recebidos", id, r);
  const salvarQuinto = (nome, sim) => salvarNaRegra("quinto", chavePessoa(nome), sim ? "sim" : "nao");
  // Pra não sugerir de novo uma assinatura que a pessoa cancelou
  const marcarCancelada = (nome) => salvarNaRegra("canceladas", chavePessoa(nome), true);

  // ── Reembolsos: dinheiro que alguém devolveu entra no saldo, mas não é renda
  const somarReembolso = (pessoa, valor, data) => {
    return inserir("entradas", [{ ...deIdx(idxDaData(data)), nome: PREFIXO_REEMBOLSO + pessoa, valor: r2(valor) }]);
  };
  const acharReembolso = (pessoa, valor, data) => {
    if (!data) return null;
    const i = idxDaData(data);
    return d.entradas.find(
      (e) =>
        idxMes(e.ano, e.mes) === i &&
        e.nome.startsWith(PREFIXO_REEMBOLSO) &&
        chavePessoa(e.nome.slice(PREFIXO_REEMBOLSO.length)) === chavePessoa(pessoa) &&
        Number(e.valor) >= valor - 0.004,
    );
  };
  const tirarReembolso = (e, valor) => {
    const resta = r2(Number(e.valor) - valor);
    return resta <= 0 ? apagar("entradas", [e.id]) : atualizar("entradas", e.id, { valor: resta });
  };

  // ── Recorrentes: entram sozinhos no mês atual e no próximo. Nunca no
  // passado (só de olhar um mês antigo ele mudava) nem num futuro distante.
  const nomeDe = (k, x) => (k === "cartao" ? x.item : k === "investimentos" ? x.tipo : x.nome);
  const DESTINO = { gasto: "gastos", cartao: "cartao", investimento: "investimentos", conta: "contas" };
  const nomeRec = (r) => (r.tipo === "investimento" ? r.invest_tipo || r.nome : r.nome);
  const lancando = useRef(new Set());
  const aplicarRecorrentes = async (i) => {
    const hoje = idxDaData(dataLocal());
    if (atualizado !== "sim" || i < hoje || i > hoje + 1 || lancando.current.has(i)) return;
    lancando.current.add(i);
    const pulos = new Set(lerLocal(chavePulos, []));
    for (const k of ["gastos", "cartao", "investimentos", "contas"]) {
      const ja = new Set(d[k].filter((x) => idxMes(x.ano, x.mes) === i).map((x) => nomeDe(k, x)));
      const faltam = d.recorrentes.filter(
        (r) =>
          DESTINO[r.tipo || "gasto"] === k &&
          !ja.has(nomeRec(r)) &&
          !jaNoMes(d, r, i) &&
          !pulos.has(`${i}|${k}|${nomeRec(r)}`),
      );
      if (!faltam.length) continue;
      const base = deIdx(i);
      await inserir(
        k,
        faltam.map((r) =>
          k === "gastos"
            ? { ...base, nome: r.nome, valor: r.valor, categoria: r.categoria }
            : k === "cartao"
              ? { ...base, nome: r.nome, valor: r.valor, categoria: r.categoria, cartao_id: r.cartao_id, pessoa: r.pessoa }
              : k === "contas"
                ? { ...base, nome: r.nome, planejado: r.valor }
                : { ...base, tipo: nomeRec(r), valor: r.valor },
        ),
      );
    }
    lancando.current.delete(i);
  };
  // Apagou ou renomeou um lançamento que veio de recorrente: não recria no mês
  const pularRecorrente = (k, x) => {
    const nome = nomeDe(k, x);
    const rec = d.recorrentes.find((r) => nomeRec(r) === nome && (DESTINO[r.tipo || "gasto"] === k || (ehAssinatura(r) && (k === "gastos" || k === "cartao"))));
    if (!rec) return;
    const lista = lerLocal(chavePulos, []);
    gravarLocal(chavePulos, [...lista.slice(-200), `${idxMes(x.ano, x.mes)}|${DESTINO[rec.tipo || "gasto"]}|${nome}`]);
  };

  return {
    d, config, regra, planos, estado, atualizado, colunas, carregar,
    inserir, atualizar, atualizarCompra, atualizarCompras, apagar,
    salvarLimite, salvarSaldo, salvarMetaInvest, salvarRegra, salvarPlano, salvarPrazo, salvarDono, salvarDia, salvarParte, salvarNovas, salvarDeFora, salvarRecebido, salvarQuinto, marcarCancelada,
    somarReembolso, acharReembolso, tirarReembolso, aplicarRecorrentes, pularRecorrente,
  };
}
