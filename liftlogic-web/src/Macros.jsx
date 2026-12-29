import React, { useState, useEffect, useCallback } from "react";
import { supabase } from "./lib/supabase";
import { salvou } from "./lib/salvou";
import { useTravado } from "./lib/useTravado";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
  Cell,
} from "recharts";
import { ganharXP } from "./lib/rpg";
import { toast } from "./lib/toast";
import { askConfirm } from "./lib/confirm";
import { Beef, Wheat, Droplet, Zap } from "lucide-react";
import { SkeletonMacros } from "./lib/skeleton";
import DietaProgramada from "./DietaProgramada";

function formatarData(date) {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().split("T")[0];
}

// Ícone + valor de macro (proteína/carbo/gordura), usado em vários pontos
// da tela (preview, lista de itens, histórico, resumo do dia).
function MacroBadge({ tipo, children }) {
  const CONFIG = {
    prot: { Icon: Beef, cor: "#ef4444" },
    carb: { Icon: Wheat, cor: "#f59e0b" },
    gord: { Icon: Droplet, cor: "#eab308" },
  };
  const { Icon, cor } = CONFIG[tipo];
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
      <Icon size={12} color={cor} />
      {children}
    </span>
  );
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

const REFEICOES_OPTS = [
  { id: "cafe", label: "☀️ Café da manhã" },
  { id: "lanche1", label: "🍎 Lanche da manhã" },
  { id: "almoco", label: "🍽️ Almoço" },
  { id: "cafetarde", label: "☕ Café da tarde" },
  { id: "janta", label: "🌙 Janta" },
  { id: "outro", label: "⏰ Fora de horário" },
];

