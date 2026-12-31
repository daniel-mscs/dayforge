import React, { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "./lib/supabase";
import { useTravado } from "./lib/useTravado";
import { toast } from "./lib/toast";
import { askConfirm } from "./lib/confirm";
import { num } from "./lib/financas";
import { Barra, Chips, Folha, Botao, Marcar, Ponto } from "./financas/ui";

const brl = (v) =>
  Number(v || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
const qtd = (v) =>
  Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const pct = (v) =>
  `${v >= 0 ? "+" : ""}${Number(v || 0).toLocaleString("pt-BR", {
    maximumFractionDigits: 2,
  })}%`;
const hojeLocal = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .split("T")[0];
};
const dataBR = (iso) => {
  if (!iso) return "";
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
};
const MESES_CURTOS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

const card = {
  background: "linear-gradient(155deg, #181d28, #12161e)",
  border: "1px solid #ffffff10",
  borderRadius: 16,
  padding: 16,
};
const label = {
  fontSize: 10,
  color: "#94a3b8",
  fontWeight: 800,
  letterSpacing: "0.08em",
};

// `aporte` = nome usado na lista de aportes do mês
const TIPOS = [
  { id: "fii", nome: "FIIs", um: "FII", cor: "#338ced", aporte: "Fundos Imobiliários (FIIs)", ex: "Ticker (ex: MXRF11)" },
  { id: "ipca", nome: "Tesouro", um: "Tesouro", cor: "#e76624", aporte: "Tesouro IPCA+", ex: "Nome (ex: IPCA+ 2035)" },
  { id: "acao", nome: "Ações e ETFs", um: "ação ou ETF", cor: "#00a888", aporte: "Bolsa de Valores", ex: "Ticker (ex: IVVB11)" },
  { id: "cdb", nome: "CDB e caixinha", um: "CDB ou caixinha", cor: "#d28e05", aporte: "Caixinha / CDB", ex: "Nome (ex: Caixinha Nubank)" },
  { id: "cripto", nome: "Cripto", um: "cripto", cor: "#e24d8b", aporte: "Cripto", ex: "Nome (ex: BTC)" },
];
const tipoDe = (id) => TIPOS.find((t) => t.id === id) || TIPOS[0];
const usaTicker = (id) => id === "fii" || id === "acao";
const rendaFixa = (id) => id === "ipca" || id === "cdb";

const FORM_VAZIO = {
  id: null,
  tipo: "fii",
  nome: "",
  cotas: "",
  preco_medio: "",
  preco_atual: "",
  taxa: "",
  vencimento: "",
};

export default function Carteira({ user, onPatrimonio, registrarAporte }) {
  const [ativos, setAtivos] = useState([]);
  const [proventos, setProventos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [aba, setAba] = useState("fii");
  const [form, setForm] = useState(null);
  const [provForm, setProvForm] = useState(null);
  const [aberto, setAberto] = useState(null);
  const [compras, setCompras] = useState([]);
  const [compraForm, setCompraForm] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [precos, setPrecos] = useState(null); // { [ativoId]: "10,50" }

  const carregar = useCallback(async () => {
    const [a, p, c] = await Promise.all([
      supabase
        .from("financeiro_ativos")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("financeiro_proventos")
        .select("*")
        .eq("user_id", user.id)
        .order("data", { ascending: false }),
      supabase
        .from("financeiro_compras")
        .select("*")
        .eq("user_id", user.id)
        .order("data", { ascending: false }),
    ]);
    if (a.error) toast(a.error.message, "error");
    setAtivos(a.data || []);
    setProventos(p.data || []);
    setCompras(c.data || []);
    setCarregando(false);
  }, [user.id]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const hoje = hojeLocal();
  const mesAtual = hoje.slice(0, 7);

  const calc = useMemo(() => {
    const limite12 = new Date();
    limite12.setFullYear(limite12.getFullYear() - 1);
    const lim = new Date(
      limite12.getTime() - limite12.getTimezoneOffset() * 60000,
    )
      .toISOString()
      .split("T")[0];

    const porAtivo = {};
    ativos.forEach((a) => {
      const investido = Number(a.cotas) * Number(a.preco_medio);
      const atual =
        Number(a.cotas) * Number(a.preco_atual || a.preco_medio || 0);
      const provs = proventos.filter((p) => p.ativo_id === a.id);
      const total = provs.reduce((s, p) => s + Number(p.valor), 0);
      const p12 = provs
        .filter((p) => p.data >= lim)
        .reduce((s, p) => s + Number(p.valor), 0);
      porAtivo[a.id] = {
        investido,
        atual,
        res: atual - investido,
        resPct: investido > 0 ? ((atual - investido) / investido) * 100 : 0,
        provs,
        total,
        p12,
        yoc: investido > 0 ? (p12 / investido) * 100 : 0,
        magico: numeroMagico(a, provs),
      };
    });

    const investido = Object.values(porAtivo).reduce(
      (s, x) => s + x.investido,
      0,
    );
    const atual = Object.values(porAtivo).reduce((s, x) => s + x.atual, 0);
    const prov12 = proventos
      .filter((p) => p.data >= lim)
      .reduce((s, p) => s + Number(p.valor), 0);
    const provMes = proventos
      .filter((p) => p.data.slice(0, 7) === mesAtual)
      .reduce((s, p) => s + Number(p.valor), 0);
    const provTotal = proventos.reduce((s, p) => s + Number(p.valor), 0);

    // média mensal: considera só os meses desde o 1º provento (máx. 12)
    let mediaMes = 0;
    if (proventos.length) {
      const primeiro = proventos[proventos.length - 1].data;
      const [ay, am] = primeiro.split("-").map(Number);
      const [hy, hm] = mesAtual.split("-").map(Number);
      const meses = Math.min(12, Math.max(1, (hy - ay) * 12 + (hm - am) + 1));
      mediaMes = prov12 / meses;
    }

    const meses12 = [];
    const base = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
      const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const valor = proventos
        .filter((p) => p.data.slice(0, 7) === chave)
        .reduce((s, p) => s + Number(p.valor), 0);
      meses12.push({ chave, nome: MESES_CURTOS[d.getMonth()], valor });
    }

    return {
      porAtivo,
      investido,
      atual,
      res: atual - investido,
      resPct: investido > 0 ? ((atual - investido) / investido) * 100 : 0,
      ganho: atual - investido + provTotal,
      porTipo: TIPOS.map((t) => ({
        ...t,
        v: ativos.filter((a) => tipoDe(a.tipo).id === t.id).reduce((s, a) => s + porAtivo[a.id].atual, 0),
      })).filter((t) => t.v > 0),
      prov12,
      provMes,
      provTotal,
      mediaMes,
      yoc: investido > 0 ? (prov12 / investido) * 100 : 0,
      meses12,
      maxMes: Math.max(1, ...meses12.map((m) => m.valor)),
    };
  }, [ativos, proventos, mesAtual]);

  const patrimonio = calc.atual;
  useEffect(() => {
    // Junto vai o tipo de aporte do que está na carteira, pra não somar duas vezes
    onPatrimonio?.({ total: patrimonio, tipos: ativos.map((a) => tipoDe(a.tipo).aporte) });
  }, [patrimonio, ativos, onPatrimonio]);

  const [salvarPrecos, salvandoPrecos] = useTravado(async () => {
    const mudou = ativos.filter((a) => num(precos[a.id]) > 0 && num(precos[a.id]) !== Number(a.preco_atual));
    for (const a of mudou) {
      const { error } = await supabase
        .from("financeiro_ativos")
        .update({ preco_atual: num(precos[a.id]) })
        .eq("id", a.id);
      if (error) {
        toast(error.message, "error");
        return carregar();
      }
    }
    toast(mudou.length ? "Preços atualizados!" : "Nada mudou.", "success");
    setPrecos(null);
    carregar();
  });

  const abrirNovo = () =>
    setForm({ ...FORM_VAZIO, tipo: aba, data: hojeLocal() });
  const abrirEditar = (a) =>
    setForm({
      id: a.id,
      tipo: a.tipo,
      nome: a.nome,
      cotas: String(a.cotas).replace(".", ","),
      preco_medio: String(a.preco_medio).replace(".", ","),
      preco_atual:
        a.preco_atual == null ? "" : String(a.preco_atual).replace(".", ","),
      taxa: a.taxa == null ? "" : String(a.taxa).replace(".", ","),
      vencimento: a.vencimento || "",
    });

  const [salvarAtivo] = useTravado(async () => {
    const nome = form.nome.trim();
    if (!nome) return toast("Informe o nome/ticker!", "error");
    if (num(form.cotas) <= 0) return toast("Informe a quantidade!", "error");
    if (num(form.preco_medio) <= 0)
      return toast("Informe o preço médio!", "error");
    setSalvando(true);
    const payload = {
      user_id: user.id,
      tipo: form.tipo,
      nome: usaTicker(form.tipo) ? nome.toUpperCase() : nome,
      cotas: num(form.cotas),
      preco_medio: num(form.preco_medio),
      preco_atual: form.preco_atual === "" ? null : num(form.preco_atual),
      taxa: rendaFixa(form.tipo) && form.taxa !== "" ? num(form.taxa) : null,
      vencimento:
        rendaFixa(form.tipo) && form.vencimento ? form.vencimento : null,
    };
    const { data, error } = form.id
      ? await supabase
          .from("financeiro_ativos")
          .update(payload)
          .eq("id", form.id)
      : await supabase.from("financeiro_ativos").insert([payload]).select();
    if (!error && !form.id && data?.[0]) {
      await supabase.from("financeiro_compras").insert([
        {
          user_id: user.id,
          ativo_id: data[0].id,
          data: form.data || hojeLocal(),
          cotas: payload.cotas,
          preco: payload.preco_medio,
        },
      ]);
    }
    setSalvando(false);
    if (error)
      return toast(
        error.code === "23514"
          ? "Pra usar esse tipo de investimento, rode supabase/financas_pessoas.sql no Supabase."
          : error.message,
        "error",
        6000,
      );
    if (!form.id && form.aporte)
      await registrarAporte?.(tipoDe(form.tipo).aporte, Math.round(payload.cotas * payload.preco_medio * 100) / 100, form.data || hojeLocal());
    setForm(null);
    toast(form.id ? "Ativo atualizado!" : "Ativo adicionado!", "success");
    carregar();
  });

  const apagarAtivo = async (a) => {
    if (
      !(await askConfirm(`Apagar ${a.nome} com todas as compras e proventos?`))
    )
      return;
    const { error } = await supabase
      .from("financeiro_ativos")
      .delete()
      .eq("id", a.id);
    if (error) return toast(error.message, "error");
    carregar();
  };

  const [salvarCompra] = useTravado(async () => {
    const a = ativos.find((x) => x.id === compraForm.ativoId);
    const q = num(compraForm.cotas);
    const preco = num(compraForm.preco);
    if (!a || q <= 0) return toast("Informe a quantidade!", "error");
    if (preco <= 0) return toast("Informe o preço pago!", "error");
    const totalCotas = Number(a.cotas) + q;
    const novoPM =
      (Number(a.cotas) * Number(a.preco_medio) + q * preco) / totalCotas;
    const { error: e1 } = await supabase.from("financeiro_compras").insert([
      {
        user_id: user.id,
        ativo_id: a.id,
        data: compraForm.data || hoje,
        cotas: q,
        preco,
      },
    ]);
    if (e1) return toast(e1.message, "error");
    const { error: e2 } = await supabase
      .from("financeiro_ativos")
      .update({
        cotas: totalCotas,
        preco_medio: Math.round(novoPM * 1000000) / 1000000,
      })
      .eq("id", a.id);
    if (e2) return toast(e2.message, "error");
    if (compraForm.aporte)
      await registrarAporte?.(tipoDe(a.tipo).aporte, Math.round(q * preco * 100) / 100, compraForm.data || hoje);
    setCompraForm(null);
    toast("Compra registrada!", "success");
    carregar();
  });

  const apagarCompra = async (c) => {
    const a = ativos.find((x) => x.id === c.ativo_id);
    if (!a) return;
    const restante = Number(a.cotas) - Number(c.cotas);
    if (restante <= 0)
      return toast("Essa é a única compra. Apague o ativo.", "error");
    if (
      !(await askConfirm(
        "Apagar essa compra? As cotas e o preço médio serão recalculados.",
      ))
    )
      return;
    const novoPM =
      (Number(a.cotas) * Number(a.preco_medio) -
        Number(c.cotas) * Number(c.preco)) /
      restante;
    const { error: e1 } = await supabase
      .from("financeiro_compras")
      .delete()
      .eq("id", c.id);
    if (e1) return toast(e1.message, "error");
    const { error: e2 } = await supabase
      .from("financeiro_ativos")
      .update({
        cotas: restante,
        preco_medio: Math.round(Math.max(novoPM, 0) * 1000000) / 1000000,
      })
      .eq("id", a.id);
    if (e2) return toast(e2.message, "error");
    carregar();
  };

  const [salvarProvento] = useTravado(async () => {
    const a = ativos.find((x) => x.id === provForm.ativoId);
    const porCota = num(provForm.porCota);
    if (!a || porCota <= 0) return toast("Informe o valor por cota!", "error");
    const { error } = await supabase.from("financeiro_proventos").insert([
      {
        user_id: user.id,
        ativo_id: a.id,
        data: provForm.data || hoje,
        valor_cota: porCota,
        valor: Math.round(porCota * Number(a.cotas) * 100) / 100,
      },
    ]);
    if (error) return toast(error.message, "error");
    setProvForm(null);
    toast("Provento lançado!", "success");
    carregar();
  });

  const apagarProvento = async (p) => {
    if (!(await askConfirm("Apagar esse provento?"))) return;
    const { error } = await supabase
      .from("financeiro_proventos")
      .delete()
      .eq("id", p.id);
    if (error) return toast(error.message, "error");
    carregar();
  };

  const lista = ativos.filter((a) => tipoDe(a.tipo).id === aba);
  const corRes = (v) => (v >= 0 ? "#34d399" : "#f87171");

  if (carregando) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* RESUMO */}
      <div style={card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
          <div>
            <div style={{ fontSize: 13, color: "#94a3b8" }}>Meu patrimônio investido</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: "#f8fafc", letterSpacing: "-0.02em", marginTop: 2 }}>
              {brl(calc.atual)}
            </div>
            <div style={{ fontSize: 13, color: corRes(calc.ganho), fontWeight: 700, marginTop: 2 }}>
              {calc.ganho >= 0 ? "▲" : "▼"} {brl(calc.ganho)} de ganho, com proventos
            </div>
          </div>
          {ativos.length > 0 && (
            <Botao
              pequeno
              tipo="leve"
              onClick={() =>
                setPrecos(Object.fromEntries(ativos.map((a) => [a.id, String(a.preco_atual ?? "").replace(".", ",")])))
              }
            >
              Atualizar preços
            </Botao>
          )}
        </div>

        {calc.porTipo.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <Barra altura={12} partes={calc.porTipo} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", marginTop: 10 }}>
              {calc.porTipo.map((t) => (
                <span key={t.id} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#cbd5e1" }}>
                  <Ponto cor={t.cor} /> {t.nome} <b style={{ color: "#f8fafc" }}>{Math.round((t.v / calc.atual) * 100)}%</b>
                </span>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 16 }}>
          <Info t="Coloquei" v={brl(calc.investido)} />
          <Info t="Valorização" v={`${brl(calc.res)} (${pct(calc.resPct)})`} cor={corRes(calc.res)} />
          <Info t="Proventos no mês" v={brl(calc.provMes)} />
          <Info t="Média por mês" v={brl(calc.mediaMes)} />
          <Info t="Proventos em 12 meses" v={brl(calc.prov12)} />
          <Info t="Rendimento sobre o que paguei" v={pct(calc.yoc).replace("+", "")} />
        </div>

        <div style={{ ...label, marginTop: 16 }}>
          PROVENTOS — ÚLTIMOS 12 MESES
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: 4,
            height: 90,
            marginTop: 10,
          }}
        >
          {calc.meses12.map((m) => (
            <div
              key={m.chave}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "flex-end",
                height: "100%",
              }}
            >
              <span style={{ fontSize: 9, color: "#94a3b8", marginBottom: 2 }}>
                {m.valor > 0 ? Math.round(m.valor).toLocaleString("pt-BR") : ""}
              </span>
              <div
                style={{
                  width: "100%",
                  height: `${Math.max(3, (m.valor / calc.maxMes) * 60)}px`,
                  background: m.valor > 0 ? "#fbbf24" : "#ffffff10",
                  borderRadius: 4,
                }}
              />
              <span style={{ fontSize: 10, color: "#94a3b8", marginTop: 4 }}>
                {m.nome}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ABAS */}
      <Chips rolar valor={aba} onChange={(v) => { setAba(v); setForm(null); }} opcoes={TIPOS} />

      <button
        onClick={abrirNovo}
        style={{
          background: "#f59e0b1f",
          border: "1px solid #f59e0b66",
          borderRadius: 10,
          color: "#f8fafc",
          fontSize: 14,
          fontWeight: 700,
          padding: 12,
          cursor: "pointer",
        }}
      >
        + Adicionar {tipoDe(aba).um}
      </button>

      {/* FORM ATIVO */}
      {form && (
        <div style={card}>
          <div style={label}>
            {form.id ? "EDITAR" : "NOVO"}{" "}
            {tipoDe(form.tipo).um.toUpperCase()}
          </div>
          <input
            placeholder={
              tipoDe(form.tipo).ex
            }
            value={form.nome}
            onChange={(e) => setForm({ ...form, nome: e.target.value })}
            style={{ marginTop: 10 }}
          />
          <input
            inputMode="decimal"
            placeholder={
              usaTicker(form.tipo)
                ? "Quantidade de cotas"
                : "Quantidade (ex: 0,35)"
            }
            value={form.cotas}
            onChange={(e) => setForm({ ...form, cotas: e.target.value })}
            style={{ marginTop: 8 }}
          />
          <input
            inputMode="decimal"
            placeholder={
              form.tipo === "fii"
                ? "Preço médio pago R$"
                : "Preço médio pago R$ (por unidade)"
            }
            value={form.preco_medio}
            onChange={(e) => setForm({ ...form, preco_medio: e.target.value })}
            style={{ marginTop: 8 }}
          />
          <input
            inputMode="decimal"
            placeholder={
              form.tipo === "fii"
                ? "Cotação atual R$"
                : "Preço atual R$ (por unidade)"
            }
            value={form.preco_atual}
            onChange={(e) => setForm({ ...form, preco_atual: e.target.value })}
            style={{ marginTop: 8 }}
          />
          {rendaFixa(form.tipo) && (
            <>
              <input
                inputMode="decimal"
                placeholder={form.tipo === "cdb" ? "Taxa: % do CDI (ex: 110)" : "Taxa: IPCA + quantos % ao ano (ex: 6,5)"}
                value={form.taxa}
                onChange={(e) => setForm({ ...form, taxa: e.target.value })}
                style={{ marginTop: 8 }}
              />
              <div style={{ ...label, marginTop: 10 }}>VENCIMENTO</div>
              <input
                type="date"
                value={form.vencimento}
                onChange={(e) =>
                  setForm({ ...form, vencimento: e.target.value })
                }
                style={{ marginTop: 6 }}
              />
              <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 8 }}>
                Dica: se não souber a quantidade, coloque 1 e use o valor total
                investido/atual nos preços.
              </div>
            </>
          )}
          {!form.id && (
            <>
              <div style={{ ...label, marginTop: 10 }}>DATA DA COMPRA</div>
              <input
                type="date"
                value={form.data || ""}
                onChange={(e) => setForm({ ...form, data: e.target.value })}
                style={{ marginTop: 6 }}
              />
              <Marcar checked={!!form.aporte} onChange={(v) => setForm({ ...form, aporte: v })}>
                Somar também nos aportes do mês (sai do seu saldo)
              </Marcar>
            </>
          )}
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button
              onClick={() => setForm(null)}
              style={{
                flex: 1,
                background: "#1f2533",
                border: "1px solid #ffffff10",
                borderRadius: 10,
                color: "#94a3b8",
                padding: 11,
                cursor: "pointer",
                fontWeight: 700,
              }}
            >
              Cancelar
            </button>
            <button
              onClick={salvarAtivo}
              disabled={salvando}
              style={{
                flex: 2,
                background: "#10b981",
                border: "none",
                borderRadius: 10,
                color: "#000",
                padding: 11,
                cursor: "pointer",
                fontWeight: 700,
              }}
            >
              {salvando ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </div>
      )}

      {/* LISTA */}
      {lista.length === 0 && !form && (
        <p style={{ textAlign: "center", color: "#94a3b8", fontSize: 13 }}>
          Nada em {tipoDe(aba).nome} ainda.
        </p>
      )}

      {lista.map((a) => {
        const c = calc.porAtivo[a.id];
        const aberto_ = aberto === a.id;
        return (
          <div
            key={a.id}
            style={{ ...card, padding: 14 }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <div
                  style={{ fontSize: 16, fontWeight: 800, color: "#f8fafc" }}
                >
                  {a.nome}
                </div>
                <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}>
                  {qtd(a.cotas)} {usaTicker(a.tipo) ? "cotas" : "un."} · PM{" "}
                  {brl(a.preco_medio)}
                  {a.preco_atual ? ` · atual ${brl(a.preco_atual)}` : ""}
                </div>
                {rendaFixa(a.tipo) && (a.taxa != null || a.vencimento) && (
                  <div style={{ fontSize: 11, color: "#818cf8", marginTop: 2 }}>
                    {a.taxa != null ? (a.tipo === "cdb" ? `${qtd(a.taxa)}% do CDI` : `IPCA + ${qtd(a.taxa)}% a.a.`) : ""}
                    {a.taxa != null && a.vencimento ? " · " : ""}
                    {a.vencimento ? `vence ${dataBR(a.vencimento)}` : ""}
                  </div>
                )}
              </div>
              <div style={{ textAlign: "right" }}>
                <div
                  style={{ fontSize: 16, fontWeight: 800, color: "#f8fafc" }}
                >
                  {brl(c.atual)}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: corRes(c.res),
                  }}
                >
                  {brl(c.res)} ({pct(c.resPct)})
                </div>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr",
                gap: 8,
                marginTop: 12,
              }}
            >
              <Info t="Investido" v={brl(c.investido)} pequeno />
              <Info t="Proventos 12m" v={brl(c.p12)} cor="#fbbf24" pequeno />
              <Info
                t="Yield s/ custo"
                v={pct(c.yoc).replace("+", "")}
                pequeno
              />
            </div>

            {a.tipo === "fii" && c.magico && (
              <div style={{ marginTop: 12 }}>
                <Barra altura={6} total={c.magico.cotas} partes={[{ v: Math.min(Number(a.cotas), c.magico.cotas), cor: "#d97706", nome: "Cotas" }]} />
                <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 5, lineHeight: 1.4 }}>
                  {Number(a.cotas) >= c.magico.cotas
                    ? "✓ Já rende pelo menos 1 cota nova por mês."
                    : `Faltam ${qtd(Math.ceil(c.magico.cotas - Number(a.cotas)))} cotas pra render 1 cota nova por mês (número mágico: ${qtd(c.magico.cotas)}).`}
                </div>
              </div>
            )}

            <div
              style={{
                display: "flex",
                gap: 8,
                marginTop: 12,
                flexWrap: "wrap",
              }}
            >
              <Btn
                onClick={() =>
                  setProvForm({ ativoId: a.id, porCota: "", data: hoje })
                }
                cor="#fbbf24"
              >
                💰 Lançar provento
              </Btn>
              <Btn
                onClick={() =>
                  setCompraForm({
                    ativoId: a.id,
                    cotas: "",
                    preco: "",
                    data: hoje,
                  })
                }
                cor="#10b981"
              >
                ➕ Comprar mais
              </Btn>
              <Btn onClick={() => setAberto(aberto_ ? null : a.id)}>
                Histórico
              </Btn>
              <Btn onClick={() => abrirEditar(a)}>✏️</Btn>
              <Btn onClick={() => apagarAtivo(a)} cor="#ef4444">
                ✕
              </Btn>
            </div>

            {compraForm?.ativoId === a.id && (
              <div style={{ marginTop: 12 }}>
                <input
                  inputMode="decimal"
                  placeholder="Quantidade comprada"
                  value={compraForm.cotas}
                  onChange={(e) =>
                    setCompraForm({ ...compraForm, cotas: e.target.value })
                  }
                />
                <input
                  inputMode="decimal"
                  placeholder="Preço pago por cota R$"
                  value={compraForm.preco}
                  onChange={(e) =>
                    setCompraForm({ ...compraForm, preco: e.target.value })
                  }
                  style={{ marginTop: 8 }}
                />
                <input
                  type="date"
                  value={compraForm.data}
                  onChange={(e) =>
                    setCompraForm({ ...compraForm, data: e.target.value })
                  }
                  style={{ marginTop: 8 }}
                />
              <Marcar checked={!!compraForm.aporte} onChange={(v) => setCompraForm({ ...compraForm, aporte: v })}>
                Somar também nos aportes do mês (sai do seu saldo)
              </Marcar>
                {num(compraForm.cotas) > 0 && num(compraForm.preco) > 0 && (
                  <div style={{ fontSize: 12, color: "#10b981", marginTop: 8 }}>
                    Novo total: {qtd(Number(a.cotas) + num(compraForm.cotas))} ·
                    preço médio{" "}
                    {brl(
                      (Number(a.cotas) * Number(a.preco_medio) +
                        num(compraForm.cotas) * num(compraForm.preco)) /
                        (Number(a.cotas) + num(compraForm.cotas)),
                    )}
                  </div>
                )}
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <Btn onClick={() => setCompraForm(null)}>Cancelar</Btn>
                  <Btn onClick={salvarCompra} cor="#10b981">
                    Salvar compra
                  </Btn>
                </div>
              </div>
            )}

            {provForm?.ativoId === a.id && (
              <div style={{ marginTop: 12 }}>
                <input
                  inputMode="decimal"
                  placeholder="Provento por cota R$ (ex: 0,10)"
                  value={provForm.porCota}
                  onChange={(e) =>
                    setProvForm({ ...provForm, porCota: e.target.value })
                  }
                />
                <input
                  type="date"
                  value={provForm.data}
                  onChange={(e) =>
                    setProvForm({ ...provForm, data: e.target.value })
                  }
                  style={{ marginTop: 8 }}
                />
                {num(provForm.porCota) > 0 && (
                  <div style={{ fontSize: 12, color: "#fbbf24", marginTop: 8 }}>
                    Você recebe {brl(num(provForm.porCota) * Number(a.cotas))} (
                    {qtd(a.cotas)} cotas)
                  </div>
                )}
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <Btn onClick={() => setProvForm(null)}>Cancelar</Btn>
                  <Btn onClick={salvarProvento} cor="#10b981">
                    Salvar provento
                  </Btn>
                </div>
              </div>
            )}

            {aberto_ && (
              <div style={{ marginTop: 12 }}>
                <div style={label}>COMPRAS</div>
                {compras.filter((x) => x.ativo_id === a.id).length === 0 ? (
                  <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 6 }}>
                    Nenhuma compra no histórico.
                  </div>
                ) : (
                  compras
                    .filter((x) => x.ativo_id === a.id)
                    .map((x) => (
                      <div
                        key={x.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "6px 0",
                          borderTop: "1px solid #ffffff08",
                          fontSize: 13,
                        }}
                      >
                        <span style={{ color: "#94a3b8" }}>
                          {dataBR(x.data)} · {qtd(x.cotas)} × {brl(x.preco)}
                        </span>
                        <span>
                          <b style={{ color: "#10b981" }}>
                            {brl(Number(x.cotas) * Number(x.preco))}
                          </b>
                          <button
                            onClick={() => apagarCompra(x)}
                            style={{
                              background: "none",
                              border: "none",
                              color: "#ef4444",
                              opacity: 0.5,
                              marginLeft: 8,
                              cursor: "pointer",
                            }}
                          >
                            ✕
                          </button>
                        </span>
                      </div>
                    ))
                )}
                <div style={{ ...label, marginTop: 14 }}>
                  PROVENTOS ({c.provs.length})
                </div>
                {c.provs.length === 0 ? (
                  <div style={{ fontSize: 12, color: "#94a3b8" }}>
                    Nenhum provento lançado.
                  </div>
                ) : (
                  c.provs.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "6px 0",
                        borderTop: "1px solid #ffffff08",
                        fontSize: 13,
                      }}
                    >
                      <span style={{ color: "#94a3b8" }}>
                        {dataBR(p.data)}
                        {p.valor_cota ? ` · ${brl(p.valor_cota)}/cota` : ""}
                      </span>
                      <span>
                        <b style={{ color: "#fbbf24" }}>{brl(p.valor)}</b>
                        <button
                          onClick={() => apagarProvento(p)}
                          style={{
                            background: "none",
                            border: "none",
                            color: "#ef4444",
                            opacity: 0.5,
                            marginLeft: 8,
                            cursor: "pointer",
                          }}
                        >
                          ✕
                        </button>
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        );
      })}

      {precos && (
        <Folha
          titulo="Atualizar preços"
          sub="Preço de hoje por cota ou unidade"
          onFechar={() => setPrecos(null)}
          rodape={
            <Botao style={{ flex: 1 }} disabled={salvandoPrecos} onClick={salvarPrecos}>
              {salvandoPrecos ? "Salvando..." : "Salvar preços"}
            </Botao>
          }
        >
          {ativos.map((a) => (
            <label key={a.id} style={{ display: "grid", gridTemplateColumns: "1fr 130px", alignItems: "center", gap: 12, padding: "8px 0", fontSize: 14, fontWeight: 600, color: "#f8fafc" }}>
              <span>
                {a.nome}
                <span style={{ display: "block", fontSize: 12, color: "#94a3b8", fontWeight: 500 }}>paguei {brl(a.preco_medio)}</span>
              </span>
              <input inputMode="decimal" placeholder="R$" value={precos[a.id]} onChange={(e) => setPrecos({ ...precos, [a.id]: e.target.value })} />
            </label>
          ))}
        </Folha>
      )}
    </div>
  );
}

