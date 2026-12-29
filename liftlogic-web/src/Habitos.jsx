import React, { useState, useEffect, useCallback } from "react";
import { toast } from "./lib/toast";
import { askConfirm } from "./lib/confirm";
import { supabase } from "./lib/supabase";
import { salvou } from "./lib/salvou";
import { useTravado } from "./lib/useTravado";
import { ganharXP } from "./lib/rpg";
import {
  Dumbbell,
  BookOpen,
  Moon,
  Droplet,
  Salad,
  Target,
  Flame,
} from "lucide-react";

// Alguns hábitos são fixos do app (ícone de verdade); hábitos
// personalizados continuam com emoji escolhido pelo usuário.
// Nota: ícones do lucide-react são objetos (forwardRef), não
// "function" — por isso o teste certo é por string (emoji), e
// tudo que não for string é tratado como componente de ícone.
function IconHabito({ icon, size = 16 }) {
  if (typeof icon === "string") {
    return <span style={{ fontSize: size }}>{icon}</span>;
  }
  const Icon = icon;
  return <Icon size={size} />;
}

const HABITOS_FIXOS = [
  { id: "treino", label: "Treino", icon: Dumbbell },
  { id: "estudo", label: "Estudo", icon: BookOpen },
  { id: "sono", label: "Sono ok", icon: Moon },
  { id: "hidratacao", label: "Hidratação", icon: Droplet },
  { id: "alimentacao", label: "Alimentação", icon: Salad },
  { id: "produtividade", label: "Produtividade", icon: Target },
];

const EMOJIS = [
  "⭐",
  "🏃",
  "📖",
  "🧘",
  "💪",
  "🎨",
  "🎵",
  "🌿",
  "🧹",
  "💊",
  "🛁",
  "☀️",
  "🌙",
  "🍎",
  "🥤",
  "✍️",
  "🧠",
  "❤️",
  "🔥",
  "💰",
  "🎯",
  "🚴",
  "🏊",
  "🧗",
  "🤸",
];

function formatarData(date) {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().split("T")[0];
}

function getLast7Days() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return formatarData(d);
  });
}

