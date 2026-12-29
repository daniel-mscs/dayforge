import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { supabase } from "./lib/supabase";
import { salvou } from "./lib/salvou";
import Habitos from "./Habitos";
import Dieta from "./Dieta";
import Suplementos from "./Suplementos";
import {
  SkeletonStyle,
  SkeletonBox,
  SkeletonCard,
  SkeletonRow,
  SkeletonGrid,
} from "./lib/skeleton";
import Confetti from "react-confetti";
import { toast } from "./lib/toast";
import {
  Droplet,
  Scale,
  Flame,
  Zap,
  Footprints,
  Pill,
  Moon,
  ClipboardList,
  Salad,
  Dumbbell,
  Brain,
} from "lucide-react";
import {
  agendarResumoNoturno,
  agendarNotificacoesRotina,
} from "./lib/notifications";
import RegistroRapido from "./RegistroRapido";
import { FaculdadeHomeCard } from "./Faculdade";
import { InglesHomeCard } from "./Ingles";
import { PlanosHomeCard } from "./PlanosHome";
import { NotaRapidaHomeCard } from "./Notas";

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

function formatarData(date) {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().split("T")[0];
}

// Cache da Home: abre na hora com os dados da última visita e atualiza em
// segundo plano quando o Supabase responde.
const chaveCacheHome = (userId) => `df_home_cache_${userId}`;
function lerCacheHome(userId) {
  try {
    return JSON.parse(localStorage.getItem(chaveCacheHome(userId)));
  } catch {
    return null;
  }
}
function salvarCacheHome(userId, dados) {
  try {
    localStorage.setItem(chaveCacheHome(userId), JSON.stringify(dados));
  } catch {
    /* sem espaço / modo privado */
  }
}

// Dias seguidos com registro, contando de hoje para trás (hoje pode faltar)
function contarStreak(diasAtivos) {
  let s = 0;
  for (let i = 0; i < 400; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    if (diasAtivos.has(formatarData(d))) s++;
    else if (i > 0) break;
  }
  return s;
}

// Feriados nacionais fixos (mês/dia, mesmo todo ano)
const FERIADOS_FIXOS = [
  { mes: 1, dia: 1, nome: "Ano Novo" },
  { mes: 4, dia: 21, nome: "Tiradentes" },
  { mes: 5, dia: 1, nome: "Dia do Trabalho" },
  { mes: 9, dia: 7, nome: "Independência" },
  { mes: 10, dia: 12, nome: "N. Sra. Aparecida" },
  { mes: 11, dia: 2, nome: "Finados" },
  { mes: 11, dia: 15, nome: "Proclamação da República" },
  { mes: 12, dia: 25, nome: "Natal" },
];

// Algoritmo de Gauss/Anônimo pra calcular o domingo de Páscoa
function calcularPascoa(ano) {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}

function feriadosMoveis(ano) {
  const pascoa = calcularPascoa(ano);
  const somarDias = (data, dias) => {
    const d = new Date(data);
    d.setDate(d.getDate() + dias);
    return d;
  };
  return [
    { data: somarDias(pascoa, -47), nome: "Carnaval" },
    { data: somarDias(pascoa, -2), nome: "Sexta-feira Santa" },
    { data: pascoa, nome: "Páscoa" },
    { data: somarDias(pascoa, 60), nome: "Corpus Christi" },
  ];
}

function getFeriado(dataStr) {
  const d = new Date(dataStr + "T00:00:00");
  const fixo = FERIADOS_FIXOS.find(
    (f) => f.mes === d.getMonth() + 1 && f.dia === d.getDate(),
  );
  if (fixo) return fixo.nome;
  const moveis = feriadosMoveis(d.getFullYear());
  const movel = moveis.find((f) => formatarData(f.data) === dataStr);
  return movel ? movel.nome : null;
}

// Monta um calendário do mês atual, com os dias em ✅ que têm streak.
function gerarCalendarioMesStreak(diasAtivos) {
  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = hoje.getMonth();
  const primeiroDia = new Date(ano, mes, 1);
  const ultimoDia = new Date(ano, mes + 1, 0);
  const diasNoMes = ultimoDia.getDate();
  const offsetInicio = primeiroDia.getDay(); // 0 = domingo

  const celulas = [];
  for (let i = 0; i < offsetInicio; i++) celulas.push(null);
  for (let dia = 1; dia <= diasNoMes; dia++) {
    const dataStr = formatarData(new Date(ano, mes, dia));
    celulas.push({ dia, data: dataStr, ativo: diasAtivos.has(dataStr) });
  }

  const semanas = [];
  for (let i = 0; i < celulas.length; i += 7) {
    const semana = celulas.slice(i, i + 7);
    while (semana.length < 7) semana.push(null);
    semanas.push(semana);
  }

  const nomeMes = hoje.toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
  return { semanas, nomeMes };
}

function diasDesdeData(dataStr) {
  if (!dataStr) return null;
  return Math.floor((Date.now() - new Date(dataStr).getTime()) / 86400000);
}

function getDaysLeft() {
  const hoje = new Date();
  const fimAno = new Date(hoje.getFullYear(), 11, 31);
  const diasRestantes = Math.ceil((fimAno - hoje) / 86400000);
  const diaDoAno = Math.ceil(
    (hoje - new Date(hoje.getFullYear(), 0, 1)) / 86400000,
  );
  const totalDias = hoje.getFullYear() % 4 === 0 ? 366 : 365;
  return { diasRestantes, pct: Math.round((diaDoAno / totalDias) * 100) };
}

