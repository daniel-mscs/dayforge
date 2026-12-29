import React, { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "./lib/supabase";
import { salvou } from "./lib/salvou";
import { useTravado } from "./lib/useTravado";
import { toast } from "./lib/toast";
import { askConfirm } from "./lib/confirm";
import { TIPOS_ANO, progressoMeta } from "./lib/metasAno";


const MODELOS = [
  { tipo: "ano:treinos", titulo: "Treinar 200 vezes", alvo: 200 },
  { tipo: "ano:cardio", titulo: "50 horas de cardio", alvo: 50 },
  { tipo: "ano:peso", titulo: "Chegar no meu peso", alvo: "" },
  { tipo: "ano:contador", titulo: "Ler 12 livros", alvo: 12, unidade: "livros", emoji: "📚" },
  { tipo: "ano:estudo", titulo: "100 horas de estudo", alvo: 100 },
  { tipo: "ano:invest", titulo: "Investir R$ 6.000", alvo: 6000 },
  { tipo: "ano:check", titulo: "Tirar a CNH", alvo: 1, emoji: "🚗" },
  { tipo: "ano:contador", titulo: "Viajar 3 vezes", alvo: 3, unidade: "viagens", emoji: "✈️" },
];

const EMOJIS = ["🎯", "🏋️", "🏃", "⚖️", "📚", "📖", "💰", "🏆", "🚗", "✈️", "🧘", "💧", "🍎", "🎸", "💼", "❤️"];

const MS_DIA = 86400000;
const fmt = (n, casas = 0) =>
  Number(n || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas, minimumFractionDigits: 0 });

function valorFmt(v, unidade) {
  if (unidade === "R$") return `R$ ${fmt(v)}`;
  const casas = unidade === "h" || unidade === "kg" ? 1 : 0;
  return `${fmt(v, casas)}${unidade ? " " + unidade : ""}`;
}

function separarEmoji(titulo) {
  const m = /^(\p{Extended_Pictographic}️?)\s+(.*)$/u.exec(titulo || "");
  return m ? [m[1], m[2]] : ["🎯", titulo || ""];
}