// Quantas cotas precisa pra o provento de um mês comprar mais uma cota.
// Usa a média por cota dos 3 últimos meses com provento.
function numeroMagico(a, provs) {
  const porMes = {};
  provs.forEach((p) => {
    if (Number(p.valor_cota) > 0) porMes[p.data.slice(0, 7)] = (porMes[p.data.slice(0, 7)] || 0) + Number(p.valor_cota);
  });
  const ultimos = Object.keys(porMes).sort().slice(-3);
  const preco = Number(a.preco_atual || a.preco_medio);
  if (!ultimos.length || !preco) return null;
  const media = ultimos.reduce((s, k) => s + porMes[k], 0) / ultimos.length;
  return { cotas: Math.ceil(preco / media) };
}

function Info({ t, v, cor, pequeno }) {
  return (
    <div>
      <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 700 }}>{t}</div>
      <div
        style={{
          fontSize: pequeno ? 13 : 15,
          fontWeight: 800,
          color: cor || "#f8fafc",
          marginTop: 2,
        }}
      >
        {v}
      </div>
    </div>
  );
}

function Btn({ children, onClick, cor }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: "#1f2533",
        border: `1px solid ${cor ? cor + "55" : "#ffffff10"}`,
        borderRadius: 8,
        color: cor || "#94a3b8",
        fontSize: 12,
        fontWeight: 700,
        padding: "8px 10px",
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}