export default function Home({
  user,
  onIniciarTreino,
  treinando,
  treinoAtivo,
  divisao,
  onNavegar,
}) {
  // Lido uma vez ao montar; dados "do dia" só valem se o cache for de hoje
  const [cacheHome] = useState(() => lerCacheHome(user.id));
  const cacheDia =
    cacheHome?.dia === formatarData(new Date()) ? cacheHome : null;
  const [perfil, setPerfil] = useState(cacheHome?.perfil ?? null);
  const [historico, setHistorico] = useState(cacheHome?.historico ?? []);
  const [streak, setStreak] = useState(cacheHome?.streak ?? 0);
  const [streakDiasAtivos, setStreakDiasAtivos] = useState(
    () => new Set(cacheHome?.streakDias ?? []),
  );
  const [itensPendentes, setItensPendentes] = useState(
    cacheDia?.itensPendentes ?? [],
  );
  const [aguaHoje, setAguaHoje] = useState(
    cacheDia?.aguaHoje ?? { total: 0, meta: cacheHome?.aguaHoje?.meta ?? 2500 },
  );
  const [passosHoje, setPassosHoje] = useState(cacheDia?.passosHoje ?? null);
  const [passosMeta, setPassosMeta] = useState(cacheHome?.passosMeta ?? 10000);
  const [pesoHoje, setPesoHoje] = useState(cacheHome?.pesoHoje ?? null);
  const [pesoPrev, setPesoPrev] = useState(cacheHome?.pesoPrev ?? null);
  const [rotina, setRotina] = useState(cacheDia?.rotina ?? null);
  const [carregando, setCarregando] = useState(!cacheHome);
  const [frase, setFrase] = useState(cacheDia?.frase ?? null);
  const [mostrarHabitos, setMostrarHabitos] = useState(() => {
    return localStorage.getItem("home_mostrar_habitos") !== "false";
  });
  const [kcalHoje, setKcalHoje] = useState(cacheDia?.kcalHoje ?? 0);
  const [kcalMeta, setKcalMeta] = useState(cacheHome?.kcalMeta ?? 2000);
  const [kcalGasto, setKcalGasto] = useState(
    cacheDia?.kcalGasto ?? { treino: 0, passos: 0 },
  );
  const [humor, setHumor] = useState(cacheDia?.humor ?? null);
  const [sonoHoje, setSonoHoje] = useState(cacheDia?.sonoHoje ?? null);
  const [treinosSemana, setTreinosSemana] = useState(
    cacheHome?.treinosSemana ?? [],
  );
  const [salvandoHumor, setSalvandoHumor] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [statsAniversario, setStatsAniversario] = useState(null);
  const [easterEggAtivo, setEasterEggAtivo] = useState(false);
  const tapsEasterEgg = useRef({ count: 0, ultimoTap: 0 });
  const [resumoRotinaSemana, setResumoRotinaSemana] = useState([]);
  const [chaveSemanaRotina, setChaveSemanaRotina] = useState("");
  const [mostrarResumoRotina, setMostrarResumoRotina] = useState(true);
  const [resumoAtivado, setResumoAtivado] = useState(
    () => localStorage.getItem("df_resumo_rotina_ativado") !== "false",
  );

  const isNatal = (() => {
    const hoje = new Date();
    return hoje.getDate() === 25 && hoje.getMonth() === 11;
  })();

  const isAnoNovo = (() => {
    const hoje = new Date();
    return hoje.getDate() === 1 && hoje.getMonth() === 0;
  })();

  const isAniversario = (() => {
    if (!perfil?.data_nascimento) return false;
    const nasc = new Date(perfil.data_nascimento + "T00:00:00");
    const hoje = new Date();
    return (
      nasc.getDate() === hoje.getDate() && nasc.getMonth() === hoje.getMonth()
    );
  })();

  const idadeAniversario = (() => {
    if (!perfil?.data_nascimento) return null;
    const nasc = new Date(perfil.data_nascimento + "T00:00:00");
    const hoje = new Date();
    let idade = hoje.getFullYear() - nasc.getFullYear();
    if (
      hoje.getMonth() < nasc.getMonth() ||
      (hoje.getMonth() === nasc.getMonth() && hoje.getDate() < nasc.getDate())
    )
      idade--;
    return idade;
  })();

  useEffect(() => {
    if (isAniversario) {
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 8000);
      buscarStatsAniversario();
    }
    if (isNatal || isAnoNovo) {
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 8000);
    }
  }, [isAniversario, isNatal, isAnoNovo]);

  const buscarStatsAniversario = async () => {
    const anoAtual = new Date().getFullYear();
    const inicioAno = `${anoAtual}-01-01`;

    const [
      { data: treinos },
      { data: habitos },
      { data: agua },
      { data: passos },
      { data: pesoInicio },
      { data: pesoFim },
      { data: sono },
      { data: macros },
    ] = await Promise.all([
      supabase
        .from("treinos_finalizados")
        .select("id, tempo_segundos, kcal")
        .eq("user_id", user.id)
        .gte("created_at", new Date(inicioAno + "T00:00:00").toISOString()),
      supabase
        .from("habitos_registro")
        .select("data")
        .eq("user_id", user.id)
        .eq("concluido", true)
        .gte("data", inicioAno),
      supabase
        .from("agua_registro")
        .select("ml")
        .eq("user_id", user.id)
        .gte("data", inicioAno),
      supabase
        .from("passos_registro")
        .select("passos")
        .eq("user_id", user.id)
        .gte("data", inicioAno),
      supabase
        .from("peso_registro")
        .select("peso")
        .eq("user_id", user.id)
        .gte("data", inicioAno)
        .order("data", { ascending: true })
        .limit(1),
      supabase
        .from("peso_registro")
        .select("peso")
        .eq("user_id", user.id)
        .order("data", { ascending: false })
        .limit(1),
      supabase
        .from("sono_registro")
        .select("dormiu, acordou")
        .eq("user_id", user.id)
        .gte("data", inicioAno),
      supabase
        .from("macros_registro")
        .select("kcal, prot")
        .eq("user_id", user.id)
        .gte("data", inicioAno),
    ]);

    const totalTreinos = treinos?.length || 0;
    const totalMinTreino = Math.round(
      (treinos || []).reduce((s, t) => s + (t.tempo_segundos || 0), 0) / 60,
    );
    const totalHorasTreino = Math.round(totalMinTreino / 60);
    const totalKcalTreino = (treinos || []).reduce(
      (s, t) => s + (t.kcal || 0),
      0,
    );
    const totalHabitos = habitos?.length || 0;
    const totalAguaL = Math.round(
      (agua || []).reduce((s, r) => s + r.ml, 0) / 1000,
    );
    const totalPassos = (passos || []).reduce((s, r) => s + r.passos, 0);
    const totalKmPassos = Math.round(totalPassos * 0.0008);

    const pesoInicioVal = pesoInicio?.[0]?.peso
      ? Number(pesoInicio[0].peso)
      : null;
    const pesoFimVal = pesoFim?.[0]?.peso ? Number(pesoFim[0].peso) : null;
    const diffPesoAno =
      pesoInicioVal && pesoFimVal
        ? (pesoFimVal - pesoInicioVal).toFixed(1)
        : null;

    const mediaHorasSono = (() => {
      if (!sono || sono.length === 0) return null;
      const total = sono.reduce((s, r) => {
        if (!r.dormiu || !r.acordou) return s;
        const [hD, mD] = r.dormiu.split(":").map(Number);
        const [hA, mA] = r.acordou.split(":").map(Number);
        let min = hA * 60 + mA - (hD * 60 + mD);
        if (min < 0) min += 24 * 60;
        return s + min / 60;
      }, 0);
      return (total / sono.length).toFixed(1);
    })();

    const totalProtg = Math.round(
      (macros || []).reduce((s, r) => s + (Number(r.prot) || 0), 0),
    );

    setStatsAniversario({
      totalTreinos,
      totalHorasTreino,
      totalKcalTreino,
      totalHabitos,
      totalAguaL,
      totalKmPassos,
      diffPesoAno,
      mediaHorasSono,
      totalProtg,
    });
  };

  const [editandoHome, setEditandoHome] = useState(false);
  const [blocos, setBlocos] = useState(() => {
    const saved = localStorage.getItem("home_blocos");
    if (saved) {
      const parsed = JSON.parse(saved);
      // Migra blocos antigos
      const temPassosSupl = parsed.find((b) => b.id === "passos_supl");
      if (!temPassosSupl) {
        localStorage.removeItem("home_blocos");
        return null;
      }
      const temHumor = parsed.find((b) => b.id === "humor");
      if (!temHumor) {
        const novo = [
          ...parsed,
          { id: "humor", label: "Humor + Energia", visivel: true },
          { id: "sono", label: "Sono", visivel: true },
        ];
        localStorage.setItem("home_blocos", JSON.stringify(novo));
        return novo;
      }
      const temSono = parsed.find((b) => b.id === "sono");
      if (!temSono) {
        const novo = [...parsed, { id: "sono", label: "Sono", visivel: true }];
        localStorage.setItem("home_blocos", JSON.stringify(novo));
        return novo;
      }
      if (!parsed.find((b) => b.id === "faculdade")) {
        const novo = [
          { id: "faculdade", label: "Faculdade", visivel: true },
          ...parsed,
        ];
        localStorage.setItem("home_blocos", JSON.stringify(novo));
        return novo;
      }
      if (!parsed.find((b) => b.id === "ingles")) {
        const novo = [
          { id: "ingles", label: "Inglês do dia", visivel: true },
          ...parsed,
        ];
        localStorage.setItem("home_blocos", JSON.stringify(novo));
        return novo;
      }
      if (!parsed.find((b) => b.id === "planos")) {
        const novo = [
          ...parsed,
          { id: "planos", label: "Planos", visivel: true },
        ];
        localStorage.setItem("home_blocos", JSON.stringify(novo));
        return novo;
      }
      if (!parsed.find((b) => b.id === "notas")) {
        const novo = [
          ...parsed,
          { id: "notas", label: "Nota rápida", visivel: true },
        ];
        localStorage.setItem("home_blocos", JSON.stringify(novo));
        return novo;
      }
      const temStreak = parsed.find((b) => b.id === "streak");
      if (!temStreak) {
        const novo = [
          ...parsed,
          { id: "streak", label: "Calendário de Streak", visivel: true },
        ];
        localStorage.setItem("home_blocos", JSON.stringify(novo));
        return novo;
      }
      return parsed;
    }
    return [
      { id: "tarefas", label: "Tarefas", visivel: true },
      { id: "faculdade", label: "Faculdade", visivel: true },
      { id: "ingles", label: "Inglês do dia", visivel: true },
      { id: "cards", label: "Água + Peso", visivel: true },
      { id: "kcal", label: "Kcal + Saldo", visivel: true },
      { id: "refeicao", label: "Refeição", visivel: true },
      { id: "passos_supl", label: "Passos + Suplementos", visivel: true },
      { id: "habitos", label: "Hábitos", visivel: true },
      { id: "humor", label: "Humor + Energia", visivel: true },
      { id: "sono", label: "Sono", visivel: true },
      { id: "treino_semana", label: "Semana de Treino", visivel: true },
      { id: "streak", label: "Calendário de Streak", visivel: true },
      { id: "planos", label: "Planos", visivel: true },
      { id: "notas", label: "Nota rápida", visivel: true },
    ];
  });

  const hoje = formatarData(new Date());
  const buscarFrase = useCallback(async () => {
    const { data } = await supabase.from("frases").select("texto, autor");
    if (data && data.length > 0) {
      const idx = Math.floor(Math.random() * data.length);
      setFrase(data[idx]);
    }
  }, []);

  useEffect(() => {
    if (!cacheDia?.frase) buscarFrase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buscarFrase]);

  // Tudo em UMA rodada paralela (antes eram ~6 etapas em sequência).
  // Não mostra mais o esqueleto: os dados em cache ficam na tela até chegar a resposta.
  const carregar = useCallback(async () => {
    const hoje = formatarData(new Date());
    const noventaDiasAtras = new Date();
    noventaDiasAtras.setDate(noventaDiasAtras.getDate() - 95);
    const inicioSemana = (() => {
      const d = new Date();
      const diaSemanaNum = d.getDay(); // 0 = domingo
      const offsetSegunda = diaSemanaNum === 0 ? -6 : 1 - diaSemanaNum;
      d.setDate(d.getDate() + offsetSegunda);
      return formatarData(d);
    })();

    const [
      { data: p },
      { data: h },
      { data: aguaRegs },
      { data: aguaMeta },
      { data: pesoRegs },
      { data: passosData },
      { data: passosMetaData },
      { data: macrosData },
      { data: macrosMetaData },
      { data: treinoHoje },
      { data: humorHoje },
      { data: sonoHoje },
      { data: gastosHojeData },
      ,
      { data: streakDias },
      rotinaHoje,
      { data: treinosSemanaDados },
    ] = await Promise.all([
      supabase.from("perfil").select("*").eq("user_id", user.id).single(),
      supabase
        .from("treinos_finalizados")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("agua_registro")
        .select("ml")
        .eq("user_id", user.id)
        .eq("data", hoje),
      supabase
        .from("agua_meta")
        .select("meta_ml")
        .eq("user_id", user.id)
        .single(),
      supabase
        .from("peso_registro")
        .select("*")
        .eq("user_id", user.id)
        .order("data", { ascending: false })
        .limit(2),
      supabase
        .from("passos_registro")
        .select("passos")
        .eq("user_id", user.id)
        .eq("data", hoje)
        .single(),
      supabase
        .from("passos_meta")
        .select("meta_passos")
        .eq("user_id", user.id)
        .single(),
      supabase
        .from("macros_registro")
        .select("kcal")
        .eq("user_id", user.id)
        .eq("data", hoje),
      supabase
        .from("macros_meta")
        .select("meta_kcal")
        .eq("user_id", user.id)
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
        .from("humor_registro")
        .select("*")
        .eq("user_id", user.id)
        .eq("data", hoje)
        .single(),
      supabase
        .from("sono_registro")
        .select("*")
        .eq("user_id", user.id)
        .eq("data", hoje)
        .single(),
      supabase
        .from("financeiro_gastos")
        .select("valor")
        .eq("user_id", user.id)
        .eq("mes", new Date().getMonth())
        .eq("ano", new Date().getFullYear())
        .eq("data", hoje),
      supabase
        .from("streak_registro")
        .upsert({ user_id: user.id, data: hoje }, { onConflict: "user_id,data" }),
      supabase
        .from("streak_registro")
        .select("data")
        .eq("user_id", user.id)
        .gte("data", formatarData(noventaDiasAtras)),
      // Rotina de hoje + tarefas encadeadas, sem travar as outras consultas
      supabase
        .from("rotina_dias")
        .select("id,data")
        .eq("user_id", user.id)
        .eq("data", hoje)
        .maybeSingle()
        .then(async ({ data: dia }) => {
          if (!dia) return null;
          const { data: tarefas } = await supabase
            .from("rotina_tarefas")
            .select("*")
            .eq("dia_id", dia.id)
            .order("ordem", { ascending: true });
          return { dia, tarefas: tarefas || [] };
        }),
      supabase
        .from("treinos_finalizados")
        .select("treino, created_at")
        .eq("user_id", user.id)
        .gte("created_at", new Date(inicioSemana + "T00:00:00").toISOString()),
    ]);
    if (p) setPerfil(p);
    if (h) setHistorico(h);

    const diasAtivos = new Set((streakDias || []).map((r) => r.data));
    diasAtivos.add(hoje);
    setStreakDiasAtivos(diasAtivos);
    setStreak(contarStreak(diasAtivos));

    const totalAgua = (aguaRegs || []).reduce((s, r) => s + r.ml, 0);
    setAguaHoje({ total: totalAgua, meta: aguaMeta?.meta_ml || 2500 });

    if (passosData) setPassosHoje(passosData.passos);
    if (passosMetaData) setPassosMeta(passosMetaData.meta_passos);
    const totalKcal = (macrosData || []).reduce((s, r) => s + r.kcal, 0);
    setKcalHoje(totalKcal);
    if (macrosMetaData) setKcalMeta(macrosMetaData.meta_kcal);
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
    const kcalPassosGasto = Math.round((passosData?.passos || 0) * 0.04);
    setKcalGasto({ treino: kcalTreino, passos: kcalPassosGasto });

    if (pesoRegs && pesoRegs.length > 0) {
      setPesoHoje(pesoRegs[0]);
      setPesoPrev(pesoRegs[1] || null);
    }

    if (rotinaHoje) {
      setRotina(rotinaHoje);
      const agrupadoPorPeriodo = {};
      rotinaHoje.tarefas.forEach((t) => {
        const p = t.periodo || "Manhã";
        if (!agrupadoPorPeriodo[p]) agrupadoPorPeriodo[p] = [];
        agrupadoPorPeriodo[p].push(t);
      });
      agendarNotificacoesRotina(agrupadoPorPeriodo);
    }

    if (humorHoje) setHumor(humorHoje);
    if (sonoHoje) setSonoHoje(sonoHoje);

    setTreinosSemana(treinosSemanaDados || []);
    setCarregando(false);

    const pendencias = [];
    if (totalAgua === 0) pendencias.push({ id: "agua", label: "Água" });
    if (!passosData?.passos) pendencias.push({ id: "passos", label: "Passos" });
    if (!sonoHoje) pendencias.push({ id: "sono", label: "Sono" });
    setItensPendentes(pendencias);

    const gastosHoje = (gastosHojeData || []).reduce(
      (s, r) => s + Number(r.valor),
      0,
    );

    agendarResumoNoturno({
      treinou: kcalTreino > 0,
      kcalTreino,
      aguaMl: totalAgua,
      aguaMeta: aguaMeta?.meta_ml || 2500,
      sonoOk: !!sonoHoje,
      gastosHoje,
    });
  }, [user.id]);



  // Mantém o cache da Home em dia (inclusive após marcar tarefa, humor etc.)
  useEffect(() => {
    if (carregando) return;
    salvarCacheHome(user.id, {
      dia: formatarData(new Date()),
      perfil,
      historico,
      streak,
      streakDias: [...streakDiasAtivos],
      itensPendentes,
      aguaHoje,
      passosHoje,
      passosMeta,
      pesoHoje,
      pesoPrev,
      rotina,
      frase,
      kcalHoje,
      kcalMeta,
      kcalGasto,
      humor,
      sonoHoje,
      treinosSemana,
    });
  }, [
    carregando, user.id, perfil, historico, streak, streakDiasAtivos,
    itensPendentes, aguaHoje, passosHoje, passosMeta, pesoHoje, pesoPrev,
    rotina, frase, kcalHoje, kcalMeta, kcalGasto, humor, sonoHoje, treinosSemana,
  ]);

  // Botão +: atualiza os cards na hora, antes do Supabase responder
  const aplicarRegistroRapido = useCallback(
    (tipo, valor) => {
      const hoje = formatarData(new Date());
      if (tipo === "agua") {
        setAguaHoje((a) => ({ ...a, total: a.total + valor }));
        setItensPendentes((itens) => itens.filter((i) => i.id !== "agua"));
      } else if (tipo === "peso") {
        if (pesoHoje?.data === hoje) {
          setPesoHoje({ ...pesoHoje, peso: valor });
        } else {
          setPesoPrev(pesoHoje);
          setPesoHoje({ data: hoje, peso: valor });
        }
      } else if (tipo === "kcal") {
        setKcalHoje((k) => k + valor);
      }
    },
    [pesoHoje],
  );

  useEffect(() => {
    carregar();
  }, [carregar]);

  const buscarResumoSemanaRotina = useCallback(async () => {
    const hojeDate = new Date();
    const diaSemanaNum = hojeDate.getDay(); // 0 = domingo
    const offsetSegunda = diaSemanaNum === 0 ? -6 : 1 - diaSemanaNum;
    const segunda = new Date(hojeDate);
    segunda.setDate(hojeDate.getDate() + offsetSegunda);
    const datasSemana = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(segunda);
      d.setDate(segunda.getDate() + i);
      return formatarData(d);
    });
    const chave = datasSemana[0];
    setChaveSemanaRotina(chave);

    const { data: diasSemana } = await supabase
      .from("rotina_dias")
      .select("id,data")
      .eq("user_id", user.id)
      .in("data", datasSemana);
    if (!diasSemana || diasSemana.length === 0) return;

    const ids = diasSemana.map((d) => d.id);
    const { data: tarefasSemana } = await supabase
      .from("rotina_tarefas")
      .select("dia_id, periodo, texto, ordem")
      .in("dia_id", ids);

    const NOMES_DIA = [
      "Domingo",
      "Segunda",
      "Terça",
      "Quarta",
      "Quinta",
      "Sexta",
      "Sábado",
    ];
    const ORDEM_PERIODO = { Acordar: 0, Manhã: 1, Tarde: 2, Noite: 3 };
    const resumo = datasSemana.map((data) => {
      const dia = diasSemana.find((d) => d.data === data);
      const tarefasDoDia = dia
        ? (tarefasSemana || [])
            .filter((t) => t.dia_id === dia.id)
            .sort(
              (a, b) =>
                (ORDEM_PERIODO[a.periodo] ?? 9) -
                  (ORDEM_PERIODO[b.periodo] ?? 9) ||
                (a.ordem ?? 0) - (b.ordem ?? 0),
            )
        : [];
      const nomeDia = NOMES_DIA[new Date(data + "T00:00:00").getDay()];
      const diaSemanaNum2 = new Date(data + "T00:00:00").getDay();
      return {
        data,
        nomeDia,
        tarefas: tarefasDoDia,
        fimDeSemana: diaSemanaNum2 === 0 || diaSemanaNum2 === 6,
        feriado: getFeriado(data),
      };
    });
    const resumoComExtras = resumo.map((d) => ({
      ...d,
      extras: d.tarefas,
    }));

    setResumoRotinaSemana(resumoComExtras);
  }, [user.id]);

  useEffect(() => {
    buscarResumoSemanaRotina();
  }, [buscarResumoSemanaRotina]);

  const alternarResumoRotina = () => {
    const novo = !resumoAtivado;
    setResumoAtivado(novo);
    localStorage.setItem("df_resumo_rotina_ativado", novo ? "true" : "false");
  };

  const fecharResumoRotina = () => {
    localStorage.setItem(
      `home_resumo_rotina_oculto_${chaveSemanaRotina}`,
      "true",
    );
    setMostrarResumoRotina(false);
  };



  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 5 },
    }),
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = blocos.findIndex((b) => b.id === active.id);
    const newIndex = blocos.findIndex((b) => b.id === over.id);
    const novosBlocos = arrayMove(blocos, oldIndex, newIndex);
    setBlocos(novosBlocos);
    localStorage.setItem("home_blocos", JSON.stringify(novosBlocos));
  };

  const toggleVisivel = (id) => {
    const novosBlocos = blocos.map((b) =>
      b.id === id ? { ...b, visivel: !b.visivel } : b,
    );
    setBlocos(novosBlocos);
    localStorage.setItem("home_blocos", JSON.stringify(novosBlocos));
  };

  const toggleTarefa = async (tarefa) => {
    const marcar = (concluida) =>
      setRotina((prev) => ({
        ...prev,
        tarefas: prev.tarefas.map((t) => (t.id === tarefa.id ? { ...t, concluida } : t)),
      }));
    marcar(!tarefa.concluida);
    const gravou = await salvou(
      supabase.from("rotina_tarefas").update({ concluida: !tarefa.concluida }).eq("id", tarefa.id),
    );
    if (!gravou) marcar(tarefa.concluida);
  };

  const nome = perfil?.nome
    ? perfil.nome.split(" ")[0]
    : user.email.split("@")[0];
  const { diasRestantes, pct: pctAno } = getDaysLeft();
  const pctAgua = Math.min(
    100,
    Math.round((aguaHoje.total / aguaHoje.meta) * 100),
  );
  const diffPeso =
    pesoHoje && pesoPrev
      ? (Number(pesoHoje.peso) - Number(pesoPrev.peso)).toFixed(1)
      : null;

  const PERIODOS = ["Acordar", "Manhã", "Tarde", "Noite"];
  const tarefasPorPeriodo = rotina
    ? PERIODOS.reduce((acc, p) => {
        const itens = rotina.tarefas.filter((t) => t.periodo === p && t.texto);
        if (itens.length > 0) acc[p] = itens;
        return acc;
      }, {})
    : {};
  const temTarefas = Object.keys(tarefasPorPeriodo).length > 0;

  const salvarHumor = async (campo, val) => {
    setSalvandoHumor(true);
    const atual = humor || {};
    const payload = {
      user_id: user.id,
      data: hoje,
      humor: atual.humor || null,
      energia: atual.energia || null,
      [campo]: val,
    };
    const { data, error } = await supabase
      .from("humor_registro")
      .upsert(payload, { onConflict: "user_id,data" })
      .select()
      .single();
    if (!error && data) setHumor(data);
    setSalvandoHumor(false);
  };
  if (carregando)
    return (
      <div className="home-section">
        <SkeletonStyle />
        <SkeletonCard style={{ height: 70 }}>
          <SkeletonBox width="50%" height={20} />
          <SkeletonBox width="35%" height={13} />
        </SkeletonCard>
        <SkeletonCard>
          <SkeletonBox height={40} radius={99} />
        </SkeletonCard>
        <SkeletonGrid cols={2} gap={10}>
          <SkeletonCard style={{ margin: 0 }}>
            <SkeletonBox width={32} height={32} radius={99} />
            <SkeletonBox width="60%" height={13} />
            <SkeletonBox height={8} radius={99} />
          </SkeletonCard>
          <SkeletonCard style={{ margin: 0 }}>
            <SkeletonBox width={32} height={32} radius={99} />
            <SkeletonBox width="60%" height={13} />
            <SkeletonBox height={8} radius={99} />
          </SkeletonCard>
        </SkeletonGrid>
        <SkeletonCard>
          <SkeletonBox width="45%" height={11} />
          {[1, 2, 3].map((i) => (
            <SkeletonBox key={i} height={36} radius={8} />
          ))}
        </SkeletonCard>
      </div>
    );

  return (
    <div className="home-section">
      {/* Saudação + streak */}
      <div className="home-header">
        <div>
          <h2
            className="home-greeting"
            onClick={() => {
              const agora = Date.now();
              const t = tapsEasterEgg.current;
              if (agora - t.ultimoTap > 2500) t.count = 0;
              t.count += 1;
              t.ultimoTap = agora;
              if (t.count >= 7) {
                t.count = 0;
                const mensagens = [
                  "🔨 A bigorna reconhece sua persistência!",
                  "🔥 Segredo da forja desbloqueado!",
                  "⚒️ Nem todo mundo acha isso. Parabéns!",
                  "🧱 Tijolo por tijolo, até os easter eggs.",
                ];
                toast(
                  mensagens[Math.floor(Math.random() * mensagens.length)],
                  "success",
                  4000,
                );
                setEasterEggAtivo(true);
                setTimeout(() => setEasterEggAtivo(false), 4000);
              }
            }}
            style={{ cursor: "default", userSelect: "none" }}
          >
            {getGreeting()}, {nome}!
          </h2>
          <p className="home-date">
            {new Date().toLocaleDateString("pt-BR", {
              weekday: "long",
              day: "2-digit",
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>
        {streak > 0 && (
          <div
            className="home-streak"
            style={{ display: "flex", alignItems: "center", gap: 5 }}
          >
            <Flame
              size={14}
              color="#f97316"
              strokeWidth={2.5}
              fill="#f97316"
              style={{
                filter: "drop-shadow(0 0 6px rgba(249,115,22,0.8))",
              }}
            />
            {streak} dia{streak > 1 ? "s" : ""}
          </div>
        )}
      </div>

      {itensPendentes.length > 0 && (
        <div
          style={{
            background: "rgba(245,158,11,0.08)",
            border: "1px solid rgba(245,158,11,0.25)",
            borderRadius: 14,
            padding: "12px 14px",
            marginBottom: 14,
          }}
        >
          <div
            style={{
              fontSize: 12,
              fontWeight: 800,
              color: "#f59e0b",
              marginBottom: 8,
            }}
          >
            📋 Falta preencher hoje
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {itensPendentes.map((item) => (
              <button
                key={item.id}
                onClick={() => onNavegar(item.id)}
                style={{
                  background: "rgba(245,158,11,0.12)",
                  border: "1px solid rgba(245,158,11,0.3)",
                  borderRadius: 10,
                  color: "#fbbf24",
                  fontSize: 12,
                  fontWeight: 700,
                  padding: "7px 12px",
                  cursor: "pointer",
                }}
              >
                {item.label} →
              </button>
            ))}
          </div>
        </div>
      )}

      {easterEggAtivo && (
        <Confetti
          width={window.innerWidth}
          height={window.innerHeight}
          numberOfPieces={180}
          recycle={false}
          gravity={0.25}
        />
      )}

      {/* Confete aniversário */}
      {showConfetti && (
        <Confetti
          width={window.innerWidth}
          height={window.innerHeight}
          recycle={false}
          numberOfPieces={300}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            zIndex: 9999,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Card aniversário */}
      {isAniversario && (
        <div
          className="birthday-card"
          style={{
            background: "#151a24",
            border: "1px solid #f59e0b55",
            borderRadius: 16,
            padding: "20px",
            animation: "fadeInUp 0.4s ease",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {/* Header */}
          <div style={{ textAlign: "center", marginBottom: 20 }}>
            <div style={{ fontSize: 44, marginBottom: 8 }}>🎂</div>
            <div style={{ fontSize: 18, marginBottom: 4 }}>
              <span className="birthday-star">⭐</span>
              <span className="birthday-star">✨</span>
              <span className="birthday-star">🌟</span>
              <span className="birthday-star">✨</span>
            </div>
            <div
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: "#f8fafc",
                marginBottom: 4,
              }}
            >
              Feliz aniversário, {nome}!
            </div>
            <div style={{ fontSize: 14, color: "#94a3b8" }}>
              Hoje você completa {idadeAniversario} anos! 🎉
            </div>
          </div>

          {/* Stats do ano */}
          {statsAniversario && (
            <>
              <div
                style={{
                  fontSize: 10,
                  color: "#f59e0b",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  marginBottom: 12,
                  textAlign: "center",
                }}
              >
                SEU ANO EM NÚMEROS 🏆
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 8,
                  marginBottom: 16,
                }}
              >
                {[
                  {
                    icon: "🏋️",
                    label: "Treinos",
                    val: statsAniversario.totalTreinos,
                    sub: `${statsAniversario.totalHorasTreino}h de treino`,
                  },
                  {
                    icon: "✅",
                    label: "Hábitos",
                    val: statsAniversario.totalHabitos,
                    sub: "check-ins no ano",
                  },
                  {
                    icon: "💧",
                    label: "Água",
                    val: `${statsAniversario.totalAguaL}L`,
                    sub: "consumidos no ano",
                  },
                  {
                    icon: "👟",
                    label: "Passos",
                    val: `~${statsAniversario.totalKmPassos}km`,
                    sub: "percorridos",
                  },
                  statsAniversario.diffPesoAno !== null && {
                    icon: "⚖️",
                    label: "Peso",
                    val: `${Number(statsAniversario.diffPesoAno) < 0 ? "" : "+"}${statsAniversario.diffPesoAno}kg`,
                    sub:
                      Number(statsAniversario.diffPesoAno) < 0
                        ? "perdidos no ano 🔥"
                        : "ganhos no ano 💪",
                    cor:
                      Number(statsAniversario.diffPesoAno) < 0
                        ? "#10b981"
                        : "#6366f1",
                  },
                  statsAniversario.mediaHorasSono && {
                    icon: "😴",
                    label: "Sono",
                    val: `${statsAniversario.mediaHorasSono}h`,
                    sub: "média por noite",
                  },
                ]
                  .filter(Boolean)
                  .map((s, i) => (
                    <div
                      key={i}
                      style={{
                        background: "#1f2533",
                        borderRadius: 12,
                        padding: "12px 14px",
                        display: "flex",
                        gap: 10,
                        alignItems: "center",
                      }}
                    >
                      <div style={{ fontSize: 22, flexShrink: 0 }}>
                        {s.icon}
                      </div>
                      <div>
                        <div
                          style={{
                            fontSize: 9,
                            color: "#64748b",
                            fontWeight: 800,
                            letterSpacing: "0.06em",
                          }}
                        >
                          {s.label.toUpperCase()}
                        </div>
                        <div
                          style={{
                            fontSize: 16,
                            fontWeight: 700,
                            color: s.cor || "#f8fafc",
                          }}
                        >
                          {s.val}
                        </div>
                        <div style={{ fontSize: 10, color: "#475569" }}>
                          {s.sub}
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </>
          )}

          {/* Mensagem */}
          <div
            style={{
              background: "#f59e0b15",
              border: "1px solid #f59e0b33",
              borderRadius: 10,
              padding: "12px 14px",
              fontSize: 13,
              color: "#f59e0b",
              fontStyle: "italic",
              textAlign: "center",
              lineHeight: 1.6,
            }}
          >
            "Que cada treino, cada hábito e cada conquista deste novo ano seja
            mais forte que o anterior. Bora forjar mais um ano incrível!"
          </div>
        </div>
      )}

      {/* Card resumo semanal da Rotina */}
      {mostrarResumoRotina &&
        resumoRotinaSemana.some((d) => d.tarefas.length > 0) && (
          <div
            style={{
              background: "#151a24",
              border: "1px solid #6366f155",
              borderRadius: 16,
              padding: "18px 20px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 800, color: "#f8fafc" }}>
                📋 Resumo da semana
              </div>
              <button
                onClick={alternarResumoRotina}
                role="switch"
                aria-checked={resumoAtivado}
                aria-label="Ativar ou desativar o resumo da semana"
                style={{
                  width: 46,
                  height: 26,
                  borderRadius: 99,
                  border: "none",
                  flexShrink: 0,
                  background: resumoAtivado ? "#6366f1" : "#334155",
                  position: "relative",
                  cursor: "pointer",
                  transition: "background 0.2s",
                }}
              >
                <div
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: "50%",
                    background: "#fff",
                    position: "absolute",
                    top: 3,
                    left: resumoAtivado ? 23 : 3,
                    transition: "left 0.2s",
                  }}
                />
              </button>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              {(resumoAtivado ? resumoRotinaSemana : []).map((d) => {
                const isHoje = d.data === formatarData(new Date());
                const textos = d.extras.map((t) => t.texto).filter(Boolean);
                const cor = d.feriado
                  ? "#ef4444"
                  : isHoje
                    ? "#818cf8"
                    : d.fimDeSemana
                      ? "#f59e0b"
                      : "#64748b";
                return (
                  <div
                    key={d.data}
                    style={{
                      padding: "8px 10px",
                      borderBottom: "1px solid #ffffff08",
                      background: d.feriado
                        ? "rgba(239,68,68,0.06)"
                        : "transparent",
                      borderRadius: d.feriado ? 8 : 0,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 6,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          color: cor,
                          textTransform: "uppercase",
                        }}
                      >
                        {isHoje ? "Hoje" : d.nomeDia.slice(0, 3)}
                      </span>
                      {d.feriado && (
                        <span
                          style={{
                            display: "inline-block",
                            background: "rgba(239,68,68,0.15)",
                            border: "1px solid rgba(239,68,68,0.3)",
                            color: "#ef4444",
                            fontSize: 10,
                            fontWeight: 800,
                            padding: "2px 7px",
                            borderRadius: 6,
                            textTransform: "uppercase",
                          }}
                        >
                          🎉 {d.feriado}
                        </span>
                      )}
                    </div>
                    {textos.length ? (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 4,
                          paddingLeft: 4,
                        }}
                      >
                        {textos.map((texto, i) => (
                          <div
                            key={i}
                            style={{
                              display: "flex",
                              gap: 6,
                              fontSize: 12,
                              color: "#cbd5e1",
                              lineHeight: 1.4,
                            }}
                          >
                            <span style={{ color: "#6366f1" }}>•</span>
                            <span>{texto}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div
                        style={{
                          fontSize: 12,
                          color: "#475569",
                          paddingLeft: 4,
                        }}
                      >
                        Nada planejado ainda
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

      {/* Card Natal */}
      {isNatal && (
        <div
          style={{
            background: "#151a24",
            border: "1px solid #10b98155",
            borderRadius: 16,
            padding: "20px",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 44, marginBottom: 8 }}>🎄</div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 700,
              color: "#f8fafc",
              marginBottom: 6,
            }}
          >
            Feliz Natal, {nome}!
          </div>
          <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 14 }}>
            Que esse dia seja de descanso, família e muita energia pra continuar
            forjando! 🎁
          </div>
          <div
            style={{
              background: "#10b98115",
              border: "1px solid #10b98133",
              borderRadius: 10,
              padding: "12px 14px",
              fontSize: 13,
              color: "#10b981",
              fontStyle: "italic",
              lineHeight: 1.6,
            }}
          >
            "O descanso faz parte do processo. Aproveita o Natal — amanhã a
            bigorna te espera."
          </div>
        </div>
      )}

      {/* Card Ano Novo */}
      {isAnoNovo && (
        <div
          style={{
            background: "#151a24",
            border: "1px solid #6366f155",
            borderRadius: 16,
            padding: "20px",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 44, marginBottom: 8 }}>🎆</div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 700,
              color: "#f8fafc",
              marginBottom: 6,
            }}
          >
            Feliz {new Date().getFullYear()}, {nome}!
          </div>
          <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 14 }}>
            Novo ano, nova rotina, novos recordes. Bora forjar mais um ano
            incrível! 🔥
          </div>
          <div
            style={{
              background: "#6366f115",
              border: "1px solid #6366f133",
              borderRadius: 10,
              padding: "12px 14px",
              fontSize: 13,
              color: "#6366f1",
              fontStyle: "italic",
              lineHeight: 1.6,
            }}
          >
            "Cada dia 1 de janeiro é uma bigorna nova. O que você vai forjar
            nesse ano?"
          </div>
        </div>
      )}

      {/* Banner stats fim de semana */}
      {(() => {
        const dow = new Date().getDay();
        if (dow !== 0 && dow !== 6) return null;
        return (
          <div className="home-stats-banner" onClick={() => onNavegar("stats")}>
            <span>📊</span>
            <div>
              <div className="home-stats-banner-title">
                Resumo da semana disponível!
              </div>
              <div className="home-stats-banner-sub">
                Veja onde acertou e onde pode melhorar →
              </div>
            </div>
          </div>
        );
      })()}

      {/* Frase motivacional */}
      {frase && (
        <div className="home-frase">
          <span>"{frase.texto}"</span>
          {frase.autor && (
            <span className="home-frase-autor">— {frase.autor}</span>
          )}
        </div>
      )}

      {/* Contador fim do ano */}
      <div className="home-countdown">
        <span className="home-countdown-icon">⏳</span>
        <div className="home-countdown-body">
          <div className="home-countdown-dias">{diasRestantes} dias</div>
          <div className="home-countdown-label">
            restam até o fim de {new Date().getFullYear()} · {pctAno}% do ano
            passou
          </div>
          <div className="home-countdown-bar-bg">
            <div
              className="home-countdown-bar-fill"
              style={{ width: `${pctAno}%` }}
            />
          </div>
        </div>
      </div>

      {/* Botão personalizar */}
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button
          onClick={() => setEditandoHome(!editandoHome)}
          style={{
            background: editandoHome ? "#6366f1" : "none",
            border: "1px solid #ffffff0d",
            borderRadius: 8,
            color: editandoHome ? "#fff" : "#64748b",
            fontSize: 11,
            padding: "5px 12px",
            cursor: "pointer",
          }}
        >
          {editandoHome ? "✓ Concluir" : "✏️ Personalizar"}
        </button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={blocos.map((b) => b.id)}
          strategy={rectSortingStrategy}
        >
          <div className={`home-blocos ${editandoHome ? "editando" : ""}`}>
          {blocos.map((bloco) => (
            <BlocoArrastavel
              key={bloco.id}
              bloco={bloco}
              editando={editandoHome}
              onToggleVisivel={toggleVisivel}
            >
              {bloco.id === "tarefas" && (
                <div className="home-card">
                  <div className="home-section-title">TAREFAS DE HOJE</div>
                  {!temTarefas ? (
                    <p
                      style={{
                        fontSize: 13,
                        color: "#475569",
                        textAlign: "center",
                        padding: "8px 0",
                      }}
                    >
                      Nenhuma tarefa para hoje. Gere sua rotina! 📋
                    </p>
                  ) : (
                    Object.entries(tarefasPorPeriodo).map(
                      ([periodo, itens]) => (
                        <div key={periodo} style={{ marginBottom: 12 }}>
                          <div className="home-periodo-title">{periodo}</div>
                          {itens.map((t) => (
                            <label
                              key={t.id}
                              className={`home-tarefa ${t.concluida ? "done" : ""}`}
                            >
                              <input
                                type="checkbox"
                                checked={!!t.concluida}
                                onChange={() => toggleTarefa(t)}
                                style={{
                                  accentColor: "#6366f1",
                                  width: 16,
                                  height: 16,
                                  flexShrink: 0,
                                }}
                              />
                              <span
                                style={{
                                  textDecoration: t.concluida
                                    ? "line-through"
                                    : "none",
                                  color: t.concluida ? "#475569" : "#f8fafc",
                                }}
                              >
                                {t.texto}
                              </span>
                            </label>
                          ))}
                        </div>
                      ),
                    )
                  )}
                </div>
              )}

              {bloco.id === "cards" && (
                <div className="home-cards-row">
                  <div
                    className="home-mini-card"
                    onClick={() => !editandoHome && onNavegar("agua")}
                    style={{ cursor: "pointer" }}
                  >
                    <div
                      className="home-mini-icon"
                      style={{
                        background: "rgba(59,130,246,0.15)",
                        boxShadow: "0 0 16px rgba(59,130,246,0.35)",
                      }}
                    >
                      <Droplet size={19} color="#3b82f6" strokeWidth={2} />
                    </div>
                    <div className="home-mini-info">
                      <div className="home-mini-label">ÁGUA HOJE</div>
                      <div className="home-mini-val">
                        {aguaHoje.total.toLocaleString("pt-BR")} ml
                      </div>
                      <div className="home-mini-bar-bg">
                        <div
                          className="home-mini-bar-fill"
                          style={{
                            width: `${pctAgua}%`,
                            background: pctAgua >= 100 ? "#10b981" : "#3b82f6",
                          }}
                        />
                      </div>
                      <div className="home-mini-sub">{pctAgua}% da meta</div>
                    </div>
                  </div>
                  <div
                    className="home-mini-card"
                    onClick={() => !editandoHome && onNavegar("peso")}
                    style={{ cursor: "pointer" }}
                  >
                    <div
                      className="home-mini-icon"
                      style={{
                        background: "rgba(99,102,241,0.15)",
                        boxShadow: "0 0 16px rgba(99,102,241,0.35)",
                      }}
                    >
                      <Scale size={19} color="#6366f1" strokeWidth={2} />
                    </div>
                    <div className="home-mini-info">
                      <div className="home-mini-label">PESO HOJE</div>
                      <div className="home-mini-val">
                        {pesoHoje
                          ? `${Number(pesoHoje.peso).toFixed(1)} kg`
                          : "—"}
                      </div>
                      {diffPeso !== null && (
                        <div
                          className="home-mini-sub"
                          style={{
                            color:
                              Number(diffPeso) < 0
                                ? "#10b981"
                                : Number(diffPeso) > 0
                                  ? "#ef4444"
                                  : "#64748b",
                          }}
                        >
                          {Number(diffPeso) > 0
                            ? "▲"
                            : Number(diffPeso) < 0
                              ? "▼"
                              : "="}{" "}
                          {Math.abs(diffPeso)} kg
                        </div>
                      )}
                      {!pesoHoje && (
                        <div className="home-mini-sub">Registre seu peso</div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {bloco.id === "kcal" && (
                <div className="home-cards-row">
                  <div
                    className="home-mini-card"
                    onClick={() => !editandoHome && onNavegar("macros")}
                    style={{ cursor: "pointer" }}
                  >
                    <div
                      className="home-mini-icon"
                      style={{
                        background: "rgba(249,115,22,0.15)",
                        boxShadow: "0 0 16px rgba(249,115,22,0.35)",
                      }}
                    >
                      <Flame size={19} color="#f97316" strokeWidth={2} />
                    </div>
                    <div className="home-mini-info">
                      <div className="home-mini-label">KCAL HOJE</div>
                      <div className="home-mini-val">
                        {kcalHoje > 0 ? kcalHoje.toLocaleString("pt-BR") : "—"}
                      </div>
                      <div className="home-mini-bar-bg">
                        <div
                          className="home-mini-bar-fill"
                          style={{
                            width: `${Math.min(100, Math.round((kcalHoje / kcalMeta) * 100))}%`,
                            background:
                              kcalHoje > kcalMeta
                                ? "#ef4444"
                                : kcalHoje >= kcalMeta * 0.9
                                  ? "#10b981"
                                  : "#f59e0b",
                          }}
                        />
                      </div>
                      <div
                        className="home-mini-sub"
                        style={{
                          color: kcalHoje > kcalMeta ? "#ef4444" : "#64748b",
                        }}
                      >
                        {Math.round((kcalHoje / kcalMeta) * 100)}% da meta{" "}
                        {kcalHoje > kcalMeta ? "⚠️" : ""}
                      </div>
                    </div>
                  </div>
                  <div
                    className="home-mini-card"
                    onClick={() => !editandoHome && onNavegar("macros")}
                    style={{ cursor: "pointer" }}
                  >
                    <div
                      className="home-mini-icon"
                      style={{
                        background: "rgba(234,179,8,0.15)",
                        boxShadow: "0 0 16px rgba(234,179,8,0.35)",
                      }}
                    >
                      <Zap size={19} color="#eab308" strokeWidth={2} />
                    </div>
                    <div className="home-mini-info">
                      <div className="home-mini-label">SALDO</div>
                      {(() => {
                        const gastoTotal =
                          kcalMeta +
                          kcalGasto.treino +
                          kcalGasto.passos +
                          (kcalGasto.cardio || 0);
                        const saldo = kcalHoje - gastoTotal;
                        return (
                          <>
                            <div
                              className="home-mini-val"
                              style={{
                                color: saldo < 0 ? "#10b981" : "#ef4444",
                                fontSize: "1.2rem",
                              }}
                            >
                              {saldo < 0 ? "-" : "+"}
                              {Math.abs(saldo).toLocaleString("pt-BR")}
                            </div>
                            <div
                              className="home-mini-sub"
                              style={{
                                color: saldo < 0 ? "#10b981" : "#ef4444",
                              }}
                            >
                              {saldo < 0 ? "deficit" : "superavit"}
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              )}
              {bloco.id === "refeicao" && (
                <div className="home-card">
                  <div
                    className="home-section-title"
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <Salad
                      size={13}
                      color="#10b981"
                      strokeWidth={2.5}
                      style={{
                        filter: "drop-shadow(0 0 4px rgba(16,185,129,0.6))",
                      }}
                    />
                    REFEIÇÃO ATUAL
                  </div>
                  <Dieta user={user} compact={true} />
                </div>
              )}

              {bloco.id === "passos_supl" && (
                <div className="home-cards-row">
                  <div
                    className="home-mini-card"
                    onClick={() => !editandoHome && onNavegar("passos")}
                    style={{ cursor: "pointer" }}
                  >
                    <div
                      className="home-mini-icon"
                      style={{
                        background: "rgba(99,102,241,0.15)",
                        boxShadow: "0 0 16px rgba(99,102,241,0.35)",
                      }}
                    >
                      <Footprints size={19} color="#6366f1" strokeWidth={2} />
                    </div>
                    <div className="home-mini-info">
                      <div className="home-mini-label">PASSOS HOJE</div>
                      <div className="home-mini-val">
                        {passosHoje ? passosHoje.toLocaleString("pt-BR") : "—"}
                      </div>
                      <div className="home-mini-bar-bg">
                        <div
                          className="home-mini-bar-fill"
                          style={{
                            width: `${Math.min(100, Math.round(((passosHoje || 0) / passosMeta) * 100))}%`,
                            background:
                              (passosHoje || 0) >= passosMeta
                                ? "#10b981"
                                : "#6366f1",
                          }}
                        />
                      </div>
                      <div className="home-mini-sub">
                        {Math.min(
                          100,
                          Math.round(((passosHoje || 0) / passosMeta) * 100),
                        )}
                        % da meta
                      </div>
                    </div>
                  </div>
                  <div
                    className="home-mini-card"
                    onClick={() => !editandoHome && onNavegar("suplementos")}
                    style={{ cursor: "pointer" }}
                  >
                    <div
                      className="home-mini-icon"
                      style={{
                        background: "rgba(16,185,129,0.15)",
                        boxShadow: "0 0 16px rgba(16,185,129,0.35)",
                      }}
                    >
                      <Pill size={19} color="#10b981" strokeWidth={2} />
                    </div>
                    <div className="home-mini-info">
                      <div className="home-mini-label">SUPLEMENTOS</div>
                      <Suplementos user={user} compact={true} minimode={true} />
                    </div>
                  </div>
                </div>
              )}

              {bloco.id === "humor" && (
                <div className="home-card">
                  <div
                    className="home-section-title"
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <Brain
                      size={13}
                      color="#ec4899"
                      strokeWidth={2.5}
                      style={{
                        filter: "drop-shadow(0 0 4px rgba(236,72,153,0.6))",
                      }}
                    />
                    COMO VOCÊ TÁ HOJE?
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 14,
                      marginTop: 8,
                    }}
                  >
                    {[
                      {
                        campo: "humor",
                        label: "😄 Humor",
                        emojis: ["😞", "😟", "😐", "😊", "🤩"],
                      },
                      {
                        campo: "energia",
                        label: "⚡ Energia",
                        emojis: ["😴", "🥱", "😐", "💪", "🚀"],
                      },
                    ].map(({ campo, label, emojis }) => (
                      <div key={campo}>
                        <div
                          style={{
                            fontSize: 11,
                            color: "#64748b",
                            fontWeight: 700,
                            marginBottom: 8,
                          }}
                        >
                          {label}
                        </div>
                        <div style={{ display: "flex", gap: 6 }}>
                          {emojis.map((emoji, i) => {
                            const val = i + 1;
                            const sel = humor?.[campo] === val;
                            return (
                              <button
                                key={val}
                                onClick={() =>
                                  !editandoHome && salvarHumor(campo, val)
                                }
                                style={{
                                  flex: 1,
                                  background: sel ? "#6366f122" : "#1f2533",
                                  border: `1px solid ${sel ? "#6366f1" : "#ffffff0d"}`,
                                  borderRadius: 10,
                                  fontSize: 20,
                                  padding: "8px 4px",
                                  cursor: editandoHome ? "default" : "pointer",
                                  transform: sel ? "scale(1.1)" : "scale(1)",
                                  transition: "all 0.15s",
                                }}
                              >
                                {emoji}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                    {humor?.humor && humor?.energia && (
                      <div
                        style={{
                          fontSize: 11,
                          color: "#475569",
                          textAlign: "center",
                        }}
                      >
                        registrado hoje ✓
                      </div>
                    )}
                  </div>
                </div>
              )}

              {bloco.id === "sono" && (
                <div
                  className="home-mini-card"
                  onClick={() => !editandoHome && onNavegar("sono")}
                  style={{ cursor: "pointer" }}
                >
                  <div
                    className="home-mini-icon"
                    style={{
                      background: "rgba(129,140,248,0.15)",
                      boxShadow: "0 0 16px rgba(129,140,248,0.35)",
                    }}
                  >
                    <Moon size={19} color="#818cf8" strokeWidth={2} />
                  </div>
                  <div className="home-mini-info">
                    <div className="home-mini-label">SONO HOJE</div>
                    {sonoHoje ? (
                      (() => {
                        const [hD, mD] = sonoHoje.dormiu.split(":").map(Number);
                        const [hA, mA] = sonoHoje.acordou
                          .split(":")
                          .map(Number);
                        let min = hA * 60 + mA - (hD * 60 + mD);
                        if (min < 0) min += 24 * 60;
                        const horas = (min / 60).toFixed(1);
                        const qualLabels = [
                          "",
                          "Péssimo",
                          "Ruim",
                          "Regular",
                          "Bom",
                          "Ótimo",
                        ];
                        return (
                          <>
                            <div className="home-mini-val">{horas}h</div>
                            <div
                              className="home-mini-sub"
                              style={{
                                color:
                                  parseFloat(horas) >= 7
                                    ? "#10b981"
                                    : "#f97316",
                              }}
                            >
                              {qualLabels[sonoHoje.qualidade] || ""}{" "}
                              {parseFloat(horas) >= 7 ? "✓" : "⚠️"}
                            </div>
                          </>
                        );
                      })()
                    ) : (
                      <div className="home-mini-sub">Registre seu sono</div>
                    )}
                  </div>
                </div>
              )}

              {bloco.id === "faculdade" && (
                <FaculdadeHomeCard
                  user={user}
                  desativado={editandoHome}
                  onAbrir={() => onNavegar("faculdade")}
                />
              )}

              {bloco.id === "ingles" && (
                <InglesHomeCard
                  user={user}
                  desativado={editandoHome}
                  onAbrir={() => onNavegar("ingles")}
                />
              )}

              {bloco.id === "treino_semana" && divisao && (
                <div
                  className="home-card"
                  onClick={() => !editandoHome && onNavegar("treino")}
                  style={{ cursor: "pointer" }}
                >
                  <div
                    className="home-section-title"
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <Dumbbell
                      size={13}
                      color="#6366f1"
                      strokeWidth={2.5}
                      style={{
                        filter: "drop-shadow(0 0 4px rgba(99,102,241,0.6))",
                      }}
                    />
                    SEMANA DE TREINO
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      marginTop: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    {divisao.split("").map((letra) => {
                      const feito = treinosSemana.some(
                        (t) => t.treino === letra,
                      );
                      return (
                        <div
                          key={letra}
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            gap: 4,
                            background: feito ? "#10b98115" : "#1f2533",
                            border: `1px solid ${feito ? "#10b98144" : "#ffffff0d"}`,
                            borderRadius: 12,
                            padding: "10px 14px",
                            minWidth: 52,
                          }}
                        >
                          <span style={{ fontSize: 18 }}>
                            {feito ? "✅" : "⬜"}
                          </span>
                          <span
                            style={{
                              fontSize: 13,
                              fontWeight: 800,
                              color: feito ? "#10b981" : "#64748b",
                            }}
                          >
                            {letra}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ fontSize: 11, color: "#475569", marginTop: 8 }}>
                    {treinosSemana.length} treino
                    {treinosSemana.length !== 1 ? "s" : ""} nesta semana
                  </div>
                </div>
              )}

              {bloco.id === "planos" && (
                <PlanosHomeCard
                  user={user}
                  desativado={editandoHome}
                  onAbrir={() => onNavegar("planos")}
                />
              )}

              {bloco.id === "notas" && (
                <NotaRapidaHomeCard
                  user={user}
                  desativado={editandoHome}
                  onAbrir={() => onNavegar("notas")}
                />
              )}

              {bloco.id === "streak" && streakDiasAtivos.size > 0 && (
                <div
                  style={{
                    background: "#151a24",
                    border: "1px solid #ffffff0d",
                    borderRadius: 16,
                    padding: "18px 16px",
                  }}
                >
                  {(() => {
                    const { semanas, nomeMes } =
                      gerarCalendarioMesStreak(streakDiasAtivos);
                    return (
                      <>
                        <div
                          style={{
                            fontSize: 14,
                            fontWeight: 800,
                            color: "#f8fafc",
                            marginBottom: 12,
                            textTransform: "capitalize",
                          }}
                        >
                          🔥 Streak — {nomeMes}
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(7, 1fr)",
                            gap: 4,
                            marginBottom: 6,
                          }}
                        >
                          {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
                            <div
                              key={i}
                              style={{
                                textAlign: "center",
                                fontSize: 10,
                                color: "#475569",
                                fontWeight: 700,
                              }}
                            >
                              {d}
                            </div>
                          ))}
                        </div>
                        {semanas.map((semana, wi) => (
                          <div
                            key={wi}
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(7, 1fr)",
                              gap: 4,
                              marginBottom: 4,
                            }}
                          >
                            {semana.map((cel, di) => (
                              <div
                                key={di}
                                style={{
                                  aspectRatio: "1",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  borderRadius: 8,
                                  fontSize: 12,
                                  fontWeight: 700,
                                  background: cel?.ativo
                                    ? "rgba(16,185,129,0.15)"
                                    : "transparent",
                                  border: cel?.ativo
                                    ? "1px solid rgba(16,185,129,0.4)"
                                    : "1px solid transparent",
                                  color: cel
                                    ? cel.ativo
                                      ? "#10b981"
                                      : "#64748b"
                                    : "transparent",
                                }}
                              >
                                {cel ? (cel.ativo ? "✅" : cel.dia) : ""}
                              </div>
                            ))}
                          </div>
                        ))}
                      </>
                    );
                  })()}
                </div>
              )}

              {bloco.id === "habitos" && (
                <div className="home-card">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: mostrarHabitos ? 8 : 0,
                    }}
                  >
                    <div className="home-section-title" style={{ margin: 0 }}>
                      HÁBITOS DO DIA
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        onClick={() => onNavegar("habitos")}
                        style={{
                          background: "none",
                          border: "1px solid #ffffff0d",
                          borderRadius: 8,
                          color: "#6366f1",
                          fontSize: 11,
                          padding: "4px 10px",
                          cursor: "pointer",
                        }}
                      >
                        + Personalizar
                      </button>
                      <button
                        onClick={() => {
                          const novo = !mostrarHabitos;
                          setMostrarHabitos(novo);
                          localStorage.setItem(
                            "home_mostrar_habitos",
                            String(novo),
                          );
                        }}
                        style={{
                          background: "none",
                          border: "1px solid #ffffff0d",
                          borderRadius: 8,
                          color: "#64748b",
                          fontSize: 11,
                          padding: "4px 10px",
                          cursor: "pointer",
                        }}
                      >
                        {mostrarHabitos ? "Ocultar" : "Mostrar"}
                      </button>
                    </div>
                  </div>
                  {mostrarHabitos && <Habitos user={user} compact={true} />}
                </div>
              )}
            </BlocoArrastavel>
          ))}
          </div>
        </SortableContext>
      </DndContext>

      <RegistroRapido
        user={user}
        onRegistrado={aplicarRegistroRapido}
        onFalha={carregar}
      />
    </div>
  );
}

function BlocoArrastavel({ bloco, editando, onToggleVisivel, children }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: bloco.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : bloco.visivel ? 1 : 0.3,
  };

  if (!bloco.visivel && !editando) return null;

  return (
    <div ref={setNodeRef} style={style} className="home-bloco">
      {editando && (
        <div className="home-bloco-edit-bar">
          <span className="home-bloco-drag" {...attributes} {...listeners}>
            ☰
          </span>
          <span className="home-bloco-label">{bloco.label}</span>
          <button
            className="home-bloco-toggle"
            onClick={() => onToggleVisivel(bloco.id)}
          >
            {bloco.visivel ? "Ocultar" : "Mostrar"}
          </button>
        </div>
      )}
      {children}
    </div>
  );
}