function normalizar(t) {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function calcTMB(perfil) {
  if (!perfil?.peso || !perfil?.altura || !perfil?.idade || !perfil?.sexo)
    return null;
  if (perfil.sexo === "M")
    return Math.round(
      88.36 +
        13.4 * Number(perfil.peso) +
        4.8 * Number(perfil.altura) -
        5.7 * Number(perfil.idade),
    );
  return Math.round(
    447.6 +
      9.2 * Number(perfil.peso) +
      3.1 * Number(perfil.altura) -
      4.3 * Number(perfil.idade),
  );
}

export default function Macros({ user, onAjuda }) {
  const [registros, setRegistros] = useState([]);
  const [meta, setMeta] = useState(2000);
  const [metaInput, setMetaInput] = useState("");
  const [editandoMeta, setEditandoMeta] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [alimentosBase, setAlimentosBase] = useState([]);
  const [customFoods, setCustomFoods] = useState([]);
  const [perfil, setPerfil] = useState(null);
  const [kcalGasto, setKcalGasto] = useState({
    passos: 0,
    treino: 0,
    cardio: 0,
  });
  const [historicoKcal, setHistoricoKcal] = useState([]);
  const [query, setQuery] = useState("");
  const [sugestoes, setSugestoes] = useState([]);
  const [foodSel, setFoodSel] = useState(null);
  const [gramas, setGramas] = useState("");
  const [refeicaoSel, setRefeicaoSel] = useState("cafe");
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [showCustomSection, setShowCustomSection] = useState(false);
  const [objetivoSel, setObjetivoSel] = useState(null);
  const [showSaldo, setShowSaldo] = useState(true);
  const [novoAlimento, setNovoAlimento] = useState({
    nome: "",
    kcal: "",
    prot: "",
    carb: "",
    gord: "",
    vit_c: "",
    vit_d: "",
    calcio: "",
    ferro: "",
    fibra: "",
  });

  const [showClonar, setShowClonar] = useState(false);
  const [showHistorico, setShowHistorico] = useState(false);
  const [dataHistorico, setDataHistorico] = useState("");
  const [registrosHistorico, setRegistrosHistorico] = useState([]);
  const [carregandoHist, setCarregandoHist] = useState(false);
  const [dataClonar, setDataClonar] = useState("");
  const [registrosClonar, setRegistrosClonar] = useState([]);
  const [gramasClonar, setGramasClonar] = useState({});
  const [carregandoClonar, setCarregandoClonar] = useState(false);
  const [mostrarTooltip, setMostrarTooltip] = useState(false);
  const [aba, setAba] = useState("hoje");

  const hoje = formatarData(new Date());

  const [suplementosHoje, setSuplementosHoje] = useState([]);

  const buscarTudo = useCallback(async () => {
    setCarregando(true);
    const [
      { data: regs },
      { data: metaData },
      { data: customs },
      { data: base },
      { data: perfilData },
      { data: passosHoje },
      { data: treinoHoje },
      { data: cardioHoje },
      { data: suplChecks },
      { data: suplList },
    ] = await Promise.all([
      supabase
        .from("macros_registro")
        .select("*")
        .eq("user_id", user.id)
        .eq("data", hoje)
        .order("created_at", { ascending: true }),
      supabase
        .from("macros_meta")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase.from("alimentos_custom").select("*").eq("user_id", user.id),
      supabase
        .from("alimentos_base")
        .select("*")
        .order("nome", { ascending: true }),
      supabase.from("perfil").select("*").eq("user_id", user.id).single(),
      supabase
        .from("passos_registro")
        .select("passos")
        .eq("user_id", user.id)
        .eq("data", hoje)
        .single(),
      supabase
        .from("treinos_finalizados")
        .select("kcal, created_at")
        .eq("user_id", user.id)
        .gte("created_at", new Date(hoje + "T00:00:00").toISOString())
        .lte(
          "created_at",
          new Date(new Date(hoje).getTime() + 86400000)
            .toISOString()
            .split("T")[0] + "T02:59:59Z",
        ),
      supabase
        .from("cardio_registro")
        .select("kcal")
        .eq("user_id", user.id)
        .eq("data", hoje),
      supabase
        .from("suplementos_check")
        .select("suplemento_id, concluido")
        .eq("user_id", user.id)
        .eq("data", hoje)
        .eq("concluido", true),
      supabase
        .from("suplementos")
        .select("id, nome, vit_c, vit_d, calcio, ferro, fibra")
        .eq("user_id", user.id),
    ]);

    const idsTomadosHoje = new Set(
      (suplChecks || []).map((c) => c.suplemento_id),
    );
    setSuplementosHoje(
      (suplList || []).filter((s) => idsTomadosHoje.has(s.id)),
    );

    setRegistros(regs || []);
    if (metaData) setMeta(metaData.meta_kcal);
    setCustomFoods(customs || []);
    setAlimentosBase(base || []);
    if (perfilData) {
      setPerfil(perfilData);
      setObjetivoSel(perfilData.objetivo || "manter");
    }

    const kcalPassos = Math.round((passosHoje?.passos || 0) * 0.04);
    const kcalTreino = (treinoHoje || [])
      .filter((r) => {
        const offset = new Date().getTimezoneOffset();
        const dataLocal = new Date(
          new Date(r.created_at).getTime() - offset * 60000,
        )
          .toISOString()
          .split("T")[0];
        return dataLocal === hoje;
      })
      .reduce((s, r) => s + (r.kcal || 0), 0);
    const kcalCardio = (cardioHoje || []).reduce(
      (s, r) => s + (r.kcal || 0),
      0,
    );
    setKcalGasto({
      passos: kcalPassos,
      treino: kcalTreino,
      cardio: kcalCardio,
    });

    const ultimos7 = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const offset = d.getTimezoneOffset();
      return new Date(d.getTime() - offset * 60000).toISOString().split("T")[0];
    });
    const inicio = ultimos7[0];
    const { data: histData } = await supabase
      .from("macros_registro")
      .select("data,kcal")
      .eq("user_id", user.id)
      .gte("data", inicio);
    const hist = ultimos7.map((data) => ({
      name: new Date(data + "T00:00:00").toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
      }),
      kcal: Math.round(
        (histData || [])
          .filter((r) => r.data === data)
          .reduce((s, r) => s + r.kcal, 0),
      ),
    }));
    setHistoricoKcal(hist);
    setCarregando(false);
  }, [user.id]);

  useEffect(() => {
    buscarTudo();
  }, [buscarTudo]);

  const todosAlimentos = [
    ...alimentosBase,
    ...customFoods.map((f) => ({ ...f, custom: true })),
  ];

  const buscarSugestoes = (q) => {
    setQuery(q);
    setFoodSel(null);
    if (!q.trim()) {
      setSugestoes([]);
      return;
    }
    const norm = normalizar(q);
    setSugestoes(
      todosAlimentos
        .filter((a) => normalizar(a.nome).includes(norm))
        .slice(0, 8),
    );
  };

  const selecionarFood = (food) => {
    setFoodSel(food);
    setQuery(food.nome);
    setSugestoes([]);
  };

  const calcMacros = (food, g) => {
    const f = g / 100;
    return {
      kcal: Math.round(food.kcal * f),
      prot: round1(food.prot * f),
      carb: round1(food.carb * f),
      gord: round1(food.gord * f),
      vit_c: round1((food.vit_c || 0) * f),
      vit_d: round1((food.vit_d || 0) * f),
      calcio: round1((food.calcio || 0) * f),
      ferro: round1((food.ferro || 0) * f),
      fibra: round1((food.fibra || 0) * f),
    };
  };

  const preview =
    foodSel && gramas ? calcMacros(foodSel, parseFloat(gramas)) : null;

  const refeicaoAtualSugerida = () => {
    const h = new Date().getHours();
    if (h >= 5 && h <= 9) return "cafe";
    if (h >= 10 && h <= 11) return "lanche1";
    if (h >= 12 && h <= 13) return "almoco";
    if (h >= 14 && h <= 17) return "cafetarde";
    if (h >= 18 && h <= 22) return "janta";
    return "outro";
  };

  useEffect(() => {
    setRefeicaoSel(refeicaoAtualSugerida());
  }, []);

  const [adicionarAlimento, adicionando] = useTravado(async () => {
    if (!foodSel) {
      toast("Selecione um alimento!", "warning");
      return;
    }
    const g = parseFloat(gramas);
    if (!g || g <= 0) {
      toast("Digite a quantidade em gramas!", "warning");
      return;
    }
    const m = calcMacros(foodSel, g);
    const { data, error } = await supabase
      .from("macros_registro")
      .insert([
        {
          user_id: user.id,
          data: hoje,
          nome: foodSel.nome,
          gramas: g,
          refeicao: refeicaoSel,
          ...m,
        },
      ])
      .select();
    if (error) {
      toast("Erro: " + error.message, "error");
      return;
    }
    setRegistros((prev) => [...prev, data[0]]);
    setQuery("");
    setGramas("");
    setFoodSel(null);
    setSugestoes([]);
    toast("Alimento adicionado!", "success");
    await ganharXP(user.id, "macros_registrado");
  });

  const deletarRegistro = async (id) => {
    if (!(await salvou(supabase.from("macros_registro").delete().eq("id", id)))) return;
    setRegistros((prev) => prev.filter((r) => r.id !== id));
  };

  const [salvarMeta, salvandoMeta] = useTravado(async () => {
    const val = parseInt(metaInput);
    if (!val || val < 500) {
      toast("Meta inválida!", "warning");
      return;
    }
    if (!(await salvou(supabase
      .from("macros_meta")
      .upsert({ user_id: user.id, meta_kcal: val }, { onConflict: "user_id" })))) return;
    setMeta(val);
    setMetaInput("");
    setEditandoMeta(false);
  });

  const [salvarCustom, salvandoCustom] = useTravado(async () => {
    const { nome, kcal, prot, carb, gord, vit_c, vit_d, calcio, ferro, fibra } =
      novoAlimento;
    if (!nome || !kcal) {
      toast("Preencha nome e calorias!", "warning");
      return;
    }
    const { data, error } = await supabase
      .from("alimentos_custom")
      .insert([
        {
          user_id: user.id,
          nome,
          kcal: parseFloat(kcal),
          prot: parseFloat(prot || 0),
          carb: parseFloat(carb || 0),
          gord: parseFloat(gord || 0),
          vit_c: parseFloat(vit_c || 0),
          vit_d: parseFloat(vit_d || 0),
          calcio: parseFloat(calcio || 0),
          ferro: parseFloat(ferro || 0),
          fibra: parseFloat(fibra || 0),
        },
      ])
      .select();
    if (error) {
      toast("Erro: " + error.message, "error");
      return;
    }
    setCustomFoods((prev) => [...prev, data[0]]);
    setNovoAlimento({
      nome: "",
      kcal: "",
      prot: "",
      carb: "",
      gord: "",
      vit_c: "",
      vit_d: "",
      calcio: "",
      ferro: "",
      fibra: "",
    });
    setShowCustomForm(false);
    toast("Alimento salvo!", "success");
  });

  const buscarHistoricoDia = async (data) => {
    if (!data) return;
    setCarregandoHist(true);
    const { data: regs } = await supabase
      .from("macros_registro")
      .select("*")
      .eq("user_id", user.id)
      .eq("data", data)
      .order("created_at", { ascending: true });
    setRegistrosHistorico(regs || []);
    setCarregandoHist(false);
  };

  const buscarRegistrosDia = async (data) => {
    if (!data) return;
    setCarregandoClonar(true);
    const { data: regs } = await supabase
      .from("macros_registro")
      .select("*")
      .eq("user_id", user.id)
      .eq("data", data)
      .order("created_at", { ascending: true });
    setRegistrosClonar(regs || []);
    const gMap = {};
    (regs || []).forEach((r) => {
      gMap[r.id] = String(r.gramas);
    });
    setGramasClonar(gMap);
    setCarregandoClonar(false);
  };

  const [clonarAlimento, clonando] = useTravado(async (r) => {
    const g = parseFloat(gramasClonar[r.id] ?? r.gramas);
    if (!g || g <= 0) {
      toast("Digite uma quantidade válida!", "warning");
      return;
    }
    const food = todosAlimentos.find(
      (a) => normalizar(a.nome) === normalizar(r.nome),
    );
    let macros;
    if (food) {
      macros = calcMacros(food, g);
    } else {
      const fator = g / r.gramas;
      macros = {
        kcal: Math.round(r.kcal * fator),
        prot: round1(Number(r.prot) * fator),
        carb: round1(Number(r.carb) * fator),
        gord: round1(Number(r.gord) * fator),
        vit_c: round1(Number(r.vit_c || 0) * fator),
        vit_d: round1(Number(r.vit_d || 0) * fator),
        calcio: round1(Number(r.calcio || 0) * fator),
        ferro: round1(Number(r.ferro || 0) * fator),
        fibra: round1(Number(r.fibra || 0) * fator),
      };
    }
    const refeicaoClone = gramasClonar[r.id + "_ref"] ?? r.refeicao;
    const { data, error } = await supabase
      .from("macros_registro")
      .insert([
        {
          user_id: user.id,
          data: hoje,
          nome: r.nome,
          gramas: g,
          refeicao: refeicaoClone,
          ...macros,
        },
      ])
      .select();
    if (error) {
      toast("Erro: " + error.message, "error");
      return;
    }
    setRegistros((prev) => [...prev, data[0]]);
    toast("Alimento clonado!", "success");
    await ganharXP(user.id, "macros_registrado");
  });

  const total = registros.reduce(
    (acc, r) => ({
      kcal: acc.kcal + r.kcal,
      prot: round1(acc.prot + Number(r.prot)),
      carb: round1(acc.carb + Number(r.carb)),
      gord: round1(acc.gord + Number(r.gord)),
      vit_c: round1(acc.vit_c + Number(r.vit_c || 0)),
      vit_d: round1(acc.vit_d + Number(r.vit_d || 0)),
      calcio: round1(acc.calcio + Number(r.calcio || 0)),
      ferro: round1(acc.ferro + Number(r.ferro || 0)),
      fibra: round1(acc.fibra + Number(r.fibra || 0)),
    }),
    {
      kcal: 0,
      prot: 0,
      carb: 0,
      gord: 0,
      vit_c: 0,
      vit_d: 0,
      calcio: 0,
      ferro: 0,
      fibra: 0,
    },
  );

  // Suplementos tomados hoje também contam pra vitaminas/minerais
  const totalSuplementos = suplementosHoje.reduce(
    (acc, s) => ({
      vit_c: acc.vit_c + Number(s.vit_c || 0),
      vit_d: acc.vit_d + Number(s.vit_d || 0),
      calcio: acc.calcio + Number(s.calcio || 0),
      ferro: acc.ferro + Number(s.ferro || 0),
      fibra: acc.fibra + Number(s.fibra || 0),
    }),
    { vit_c: 0, vit_d: 0, calcio: 0, ferro: 0, fibra: 0 },
  );
  total.vit_c = round1(total.vit_c + totalSuplementos.vit_c);
  total.vit_d = round1(total.vit_d + totalSuplementos.vit_d);
  total.calcio = round1(total.calcio + totalSuplementos.calcio);
  total.ferro = round1(total.ferro + totalSuplementos.ferro);
  total.fibra = round1(total.fibra + totalSuplementos.fibra);

  const pct = Math.min(100, Math.round((total.kcal / meta) * 100));
  const tmb = calcTMB(perfil);

  // Valores de referência diária (RDI) gerais — não são prescrição médica,
  // servem só de referência aproximada.
  const metasMicro = {
    vit_c: 90,
    vit_d: 15,
    calcio: 1000,
    ferro: perfil?.sexo === "F" ? 18 : 14,
    fibra: perfil?.sexo === "F" ? 25 : 38,
  };

  const metasMacro = (() => {
    if (!perfil?.peso) return null;
    const p = Number(perfil.peso);
    const tabela = {
      emagrecer: { prot: 2.2, carb: 2.0, gord: 0.8 },
      manter: { prot: 1.8, carb: 3.0, gord: 1.0 },
      ganhar: { prot: 2.0, carb: 4.0, gord: 1.2 },
    };
    // objetivo antigo/desconhecido no perfil cai em "manter" (antes quebrava a tela)
    const obj = tabela[objetivoSel] ? objetivoSel : "manter";
    const t = tabela[obj];
    return {
      prot: Math.round(t.prot * p),
      carb: Math.round(t.carb * p),
      gord: Math.round(t.gord * p),
      obj,
    };
  })();

  const porRefeicao = REFEICOES_OPTS.reduce((acc, r) => {
    const itens = registros.filter((reg) => reg.refeicao === r.id);
    if (itens.length > 0) acc[r.id] = { label: r.label, itens };
    return acc;
  }, {});

  if (carregando)
    return (
      <div className="macros-section">
        <SkeletonMacros />
      </div>
    );

  return (
    <div className="macros-section">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <h2 className="title-divisao" style={{ margin: 0 }}>
          🍽️ Controle de Macros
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
                🍽️ Como usar
              </div>
              {[
                {
                  icon: "🔍",
                  text: "Busque qualquer alimento pelo nome. O app tem uma base com centenas de alimentos brasileiros.",
                },
                {
                  icon: "⚖️",
                  text: "Digite a quantidade em gramas e selecione a refeição. O preview mostra os macros antes de confirmar.",
                },
                {
                  icon: "📋",
                  text: "Use 'Clonar de outro dia' para copiar refeições de dias anteriores sem redigitar tudo.",
                },
                {
                  icon: "🎯",
                  text: "Selecione seu objetivo (emagrecer/manter/ganhar) para ver as metas de proteína, carb e gordura calculadas pelo seu peso.",
                },
                {
                  icon: "🔥",
                  text: "O saldo calórico cruza o que você comeu com treino, cardio e passos do dia automaticamente.",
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

      <div className="macros-abas" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={aba === "hoje"}
          className={aba === "hoje" ? "ativa" : ""}
          onClick={() => setAba("hoje")}
        >
          Hoje
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={aba === "programada"}
          className={aba === "programada" ? "ativa" : ""}
          onClick={() => setAba("programada")}
        >
          📅 Dieta programada
        </button>
      </div>

      {aba === "programada" && (
        <DietaProgramada
          user={user}
          alimentos={todosAlimentos}
          perfil={perfil}
        />
      )}

      {aba === "hoje" && (
      <>
      {/* Resumo */}
      <div className="macros-resumo">
        <div className="macros-resumo-top">
          <div>
            <span className="macros-resumo-num">{total.kcal}</span>
            <span className="macros-resumo-unit">kcal</span>
          </div>
          <span className="macros-resumo-meta">
            {pct}% de {meta} kcal
          </span>
        </div>
        <div className="macros-bar-bg">
          <div
            className="macros-bar-fill"
            style={{
              width: `${pct}%`,
              background: pct >= 100 ? "#10b981" : "#f59e0b",
            }}
          />
        </div>
        <div className="macros-grid-mini">
          <div className="macros-mini-item">
            <span>
              <MacroBadge tipo="prot">Prot</MacroBadge>
            </span>
            <strong>{total.prot}g</strong>
          </div>
          <div className="macros-mini-item">
            <span>
              <MacroBadge tipo="carb">Carb</MacroBadge>
            </span>
            <strong>{total.carb}g</strong>
          </div>
          <div className="macros-mini-item">
            <span>
              <MacroBadge tipo="gord">Gord</MacroBadge>
            </span>
            <strong>{total.gord}g</strong>
          </div>
        </div>
        {metasMacro && (
          <div
            style={{
              marginTop: 12,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
              {[
                { id: "emagrecer", label: "🔥 Emagrecer" },
                { id: "manter", label: "⚖️ Manter" },
                { id: "ganhar", label: "💪 Ganhar" },
              ].map((o) => (
                <button
                  key={o.id}
                  onClick={() => setObjetivoSel(o.id)}
                  style={{
                    flex: 1,
                    background: objetivoSel === o.id ? "#6366f1" : "#1f2533",
                    border: `1px solid ${objetivoSel === o.id ? "#6366f1" : "#ffffff0d"}`,
                    borderRadius: 8,
                    color: objetivoSel === o.id ? "#fff" : "#64748b",
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "5px 4px",
                    cursor: "pointer",
                  }}
                >
                  {o.label}
                </button>
              ))}
            </div>
            {[
              {
                tipo: "prot",
                label: "Proteína",
                val: total.prot,
                meta: metasMacro.prot,
                cor: "#10b981",
              },
              {
                tipo: "carb",
                label: "Carboidrato",
                val: total.carb,
                meta: metasMacro.carb,
                cor: "#6366f1",
              },
              {
                tipo: "gord",
                label: "Gordura",
                val: total.gord,
                meta: metasMacro.gord,
                cor: "#f59e0b",
              },
            ].map((m) => {
              const pctM = Math.min(100, Math.round((m.val / m.meta) * 100));
              return (
                <div key={m.label}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: 4,
                    }}
                  >
                    <span style={{ fontSize: 12, color: "#94a3b8" }}>
                      <MacroBadge tipo={m.tipo}>{m.label}</MacroBadge>
                    </span>
                    <span
                      style={{ fontSize: 12, fontWeight: 700, color: m.cor }}
                    >
                      {m.val}g{" "}
                      <span style={{ color: "#475569", fontWeight: 400 }}>
                        / {m.meta}g
                      </span>
                    </span>
                  </div>
                  <div className="macros-bar-bg">
                    <div
                      style={{
                        height: 6,
                        borderRadius: 99,
                        background: m.cor,
                        width: `${pctM}%`,
                        transition: "width 0.4s",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Vitaminas e minerais */}
      <div className="macros-card">
        <div className="macros-card-title">VITAMINAS & MINERAIS (hoje)</div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            marginTop: 8,
          }}
        >
          {[
            {
              label: "🍊 Vitamina C",
              val: total.vit_c,
              meta: metasMicro.vit_c,
              unidade: "mg",
            },
            {
              label: "☀️ Vitamina D",
              val: total.vit_d,
              meta: metasMicro.vit_d,
              unidade: "mcg",
            },
            {
              label: "🦴 Cálcio",
              val: total.calcio,
              meta: metasMicro.calcio,
              unidade: "mg",
            },
            {
              label: "🩸 Ferro",
              val: total.ferro,
              meta: metasMicro.ferro,
              unidade: "mg",
            },
            {
              label: "🌾 Fibra",
              val: total.fibra,
              meta: metasMicro.fibra,
              unidade: "g",
            },
          ].map((m) => {
            const pctM = Math.min(100, Math.round((m.val / m.meta) * 100));
            const emDeficit = pctM < 70;
            const cor = emDeficit ? "#ef4444" : "#10b981";
            return (
              <div key={m.label}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: 4,
                  }}
                >
                  <span style={{ fontSize: 12, color: "#94a3b8" }}>
                    {m.label}
                    {emDeficit && (
                      <span
                        style={{
                          marginLeft: 6,
                          fontSize: 10,
                          color: "#ef4444",
                          fontWeight: 700,
                        }}
                      >
                        ⚠ déficit
                      </span>
                    )}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: cor }}>
                    {m.val}
                    {m.unidade}{" "}
                    <span style={{ color: "#475569", fontWeight: 400 }}>
                      / {m.meta}
                      {m.unidade}
                    </span>
                  </span>
                </div>
                <div className="macros-bar-bg">
                  <div
                    style={{
                      height: 6,
                      borderRadius: 99,
                      background: cor,
                      width: `${pctM}%`,
                      transition: "width 0.4s",
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div
          style={{
            fontSize: 10,
            color: "#475569",
            marginTop: 10,
            lineHeight: 1.5,
          }}
        >
          Valores de referência diária aproximados — não substituem orientação
          nutricional profissional. Alimentos da base geral podem não ter esses
          dados cadastrados ainda; alimentos personalizados que você criar já
          podem incluir.
        </div>
      </div>

      {/* Saldo calórico */}
      {tmb && (
        <div className="macros-card">
          <div className="macros-card-title-row">
            <div className="macros-card-title" style={{ margin: 0 }}>
              SALDO CALÓRICO DO DIA
            </div>
            <button
              className="peso-btn-alterar"
              onClick={() => setShowSaldo((p) => !p)}
            >
              {showSaldo ? "Ocultar" : "Mostrar"}
            </button>
          </div>
          {showSaldo &&
            (() => {
              const gastoTotal =
                meta + kcalGasto.treino + kcalGasto.passos + kcalGasto.cardio;
              const saldo = total.kcal - gastoTotal;
              const maxVal = Math.max(gastoTotal, total.kcal, 1);
              const linhas = [
                { label: "Meta base", val: meta, color: "#6366f1" },
                { label: "+ Treino", val: kcalGasto.treino, color: "#10b981" },
                { label: "+ Passos", val: kcalGasto.passos, color: "#10b981" },
                { label: "+ Cardio", val: kcalGasto.cardio, color: "#3b82f6" },
                {
                  label: "Ingerido",
                  val: total.kcal,
                  color: total.kcal > gastoTotal ? "#ef4444" : "#f59e0b",
                },
              ];
              return (
                <>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      marginBottom: 14,
                    }}
                  >
                    {linhas.map((l, i) => (
                      <div key={i}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            marginBottom: 4,
                          }}
                        >
                          <span style={{ fontSize: 12, color: "#94a3b8" }}>
                            {l.label}
                          </span>
                          <strong style={{ fontSize: 12, color: l.color }}>
                            {l.val.toLocaleString("pt-BR")} kcal
                          </strong>
                        </div>
                        <div className="macros-bar-bg">
                          <div
                            style={{
                              height: 6,
                              borderRadius: 99,
                              background: l.color,
                              width: `${Math.min(100, Math.round((l.val / maxVal) * 100))}%`,
                              transition: "width 0.4s",
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div
                    className="macros-saldo-total"
                    style={{ color: saldo < 0 ? "#10b981" : "#ef4444" }}
                  >
                    {saldo < 0
                      ? `Deficit de ${Math.abs(saldo).toLocaleString("pt-BR")} kcal`
                      : `Superavit de ${saldo.toLocaleString("pt-BR")} kcal`}
                  </div>
                </>
              );
            })()}
        </div>
      )}

      {/* Adicionar alimento */}
      <div className="macros-card">
        <div className="macros-card-title">ADICIONAR ALIMENTO</div>
        <div style={{ position: "relative", marginBottom: 10 }}>
          <input
            type="text"
            placeholder="Buscar alimento... (ex: frango, arroz)"
            value={query}
            onChange={(e) => buscarSugestoes(e.target.value)}
            onFocus={() => query && buscarSugestoes(query)}
            autoComplete="off"
          />
          {sugestoes.length > 0 && (
            <div className="macros-sugestoes">
              {sugestoes.map((s, i) => (
                <div
                  key={i}
                  className="macros-sug-item"
                  onClick={() => selecionarFood(s)}
                >
                  <span className="macros-sug-nome">
                    {s.nome}{" "}
                    {s.custom ? (
                      <span style={{ fontSize: 10, color: "#6366f1" }}>
                        personalizado
                      </span>
                    ) : (
                      ""
                    )}
                  </span>
                  <span className="macros-sug-info">
                    {s.kcal} kcal | P:{s.prot}g C:{s.carb}g G:{s.gord}g /100g
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="macros-add-row-full">
          <input
            type="number"
            placeholder="Gramas"
            value={gramas}
            onChange={(e) => setGramas(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") adicionarAlimento();
            }}
            min="1"
            max="2000"
            style={{ width: 90, flexShrink: 0 }}
          />
          <select
            className="macros-refeicao-sel"
            value={refeicaoSel}
            onChange={(e) => setRefeicaoSel(e.target.value)}
          >
            {REFEICOES_OPTS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <button
            className="macros-btn-add"
            onClick={adicionarAlimento}
            disabled={adicionando}
            style={adicionando ? { opacity: 0.6 } : undefined}
          >
            {adicionando ? "Salvando..." : "+ Add"}
          </button>
        </div>
        {preview && (
          <div
            className="macros-preview"
            style={{ display: "flex", alignItems: "center", gap: 10 }}
          >
            <span
              style={{ display: "inline-flex", alignItems: "center", gap: 3 }}
            >
              <Zap size={12} color="#f97316" />
              {preview.kcal} kcal
            </span>
            <MacroBadge tipo="prot">{preview.prot}g</MacroBadge>
            <MacroBadge tipo="carb">{preview.carb}g</MacroBadge>
            <MacroBadge tipo="gord">{preview.gord}g</MacroBadge>
          </div>
        )}
      </div>

      {/* Clonar de dia passado */}
      <div className="macros-card">
        <div className="macros-card-title-row">
          <div className="macros-card-title" style={{ margin: 0 }}>
            📋 Clonar de outro dia
          </div>
          <button
            className="macros-btn-custom"
            onClick={() => setShowClonar((p) => !p)}
          >
            {showClonar ? "Ocultar" : "Mostrar"}
          </button>
        </div>
        {showClonar && (
          <>
            <div
              style={{
                marginTop: 12,
                marginBottom: 12,
                overflow: "hidden",
                borderRadius: 10,
              }}
            >
              <input
                type="date"
                value={dataClonar}
                max={
                  new Date(new Date().setDate(new Date().getDate() - 1))
                    .toISOString()
                    .split("T")[0]
                }
                onChange={(e) => {
                  setDataClonar(e.target.value);
                  buscarRegistrosDia(e.target.value);
                }}
                style={{
                  width: "100%",
                  colorScheme: "dark",
                  fontSize: 14,
                  padding: "10px 12px",
                  display: "block",
                  boxSizing: "border-box",
                }}
              />
            </div>
            {carregandoClonar && (
              <p style={{ fontSize: 12, color: "#64748b" }}>Carregando...</p>
            )}
            {!carregandoClonar &&
              dataClonar &&
              registrosClonar.length === 0 && (
                <p style={{ fontSize: 12, color: "#475569" }}>
                  Nenhum alimento registrado nesse dia.
                </p>
              )}
            {!carregandoClonar && registrosClonar.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {registrosClonar.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      background: "#1f2533",
                      borderRadius: 10,
                      padding: "10px 14px",
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: "#f8fafc",
                      }}
                    >
                      {r.nome}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        flexWrap: "nowrap",
                      }}
                    >
                      <input
                        type="number"
                        value={gramasClonar[r.id] ?? r.gramas}
                        onChange={(e) =>
                          setGramasClonar((p) => ({
                            ...p,
                            [r.id]: e.target.value,
                          }))
                        }
                        style={{
                          width: 64,
                          textAlign: "center",
                          fontSize: 12,
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          fontSize: 11,
                          color: "#64748b",
                          flexShrink: 0,
                        }}
                      >
                        g
                      </span>
                      <select
                        value={gramasClonar[r.id + "_ref"] ?? r.refeicao}
                        onChange={(e) =>
                          setGramasClonar((p) => ({
                            ...p,
                            [r.id + "_ref"]: e.target.value,
                          }))
                        }
                        style={{
                          flex: 1,
                          minWidth: 0,
                          fontSize: 10,
                          background: "#151a24",
                          border: "1px solid #ffffff0d",
                          borderRadius: 6,
                          color: "#f8fafc",
                          padding: "4px 4px",
                        }}
                      >
                        {REFEICOES_OPTS.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => clonarAlimento(r)}
                        disabled={clonando}
                        style={{
                          opacity: clonando ? 0.6 : 1,
                          background: "#6366f1",
                          border: "none",
                          borderRadius: 8,
                          color: "#fff",
                          fontSize: 11,
                          fontWeight: 700,
                          padding: "6px 10px",
                          cursor: "pointer",
                          flexShrink: 0,
                          whiteSpace: "nowrap",
                        }}
                      >
                        + Clonar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Refeições de hoje */}
      <div className="macros-card">
        <div className="macros-card-title-row">
          <div className="macros-card-title" style={{ margin: 0 }}>
            REFEIÇÕES DE HOJE
          </div>
          {registros.length > 0 && (
            <button
              className="macros-btn-limpar"
              onClick={async () => {
                if (!(await askConfirm("Zerar todos os registros de hoje?")))
                  return;
                if (!(await salvou(supabase
                  .from("macros_registro")
                  .delete()
                  .eq("user_id", user.id)
                  .eq("data", hoje)))) return;
                setRegistros([]);
              }}
            >
              Zerar dia
            </button>
          )}
        </div>
        {registros.length === 0 ? (
          <p className="empty-msg" style={{ marginTop: 8, fontSize: 13 }}>
            Nenhum alimento registrado ainda.
          </p>
        ) : (
          Object.entries(porRefeicao).map(([id, { label, itens }]) => {
            const totalRef = itens.reduce(
              (a, r) => ({
                kcal: a.kcal + r.kcal,
                prot: round1(a.prot + Number(r.prot)),
                carb: round1(a.carb + Number(r.carb)),
                gord: round1(a.gord + Number(r.gord)),
              }),
              { kcal: 0, prot: 0, carb: 0, gord: 0 },
            );
            return (
              <div key={id} style={{ marginBottom: 16 }}>
                <div className="macros-ref-header">
                  <span className="macros-ref-label">{label}</span>
                  <span className="macros-ref-total">{totalRef.kcal} kcal</span>
                </div>
                {itens.map((r) => (
                  <div key={r.id} className="macros-log-item">
                    <div className="macros-log-top">
                      <span className="macros-log-nome">
                        {r.nome}{" "}
                        <span style={{ color: "#64748b", fontWeight: 400 }}>
                          ({r.gramas}g)
                        </span>
                      </span>
                      <button
                        className="agua-log-del"
                        onClick={() => deletarRegistro(r.id)}
                      >
                        ✕
                      </button>
                    </div>
                    <div className="macros-log-vals">
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 3,
                        }}
                      >
                        <Zap size={11} color="#f97316" />
                        {r.kcal}
                      </span>
                      <MacroBadge tipo="prot">{r.prot}g</MacroBadge>
                      <MacroBadge tipo="carb">{r.carb}g</MacroBadge>
                      <MacroBadge tipo="gord">{r.gord}g</MacroBadge>
                    </div>
                  </div>
                ))}
              </div>
            );
          })
        )}
      </div>

      {/* Meta calórica */}
      <div className="macros-card">
        <div className="macros-card-title-row">
          <div className="macros-card-title" style={{ margin: 0 }}>
            META CALÓRICA
          </div>
          {!editandoMeta && (
            <button
              className="peso-btn-alterar"
              onClick={() => setEditandoMeta(true)}
            >
              Alterar
            </button>
          )}
        </div>
        {!editandoMeta ? (
          <div className="macros-meta-display">
            <span className="macros-meta-val">
              🎯 {meta.toLocaleString("pt-BR")} kcal/dia
            </span>
            {tmb && (
              <span
                className="macros-meta-diff"
                style={{ color: meta < tmb ? "#10b981" : "#64748b" }}
              >
                {meta < tmb
                  ? `${tmb - meta} kcal abaixo do TMB`
                  : `${meta - tmb} kcal acima do TMB`}
              </span>
            )}
          </div>
        ) : (
          <div className="macros-add-row" style={{ marginTop: 0 }}>
            <input
              type="number"
              placeholder={`Meta atual: ${meta} kcal`}
              value={metaInput}
              onChange={(e) => setMetaInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") salvarMeta();
              }}
              autoFocus
            />
            <button
              className="macros-btn-add"
              onClick={salvarMeta}
              disabled={salvandoMeta}
            >
              {salvandoMeta ? "Salvando..." : "Salvar"}
            </button>
            <button
              className="peso-btn-cancelar"
              onClick={() => {
                setEditandoMeta(false);
                setMetaInput("");
              }}
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* Alimentos personalizados */}
      <div className="macros-card">
        <div className="macros-card-title-row">
          <div className="macros-card-title" style={{ margin: 0 }}>
            ALIMENTOS PERSONALIZADOS
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            {showCustomSection && (
              <button
                className="macros-btn-custom"
                onClick={() => setShowCustomForm(!showCustomForm)}
              >
                {showCustomForm ? "✕" : "+ Novo"}
              </button>
            )}
            <button
              className="macros-btn-custom"
              onClick={() => {
                setShowCustomSection(!showCustomSection);
                setShowCustomForm(false);
              }}
            >
              {showCustomSection ? "Ocultar" : "Mostrar"}
            </button>
          </div>
        </div>
        {!showCustomSection && (
          <p style={{ fontSize: 12, color: "#475569", marginTop: 8 }}>
            {customFoods.length > 0
              ? `${customFoods.length} alimento${customFoods.length > 1 ? "s" : ""} cadastrado${customFoods.length > 1 ? "s" : ""}`
              : "Nenhum alimento personalizado ainda."}
          </p>
        )}
        {showCustomSection && showCustomForm && (
          <div className="macros-custom-form">
            <input
              type="text"
              placeholder="Nome do alimento"
              value={novoAlimento.nome}
              onChange={(e) =>
                setNovoAlimento((p) => ({ ...p, nome: e.target.value }))
              }
            />
            <div className="macros-custom-grid">
              <div>
                <label>kcal/100g</label>
                <input
                  type="number"
                  value={novoAlimento.kcal}
                  onChange={(e) =>
                    setNovoAlimento((p) => ({ ...p, kcal: e.target.value }))
                  }
                />
              </div>
              <div>
                <label>Prot (g)</label>
                <input
                  type="number"
                  value={novoAlimento.prot}
                  onChange={(e) =>
                    setNovoAlimento((p) => ({ ...p, prot: e.target.value }))
                  }
                />
              </div>
              <div>
                <label>Carb (g)</label>
                <input
                  type="number"
                  value={novoAlimento.carb}
                  onChange={(e) =>
                    setNovoAlimento((p) => ({ ...p, carb: e.target.value }))
                  }
                />
              </div>
              <div>
                <label>Gord (g)</label>
                <input
                  type="number"
                  value={novoAlimento.gord}
                  onChange={(e) =>
                    setNovoAlimento((p) => ({ ...p, gord: e.target.value }))
                  }
                />
              </div>
              <div>
                <label>Vit. C (mg)</label>
                <input
                  type="number"
                  value={novoAlimento.vit_c}
                  onChange={(e) =>
                    setNovoAlimento((p) => ({ ...p, vit_c: e.target.value }))
                  }
                />
              </div>
              <div>
                <label>Vit. D (mcg)</label>
                <input
                  type="number"
                  value={novoAlimento.vit_d}
                  onChange={(e) =>
                    setNovoAlimento((p) => ({ ...p, vit_d: e.target.value }))
                  }
                />
              </div>
              <div>
                <label>Cálcio (mg)</label>
                <input
                  type="number"
                  value={novoAlimento.calcio}
                  onChange={(e) =>
                    setNovoAlimento((p) => ({ ...p, calcio: e.target.value }))
                  }
                />
              </div>
              <div>
                <label>Ferro (mg)</label>
                <input
                  type="number"
                  value={novoAlimento.ferro}
                  onChange={(e) =>
                    setNovoAlimento((p) => ({ ...p, ferro: e.target.value }))
                  }
                />
              </div>
              <div>
                <label>Fibra (g)</label>
                <input
                  type="number"
                  value={novoAlimento.fibra}
                  onChange={(e) =>
                    setNovoAlimento((p) => ({ ...p, fibra: e.target.value }))
                  }
                />
              </div>
            </div>
            <button
              className="macros-btn-add"
              onClick={salvarCustom}
              disabled={salvandoCustom}
            >
              {salvandoCustom ? "Salvando..." : "Salvar alimento"}
            </button>
          </div>
        )}
        {showCustomSection && customFoods.length > 0 && (
          <div
            style={{
              marginTop: 12,
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            {customFoods.map((f) => (
              <div key={f.id} className="macros-custom-item">
                <div>
                  <div
                    style={{ fontSize: 13, fontWeight: 600, color: "#f8fafc" }}
                  >
                    {f.nome}
                  </div>
                  <div style={{ fontSize: 11, color: "#64748b" }}>
                    {f.kcal} kcal · P:{f.prot}g C:{f.carb}g G:{f.gord}g
                  </div>
                </div>
                <button
                  className="supl-del-btn"
                  onClick={async () => {
                    if (!(await salvou(supabase
                      .from("alimentos_custom")
                      .delete()
                      .eq("id", f.id)))) return;
                    setCustomFoods((prev) => prev.filter((x) => x.id !== f.id));
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        {showCustomSection && customFoods.length === 0 && !showCustomForm && (
          <p style={{ fontSize: 12, color: "#475569", marginTop: 8 }}>
            Nenhum alimento personalizado ainda.
          </p>
        )}
      </div>

      {/* Histórico de dias anteriores */}
      <div className="macros-card">
        <div className="macros-card-title-row">
          <div className="macros-card-title" style={{ margin: 0 }}>
            🔍 Ver dia anterior
          </div>
          <button
            className="macros-btn-custom"
            onClick={() => setShowHistorico((p) => !p)}
          >
            {showHistorico ? "Ocultar" : "Mostrar"}
          </button>
        </div>
        {showHistorico && (
          <>
            <div
              style={{
                marginTop: 12,
                marginBottom: 12,
                overflow: "hidden",
                borderRadius: 10,
              }}
            >
              <input
                type="date"
                value={dataHistorico}
                max={
                  new Date(new Date().setDate(new Date().getDate() - 1))
                    .toISOString()
                    .split("T")[0]
                }
                onChange={(e) => {
                  setDataHistorico(e.target.value);
                  buscarHistoricoDia(e.target.value);
                }}
                style={{
                  width: "100%",
                  colorScheme: "dark",
                  fontSize: 14,
                  padding: "10px 12px",
                  display: "block",
                  boxSizing: "border-box",
                }}
              />
            </div>
            {carregandoHist && (
              <p style={{ fontSize: 12, color: "#64748b" }}>Carregando...</p>
            )}
            {!carregandoHist &&
              dataHistorico &&
              registrosHistorico.length === 0 && (
                <p style={{ fontSize: 12, color: "#475569" }}>
                  Nenhum alimento registrado nesse dia.
                </p>
              )}
            {!carregandoHist &&
              registrosHistorico.length > 0 &&
              (() => {
                const totalHist = registrosHistorico.reduce(
                  (acc, r) => ({
                    kcal: acc.kcal + r.kcal,
                    prot: round1(acc.prot + Number(r.prot)),
                    carb: round1(acc.carb + Number(r.carb)),
                    gord: round1(acc.gord + Number(r.gord)),
                  }),
                  { kcal: 0, prot: 0, carb: 0, gord: 0 },
                );
                const porRef = REFEICOES_OPTS.reduce((acc, r) => {
                  const itens = registrosHistorico.filter(
                    (reg) => reg.refeicao === r.id,
                  );
                  if (itens.length > 0) acc[r.id] = { label: r.label, itens };
                  return acc;
                }, {});
                return (
                  <>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        padding: "8px 0",
                        borderBottom: "1px solid #ffffff0d",
                        marginBottom: 12,
                      }}
                    >
                      <span style={{ fontSize: 12, color: "#94a3b8" }}>
                        Total do dia
                      </span>
                      <div style={{ display: "flex", gap: 10, fontSize: 12 }}>
                        <span
                          style={{
                            color: "#f59e0b",
                            fontWeight: 700,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 3,
                          }}
                        >
                          <Zap size={12} color="#f97316" />
                          {totalHist.kcal}
                        </span>
                        <span style={{ color: "#10b981" }}>
                          <MacroBadge tipo="prot">{totalHist.prot}g</MacroBadge>
                        </span>
                        <span style={{ color: "#6366f1" }}>
                          <MacroBadge tipo="carb">{totalHist.carb}g</MacroBadge>
                        </span>
                        <span style={{ color: "#f97316" }}>
                          <MacroBadge tipo="gord">{totalHist.gord}g</MacroBadge>
                        </span>
                      </div>
                    </div>
                    {Object.entries(porRef).map(([id, { label, itens }]) => (
                      <div key={id} style={{ marginBottom: 12 }}>
                        <div className="macros-ref-header">
                          <span className="macros-ref-label">{label}</span>
                          <span className="macros-ref-total">
                            {itens.reduce((s, r) => s + r.kcal, 0)} kcal
                          </span>
                        </div>
                        {itens.map((r) => (
                          <div key={r.id} className="macros-log-item">
                            <div className="macros-log-top">
                              <span className="macros-log-nome">
                                {r.nome}{" "}
                                <span
                                  style={{ color: "#64748b", fontWeight: 400 }}
                                >
                                  ({r.gramas}g)
                                </span>
                              </span>
                            </div>
                            <div className="macros-log-vals">
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 3,
                                }}
                              >
                                <Zap size={11} color="#f97316" />
                                {r.kcal}
                              </span>
                              <MacroBadge tipo="prot">{r.prot}g</MacroBadge>
                              <MacroBadge tipo="carb">{r.carb}g</MacroBadge>
                              <MacroBadge tipo="gord">{r.gord}g</MacroBadge>
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </>
                );
              })()}
          </>
        )}
      </div>

      {/* TMB */}
      {tmb && (
        <div className="macros-card">
          <div className="macros-card-title">TAXA METABÓLICA BASAL (TMB)</div>
          <div className="macros-tmb-row">
            <div className="macros-tmb-item">
              <span>Repouso</span>
              <strong>{tmb} kcal</strong>
              <small>sem atividade</small>
            </div>
            <div className="macros-tmb-item">
              <span>Leve</span>
              <strong>{Math.round(tmb * 1.375)} kcal</strong>
              <small>1-3x/semana</small>
            </div>
            <div className="macros-tmb-item">
              <span>Moderado</span>
              <strong>{Math.round(tmb * 1.55)} kcal</strong>
              <small>3-5x/semana</small>
            </div>
            <div className="macros-tmb-item">
              <span>Intenso</span>
              <strong>{Math.round(tmb * 1.725)} kcal</strong>
              <small>6-7x/semana</small>
            </div>
          </div>
          <p
            style={{
              fontSize: 11,
              color: "#475569",
              marginTop: 10,
              lineHeight: 1.5,
            }}
          >
            💡 Para emagrecer consuma 500–800 kcal abaixo do seu gasto total.
            Para ganhar massa, 300–500 acima.
          </p>
        </div>
      )}

      {/* Gráfico kcal 7 dias */}
      {historicoKcal.some((d) => d.kcal > 0) && (
        <div className="macros-card">
          <div className="macros-card-title">KCAL ÚLTIMOS 7 DIAS</div>
          <ResponsiveContainer width="100%" height={140}>
            <BarChart data={historicoKcal}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" />
              <XAxis dataKey="name" tick={{ fill: "#64748b", fontSize: 10 }} />
              <YAxis tick={{ fill: "#64748b", fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  background: "#151a24",
                  border: "1px solid #ffffff0d",
                  borderRadius: 8,
                  color: "#f8fafc",
                  fontSize: 12,
                }}
                formatter={(v) => [`${v} kcal`]}
              />
              <ReferenceLine
                y={meta}
                stroke="#f59e0b66"
                strokeDasharray="4 4"
              />
              <Bar dataKey="kcal" radius={[4, 4, 0, 0]}>
                {historicoKcal.map((d, i) => (
                  <Cell
                    key={i}
                    fill={
                      d.kcal >= meta
                        ? "#10b981"
                        : d.kcal > 0
                          ? "#f59e0b"
                          : "#1f2533"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div style={{ fontSize: 11, color: "#f59e0b", marginTop: 4 }}>
            — meta: {meta.toLocaleString("pt-BR")} kcal
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}
