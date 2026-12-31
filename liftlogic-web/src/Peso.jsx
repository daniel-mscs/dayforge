import React, { useState, useEffect, useCallback } from "react";
import { supabase } from "./lib/supabase";
import { salvou } from "./lib/salvou";
import Medidas from "./Medidas";
import { useTravado } from "./lib/useTravado";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { ganharXP } from "./lib/rpg";
import { toast } from "./lib/toast";
import { askConfirm } from "./lib/confirm";
import {
  Scale,
  Ruler,
  Dna,
  Target,
  CalendarDays,
  Lightbulb,
} from "lucide-react";
import { SkeletonPeso } from "./lib/skeleton";

function formatarData(date) {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().split("T")[0];
}

function calcularIMC(peso, alturaCm) {
  if (!peso || !alturaCm) return null;
  const h = alturaCm / 100;
  return (peso / (h * h)).toFixed(1);
}

function classificarIMC(imc) {
  if (imc < 18.5) return { label: "Abaixo do peso", color: "#85B7EB" };
  if (imc < 25) return { label: "Normal", color: "#10b981" };
  if (imc < 30) return { label: "Sobrepeso", color: "#fbbf24" };
  if (imc < 35) return { label: "Obesidade I", color: "#f97316" };
  return { label: "Obesidade II+", color: "#ef4444" };
}

function imcBarPct(imc) {
  const min = 15,
    max = 40;
  return Math.min(100, Math.max(0, ((imc - min) / (max - min)) * 100));
}