export default function Habitos({ user, compact = false, onAjuda }) {
  const [registros, setRegistros] = useState({});
  const [customHabitos, setCustom] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [mostrarTooltip, setMostrarTooltip] = useState(false);
  const [streak, setStreak] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [novoLabel, setNovoLabel] = useState("");
  const [novoIcon, setNovoIcon] = useState("⭐");
  const [showEmojis, setShowEmojis] = useState(false);

  const hoje = formatarData(new Date());
  const ultimos7 = getLast7Days();

  const buscarTudo = useCallback(async () => {
    setCarregando(true);
    const [{ data: regs }, { data: customs }] = await Promise.all([
      supabase
        .from("habitos_registro")
        .select("*")
        .eq("user_id", user.id)
        .gte("data", ultimos7[0]),
      supabase
        .from("habitos_custom")
        .select("*")
        .eq("user_id", user.id)
        .order("ordem", { ascending: true }),
    ]);

    const mapa = {};
    (regs || []).forEach((r) => {
      if (!mapa[r.data]) mapa[r.data] = {};
      mapa[r.data][r.habito] = r.concluido;
    });
    setRegistros(mapa);
    setCustom(customs || []);
    setStreak(calcularStreak(mapa));
    setCarregando(false);
  }, [user.id]);

  useEffect(() => {
    buscarTudo();
  }, [buscarTudo]);

  const todosHabitos = [
    ...HABITOS_FIXOS,
    ...customHabitos.map((c) => ({
      id: `custom_${c.id}`,
      label: c.label,
      icon: c.icon,
      customId: c.id,
    })),
  ];

  function calcularStreak(mapa) {
    let s = 0;
    for (let i = 0; i < 30; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = formatarData(d);
      const h = mapa[key] || {};
      if (Object.values(h).some((v) => v)) s++;
      else if (i > 0) break;
    }
    return s;
  }

  const toggleHabito = async (habitoId) => {
    const atual = registros[hoje]?.[habitoId] || false;
    const novo = !atual;
    setRegistros((prev) => ({
      ...prev,
      [hoje]: { ...prev[hoje], [habitoId]: novo },
    }));
    const gravou = await salvou(supabase.from("habitos_registro").upsert(
      {
        user_id: user.id,
        data: hoje,
        habito: habitoId,
        concluido: novo,
      },
      { onConflict: "user_id,data,habito" },
    ));
    if (!gravou) {
      setRegistros((prev) => ({ ...prev, [hoje]: { ...prev[hoje], [habitoId]: atual } }));
      return;
    }
    if (novo) await ganharXP(user.id, "habito_concluido");
    const novoMapa = {
      ...registros,
      [hoje]: { ...registros[hoje], [habitoId]: novo },
    };
    setStreak(calcularStreak(novoMapa));
  };

  const [adicionarCustom] = useTravado(async () => {
    if (!novoLabel.trim()) {
      toast("Digite o nome do hábito!", "error");
      return;
    }
    const { data, error } = await supabase
      .from("habitos_custom")
      .insert([
        {
          user_id: user.id,
          label: novoLabel.trim(),
          icon: novoIcon,
          ordem: customHabitos.length,
        },
      ])
      .select();
    if (error) {
      toast("Erro: " + error.message, "error");
      return;
    }
    setCustom((prev) => [...prev, data[0]]);
    setNovoLabel("");
    setNovoIcon("⭐");
    setShowForm(false);
    setShowEmojis(false);
  });

  const deletarCustom = async (customId) => {
    const ok = await askConfirm("Remover este hábito?");
    if (!ok) return;
    if (!(await salvou(supabase.from("habitos_custom").delete().eq("id", customId)))) return;
    setCustom((prev) => prev.filter((c) => c.id !== customId));
  };

  const habitosHoje = registros[hoje] || {};
  const concluidosHoje = todosHabitos.filter((h) => habitosHoje[h.id]).length;

  if (carregando)
    return (
      <div style={{ textAlign: "center", color: "#64748b", paddingTop: 20 }}>
        Forjando seus hábitos...
      </div>
    );

  // MODO COMPACTO
  if (compact) {
    return (
      <div className="habitos-compact">
        <div className="habitos-compact-header">
          <div className="habitos-compact-prog">
            <span style={{ fontSize: 13, color: "#94a3b8" }}>
              {concluidosHoje}/{todosHabitos.length} hábitos hoje
            </span>
          </div>
          <div className="habitos-compact-bar-bg">
            <div
              className="habitos-compact-bar-fill"
              style={{
                width: `${(concluidosHoje / todosHabitos.length) * 100}%`,
              }}
            />
          </div>
        </div>
        <div className="habitos-grid">
          {todosHabitos.map((h) => {
            const done = !!habitosHoje[h.id];
            return (
              <div
                key={h.id}
                className={`habito-item ${done ? "done" : ""}`}
                onClick={() => toggleHabito(h.id)}
              >
                <span className="habito-icon">
                  <IconHabito icon={h.icon} />
                </span>
                <span className="habito-label">{h.label}</span>
                <span className="habito-check">{done ? "✓" : "○"}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // MODO COMPLETO
  return (
    <div className="habitos-section">
      {/* Header */}
      <div className="habitos-header">
        <div>
          <div className="habitos-hoje-label">HOJE</div>
          <div className="habitos-hoje-data">
            {new Date().toLocaleDateString("pt-BR", {
              weekday: "long",
              day: "2-digit",
              month: "long",
            })}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {streak > 0 && (
            <div
              className="habitos-streak"
              style={{ display: "flex", alignItems: "center", gap: 5 }}
            >
              <Flame
                size={13}
                color="#f97316"
                fill="#f97316"
                style={{
                  filter: "drop-shadow(0 0 4px rgba(249,115,22,0.6))",
                }}
              />
              {streak} dia{streak > 1 ? "s" : ""}
            </div>
          )}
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
                  🧱 Como usar
                </div>
                {[
                  {
                    icon: "✅",
                    text: "Toque em qualquer hábito para marcar como concluído no dia de hoje.",
                  },
                  {
                    icon: "🔥",
                    text: "O streak conta quantos dias seguidos você marcou pelo menos um hábito.",
                  },
                  {
                    icon: "➕",
                    text: "Adicione hábitos personalizados com nome e emoji próprio.",
                  },
                  {
                    icon: "📊",
                    text: "Os pontos dos últimos 7 dias mostram quantos hábitos você completou em cada dia.",
                  },
                  {
                    icon: "⭐",
                    text: "Cada hábito concluído ganha XP pro seu personagem RPG.",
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
                      style={{
                        fontSize: 12,
                        color: "#94a3b8",
                        lineHeight: 1.5,
                      }}
                    >
                      {item.text}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Progresso */}
      <div className="habitos-prog-card">
        <div className="habitos-prog-top">
          <span className="habitos-prog-num">
            {concluidosHoje}
            <span>/{todosHabitos.length}</span>
          </span>
          <span className="habitos-prog-label">hábitos hoje</span>
        </div>
        <div className="habitos-prog-bar-bg">
          <div
            className="habitos-prog-bar-fill"
            style={{
              width: `${(concluidosHoje / todosHabitos.length) * 100}%`,
            }}
          />
        </div>
      </div>

      {/* Grid de hábitos */}
      <div className="habitos-grid">
        {todosHabitos.map((h) => {
          const done = !!habitosHoje[h.id];
          return (
            <div
              key={h.id}
              className={`habito-item ${done ? "done" : ""}`}
              onClick={() => toggleHabito(h.id)}
            >
              <span className="habito-icon">
                <IconHabito icon={h.icon} />
              </span>
              <span className="habito-label">{h.label}</span>
              {h.customId ? (
                <button
                  className="habito-del-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    deletarCustom(h.customId);
                  }}
                >
                  ×
                </button>
              ) : (
                <span className="habito-check">{done ? "✓" : "○"}</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Adicionar hábito */}
      <div className="habitos-add-section">
        {!showForm ? (
          <button className="habitos-btn-add" onClick={() => setShowForm(true)}>
            + Adicionar hábito personalizado
          </button>
        ) : (
          <div className="habitos-form">
            <div className="habitos-form-row">
              <button
                className="habitos-emoji-btn"
                onClick={() => setShowEmojis(!showEmojis)}
              >
                {novoIcon}
              </button>
              <input
                type="text"
                placeholder="Nome do hábito"
                value={novoLabel}
                onChange={(e) => setNovoLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") adicionarCustom();
                }}
                autoFocus
              />
              <button className="habitos-btn-salvar" onClick={adicionarCustom}>
                +
              </button>
              <button
                className="habitos-btn-cancelar"
                onClick={() => {
                  setShowForm(false);
                  setShowEmojis(false);
                  setNovoLabel("");
                }}
              >
                ✕
              </button>
            </div>
            {showEmojis && (
              <div className="habitos-emoji-picker">
                {EMOJIS.map((e) => (
                  <button
                    key={e}
                    className={`habitos-emoji-opt ${novoIcon === e ? "selected" : ""}`}
                    onClick={() => {
                      setNovoIcon(e);
                      setShowEmojis(false);
                    }}
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Histórico 7 dias */}
      <div className="habitos-historico">
        <div className="habitos-hist-title">ÚLTIMOS 7 DIAS</div>
        <div className="habitos-hist-grid">
          {ultimos7.map((data) => {
            const h = registros[data] || {};
            const count = todosHabitos.filter((hab) => h[hab.id]).length;
            const isHoje = data === hoje;
            const d = new Date(data + "T00:00:00");
            return (
              <div key={data} className="habitos-hist-dia">
                <div className="habitos-hist-weekday">
                  {d.toLocaleDateString("pt-BR", { weekday: "narrow" })}
                </div>
                <div
                  className={`habitos-hist-dot ${count === 0 ? "zero" : count <= 2 ? "low" : count <= 4 ? "mid" : "high"} ${isHoje ? "hoje" : ""}`}
                >
                  {count > 0 ? count : ""}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
