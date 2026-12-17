import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import { toast } from "./lib/toast";
import { askConfirm } from "./lib/confirm";

// Dieta programada: monta o cardápio de vários dias (semana, mês...), soma
// tudo e estima quanto peso muda só comendo aquilo, pelo metabolismo basal,
// pelo nível de atividade e pela tendência das pesagens.
// Fica salvo na tabela dieta_programada (supabase/dieta_programada.sql);
// enquanto ela não existir, fica salvo no aparelho.

const REFEICOES = [
  { id: "cafe", label: "☀️ Café da manhã" },
  { id: "lanche1", label: "🍎 Lanche da manhã" },
  { id: "almoco", label: "🍽️ Almoço" },
  { id: "cafetarde", label: "☕ Café da tarde" },
  { id: "janta", label: "🌙 Janta" },
  { id: "outro", label: "⏰ Ceia / outro" },
];

const ATIVIDADES = [
  { id: 1.2, label: "Parado", sub: "pouco ou nenhum exercício" },
  { id: 1.375, label: "Leve", sub: "1 a 3 treinos/semana" },
  { id: 1.55, label: "Moderado", sub: "3 a 5 treinos/semana" },
  { id: 1.725, label: "Intenso", sub: "6 a 7 treinos/semana" },
];

const DURACOES = [7, 14, 30];
const KCAL_POR_KG = 7700; // ~7.700 kcal de déficit ≈ 1 kg de gordura
const CHAVE_LOCAL = "df_dieta_programada";

const r1 = (n) => Math.round(n * 10) / 10;
const fmt = (n, casas = 0) =>
  Number(n || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });

function normalizar(t) {
  return String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function dataISO(d) {
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().split("T")[0];
}

function somarDias(iso, n) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return dataISO(d);
}

function idadeDoPerfil(perfil) {
  if (perfil?.data_nascimento) {
    const n = new Date(perfil.data_nascimento + "T00:00:00");
    if (!isNaN(n)) {
      const h = new Date();
      let i = h.getFullYear() - n.getFullYear();
      if (
        h.getMonth() < n.getMonth() ||
        (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())
      )
        i--;
      return i;
    }
  }
  return Number(perfil?.idade) || null;
}

// Mifflin-St Jeor: a fórmula de metabolismo basal mais usada hoje
function metabolismoBasal({ peso, altura, idade, sexo }) {
  if (!peso || !altura || !idade) return null;
  const base = 10 * peso + 6.25 * altura - 5 * idade;
  return Math.round(sexo === "F" ? base - 161 : base + 5);
}

// Tendência da balança: reta pelos pontos (kg por dia)
function tendencia(pesagens) {
  if (pesagens.length < 3) return null;
  const t0 = new Date(pesagens[0].data + "T00:00:00").getTime();
  const pts = pesagens.map((p) => ({
    x: (new Date(p.data + "T00:00:00").getTime() - t0) / 86400000,
    y: Number(p.peso),
  }));
  const dias = pts[pts.length - 1].x;
  if (dias < 6) return null;
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p.x, 0) / n;
  const my = pts.reduce((s, p) => s + p.y, 0) / n;
  const num = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
  const den = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  if (!den) return null;
  return { porDia: num / den, dias: Math.round(dias), n };
}

function totalDoDia(dia) {
  return (dia?.itens || []).reduce(
    (a, it) => ({
      kcal: a.kcal + Number(it.kcal || 0),
      prot: a.prot + Number(it.prot || 0),
      carb: a.carb + Number(it.carb || 0),
      gord: a.gord + Number(it.gord || 0),
    }),
    { kcal: 0, prot: 0, carb: 0, gord: 0 },
  );
}

function planoVazio() {
  return {
    inicio: dataISO(new Date()),
    duracao: 7,
    mesmoTodoDia: true,
    atividade: 1.375,
    dias: [{ itens: [] }],
  };
}