export default function MetasAno({ user }) {
  const hoje = new Date();
  const anoAtual = hoje.getFullYear();
  // Em dezembro já puxa o ano que vem como padrão (hora das resoluções).
  const [ano, setAno] = useState(hoje.getMonth() === 11 ? anoAtual + 1 : anoAtual);
  const [metas, setMetas] = useState([]);
  const [auto, setAuto] = useState({});
  const [carregando, setCarregando] = useState(true);
  const [form, setForm] = useState(null);
  const [addInput, setAddInput] = useState({});

  const inicioAno = `${ano}-01-01`;
  const fimAno = `${ano}-12-31`;

  const buscar = useCallback(async () => {
    setCarregando(true);
    const { data } = await supabase
      .from("metas_pessoais")
      .select("*")
      .eq("user_id", user.id)
      .like("tipo", "ano:%")
      .gte("data_prazo", inicioAno)
      .lte("data_prazo", fimAno)
      .order("created_at", { ascending: true });
    const lista = data || [];
    setMetas(lista);

    const tipos = new Set(lista.map((m) => m.tipo));
    const ini = new Date(`${inicioAno}T00:00:00`).toISOString();
    const fim = new Date(`${ano + 1}-01-01T00:00:00`).toISOString();
    const vals = {};
    await Promise.all([
      tipos.has("ano:treinos") &&
        supabase
          .from("treinos_finalizados")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .gte("created_at", ini)
          .lt("created_at", fim)
          .then(({ count }) => (vals["ano:treinos"] = count || 0)),
      tipos.has("ano:cardio") &&
        supabase
          .from("cardio_registro")
          .select("duracao_min")
          .eq("user_id", user.id)
          .gte("data", inicioAno)
          .lte("data", fimAno)
          .then(({ data: d }) => (vals["ano:cardio"] = (d || []).reduce((s, r) => s + (r.duracao_min || 0), 0) / 60)),
      tipos.has("ano:estudo") &&
        supabase
          .from("foco_sessoes")
          .select("minutos")
          .eq("user_id", user.id)
          .gte("data", inicioAno)
          .lte("data", fimAno)
          .then(({ data: d }) => (vals["ano:estudo"] = (d || []).reduce((s, r) => s + (r.minutos || 0), 0) / 60)),
      tipos.has("ano:invest") &&
        supabase
          .from("financeiro_investimentos")
          .select("valor")
          .eq("user_id", user.id)
          .eq("ano", ano)
          .then(({ data: d }) => (vals["ano:invest"] = (d || []).reduce((s, r) => s + Number(r.valor || 0), 0))),
      tipos.has("ano:peso") &&
        supabase
          .from("peso_registro")
          .select("peso")
          .eq("user_id", user.id)
          .order("data", { ascending: false })
          .limit(1)
          .then(({ data: d }) => (vals["ano:peso"] = d?.[0]?.peso != null ? Number(d[0].peso) : null)),
    ]);
    setAuto(vals);
    setCarregando(false);
  }, [user.id, ano, inicioAno, fimAno]);

  useEffect(() => {
    buscar();
  }, [buscar]);

  // Quanto do ano já passou (0 a 1). Ano futuro = 0, passado = 1.
  const fracAno = useMemo(() => {
    const ini = new Date(ano, 0, 1);
    const fim = new Date(ano + 1, 0, 1);
    return Math.min(1, Math.max(0, (hoje - ini) / (fim - ini)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ano]);
  const diasFaltam = Math.max(0, Math.ceil((new Date(ano + 1, 0, 1) - hoje) / MS_DIA));
  const anoFuturo = ano > anoAtual;

  const atualDe = (m) => {
    const tp = TIPOS_ANO[m.tipo];
    if (tp?.auto) {
      const v = auto[m.tipo];
      return v == null ? Number(m.valor_inicial) : v;
    }
    return Number(m.valor_atual);
  };

  const resumo = useMemo(() => {
    if (!metas.length) return { media: 0, batidas: 0 };
    const pcts = metas.map((m) => progressoMeta(m, atualDe(m)));
    return {
      media: pcts.reduce((a, b) => a + b, 0) / pcts.length,
      batidas: pcts.filter((p) => p >= 100).length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metas, auto]);

  const abrirForm = (modelo) => {
    const tp = TIPOS_ANO[modelo?.tipo || "ano:contador"];
    setForm({
      tipo: modelo?.tipo || "ano:contador",
      emoji: modelo?.emoji || tp.emoji,
      titulo: modelo?.titulo || "",
      alvo: modelo?.alvo ?? "",
      unidade: modelo?.unidade ?? tp.unidade,
      inicial: "",
    });
  };

  const [salvar, salvando] = useTravado(async () => {
    const f = form;
    if (!f.titulo.trim()) return toast("Dá um nome pra meta!", "error");
    const tp = TIPOS_ANO[f.tipo];
    const alvo = f.tipo === "ano:check" ? 1 : parseFloat(String(f.alvo).replace(",", "."));
    if (!alvo && alvo !== 0) return toast("Coloca o valor da meta!", "error");
    let inicial = 0;
    if (f.tipo === "ano:peso") {
      inicial = f.inicial ? parseFloat(String(f.inicial).replace(",", ".")) : auto["ano:peso"];
      if (inicial == null) {
        const { data: d } = await supabase
          .from("peso_registro")
          .select("peso")
          .eq("user_id", user.id)
          .order("data", { ascending: false })
          .limit(1);
        inicial = d?.[0]?.peso != null ? Number(d[0].peso) : null;
      }
      if (inicial == null) return toast("Coloca seu peso de hoje pra calcular o progresso", "error");
    }
    const { data, error } = await supabase
      .from("metas_pessoais")
      .insert([
        {
          user_id: user.id,
          titulo: `${f.emoji} ${f.titulo.trim()}`,
          tipo: f.tipo,
          unidade: tp.auto ? tp.unidade : f.unidade.trim(),
          valor_inicial: inicial,
          valor_alvo: alvo,
          valor_atual: inicial,
          data_inicio: inicioAno,
          data_prazo: fimAno,
        },
      ])
      .select();
    if (error) return toast(error.message, "error");
    setMetas((p) => [...p, data[0]]);
    setForm(null);
    toast(`Meta de ${ano} criada! 🎯`, "success");
    if (tp.auto && f.tipo !== "ano:peso") buscar();
  });

  const somar = async (m, delta) => {
    const novo = Math.max(0, Number(m.valor_atual) + delta);
    setMetas((p) => p.map((x) => (x.id === m.id ? { ...x, valor_atual: novo } : x)));
    const { error } = await supabase.from("metas_pessoais").update({ valor_atual: novo }).eq("id", m.id);
    if (error) {
      toast(error.message, "error");
      setMetas((p) => p.map((x) => (x.id === m.id ? { ...x, valor_atual: m.valor_atual } : x)));
      return;
    }
    if (progressoMeta(m, novo) >= 100 && progressoMeta(m, m.valor_atual) < 100) toast("Meta do ano batida! 🏆", "success");
  };

  const remover = async (m) => {
    if (!(await askConfirm("Remover essa meta do ano?"))) return;
    if (!(await salvou(supabase.from("metas_pessoais").delete().eq("id", m.id)))) return;
    setMetas((p) => p.filter((x) => x.id !== m.id));
  };

  const anos = [anoAtual, anoAtual + 1];

  return (
    <div className="ma">
      <div className="ma-topo">
        <div>
          <div className="ma-rotulo">METAS DO ANO</div>
          <div className="ma-ano">{ano}</div>
        </div>
        <div className="ma-anos">
          {anos.map((a) => (
            <button key={a} className={a === ano ? "on" : ""} onClick={() => setAno(a)}>
              {a}
            </button>
          ))}
        </div>
      </div>

      <div className="ma-tempo">
        <div className="ma-tempo-txt">
          {anoFuturo ? (
            <span>Começa em {Math.ceil((new Date(ano, 0, 1) - hoje) / MS_DIA)} dias · já pode planejar</span>
          ) : fracAno >= 1 ? (
            <span>Ano encerrado</span>
          ) : (
            <span>
              {Math.round(fracAno * 100)}% do ano já foi · faltam {diasFaltam} dias
            </span>
          )}
          {metas.length > 0 && (
            <b>
              {resumo.batidas}/{metas.length} batidas
            </b>
          )}
        </div>
        <div className="ma-barra">
          <div className="ma-barra-ano" style={{ width: `${fracAno * 100}%` }} />
          <div className="ma-barra-prog" style={{ width: `${resumo.media}%` }} />
        </div>
        {metas.length > 0 && (
          <div className="ma-legenda">
            <span><i className="l-prog" /> progresso médio {Math.round(resumo.media)}%</span>
            <span><i className="l-ano" /> tempo</span>
          </div>
        )}
      </div>

      {carregando ? (
        <div className="ma-vazio">Carregando…</div>
      ) : (
        metas.map((m) => {
          const tp = TIPOS_ANO[m.tipo] || TIPOS_ANO["ano:contador"];
          const [emoji, nome] = separarEmoji(m.titulo);
          const atual = atualDe(m);
          const pct = progressoMeta(m, atual);
          const batida = pct >= 100;
          const esperado = fracAno * 100;
          const noRitmo = anoFuturo || m.tipo === "ano:check" || pct >= esperado - 5;
          const falta = Math.abs(Number(m.valor_alvo) - atual);
          const mesesFaltam = Math.max(1, 12 * (1 - fracAno));
          const porMes = falta / mesesFaltam;
          const porSemana = falta / Math.max(1, diasFaltam / 7);

          let dica = "";
          if (batida) dica = "✅ Meta batida!";
          else if (m.tipo === "ano:check") dica = anoFuturo ? "Marca quando conseguir" : `Faltam ${diasFaltam} dias`;
          else if (m.tipo === "ano:peso") dica = `Faltam ${valorFmt(falta, "kg")} · ≈ ${fmt(porMes, 1)} kg/mês`;
          else if (fracAno >= 1) dica = `Ficou em ${Math.round(pct)}%`;
          else {
            const ritmo =
              porSemana >= 1 && tp.unidade !== "R$"
                ? `${fmt(porSemana, 1)} ${m.unidade || ""}/semana`.trim()
                : `${valorFmt(porMes, m.unidade)}/mês`;
            dica = `Faltam ${valorFmt(falta, m.unidade)} · ≈ ${ritmo}`;
          }

          const cor = batida ? "#10b981" : noRitmo ? "#6366f1" : "#f59e0b";

          return (
            <div key={m.id} className={`ma-card ${batida ? "ok" : ""}`}>
              <div className="ma-card-top">
                <span className="ma-emoji">{emoji}</span>
                <div className="ma-card-nome">
                  <b>{nome}</b>
                  <small>
                    {tp.auto ? "automática" : m.tipo === "ano:check" ? "conquista" : "você marca"}
                    {!batida && !anoFuturo && fracAno < 1 && m.tipo !== "ano:check" && (
                      <> · {noRitmo ? "no ritmo 👍" : "abaixo do ritmo"}</>
                    )}
                  </small>
                </div>
                <button className="ma-x" onClick={() => remover(m)} aria-label="Remover meta">
                  ✕
                </button>
              </div>

              {m.tipo !== "ano:check" && (
                <>
                  <div className="ma-valores">
                    <span>{valorFmt(atual, m.unidade)}</span>
                    <span>de {valorFmt(m.valor_alvo, m.unidade)}</span>
                  </div>
                  <div className="ma-mini">
                    <div style={{ width: `${pct}%`, background: cor }} />
                    {!anoFuturo && fracAno < 1 && m.tipo !== "ano:peso" && (
                      <i className="ma-marca" style={{ left: `${esperado}%` }} title="onde deveria estar hoje" />
                    )}
                  </div>
                </>
              )}

              <div className="ma-rodape">
                <span>{dica}</span>
                {m.tipo === "ano:check" && (
                  <button className={`ma-check ${batida ? "on" : ""}`} onClick={() => somar(m, batida ? -1 : 1)}>
                    {batida ? "✓ Conquistado" : "Marcar como feito"}
                  </button>
                )}
                {m.tipo === "ano:contador" && !batida && (
                  <div className="ma-mais">
                    <input
                      type="number"
                      inputMode="decimal"
                      placeholder="+"
                      value={addInput[m.id] || ""}
                      onChange={(e) => setAddInput((p) => ({ ...p, [m.id]: e.target.value }))}
                    />
                    <button
                      onClick={() => {
                        const v = parseFloat(String(addInput[m.id] || "1").replace(",", "."));
                        if (!v) return;
                        somar(m, v);
                        setAddInput((p) => ({ ...p, [m.id]: "" }));
                      }}
                    >
                      +{addInput[m.id] || 1}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })
      )}

      {!carregando && metas.length === 0 && !form && (
        <div className="ma-vazio">
          Nenhuma meta pra {ano} ainda. Escolhe uma ideia abaixo ou cria a sua — as de treino, cardio, estudo, peso e
          investimento se atualizam sozinhas.
        </div>
      )}

      {form ? (
        <div className="ma-form">
          <div className="ma-rotulo">NOVA META DE {ano}</div>
          <div className="ma-emojis">
            {EMOJIS.map((e) => (
              <button key={e} className={form.emoji === e ? "on" : ""} onClick={() => setForm({ ...form, emoji: e })}>
                {e}
              </button>
            ))}
          </div>
          <input
            placeholder="Nome da meta (ex: Ler 12 livros)"
            value={form.titulo}
            onChange={(e) => setForm({ ...form, titulo: e.target.value })}
          />
          <select
            value={form.tipo}
            onChange={(e) => {
              const tp = TIPOS_ANO[e.target.value];
              setForm({ ...form, tipo: e.target.value, unidade: tp.unidade, emoji: tp.emoji });
            }}
          >
            {Object.entries(TIPOS_ANO).map(([id, t]) => (
              <option key={id} value={id}>
                {t.emoji} {t.nome}
              </option>
            ))}
          </select>
          {form.tipo !== "ano:check" && (
            <div className="ma-linha">
              <input
                type="number"
                inputMode="decimal"
                placeholder={form.tipo === "ano:peso" ? "Peso alvo (kg)" : "Meta (ex: 12)"}
                value={form.alvo}
                onChange={(e) => setForm({ ...form, alvo: e.target.value })}
              />
              {TIPOS_ANO[form.tipo].auto ? (
                <span className="ma-un">{TIPOS_ANO[form.tipo].unidade}</span>
              ) : (
                <input
                  placeholder="unidade (livros…)"
                  value={form.unidade}
                  onChange={(e) => setForm({ ...form, unidade: e.target.value })}
                />
              )}
            </div>
          )}
          {form.tipo === "ano:peso" && (
            <input
              type="number"
              inputMode="decimal"
              placeholder={`Peso de partida (vazio = último registrado${auto["ano:peso"] ? `: ${auto["ano:peso"]} kg` : ""})`}
              value={form.inicial}
              onChange={(e) => setForm({ ...form, inicial: e.target.value })}
            />
          )}
          {TIPOS_ANO[form.tipo].auto && (
            <div className="ma-nota">
              {form.tipo === "ano:treinos" && "Conta sozinho cada treino que você finalizar no app."}
              {form.tipo === "ano:cardio" && "Soma o tempo dos cardios registrados (inclui o Round Timer)."}
              {form.tipo === "ano:estudo" && "Soma as sessões do Foco."}
              {form.tipo === "ano:invest" && `Soma os investimentos lançados em Finanças em ${ano}.`}
              {form.tipo === "ano:peso" && "Usa o último peso que você registrar."}
            </div>
          )}
          <div className="ma-botoes">
            <button className="sec" onClick={() => setForm(null)}>
              Cancelar
            </button>
            <button className="pri" onClick={salvar} disabled={salvando}>
              {salvando ? "Salvando…" : "Criar meta"}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="ma-ideias">
            {MODELOS.filter(
              (md) =>
                !metas.some(
                  (m) =>
                    m.titulo.endsWith(md.titulo) ||
                    (m.tipo === md.tipo && TIPOS_ANO[md.tipo].auto),
                ),
            ).map(
              (md) => (
                <button key={md.titulo} onClick={() => abrirForm(md)}>
                  {md.emoji || TIPOS_ANO[md.tipo].emoji} {md.titulo}
                </button>
              ),
            )}
          </div>
          <button className="ma-nova" onClick={() => abrirForm(null)}>
            + Nova meta de {ano}
          </button>
        </>
      )}
    </div>
  );
}