export default function Peso({ user, onAjuda }) {
  const [registros, setRegistros] = useState([]);
  const [perfil, setPerfil] = useState(null);
  const [pesoInput, setPesoInput] = useState("");
  const [metaInput, setMetaInput] = useState("");
  const [meta, setMeta] = useState(null);
  const [editandoMeta, setEditandoMeta] = useState(false);
  const [periodoGrafico, setPeriodoGrafico] = useState(14);
  const [carregando, setCarregando] = useState(true);
  const [subAba, setSubAba] = useState("peso");
  const [medidas, setMedidas] = useState([]);
  const [mostrarTooltip, setMostrarTooltip] = useState(false);

  const hoje = formatarData(new Date());

  const buscarTudo = useCallback(async () => {
    setCarregando(true);
    const [{ data: regs }, { data: perfilData }, { data: medidasData }] =
      await Promise.all([
        supabase
          .from("peso_registro")
          .select("*")
          .eq("user_id", user.id)
          .order("data", { ascending: false })
          .limit(30),
        supabase.from("perfil").select("*").eq("user_id", user.id).single(),
        supabase
          .from("medidas_registro")
          .select("*")
          .eq("user_id", user.id)
          .order("data", { ascending: false })
          .limit(20),
      ]);
    setMedidas(medidasData || []);
    setRegistros(regs || []);
    if (perfilData) {
      setPerfil(perfilData);
      setMeta(perfilData.meta_peso || null);
    }
    setCarregando(false);
  }, [user.id]);

  useEffect(() => {
    buscarTudo();
  }, [buscarTudo]);

  const [registrarPeso] = useTravado(async () => {
    const val = parseFloat(pesoInput);
    if (!val || val < 30 || val > 300) {
      toast("Digite um peso válido!", "warning");
      return;
    }
    const existing = registros.find((r) => r.data === hoje);
    if (existing) {
      if (!(await askConfirm("Já existe um registro hoje. Substituir?")))
        return;
      const { error } = await supabase
        .from("peso_registro")
        .update({ peso: val })
        .eq("id", existing.id);
      if (error) {
        toast("Erro: " + error.message, "error");
        return;
      }
      setRegistros((prev) =>
        prev.map((r) => (r.id === existing.id ? { ...r, peso: val } : r)),
      );
    } else {
      const { data, error } = await supabase
        .from("peso_registro")
        .insert([{ user_id: user.id, data: hoje, peso: val }])
        .select();
      if (error) {
        toast("Erro: " + error.message, "error");
        return;
      }
      setRegistros((prev) => [data[0], ...prev]);
    }
    if (!(await salvou(supabase
      .from("perfil")
      .upsert({ user_id: user.id, peso: val }, { onConflict: "user_id" })))) return;
    setPerfil((prev) => ({ ...prev, peso: val }));
    setPesoInput("");
    await ganharXP(user.id, "peso_registrado");
  });

  const deletarRegistro = async (id) => {
    if (!(await salvou(supabase.from("peso_registro").delete().eq("id", id)))) return;
    setRegistros((prev) => prev.filter((r) => r.id !== id));
  };

  const [salvarMeta] = useTravado(async () => {
    const val = parseFloat(metaInput);
    if (!val || val < 30) {
      toast("Meta inválida!", "warning");
      return;
    }
    if (!(await salvou(supabase
      .from("perfil")
      .upsert({ user_id: user.id, meta_peso: val }, { onConflict: "user_id" })))) return;
    setMeta(val);
    setMetaInput("");
    setEditandoMeta(false);
  });

  const mediaSemana = () => {
    const ultimos7 = registros.filter(
      (r) => (new Date(hoje) - new Date(r.data)) / 86400000 <= 6,
    );
    if (ultimos7.length === 0) return null;
    return (
      ultimos7.reduce((s, r) => s + Number(r.peso), 0) / ultimos7.length
    ).toFixed(1);
  };

  const dadosGrafico = [...registros]
    .reverse()
    .slice(-periodoGrafico)
    .map((r) => ({
      data: new Date(r.data + "T00:00:00").toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
      }),
      peso: Number(r.peso),
    }));

  const tendencia = (() => {
    if (dadosGrafico.length < 3) return [];
    const n = dadosGrafico.length;
    const sumX = dadosGrafico.reduce((s, _, i) => s + i, 0);
    const sumY = dadosGrafico.reduce((s, d) => s + d.peso, 0);
    const sumXY = dadosGrafico.reduce((s, d, i) => s + i * d.peso, 0);
    const sumX2 = dadosGrafico.reduce((s, _, i) => s + i * i, 0);
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    return dadosGrafico.map((d, i) => ({
      ...d,
      tend: parseFloat((slope * i + intercept).toFixed(1)),
    }));
  })();

  const ultimo = registros[0] || null;
  const penultimo = registros[1] || null;
  const imc =
    ultimo && perfil?.altura
      ? calcularIMC(Number(ultimo.peso), Number(perfil.altura))
      : null;
  const imcCls = imc ? classificarIMC(Number(imc)) : null;
  const media = mediaSemana();
  const diff =
    ultimo && penultimo
      ? (Number(ultimo.peso) - Number(penultimo.peso)).toFixed(1)
      : null;
  const diffMeta =
    ultimo && meta ? (Number(ultimo.peso) - meta).toFixed(1) : null;
  const pesoIdeal = perfil?.altura
    ? (() => {
        const h = perfil.altura / 100;
        return { min: (22 * h * h).toFixed(1), max: (24 * h * h).toFixed(1) };
      })()
    : null;

  if (carregando)
    return (
      <div className="peso-section">
        <SkeletonPeso />
      </div>
    );

  return (
    <div className="peso-section">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <h2
          className="title-divisao"
          style={{
            margin: 0,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <Scale
            size={20}
            color="#818cf8"
            style={{ filter: "drop-shadow(0 0 6px rgba(129,140,248,0.5))" }}
          />
          Controle de Peso
        </h2>
        <div style={{ position: "relative" }}>
          <button
            className="ajuda-shortcut-btn"
            onClick={() => setMostrarTooltip((v) => !v)}
          >
            ?
          </button>
          {mostrarTooltip && (
            <div
              onClick={() => setMostrarTooltip(false)}
              style={{ position: "fixed", inset: 0, zIndex: 998 }}
            />
          )}
          {mostrarTooltip && (
            <div
              style={{
                position: "absolute",
                right: 0,
                top: 36,
                zIndex: 999,
                background: "#1e293b",
                border: "1px solid #334155",
                borderRadius: 14,
                padding: "16px 18px",
                width: 280,
                boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
                textAlign: "left",
              }}
            >
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 800,
                  color: "#f8fafc",
                  marginBottom: 10,
                }}
              >
                ⚖️ Como usar
              </div>
              {[
                {
                  icon: "🌅",
                  text: "Pese-se sempre em jejum logo ao acordar, após urinar, com roupa leve ou sem roupa.",
                },
                {
                  icon: "📊",
                  text: "A média dos 7 dias é o que importa — oscilações diárias são normais (retenção hídrica, resíduo gástrico).",
                },
                {
                  icon: "🎯",
                  text: "Defina uma meta de peso para ver a previsão de quando vai atingi-la baseada na sua tendência atual.",
                },
                {
                  icon: "📏",
                  text: "Na aba Medidas você registra bíceps, cintura, quadril e mais — porque a balança não conta tudo.",
                },
                {
                  icon: "🧬",
                  text: "O IMC e a composição corporal estimada são calculados automaticamente com base no seu peso e altura do perfil.",
                },
              ].map((item, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    gap: 10,
                    marginBottom: 8,
                    alignItems: "flex-start",
                  }}
                >
                  <span style={{ fontSize: 14, flexShrink: 0 }}>
                    {item.icon}
                  </span>
                  <span
                    style={{ fontSize: 12, color: "#94a3b8", lineHeight: 1.5 }}
                  >
                    {item.text}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sub-nav */}
      <div
        style={{
          display: "flex",
          gap: 6,
          background: "#151a24",
          padding: 5,
          borderRadius: 12,
          marginBottom: 16,
        }}
      >
        {[
          { id: "peso", icon: Scale, label: "Peso", cor: "#818cf8" },
          { id: "medidas", icon: Ruler, label: "Medidas", cor: "#14b8a6" },
        ].map((a) => (
          <button
            key={a.id}
            onClick={() => setSubAba(a.id)}
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              background: subAba === a.id ? a.cor : "transparent",
              border: "none",
              borderRadius: 8,
              color: subAba === a.id ? "#fff" : a.cor,
              fontSize: 12,
              fontWeight: 600,
              padding: "8px 2px",
              cursor: "pointer",
            }}
          >
            <a.icon size={14} />
            {a.label}
          </button>
        ))}
      </div>

      {subAba === "medidas" && (
        <Medidas user={user} perfil={perfil} medidas={medidas} setMedidas={setMedidas} hoje={hoje} />
      )}

      {subAba === "peso" && (
        <>
          <div className="peso-cards-grid">
            <div className="peso-stat-card">
              <div className="peso-stat-label">PESO ATUAL</div>
              <div className="peso-stat-val">
                {ultimo ? `${Number(ultimo.peso).toFixed(1)} kg` : "—"}
              </div>
              {diff !== null && (
                <div
                  className="peso-stat-sub"
                  style={{
                    color:
                      Number(diff) < 0
                        ? "#10b981"
                        : Number(diff) > 0
                          ? "#ef4444"
                          : "#64748b",
                  }}
                >
                  {Number(diff) > 0 ? "▲" : Number(diff) < 0 ? "▼" : "="}{" "}
                  {Math.abs(diff)} kg
                </div>
              )}
            </div>
            <div className="peso-stat-card">
              <div className="peso-stat-label">IMC</div>
              <div className="peso-stat-val" style={{ color: imcCls?.color }}>
                {imc || "—"}
              </div>
              <div className="peso-stat-sub">
                {imcCls?.label ||
                  (perfil?.altura ? "Registre um peso" : "Configure altura")}
              </div>
            </div>
            <div className="peso-stat-card">
              <div className="peso-stat-label">MÉDIA 7 DIAS</div>
              <div className="peso-stat-val">{media ? `${media} kg` : "—"}</div>
              <div className="peso-stat-sub">
                {
                  registros.filter(
                    (r) => (new Date(hoje) - new Date(r.data)) / 86400000 <= 6,
                  ).length
                }{" "}
                registros
              </div>
            </div>
            <div className="peso-stat-card">
              <div className="peso-stat-label">PESO IDEAL</div>
              <div className="peso-stat-val" style={{ fontSize: "1rem" }}>
                {pesoIdeal ? `${pesoIdeal.min}–${pesoIdeal.max}` : "—"}
              </div>
              <div className="peso-stat-sub">IMC 22–24</div>
            </div>
          </div>

          {dadosGrafico.length >= 2 && (
            <div className="peso-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 12,
                }}
              >
                <div className="peso-card-title" style={{ margin: 0 }}>
                  EVOLUÇÃO DO PESO
                </div>
                <div style={{ display: "flex", gap: 4 }}>
                  {[7, 14, 30, 90].map((d) => (
                    <button
                      key={d}
                      onClick={() => setPeriodoGrafico(d)}
                      style={{
                        background:
                          periodoGrafico === d ? "#6366f1" : "#1f2533",
                        border: "1px solid #ffffff0d",
                        borderRadius: 6,
                        color: periodoGrafico === d ? "#fff" : "#64748b",
                        fontSize: 10,
                        fontWeight: 700,
                        padding: "3px 8px",
                        cursor: "pointer",
                      }}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={tendencia.length ? tendencia : dadosGrafico}>
                  <defs>
                    <linearGradient id="pesoGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" />
                  <XAxis
                    dataKey="data"
                    tick={{ fill: "#64748b", fontSize: 10 }}
                  />
                  <YAxis
                    tick={{ fill: "#64748b", fontSize: 10 }}
                    domain={["auto", "auto"]}
                    tickFormatter={(v) => `${v}kg`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#151a24",
                      border: "1px solid #ffffff0d",
                      borderRadius: 8,
                      color: "#f8fafc",
                    }}
                    formatter={(v) => [`${v} kg`]}
                  />
                  <Line
                    type="monotone"
                    dataKey="peso"
                    stroke="#6366f1"
                    strokeWidth={2}
                    dot={{ fill: "#6366f1", r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                  {tendencia.length >= 2 && (
                    <Line
                      type="monotone"
                      dataKey="tend"
                      stroke="#f59e0b"
                      strokeWidth={1}
                      strokeDasharray="4 4"
                      dot={false}
                      name="Tendência"
                    />
                  )}
                  {meta && (
                    <Line
                      type="monotone"
                      dataKey={() => meta}
                      stroke="#10b98166"
                      strokeWidth={1}
                      strokeDasharray="4 4"
                      dot={false}
                      name="Meta"
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
              <div
                style={{ display: "flex", gap: 14, marginTop: 6, fontSize: 11 }}
              >
                <span style={{ color: "#6366f1" }}>— Peso</span>
                <span style={{ color: "#f59e0b" }}>- - Tendência</span>
                {meta && (
                  <span style={{ color: "#10b981" }}>- - Meta: {meta} kg</span>
                )}
              </div>
            </div>
          )}

          {imc && (
            <div className="peso-card">
              <div className="peso-card-title">FAIXA DE IMC</div>
              <div className="peso-imc-track">
                <div style={{ width: "13%", background: "#85B7EB" }} />
                <div style={{ width: "22%", background: "#10b981" }} />
                <div style={{ width: "20%", background: "#fbbf24" }} />
                <div style={{ width: "20%", background: "#f97316" }} />
                <div style={{ width: "25%", background: "#ef4444" }} />
              </div>
              <div className="peso-imc-marker-wrap">
                <div
                  className="peso-imc-marker"
                  style={{ left: `${imcBarPct(Number(imc))}%` }}
                >
                  ▲ {imc}
                </div>
              </div>
              <div className="peso-imc-labels">
                <span>Abaixo</span>
                <span>Normal</span>
                <span>Sobre</span>
                <span>Ob.I</span>
                <span>Ob.II+</span>
              </div>
            </div>
          )}

          {imc &&
            perfil?.sexo &&
            (() => {
              const imcN = Number(imc);
              const sexo = perfil.sexo;
              // Fórmula de Deurenberg: %gordura = (1.2 * IMC) + (0.23 * idade) - (10.8 * sexo) - 5.4
              // sexo: 1=masculino, 0=feminino
              const idadeN = Number(perfil.idade) || 25;
              const s = sexo === "M" ? 1 : 0;
              const pctGordura = Math.max(
                0,
                1.2 * imcN + 0.23 * idadeN - 10.8 * s - 5.4,
              ).toFixed(1);
              const pesoN = Number(ultimo?.peso);
              const massaGorda = ((pctGordura / 100) * pesoN).toFixed(1);
              const massaMagra = (pesoN - massaGorda).toFixed(1);
              const classGordura =
                sexo === "M"
                  ? pctGordura < 6
                    ? { label: "Atleta", cor: "#3b82f6" }
                    : pctGordura < 14
                      ? { label: "Fitness", cor: "#10b981" }
                      : pctGordura < 18
                        ? { label: "Aceitável", cor: "#f59e0b" }
                        : pctGordura < 25
                          ? { label: "Sobrepeso", cor: "#f97316" }
                          : { label: "Obesidade", cor: "#ef4444" }
                  : pctGordura < 14
                    ? { label: "Atleta", cor: "#3b82f6" }
                    : pctGordura < 21
                      ? { label: "Fitness", cor: "#10b981" }
                      : pctGordura < 25
                        ? { label: "Aceitável", cor: "#f59e0b" }
                        : pctGordura < 32
                          ? { label: "Sobrepeso", cor: "#f97316" }
                          : { label: "Obesidade", cor: "#ef4444" };

              return (
                <div className="peso-card">
                  <div
                    className="peso-card-title"
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <Dna size={13} />
                    COMPOSIÇÃO CORPORAL ESTIMADA
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr 1fr",
                      gap: 10,
                      marginBottom: 12,
                    }}
                  >
                    <div
                      style={{
                        background: "#1f2533",
                        borderRadius: 10,
                        padding: "10px 12px",
                        textAlign: "center",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 10,
                          color: "#64748b",
                          fontWeight: 700,
                        }}
                      >
                        % GORDURA
                      </div>
                      <div
                        style={{
                          fontSize: 20,
                          fontWeight: 800,
                          color: classGordura.cor,
                          marginTop: 4,
                        }}
                      >
                        {pctGordura}%
                      </div>
                      <div
                        style={{
                          fontSize: 10,
                          color: classGordura.cor,
                          marginTop: 2,
                        }}
                      >
                        {classGordura.label}
                      </div>
                    </div>
                    <div
                      style={{
                        background: "#1f2533",
                        borderRadius: 10,
                        padding: "10px 12px",
                        textAlign: "center",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 10,
                          color: "#64748b",
                          fontWeight: 700,
                        }}
                      >
                        M. GORDA
                      </div>
                      <div
                        style={{
                          fontSize: 20,
                          fontWeight: 800,
                          color: "#f8fafc",
                          marginTop: 4,
                        }}
                      >
                        {massaGorda}
                      </div>
                      <div
                        style={{ fontSize: 10, color: "#475569", marginTop: 2 }}
                      >
                        kg
                      </div>
                    </div>
                    <div
                      style={{
                        background: "#1f2533",
                        borderRadius: 10,
                        padding: "10px 12px",
                        textAlign: "center",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 10,
                          color: "#64748b",
                          fontWeight: 700,
                        }}
                      >
                        M. MAGRA
                      </div>
                      <div
                        style={{
                          fontSize: 20,
                          fontWeight: 800,
                          color: "#10b981",
                          marginTop: 4,
                        }}
                      >
                        {massaMagra}
                      </div>
                      <div
                        style={{ fontSize: 10, color: "#475569", marginTop: 2 }}
                      >
                        kg
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      height: 8,
                      background: "#ffffff0d",
                      borderRadius: 99,
                      overflow: "hidden",
                      marginBottom: 6,
                    }}
                  >
                    <div
                      style={{
                        height: 8,
                        width: `${Math.min(100, pctGordura)}%`,
                        background: classGordura.cor,
                        borderRadius: 99,
                      }}
                    />
                  </div>
                  <p
                    style={{
                      fontSize: 11,
                      color: "#475569",
                      lineHeight: 1.5,
                      display: "flex",
                      gap: 5,
                    }}
                  >
                    <Lightbulb
                      size={12}
                      color="#f59e0b"
                      style={{ flexShrink: 0, marginTop: 1 }}
                    />
                    Estimativa pela fórmula de Deurenberg (IMC + idade + sexo).
                    Para maior precisão use bioimpedância ou DEXA.
                  </p>
                </div>
              );
            })()}

          <div className="peso-card">
            <div className="peso-card-title-row">
              <div className="peso-card-title" style={{ margin: 0 }}>
                META DE PESO
              </div>
              {meta && !editandoMeta && (
                <button
                  className="peso-btn-alterar"
                  onClick={() => setEditandoMeta(true)}
                >
                  Alterar
                </button>
              )}
            </div>
            {meta && !editandoMeta ? (
              <div className="peso-meta-display">
                <div
                  className="peso-meta-val"
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <Target size={15} color="#10b981" />
                  {meta} kg
                </div>
                {diffMeta !== null &&
                  (Number(diffMeta) <= 0 ? (
                    <span className="peso-meta-badge done">
                      ✅ Meta atingida!
                    </span>
                  ) : (
                    <span className="peso-meta-badge">
                      Faltam {diffMeta} kg
                    </span>
                  ))}
              </div>
            ) : (
              <div
                className="peso-input-row"
                style={{ marginTop: meta ? 12 : 0 }}
              >
                <input
                  type="number"
                  placeholder={meta ? `Meta atual: ${meta} kg` : "Ex: 75.0"}
                  step="0.1"
                  min="30"
                  max="300"
                  value={metaInput}
                  onChange={(e) => setMetaInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") salvarMeta();
                  }}
                  autoFocus={editandoMeta}
                />
                <span className="peso-unit">kg</span>
                <button className="peso-btn-add" onClick={salvarMeta}>
                  Salvar
                </button>
                {editandoMeta && (
                  <button
                    className="peso-btn-cancelar"
                    onClick={() => {
                      setEditandoMeta(false);
                      setMetaInput("");
                    }}
                  >
                    ✕
                  </button>
                )}
              </div>
            )}
          </div>

          {meta &&
            tendencia.length >= 3 &&
            (() => {
              const n = dadosGrafico.length;
              const sumX = dadosGrafico.reduce((s, _, i) => s + i, 0);
              const sumY = dadosGrafico.reduce((s, d) => s + d.peso, 0);
              const sumXY = dadosGrafico.reduce((s, d, i) => s + i * d.peso, 0);
              const sumX2 = dadosGrafico.reduce((s, _, i) => s + i * i, 0);
              const slope =
                (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
              if (Math.abs(slope) < 0.001) return null;
              const pesoAtual = dadosGrafico[dadosGrafico.length - 1].peso;
              const diasRestantes = Math.round((meta - pesoAtual) / slope);
              const sentidoCerto =
                (slope < 0 && meta < pesoAtual) ||
                (slope > 0 && meta > pesoAtual);
              if (Math.abs(slope) < 0.001) return null;
              const muitoDevagar =
                sentidoCerto && Math.abs(diasRestantes) > 365;
              const dataEst = new Date();
              dataEst.setDate(dataEst.getDate() + Math.abs(diasRestantes));
              const cor = sentidoCerto ? "#10b981" : "#ef4444";
              return (
                <div className="peso-card">
                  <div
                    className="peso-card-title"
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <CalendarDays size={13} />
                    PREVISÃO DE META
                  </div>
                  {!sentidoCerto ? (
                    <div
                      style={{
                        background: "#ef444415",
                        border: "1px solid #ef444433",
                        borderRadius: 10,
                        padding: 12,
                        marginTop: 4,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 13,
                          color: "#ef4444",
                          fontWeight: 700,
                          marginBottom: 4,
                        }}
                      >
                        ⚠️ Tendência contrária à meta
                      </div>
                      <div style={{ fontSize: 12, color: "#94a3b8" }}>
                        Você está {slope > 0 ? "ganhando" : "perdendo"}{" "}
                        {Math.abs(slope).toFixed(2)} kg/dia, mas sua meta é{" "}
                        {meta < pesoAtual ? "emagrecer" : "ganhar peso"}.
                        Mantenha a consistência para reverter a tendência.
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                        marginTop: 4,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <span style={{ fontSize: 13, color: "#94a3b8" }}>
                          Tendência atual
                        </span>
                        <span
                          style={{ fontSize: 13, fontWeight: 700, color: cor }}
                        >
                          {slope > 0 ? "+" : ""}
                          {slope.toFixed(2)} kg/dia
                        </span>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <span style={{ fontSize: 13, color: "#94a3b8" }}>
                          Dias restantes
                        </span>
                        <span
                          style={{
                            fontSize: 13,
                            fontWeight: 700,
                            color: muitoDevagar ? "#f59e0b" : "#f8fafc",
                          }}
                        >
                          {muitoDevagar
                            ? "+1 ano"
                            : `${Math.abs(diasRestantes)} dias`}
                        </span>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <span style={{ fontSize: 13, color: "#94a3b8" }}>
                          Data estimada
                        </span>
                        <span
                          style={{ fontSize: 13, fontWeight: 700, color: cor }}
                        >
                          {dataEst.toLocaleDateString("pt-BR", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                          })}
                        </span>
                      </div>
                    </div>
                  )}
                  <p
                    style={{
                      fontSize: 11,
                      color: "#475569",
                      marginTop: 8,
                      lineHeight: 1.5,
                      display: "flex",
                      gap: 5,
                    }}
                  >
                    <Lightbulb
                      size={12}
                      color="#f59e0b"
                      style={{ flexShrink: 0, marginTop: 1 }}
                    />
                    Baseado na tendência dos últimos {periodoGrafico} dias. Pode
                    variar conforme sua consistência.
                  </p>
                </div>
              );
            })()}

          <div className="peso-card">
            <div className="peso-card-title">REGISTRAR HOJE</div>
            <div className="peso-input-row">
              <input
                type="number"
                placeholder="Ex: 80.5"
                step="0.1"
                min="30"
                max="300"
                value={pesoInput}
                onChange={(e) => setPesoInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") registrarPeso();
                }}
              />
              <span className="peso-unit">kg</span>
              <button className="peso-btn-add" onClick={registrarPeso}>
                + Registrar
              </button>
            </div>
            <p
              style={{
                fontSize: 12,
                color: "#64748b",
                marginTop: 8,
                display: "flex",
                gap: 5,
              }}
            >
              <Lightbulb
                size={13}
                color="#f59e0b"
                style={{ flexShrink: 0, marginTop: 1 }}
              />
              Pese-se sempre em jejum logo ao acordar para resultados
              consistentes.
            </p>
          </div>

          {media && (
            <div className="peso-card">
              <div className="peso-card-title">MÉDIA SEMANAL</div>
              <div className="peso-media-val">
                {media} <span>kg</span>
              </div>
              <p
                style={{
                  fontSize: 12,
                  color: "#64748b",
                  marginTop: 8,
                  lineHeight: 1.6,
                }}
              >
                A média dos últimos 7 dias elimina oscilações de retenção
                hídrica e resíduo gástrico. Use ela para saber se realmente
                emagreceu ou engordou na semana.
              </p>
            </div>
          )}

          <div className="peso-card">
            <div className="peso-card-title">HISTÓRICO</div>
            {registros.length === 0 ? (
              <div style={{ textAlign: "center", padding: "20px 0" }}>
                <div style={{ marginBottom: 8 }}>
                  <Scale size={36} color="#334155" />
                </div>
                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 600,
                    color: "#f8fafc",
                    marginBottom: 4,
                  }}
                >
                  Nenhum peso registrado
                </div>
                <div style={{ fontSize: 12, color: "#475569" }}>
                  Registre seu peso diariamente para acompanhar sua evolução.
                </div>
              </div>
            ) : (
              <div className="peso-log">
                {registros.map((r, idx) => {
                  const prev = registros[idx + 1];
                  const d = prev
                    ? (Number(r.peso) - Number(prev.peso)).toFixed(1)
                    : null;
                  return (
                    <div key={r.id} className="peso-log-item">
                      <div className="peso-log-left">
                        <span className="peso-log-val">
                          {Number(r.peso).toFixed(1)} kg
                        </span>
                        <span className="peso-log-data">
                          {new Date(r.data + "T00:00:00").toLocaleDateString(
                            "pt-BR",
                          )}
                        </span>
                        {d !== null && (
                          <span
                            style={{
                              fontSize: 11,
                              color:
                                Number(d) < 0
                                  ? "#10b981"
                                  : Number(d) > 0
                                    ? "#ef4444"
                                    : "#64748b",
                            }}
                          >
                            {Number(d) > 0 ? "▲" : Number(d) < 0 ? "▼" : "="}{" "}
                            {Math.abs(d)} kg
                          </span>
                        )}
                      </div>
                      <button
                        className="agua-log-del"
                        onClick={() => deletarRegistro(r.id)}
                      >
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