export default function DietaProgramada({ user, alimentos, perfil }) {
  const [plano, setPlano] = useState(null);
  const [pesagens, setPesagens] = useState([]);
  const [salvoNoBanco, setSalvoNoBanco] = useState(true);
  const [diaSel, setDiaSel] = useState(0);
  const [refeicao, setRefeicao] = useState("almoco");
  const [busca, setBusca] = useState("");
  const [alimento, setAlimento] = useState(null);
  const [gramas, setGramas] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [alterado, setAlterado] = useState(false);

  // Carrega o plano salvo e as pesagens dos últimos 45 dias
  useEffect(() => {
    let vivo = true;
    (async () => {
      const desde = somarDias(dataISO(new Date()), -45);
      const [salvo, pesos] = await Promise.all([
        supabase
          .from("dieta_programada")
          .select("plano")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("peso_registro")
          .select("data, peso")
          .eq("user_id", user.id)
          .gte("data", desde)
          .order("data", { ascending: true }),
      ]);
      if (!vivo) return;
      let p = null;
      if (salvo.error) {
        // Tabela ainda não criada: usa o que estiver no aparelho
        setSalvoNoBanco(false);
        try {
          p = JSON.parse(localStorage.getItem(CHAVE_LOCAL) || "null");
        } catch {
          p = null;
        }
      } else {
        p = salvo.data?.plano || null;
      }
      setPlano(p && Array.isArray(p.dias) ? { ...planoVazio(), ...p } : planoVazio());
      setPesagens((pesos.data || []).filter((r) => Number(r.peso) > 0));
    })();
    return () => {
      vivo = false;
    };
  }, [user.id]);

  const mudar = (f) => {
    setPlano((p) => f(p));
    setAlterado(true);
  };

  // Garante um cardápio por dia quando cada dia é diferente
  const ajustarDias = (p, duracao, mesmo) => {
    if (mesmo) return [p.dias[0] || { itens: [] }];
    return Array.from({ length: duracao }, (_, i) =>
      p.dias[i] ? p.dias[i] : { itens: [...(p.dias[0]?.itens || [])] },
    );
  };

  const sugestoes = useMemo(() => {
    if (!busca.trim() || alimento) return [];
    const q = normalizar(busca);
    return alimentos.filter((a) => normalizar(a.nome).includes(q)).slice(0, 6);
  }, [busca, alimento, alimentos]);

  if (!plano)
    return (
      <div style={{ padding: 32, textAlign: "center", color: "#64748b" }}>
        Carregando...
      </div>
    );

  const idxDia = plano.mesmoTodoDia ? 0 : Math.min(diaSel, plano.dias.length - 1);
  const diaAtual = plano.dias[idxDia] || { itens: [] };

  const adicionar = () => {
    const g = Number(String(gramas).replace(",", "."));
    if (!alimento || !(g > 0)) return;
    const f = g / 100;
    const item = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      nome: alimento.nome,
      gramas: g,
      refeicao,
      kcal: Math.round(Number(alimento.kcal || 0) * f),
      prot: r1(Number(alimento.prot || 0) * f),
      carb: r1(Number(alimento.carb || 0) * f),
      gord: r1(Number(alimento.gord || 0) * f),
    };
    mudar((p) => {
      const dias = [...p.dias];
      dias[idxDia] = { itens: [...(dias[idxDia]?.itens || []), item] };
      return { ...p, dias };
    });
    setBusca("");
    setAlimento(null);
    setGramas("");
  };

  const remover = (id) =>
    mudar((p) => {
      const dias = [...p.dias];
      dias[idxDia] = {
        itens: (dias[idxDia]?.itens || []).filter((it) => it.id !== id),
      };
      return { ...p, dias };
    });

  const copiarParaTodos = async () => {
    const ok = await askConfirm(
      "Copiar o cardápio deste dia para todos os outros dias?",
    );
    if (!ok) return;
    mudar((p) => ({
      ...p,
      dias: p.dias.map(() => ({
        itens: (p.dias[idxDia]?.itens || []).map((it) => ({ ...it })),
      })),
    }));
  };

  const salvar = async () => {
    setSalvando(true);
    localStorage.setItem(CHAVE_LOCAL, JSON.stringify(plano));
    if (salvoNoBanco) {
      const { error } = await supabase
        .from("dieta_programada")
        .upsert(
          { user_id: user.id, plano, atualizado_em: new Date().toISOString() },
          { onConflict: "user_id" },
        );
      if (error) {
        setSalvoNoBanco(false);
        toast("Salvo só neste aparelho por enquanto.", "success");
      } else toast("Dieta programada salva!", "success");
    } else {
      toast("Salvo neste aparelho.", "success");
    }
    setAlterado(false);
    setSalvando(false);
  };

  // ── Cálculos ──
  const totaisDias = Array.from({ length: plano.duracao }, (_, i) =>
    totalDoDia(plano.mesmoTodoDia ? plano.dias[0] : plano.dias[i]),
  );
  const totalPeriodo = totaisDias.reduce(
    (a, t) => ({
      kcal: a.kcal + t.kcal,
      prot: a.prot + t.prot,
      carb: a.carb + t.carb,
      gord: a.gord + t.gord,
    }),
    { kcal: 0, prot: 0, carb: 0, gord: 0 },
  );
  const mediaKcal = totalPeriodo.kcal / plano.duracao;
  const diasPreenchidos = totaisDias.filter((t) => t.kcal > 0).length;

  const ultimoPeso = pesagens.length
    ? Number(pesagens[pesagens.length - 1].peso)
    : Number(perfil?.peso) || null;
  const idade = idadeDoPerfil(perfil);
  const altura = Number(perfil?.altura) || null;
  const tmb = metabolismoBasal({
    peso: ultimoPeso,
    altura,
    idade,
    sexo: perfil?.sexo,
  });
  const gastoDia = tmb ? Math.round(tmb * plano.atividade) : null;
  const saldoPeriodo = gastoDia
    ? totaisDias.reduce((s, t) => s + (t.kcal - gastoDia), 0)
    : null;
  const variacaoKg = saldoPeriodo !== null ? saldoPeriodo / KCAL_POR_KG : null;
  const pesoFinal =
    ultimoPeso && variacaoKg !== null ? ultimoPeso + variacaoKg : null;
  const porSemana =
    variacaoKg !== null ? (variacaoKg / plano.duracao) * 7 : null;
  const tend = tendencia(pesagens);
  const tendPeriodo = tend ? tend.porDia * plano.duracao : null;
  const fimISO = somarDias(plano.inicio, plano.duracao - 1);
  const dataCurta = (iso) =>
    new Date(iso + "T00:00:00").toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
    });

  const avisos = [];
  if (tmb && mediaKcal > 0 && mediaKcal < tmb)
    avisos.push(
      `A média (${fmt(mediaKcal)} kcal) está abaixo do seu metabolismo basal (${fmt(tmb)} kcal). Dá pra perder músculo e energia; vale conversar com um nutricionista.`,
    );
  if (gastoDia && mediaKcal > 0 && gastoDia - mediaKcal > 1000)
    avisos.push(
      "Déficit acima de 1.000 kcal por dia é bem agressivo e difícil de manter.",
    );
  if (diasPreenchidos > 0 && diasPreenchidos < plano.duracao)
    avisos.push(
      `${plano.duracao - diasPreenchidos} dia(s) ainda sem cardápio entram como 0 kcal na conta.`,
    );

  const porRefeicao = REFEICOES.map((r) => ({
    ...r,
    itens: diaAtual.itens.filter((it) => it.refeicao === r.id),
  })).filter((r) => r.itens.length > 0);
  const totDia = totalDoDia(diaAtual);

  return (
    <div className="dp">
      {/* Período */}
      <div className="dp-card">
        <div className="dp-titulo">📅 Período</div>
        <div className="dp-linha">
          <label className="dp-campo">
            <span>Começa em</span>
            <input
              type="date"
              value={plano.inicio}
              onChange={(e) =>
                e.target.value && mudar((p) => ({ ...p, inicio: e.target.value }))
              }
            />
          </label>
          <div className="dp-campo">
            <span>Duração</span>
            <div className="dp-chips">
              {DURACOES.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={plano.duracao === d ? "ativo" : ""}
                  onClick={() =>
                    mudar((p) => ({
                      ...p,
                      duracao: d,
                      dias: ajustarDias(p, d, p.mesmoTodoDia),
                    }))
                  }
                >
                  {d === 30 ? "1 mês" : `${d} dias`}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="dp-sub">
          {dataCurta(plano.inicio)} até {dataCurta(fimISO)}
        </div>
        <label className="dp-toggle">
          <input
            type="checkbox"
            checked={plano.mesmoTodoDia}
            onChange={(e) => {
              const mesmo = e.target.checked;
              mudar((p) => ({
                ...p,
                mesmoTodoDia: mesmo,
                dias: ajustarDias(p, p.duracao, mesmo),
              }));
              setDiaSel(0);
            }}
          />
          Mesmo cardápio todos os dias
        </label>
      </div>

      {/* Cardápio */}
      <div className="dp-card">
        <div className="dp-titulo">
          🍽️ Cardápio {plano.mesmoTodoDia ? "do dia" : `· dia ${idxDia + 1}`}
        </div>
        {!plano.mesmoTodoDia && (
          <>
            <div className="dp-dias">
              {Array.from({ length: plano.duracao }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  className={`${i === idxDia ? "ativo" : ""} ${totaisDias[i].kcal > 0 ? "cheio" : ""}`}
                  onClick={() => setDiaSel(i)}
                >
                  <b>{i + 1}</b>
                  <small>{dataCurta(somarDias(plano.inicio, i))}</small>
                </button>
              ))}
            </div>
            <button type="button" className="dp-link" onClick={copiarParaTodos}>
              Copiar este dia para todos
            </button>
          </>
        )}

        <div className="dp-add">
          <div className="dp-busca">
            <input
              type="text"
              placeholder="Buscar alimento (ex: arroz)"
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                setAlimento(null);
              }}
            />
            {sugestoes.length > 0 && (
              <div className="dp-sugestoes">
                {sugestoes.map((a) => (
                  <button
                    key={(a.custom ? "c" : "b") + a.id + a.nome}
                    type="button"
                    onClick={() => {
                      setAlimento(a);
                      setBusca(a.nome);
                    }}
                  >
                    <span>{a.nome}</span>
                    <small>{Math.round(a.kcal)} kcal/100g</small>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="dp-linha">
            <input
              type="text"
              inputMode="decimal"
              placeholder="Gramas"
              value={gramas}
              onChange={(e) => setGramas(e.target.value.replace(/[^\d.,]/g, ""))}
              className="dp-gramas"
            />
            <select value={refeicao} onChange={(e) => setRefeicao(e.target.value)}>
              {REFEICOES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="dp-btn"
            disabled={!alimento || !(Number(String(gramas).replace(",", ".")) > 0)}
            onClick={adicionar}
          >
            + Adicionar
          </button>
        </div>

        {porRefeicao.length === 0 ? (
          <div className="dp-vazio">Nenhum alimento neste dia ainda.</div>
        ) : (
          porRefeicao.map((r) => (
            <div key={r.id} className="dp-refeicao">
              <div className="dp-refeicao-nome">{r.label}</div>
              {r.itens.map((it) => (
                <div key={it.id} className="dp-item">
                  <div>
                    <div className="dp-item-nome">
                      {it.nome} <small>{fmt(it.gramas)} g</small>
                    </div>
                    <div className="dp-item-macros">
                      {it.kcal} kcal · P {it.prot}g · C {it.carb}g · G {it.gord}g
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remover ${it.nome}`}
                    onClick={() => remover(it.id)}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          ))
        )}
        <div className="dp-total-dia">
          <b>{fmt(totDia.kcal)} kcal</b> no dia · P {fmt(totDia.prot)}g · C{" "}
          {fmt(totDia.carb)}g · G {fmt(totDia.gord)}g
        </div>
      </div>

      {/* Totais */}
      <div className="dp-card">
        <div className="dp-titulo">🧮 No período ({plano.duracao} dias)</div>
        <div className="dp-grade">
          <div>
            <small>Total</small>
            <b>{fmt(totalPeriodo.kcal)}</b>
            <span>kcal</span>
          </div>
          <div>
            <small>Média/dia</small>
            <b>{fmt(mediaKcal)}</b>
            <span>kcal</span>
          </div>
          <div>
            <small>Proteína/dia</small>
            <b>{fmt(totalPeriodo.prot / plano.duracao)}</b>
            <span>
              g
              {ultimoPeso
                ? ` · ${fmt(totalPeriodo.prot / plano.duracao / ultimoPeso, 1)} g/kg`
                : ""}
            </span>
          </div>
          <div>
            <small>Carbo / Gordura</small>
            <b>
              {fmt(totalPeriodo.carb / plano.duracao)}/
              {fmt(totalPeriodo.gord / plano.duracao)}
            </b>
            <span>g por dia</span>
          </div>
        </div>
      </div>

      {/* Projeção */}
      <div className="dp-card dp-projecao">
        <div className="dp-titulo">⚖️ Projeção de peso</div>
        <div className="dp-sub" style={{ marginBottom: 8 }}>
          Quanto você se mexe no dia a dia (fora a dieta):
        </div>
        <div className="dp-atividades">
          {ATIVIDADES.map((a) => (
            <button
              key={a.id}
              type="button"
              className={plano.atividade === a.id ? "ativo" : ""}
              onClick={() => mudar((p) => ({ ...p, atividade: a.id }))}
            >
              <b>{a.label}</b>
              <small>{a.sub}</small>
            </button>
          ))}
        </div>

        {!tmb ? (
          <div className="dp-aviso">
            Complete peso, altura, data de nascimento e sexo no Perfil pra
            calcular o metabolismo.
          </div>
        ) : (
          <>
            <div className="dp-metab">
              <div>
                <small>Metabolismo basal</small>
                <b>{fmt(tmb)} kcal</b>
              </div>
              <div>
                <small>Gasto estimado/dia</small>
                <b>{fmt(gastoDia)} kcal</b>
              </div>
              <div>
                <small>Saldo médio/dia</small>
                <b className={mediaKcal - gastoDia < 0 ? "verde" : "vermelho"}>
                  {mediaKcal - gastoDia > 0 ? "+" : ""}
                  {fmt(mediaKcal - gastoDia)} kcal
                </b>
              </div>
            </div>
            {diasPreenchidos === 0 ? (
              <div className="dp-vazio">
                Monte o cardápio acima pra ver a projeção.
              </div>
            ) : (
              <div className="dp-resultado">
                <div className="dp-resultado-num">
                  {variacaoKg <= 0 ? "−" : "+"}
                  {fmt(Math.abs(variacaoKg), 1)} kg
                </div>
                <div className="dp-resultado-txt">
                  {variacaoKg <= 0 ? "de perda" : "de ganho"} estimada em{" "}
                  {plano.duracao} dias ({fmt(Math.abs(porSemana), 2)} kg por
                  semana)
                  {pesoFinal && (
                    <>
                      <br />
                      de <b>{fmt(ultimoPeso, 1)} kg</b> para{" "}
                      <b>{fmt(pesoFinal, 1)} kg</b> em {dataCurta(fimISO)}
                    </>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {tend && (
          <div className="dp-balanca">
            <b>📉 Na balança:</b> nas suas últimas {tend.n} pesagens (
            {tend.dias} dias) você vem{" "}
            {tend.porDia <= 0 ? "perdendo" : "ganhando"}{" "}
            <b>{fmt(Math.abs(tend.porDia * 7), 2)} kg/semana</b>. Nesse ritmo,
            seriam {fmt(Math.abs(tendPeriodo), 1)} kg no período.
          </div>
        )}
        {!tend && (
          <div className="dp-sub" style={{ marginTop: 10 }}>
            Com pelo menos 3 pesagens em uma semana, aparece aqui a sua
            tendência real da balança pra comparar.
          </div>
        )}

        {avisos.map((a) => (
          <div key={a} className="dp-aviso">
            {a}
          </div>
        ))}
        <div className="dp-nota">
          Estimativa: ~7.700 kcal de déficit ≈ 1 kg. Água, sal e intestino mexem
          na balança dia a dia, então compare pela tendência.
        </div>
      </div>

      <button
        type="button"
        className="dp-btn dp-salvar"
        disabled={salvando || !alterado}
        onClick={salvar}
      >
        {salvando ? "Salvando..." : alterado ? "💾 Salvar dieta programada" : "✓ Salvo"}
      </button>
    </div>
  );
}
