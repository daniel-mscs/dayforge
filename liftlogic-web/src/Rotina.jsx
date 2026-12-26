import React, { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "./lib/supabase";
import { gravarCache, lerCache } from "./lib/cacheTela";
import { toast } from "./lib/toast";
import { askConfirm } from "./lib/confirm";
import { agendarNotificacoesRotina } from "./lib/notifications";
import { ClipboardList, FileDown } from "lucide-react";
import { gerarPdfRotina, salvarECompartilhar } from "./lib/pdfRotina";
import ImportarRotina from "./ImportarRotina";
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
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

const PERIODOS = ["Acordar", "Manhã", "Tarde", "Noite"];

// Tarefas de um grupo de dias, em páginas de 1000 (limite do Supabase)
async function buscarGrupo(ids) {
  const PAGINA = 1000;
  const todas = [];
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await supabase
      .from("rotina_tarefas")
      .select("*")
      .in("dia_id", ids)
      .order("ordem", { ascending: true })
      .order("id", { ascending: true })
      .range(de, de + PAGINA - 1);
    if (error) throw error;
    todas.push(...(data || []));
    if (!data || data.length < PAGINA) return todas;
  }
}
const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];
const DOW = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function formatarData(date) {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().split("T")[0];
}

function labelData(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const diff = Math.round((d - hoje) / 86400000);
  if (diff === 0) return "Hoje";
  if (diff === 1) return "Amanhã";
  if (diff === -1) return "Ontem";
  return d.toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
}

function chunkArray(arr, size) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size)
    chunks.push(arr.slice(i, i + size));
  return chunks;
}

function DatePicker({ label, value, onChange, minDate }) {
  return (
    <div>
      <div
        style={{
          fontSize: 11,
          color: "#64748b",
          marginBottom: 6,
          fontWeight: 700,
          letterSpacing: "0.06em",
        }}
      >
        {label}
      </div>
      <input
        type="date"
        value={value}
        min={minDate || ""}
        onChange={(e) => onChange(e.target.value)}
        style={{ width: "100%", colorScheme: "dark" }}
      />
    </div>
  );
}

function TarefaItem({
  t,
  diaId,
  periodo,
  editando,
  setEditando,
  toggleTarefa,
  salvarEdicao,
  deletarTarefa,
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: t.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rotina-tarefa ${t.concluida ? "concluida" : ""}`}
    >
      <span className="rotina-drag-handle" {...attributes} {...listeners}>
        ☰
      </span>
      <button
        className="rotina-check"
        onClick={() => toggleTarefa(diaId, periodo, t)}
      >
        {t.concluida ? "✅" : "⭕"}
      </button>
      {editando === t.id ? (
        <input
          className="rotina-edit-input"
          defaultValue={t.texto}
          autoFocus
          onBlur={(e) => salvarEdicao(diaId, periodo, t, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter")
              salvarEdicao(diaId, periodo, t, e.target.value);
            if (e.key === "Escape") setEditando(null);
          }}
        />
      ) : (
        <span
          className="rotina-tarefa-texto"
          onDoubleClick={() => setEditando(t.id)}
        >
          {t.texto}
        </span>
      )}
      <button
        className="rotina-del"
        onClick={() => deletarTarefa(diaId, periodo, t.id)}
      >
        ×
      </button>
    </div>
  );
}

export default function Rotina({ user }) {
  // Abre com o que estava no aparelho e atualiza por trás
  const [salvo] = useState(() => lerCache("rotina", user.id));
  const [dias, setDias] = useState(salvo?.dias || []);
  const [tarefas, setTarefas] = useState(salvo?.tarefas || {});
  const [carregando, setCarregando] = useState(!salvo?.dias?.length);
  const [startDate] = useState("");
  const [endDate] = useState("");
  const [gerando, setGerando] = useState(false);
  const [novasTarefas, setNovasTarefas] = useState({});
  const [editando, setEditando] = useState(null);
  const [modalClone, setModalClone] = useState(null);
  const [clonando, setClonando] = useState(false);
  const [diaSelecionado, setDiaSelecionado] = useState(
    () => salvo?.dias?.find((d) => d.data === formatarData(new Date()))?.id || null,
  );
  const [mesAtual, setMesAtual] = useState(() => {
    const h = new Date();
    return { ano: h.getFullYear(), mes: h.getMonth() };
  });
  const [mesClone, setMesClone] = useState(() => {
    const h = new Date();
    return { ano: h.getFullYear(), mes: h.getMonth() };
  });
  const [diasSelecionadosClone, setDiasSelecionadosClone] = useState([]);
  const [tarefasSelecionadasClone, setTarefasSelecionadasClone] = useState([]);
  const [modalExportPdf, setModalExportPdf] = useState(false);
  const [modalImportar, setModalImportar] = useState(false);
  const [mesExportPdf, setMesExportPdf] = useState(() => {
    const h = new Date();
    return { ano: h.getFullYear(), mes: h.getMonth() };
  });
  const [diasSelecionadosPdf, setDiasSelecionadosPdf] = useState([]);
  const [exportandoPdf, setExportandoPdf] = useState(false);
  const [resumoAtivado, setResumoAtivado] = useState(
    () => localStorage.getItem("df_resumo_rotina_ativado") !== "false",
  );
  const [adicionando, setAdicionando] = useState(false);

  const hoje = formatarData(new Date());

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 5 },
    }),
  );

  // `tarefas` só tem a chave de um dia depois que ele foi carregado
  const rodada = useRef(0);
  const mexidos = useRef(new Set()); // dias alterados durante a busca atual
  const jaAbriu = useRef(!!diaSelecionado);
  const [faltou, setFaltou] = useState(false);

  // Muda as tarefas de um dia e avisa a busca em andamento pra não desfazer
  const mudarDia = (diaId, f) => {
    mexidos.current.add(diaId);
    setTarefas((prev) => ({ ...prev, [diaId]: f(prev[diaId] || {}) }));
  };

  const buscarRotina = useCallback(async () => {
    const vez = ++rodada.current;
    const atual = () => rodada.current === vez;
    mexidos.current = new Set();
    setFaltou(false);

    const { data, error } = await supabase
      .from("rotina_dias")
      .select("*")
      .eq("user_id", user.id)
      .order("data", { ascending: true });
    if (!atual()) return;
    if (error) {
      // Nunca segue como se estivesse vazia: criaria os dias de novo
      toast("Não consegui atualizar a rotina: " + error.message, "error");
      setFaltou(true);
      setCarregando(false);
      return;
    }

    // Garante os dias até o fim do ano
    const hojeStr = formatarData(new Date());
    const fimAno = `${new Date().getFullYear()}-12-31`;
    let todos = data || [];
    const ultimo = todos[todos.length - 1]?.data;
    if (!ultimo || ultimo < fimAno) {
      const cur = new Date((ultimo || hojeStr) + "T00:00:00");
      if (ultimo) cur.setDate(cur.getDate() + 1);
      const datas = [];
      while (formatarData(cur) <= fimAno) {
        datas.push(formatarData(cur));
        cur.setDate(cur.getDate() + 1);
      }
      const { data: novos } = await supabase
        .from("rotina_dias")
        .insert(datas.map((dia) => ({ user_id: user.id, data: dia })))
        .select();
      if (!atual()) return;
      todos = [...todos, ...(novos || [])].sort((a, b) => (a.data < b.data ? -1 : 1));
    }

    setDias(todos);
    if (!todos.length) {
      setCarregando(false);
      return;
    }
    const foco = todos.find((d) => d.data === hojeStr) || todos[0];
    if (!jaAbriu.current) {
      jaAbriu.current = true;
      setDiaSelecionado(foco.id);
      const dt = new Date(foco.data + "T00:00:00");
      setMesAtual({ ano: dt.getFullYear(), mes: dt.getMonth() });
    }

    const carregarDias = async (ids) => {
      try {
        const lista = await buscarGrupo(ids);
        if (!atual()) return;
        const porDia = Object.fromEntries(ids.map((id) => [id, {}]));
        lista.forEach((t) => {
          (porDia[t.dia_id][t.periodo] ||= []).push(t);
        });
        setTarefas((prev) => {
          const novo = { ...prev };
          ids.forEach((id) => {
            if (!prev[id] || !mexidos.current.has(id)) novo[id] = porDia[id];
          });
          return novo;
        });
      } catch (e) {
        if (!atual()) return;
        console.error("Erro ao buscar tarefas:", e.message);
        setFaltou(true);
      }
    };
    // Primeiro o mês que está na tela. O resto do ano vem depois, em grupos
    // (URL curta) buscados ao mesmo tempo, sem segurar a tela.
    const mes = foco.data.slice(0, 7);
    await carregarDias(todos.filter((d) => d.data.startsWith(mes)).map((d) => d.id));
    if (!atual()) return;
    setCarregando(false);
    const resto = todos.filter((d) => !d.data.startsWith(mes)).map((d) => d.id);
    const grupos = [];
    for (let i = 0; i < resto.length; i += 60) grupos.push(resto.slice(i, i + 60));
    await Promise.all(grupos.map(carregarDias));
  }, [user.id]);

  useEffect(() => {
    buscarRotina();
    return () => {
      rodada.current++;
    };
  }, [buscarRotina]);

  // Guarda pra próxima abertura: tudo na memória, só este mês no aparelho
  useEffect(() => {
    if (carregando) return;
    const mes = hoje.slice(0, 7);
    const doMes = dias.filter((d) => d.data.startsWith(mes) && tarefas[d.id]);
    gravarCache("rotina", user.id, { dias, tarefas }, {
      dias,
      tarefas: Object.fromEntries(doMes.map((d) => [d.id, tarefas[d.id]])),
    });
  }, [carregando, dias, tarefas, hoje, user.id]);

  // Clonar e exportar precisam das tarefas de todos os dias envolvidos
  const aindaCarregando = (ids) => {
    if (ids.every((id) => tarefas[id])) return false;
    toast("Ainda estou carregando esses dias. Tente de novo em instantes.", "error");
    return true;
  };

  useEffect(() => {
    if (dias.length === 0) return;
    const diaHoje = dias.find((d) => d.data === hoje);
    if (!diaHoje) return;
    const tarefasHoje = tarefas[diaHoje.id];
    if (!tarefasHoje) return;
    agendarNotificacoesRotina(tarefasHoje);
  }, [dias, tarefas, hoje]);

  // Meses disponíveis na rotina
  const mesesDisponiveis = (() => {
    const set = new Set();
    dias.forEach((d) => {
      const dt = new Date(d.data + "T00:00:00");
      set.add(`${dt.getFullYear()}-${dt.getMonth()}`);
    });
    return [...set]
      .map((s) => {
        const [ano, mes] = s.split("-").map(Number);
        return { ano, mes };
      })
      .sort((a, b) => (a.ano !== b.ano ? a.ano - b.ano : a.mes - b.mes));
  })();

  // Dias do mês atual visíveis na rotina
  const diasDoMes = dias.filter((d) => {
    const dt = new Date(d.data + "T00:00:00");
    return dt.getFullYear() === mesAtual.ano && dt.getMonth() === mesAtual.mes;
  });

  const gerarDias = async () => {
    if (!startDate || !endDate) {
      toast("Selecione as duas datas!", "warning");
      return;
    }
    if (startDate > endDate) {
      toast("Data inicial não pode ser maior que a final!", "warning");
      return;
    }

    if (dias.length > 0) {
      const confirmado = await askConfirm(
        "Você já tem uma rotina! Deseja apagar tudo e criar uma nova?",
      );
      if (!confirmado) return;
      const ids = dias.map((d) => d.id);
      await supabase.from("rotina_tarefas").delete().in("dia_id", ids);
      await supabase.from("rotina_dias").delete().eq("user_id", user.id);
    }

    setGerando(true);
    const datas = [];
    let cur = new Date(startDate + "T00:00:00");
    const fim = new Date(endDate + "T00:00:00");
    while (cur <= fim) {
      datas.push(formatarData(cur));
      cur.setDate(cur.getDate() + 1);
    }

    const { error } = await supabase
      .from("rotina_dias")
      .insert(datas.map((data) => ({ user_id: user.id, data })));
    if (error) {
      toast("Erro ao gerar rotina: " + error.message, "error");
      setGerando(false);
      return;
    }
    setGerando(false);
    toast(`Rotina gerada com ${datas.length} dias!`, "success");
    buscarRotina();
  };

  const adicionarTarefa = async (diaId, periodo) => {
    if (adicionando) return;
    const key = `${diaId}_${periodo}`;
    const texto = (novasTarefas[key] || "").trim();
    if (!texto) return;
    setAdicionando(true);
    const tarefasDoPeriodo = tarefas[diaId]?.[periodo] || [];
    const { data, error } = await supabase
      .from("rotina_tarefas")
      .insert([
        {
          user_id: user.id,
          dia_id: diaId,
          periodo,
          texto,
          concluida: false,
          ordem: tarefasDoPeriodo.length,
        },
      ])
      .select();
    if (error) {
      toast("Erro: " + error.message, "error");
      setAdicionando(false);
      return;
    }
    mudarDia(diaId, (dia) => ({
      ...dia,
      [periodo]: [...(dia[periodo] || []).filter((t) => t.id !== data[0].id), data[0]],
    }));
    setNovasTarefas((prev) => ({ ...prev, [key]: "" }));
    setAdicionando(false);
  };

  const toggleTarefa = async (diaId, periodo, tarefa) => {
    const nova = !tarefa.concluida;
    await supabase
      .from("rotina_tarefas")
      .update({ concluida: nova })
      .eq("id", tarefa.id);
    mudarDia(diaId, (dia) => ({
      ...dia,
      [periodo]: (dia[periodo] || []).map((t) =>
        t.id === tarefa.id ? { ...t, concluida: nova } : t,
      ),
    }));
  };

  const deletarTarefa = async (diaId, periodo, tarefaId) => {
    const { error } = await supabase
      .from("rotina_tarefas")
      .delete()
      .eq("id", tarefaId);
    if (error) {
      toast("Erro ao deletar: " + error.message, "error");
      return;
    }
    mudarDia(diaId, (dia) => ({
      ...dia,
      [periodo]: (dia[periodo] || []).filter((t) => t.id !== tarefaId),
    }));
  };

  const salvarEdicao = async (diaId, periodo, tarefa, novoTexto) => {
    if (!novoTexto.trim()) {
      deletarTarefa(diaId, periodo, tarefa.id);
      setEditando(null);
      return;
    }
    await supabase
      .from("rotina_tarefas")
      .update({ texto: novoTexto.trim() })
      .eq("id", tarefa.id);
    mudarDia(diaId, (dia) => ({
      ...dia,
      [periodo]: (dia[periodo] || []).map((t) =>
        t.id === tarefa.id ? { ...t, texto: novoTexto.trim() } : t,
      ),
    }));
    setEditando(null);
  };

  const resetarRotina = async () => {
    const ok = await askConfirm(
      "Apagar toda a rotina? Isso não pode ser desfeito.",
    );
    if (!ok) return;
    rodada.current++; // descarta busca em andamento
    const ids = dias.map((d) => d.id);
    await supabase.from("rotina_tarefas").delete().in("dia_id", ids);
    await supabase.from("rotina_dias").delete().eq("user_id", user.id);
    setDias([]);
    setTarefas({});
    setDiaSelecionado(null);
    toast("Rotina resetada!", "info");
  };

  const toggleDiaClone = (diaId) => {
    setDiasSelecionadosClone((prev) =>
      prev.includes(diaId)
        ? prev.filter((id) => id !== diaId)
        : [...prev, diaId],
    );
  };

  const toggleTarefaClone = (tarefaId) => {
    setTarefasSelecionadasClone((prev) =>
      prev.includes(tarefaId)
        ? prev.filter((id) => id !== tarefaId)
        : [...prev, tarefaId],
    );
  };

  const confirmarClone = async () => {
    if (clonando || diasSelecionadosClone.length === 0) return;
    if (aindaCarregando([modalClone, ...diasSelecionadosClone])) return;
    setClonando(true);
    const diaOrigemId = modalClone;
    const tarefasOrigem = PERIODOS.flatMap((p) =>
      (tarefas[diaOrigemId]?.[p] || [])
        .filter((t) => tarefasSelecionadasClone.includes(t.id))
        .map((t) => ({ ...t, periodo: p })),
    );
    if (tarefasOrigem.length === 0) {
      toast("Nenhuma tarefa para clonar!", "warning");
      setClonando(false);
      return;
    }

    // Não apaga nada dos dias de destino — só ADICIONA as tarefas
    // clonadas, preservando o que já tinha lá.
    const novas = [];
    diasSelecionadosClone.forEach((diaDestinoId) => {
      const contadores = {};
      tarefasOrigem.forEach((t) => {
        if (contadores[t.periodo] === undefined) {
          contadores[t.periodo] = (
            tarefas[diaDestinoId]?.[t.periodo] || []
          ).length;
        }
        novas.push({
          user_id: user.id,
          dia_id: diaDestinoId,
          periodo: t.periodo,
          texto: t.texto,
          concluida: false,
          ordem: contadores[t.periodo],
        });
        contadores[t.periodo] += 1;
      });
    });

    const { data, error } = await supabase
      .from("rotina_tarefas")
      .insert(novas)
      .select();
    if (error) {
      toast("Erro: " + error.message, "error");
      setClonando(false);
      return;
    }
    setTarefas((prev) => {
      const novo = { ...prev };
      data.forEach((t) => {
        novo[t.dia_id] = { ...(novo[t.dia_id] || {}) };
        novo[t.dia_id][t.periodo] = [...(novo[t.dia_id][t.periodo] || []), t];
      });
      return novo;
    });
    setDiasSelecionadosClone([]);
    setTarefasSelecionadasClone([]);
    setModalClone(null);
    setClonando(false);
    toast(
      `Tarefas clonadas para ${diasSelecionadosClone.length} dia(s)!`,
      "success",
    );
    buscarRotina();
  };

  const handleDragEnd = async (diaId, periodo, event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const itens = tarefas[diaId]?.[periodo] || [];
    const oldIndex = itens.findIndex((t) => t.id === active.id);
    const newIndex = itens.findIndex((t) => t.id === over.id);
    const novaOrdem = arrayMove(itens, oldIndex, newIndex);
    mudarDia(diaId, (dia) => ({ ...dia, [periodo]: novaOrdem }));
    await Promise.all(
      novaOrdem.map((t, i) =>
        supabase.from("rotina_tarefas").update({ ordem: i }).eq("id", t.id),
      ),
    );
  };

  const diaSel = dias.find((d) => d.id === diaSelecionado);

  // Gera um PDF com uma seção por dia (ordenados por data), cada um com
  // suas tarefas por período — usado tanto pro atalho de 1 dia quanto pro
  // modal de seleção de vários dias.
  const exportarPdfDias = async (diaIds) => {
    const diasOrd = diaIds
      .map((id) => dias.find((d) => d.id === id))
      .filter(Boolean)
      .sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
    if (diasOrd.length === 0) return;
    setExportandoPdf(true);
    try {
      const { doc, nomeArquivo } = await gerarPdfRotina({
        diasOrdenados: diasOrd,
        tarefas,
        periodos: PERIODOS,
        labelData,
      });
      const salvoEm = await salvarECompartilhar(doc, nomeArquivo);
      toast(
        salvoEm
          ? `PDF salvo em ${salvoEm}`
          : "PDF gerado (não consegui salvar)",
        salvoEm ? "success" : "error",
      );
    } catch (e) {
      toast("Erro ao gerar PDF: " + e.message, "error");
    }
    setExportandoPdf(false);
  };

  const exportarPdfDiasAntigo = async (diaIds) => {
    const diasOrdenados = diaIds
      .map((id) => dias.find((d) => d.id === id))
      .filter(Boolean)
      .sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
    if (diasOrdenados.length === 0) return;

    setExportandoPdf(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const margemX = 48;
      let y = 56;
      let primeiraPagina = true;

      diasOrdenados.forEach((dia) => {
        if (!primeiraPagina) {
          doc.addPage();
          y = 56;
        }
        primeiraPagina = false;

        doc.setFont("helvetica", "bold");
        doc.setFontSize(16);
        doc.text("DayForge — Rotina", margemX, y);
        y += 22;

        doc.setFontSize(12);
        doc.setTextColor(100);
        const dataFormatada = new Date(
          dia.data + "T00:00:00",
        ).toLocaleDateString("pt-BR", {
          weekday: "long",
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        });
        doc.text(`${labelData(dia.data)} — ${dataFormatada}`, margemX, y);
        y += 28;
        doc.setTextColor(0);

        const temAlgumaTarefa = PERIODOS.some(
          (p) => (tarefas[dia.id]?.[p] || []).length > 0,
        );
        if (!temAlgumaTarefa) {
          doc.setFont("helvetica", "italic");
          doc.setFontSize(11);
          doc.setTextColor(140);
          doc.text("Sem tarefas nesse dia.", margemX, y);
          doc.setTextColor(0);
          return;
        }

        PERIODOS.forEach((periodo) => {
          const itens = tarefas[dia.id]?.[periodo] || [];
          if (itens.length === 0) return;

          if (y > 760) {
            doc.addPage();
            y = 56;
          }

          doc.setFont("helvetica", "bold");
          doc.setFontSize(13);
          doc.text(periodo, margemX, y);
          y += 18;

          doc.setFont("helvetica", "normal");
          doc.setFontSize(11);
          itens.forEach((t) => {
            if (y > 780) {
              doc.addPage();
              y = 56;
            }
            const caixa = t.concluida ? "[x]" : "[ ]";
            const linhas = doc.splitTextToSize(
              `${caixa} ${t.texto}`,
              500 - margemX,
            );
            doc.text(linhas, margemX + 10, y);
            y += 16 * linhas.length;
          });
          y += 10;
        });
      });

      const nomeArquivo =
        diasOrdenados.length === 1
          ? `rotina-${diasOrdenados[0].data}.pdf`
          : `rotina-${diasOrdenados[0].data}_a_${diasOrdenados[diasOrdenados.length - 1].data}.pdf`;
      const blob = doc.output("blob");

      if (
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({
          files: [new File([blob], nomeArquivo, { type: "application/pdf" })],
        })
      ) {
        await navigator.share({
          title: "Minha rotina — DayForge",
          files: [new File([blob], nomeArquivo, { type: "application/pdf" })],
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = nomeArquivo;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      toast("Erro ao gerar PDF: " + e.message, "error");
    }
    setExportandoPdf(false);
  };

  const toggleDiaExportPdf = (diaId) => {
    setDiasSelecionadosPdf((prev) =>
      prev.includes(diaId)
        ? prev.filter((id) => id !== diaId)
        : [...prev, diaId],
    );
  };

  const mesIdx = mesesDisponiveis.findIndex(
    (m) => m.ano === mesAtual.ano && m.mes === mesAtual.mes,
  );
  const podePrev = mesIdx > 0;
  const podeNext = mesIdx < mesesDisponiveis.length - 1;

  if (carregando)
    return (
      <div style={{ textAlign: "center", color: "#64748b", paddingTop: 40 }}>
        Forjando sua rotina...
      </div>
    );

  return (
    <div className="rotina-section">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "#151a24",
          border: "1px solid #ffffff0d",
          borderRadius: 12,
          padding: "12px 14px",
          marginBottom: 16,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: "#f8fafc",
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <ClipboardList size={14} color="#6366f1" />
            Resumo da semana na Home
          </div>
          <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
            Mostra o card com a rotina da semana na tela inicial
          </div>
        </div>
        <button
          onClick={() => {
            const novo = !resumoAtivado;
            setResumoAtivado(novo);
            localStorage.setItem(
              "df_resumo_rotina_ativado",
              novo ? "true" : "false",
            );
          }}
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

      {/* Modal clone */}
      {modalClone &&
        (() => {
          const mesIdxClone = mesesDisponiveis.findIndex(
            (m) => m.ano === mesClone.ano && m.mes === mesClone.mes,
          );
          const podePrevClone = mesIdxClone > 0;
          const podeNextClone = mesIdxClone < mesesDisponiveis.length - 1;
          const diasDoMesClone = dias.filter((d) => {
            const dt = new Date(d.data + "T00:00:00");
            return (
              dt.getFullYear() === mesClone.ano &&
              dt.getMonth() === mesClone.mes
            );
          });
          const primeiroDiaClone = new Date(
            mesClone.ano,
            mesClone.mes,
            1,
          ).getDay();
          const diasNoMesClone = new Date(
            mesClone.ano,
            mesClone.mes + 1,
            0,
          ).getDate();
          const todasDatasClone = Array.from(
            { length: diasNoMesClone },
            (_, i) => {
              const d = new Date(mesClone.ano, mesClone.mes, i + 1);
              return formatarData(d);
            },
          );
          const cellsClone = [
            ...Array.from({ length: primeiroDiaClone }, (_, i) => ({
              vazio: true,
              key: `pre-${i}`,
            })),
            ...todasDatasClone.map((data) => {
              const diaObj = diasDoMesClone.find((d) => d.data === data);
              return { vazio: false, data, diaObj };
            }),
          ];
          const restoClone = cellsClone.length % 7;
          if (restoClone !== 0)
            for (let i = 0; i < 7 - restoClone; i++)
              cellsClone.push({ vazio: true, key: `pos-${i}` });
          const semanasClone = chunkArray(cellsClone, 7);

          return (
            <div className="modal-overlay" onClick={() => setModalClone(null)}>
              <div
                className="modal-resumo"
                onClick={(e) => e.stopPropagation()}
              >
                <h2
                  style={{
                    fontSize: "1rem",
                    marginBottom: 14,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 30,
                      height: 30,
                      borderRadius: 9,
                      background: "rgba(99,102,241,0.15)",
                      fontSize: 15,
                    }}
                  >
                    ⧉
                  </span>
                  Clonar para...
                </h2>

                {(() => {
                  const tarefasOrigemModal = PERIODOS.flatMap((p) =>
                    (tarefas[modalClone]?.[p] || []).map((t) => ({
                      ...t,
                      periodo: p,
                    })),
                  );
                  if (tarefasOrigemModal.length === 0) return null;
                  return (
                    <div
                      style={{
                        marginBottom: 16,
                        background: "#1f2533",
                        border: "1px solid #ffffff0d",
                        borderRadius: 12,
                        padding: 12,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 10,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 800,
                            color: "#64748b",
                            textTransform: "uppercase",
                            letterSpacing: "0.05em",
                          }}
                        >
                          O que clonar
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setTarefasSelecionadasClone((prev) =>
                              prev.length === tarefasOrigemModal.length
                                ? []
                                : tarefasOrigemModal.map((t) => t.id),
                            )
                          }
                          style={{
                            background: "rgba(99,102,241,0.12)",
                            border: "1px solid rgba(99,102,241,0.3)",
                            borderRadius: 99,
                            color: "#a5b4fc",
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "4px 10px",
                            cursor: "pointer",
                          }}
                        >
                          {tarefasSelecionadasClone.length ===
                          tarefasOrigemModal.length
                            ? "desmarcar todas"
                            : "marcar todas"}
                        </button>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                          maxHeight: 180,
                          overflowY: "auto",
                        }}
                      >
                        {tarefasOrigemModal.map((t) => (
                          <label
                            key={t.id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                              fontSize: 13,
                              color: "#e2e8f0",
                              cursor: "pointer",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={tarefasSelecionadasClone.includes(t.id)}
                              onChange={() => toggleTarefaClone(t.id)}
                              style={{
                                width: 17,
                                height: 17,
                                accentColor: "#6366f1",
                                flexShrink: 0,
                              }}
                            />
                            <span
                              style={{
                                opacity: tarefasSelecionadasClone.includes(t.id)
                                  ? 1
                                  : 0.5,
                              }}
                            >
                              {t.texto}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 12,
                  }}
                >
                  <button
                    onClick={() =>
                      podePrevClone &&
                      setMesClone(mesesDisponiveis[mesIdxClone - 1])
                    }
                    disabled={!podePrevClone}
                    style={{
                      background: "none",
                      border: "none",
                      color: podePrevClone ? "#6366f1" : "#334155",
                      fontSize: 20,
                      cursor: podePrevClone ? "pointer" : "default",
                      padding: "0 8px",
                    }}
                  >
                    ‹
                  </button>
                  <div style={{ textAlign: "center" }}>
                    <div
                      style={{
                        fontSize: 15,
                        fontWeight: 700,
                        color: "#f8fafc",
                      }}
                    >
                      {MESES[mesClone.mes]}
                    </div>
                    <div style={{ fontSize: 11, color: "#64748b" }}>
                      {mesClone.ano}
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      podeNextClone &&
                      setMesClone(mesesDisponiveis[mesIdxClone + 1])
                    }
                    disabled={!podeNextClone}
                    style={{
                      background: "none",
                      border: "none",
                      color: podeNextClone ? "#6366f1" : "#334155",
                      fontSize: 20,
                      cursor: podeNextClone ? "pointer" : "default",
                      padding: "0 8px",
                    }}
                  >
                    ›
                  </button>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(7, 1fr)",
                    gap: 2,
                    marginBottom: 4,
                  }}
                >
                  {DOW.map((d) => (
                    <div
                      key={d}
                      style={{
                        textAlign: "center",
                        fontSize: 10,
                        color: "#475569",
                        fontWeight: 700,
                        padding: "2px 0",
                      }}
                    >
                      {d}
                    </div>
                  ))}
                </div>

                <div
                  style={{ display: "flex", flexDirection: "column", gap: 2 }}
                >
                  {semanasClone.map((semana, si) => (
                    <div
                      key={si}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(7, 1fr)",
                        gap: 2,
                      }}
                    >
                      {semana.map((cell, ci) => {
                        if (cell.vazio)
                          return <div key={cell.key || `${si}-${ci}`} />;
                        const { data, diaObj } = cell;
                        const isOrigem = diaObj?.id === modalClone;
                        const isHoje = data === hoje;
                        const fora = !diaObj;
                        const dayNum = new Date(data + "T00:00:00").getDate();
                        return (
                          <button
                            key={data}
                            disabled={fora || isOrigem || clonando}
                            onClick={() => {
                              if (diaObj && !isOrigem)
                                toggleDiaClone(diaObj.id);
                            }}
                            style={{
                              background: diasSelecionadosClone.includes(
                                diaObj?.id,
                              )
                                ? "linear-gradient(135deg, #6366f1, #4f46e5)"
                                : isOrigem
                                  ? "#334155"
                                  : isHoje
                                    ? "#6366f122"
                                    : "#1f2533",
                              border: isHoje
                                ? "1px solid #6366f1"
                                : "1px solid #ffffff0d",
                              borderRadius: 8,
                              color: fora
                                ? "#334155"
                                : isOrigem
                                  ? "#475569"
                                  : "#f8fafc",
                              fontSize: 12,
                              fontWeight: diasSelecionadosClone.includes(
                                diaObj?.id,
                              )
                                ? 700
                                : 400,
                              padding: "7px 0",
                              cursor: fora || isOrigem ? "default" : "pointer",
                              opacity: fora ? 0.3 : 1,
                              textAlign: "center",
                              boxShadow: diasSelecionadosClone.includes(
                                diaObj?.id,
                              )
                                ? "0 2px 8px rgba(99,102,241,0.4)"
                                : "none",
                            }}
                          >
                            {dayNum}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>

                <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
                  <button
                    onClick={confirmarClone}
                    disabled={
                      diasSelecionadosClone.length === 0 ||
                      tarefasSelecionadasClone.length === 0 ||
                      clonando
                    }
                    style={{
                      flex: 1,
                      background:
                        diasSelecionadosClone.length > 0
                          ? "linear-gradient(135deg, #6366f1, #4f46e5)"
                          : "#1e293b",
                      border: "none",
                      color:
                        diasSelecionadosClone.length > 0 ? "#fff" : "#475569",
                      borderRadius: 10,
                      padding: "12px 0",
                      fontWeight: 700,
                      fontSize: 13,
                      cursor:
                        diasSelecionadosClone.length > 0
                          ? "pointer"
                          : "default",
                      boxShadow:
                        diasSelecionadosClone.length > 0
                          ? "0 4px 16px rgba(99,102,241,0.35)"
                          : "none",
                    }}
                  >
                    {clonando
                      ? "Clonando..."
                      : diasSelecionadosClone.length > 0
                        ? `Clonar para ${diasSelecionadosClone.length} dia(s)`
                        : "Selecione os dias"}
                  </button>
                  <button
                    onClick={() => {
                      setModalClone(null);
                      setDiasSelecionadosClone([]);
                      setTarefasSelecionadasClone([]);
                    }}
                    style={{
                      flex: 1,
                      background: "transparent",
                      border: "1px solid #ffffff0d",
                      color: "#64748b",
                      borderRadius: 8,
                      padding: "11px 0",
                      fontSize: 13,
                      cursor: "pointer",
                    }}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {modalImportar && (
        <ImportarRotina
          user={user}
          dias={dias}
          onFechar={() => setModalImportar(false)}
          onConcluido={() => {
            setModalImportar(false);
            buscarRotina();
          }}
        />
      )}

      {modalExportPdf &&
        (() => {
          const mesIdxPdf = mesesDisponiveis.findIndex(
            (m) => m.ano === mesExportPdf.ano && m.mes === mesExportPdf.mes,
          );
          const podePrevPdf = mesIdxPdf > 0;
          const podeNextPdf = mesIdxPdf < mesesDisponiveis.length - 1;
          const diasDoMesPdf = dias.filter((d) => {
            const dt = new Date(d.data + "T00:00:00");
            return (
              dt.getFullYear() === mesExportPdf.ano &&
              dt.getMonth() === mesExportPdf.mes
            );
          });
          const primeiroDiaPdf = new Date(
            mesExportPdf.ano,
            mesExportPdf.mes,
            1,
          ).getDay();
          const diasNoMesPdf = new Date(
            mesExportPdf.ano,
            mesExportPdf.mes + 1,
            0,
          ).getDate();
          const todasDatasPdf = Array.from({ length: diasNoMesPdf }, (_, i) => {
            const d = new Date(mesExportPdf.ano, mesExportPdf.mes, i + 1);
            return formatarData(d);
          });
          const cellsPdf = [
            ...Array.from({ length: primeiroDiaPdf }, (_, i) => ({
              vazio: true,
              key: `pre-${i}`,
            })),
            ...todasDatasPdf.map((data) => {
              const diaObj = diasDoMesPdf.find((d) => d.data === data);
              return { vazio: false, data, diaObj };
            }),
          ];
          const restoPdf = cellsPdf.length % 7;
          if (restoPdf !== 0)
            for (let i = 0; i < 7 - restoPdf; i++)
              cellsPdf.push({ vazio: true, key: `pos-${i}` });
          const semanasPdf = chunkArray(cellsPdf, 7);

          return (
            <div
              className="modal-overlay"
              onClick={() => setModalExportPdf(false)}
            >
              <div
                className="modal-resumo"
                onClick={(e) => e.stopPropagation()}
              >
                <h2
                  style={{
                    fontSize: "1rem",
                    marginBottom: 14,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 30,
                      height: 30,
                      borderRadius: 9,
                      background: "rgba(99,102,241,0.15)",
                    }}
                  >
                    <FileDown size={15} />
                  </span>
                  Exportar PDF
                </h2>
                <div
                  style={{
                    fontSize: 11,
                    color: "#64748b",
                    textAlign: "center",
                    marginBottom: 14,
                  }}
                >
                  Selecione os dias que quer exportar
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 12,
                  }}
                >
                  <button
                    onClick={() =>
                      podePrevPdf &&
                      setMesExportPdf(mesesDisponiveis[mesIdxPdf - 1])
                    }
                    disabled={!podePrevPdf}
                    style={{
                      background: "none",
                      border: "none",
                      color: podePrevPdf ? "#6366f1" : "#334155",
                      fontSize: 20,
                      cursor: podePrevPdf ? "pointer" : "default",
                      padding: "0 8px",
                    }}
                  >
                    ‹
                  </button>
                  <div style={{ textAlign: "center" }}>
                    <div
                      style={{
                        fontSize: 15,
                        fontWeight: 700,
                        color: "#f8fafc",
                      }}
                    >
                      {MESES[mesExportPdf.mes]}
                    </div>
                    <div style={{ fontSize: 11, color: "#64748b" }}>
                      {mesExportPdf.ano}
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      podeNextPdf &&
                      setMesExportPdf(mesesDisponiveis[mesIdxPdf + 1])
                    }
                    disabled={!podeNextPdf}
                    style={{
                      background: "none",
                      border: "none",
                      color: podeNextPdf ? "#6366f1" : "#334155",
                      fontSize: 20,
                      cursor: podeNextPdf ? "pointer" : "default",
                      padding: "0 8px",
                    }}
                  >
                    ›
                  </button>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(7, 1fr)",
                    gap: 2,
                    marginBottom: 4,
                  }}
                >
                  {DOW.map((d) => (
                    <div
                      key={d}
                      style={{
                        textAlign: "center",
                        fontSize: 10,
                        color: "#475569",
                        fontWeight: 700,
                        padding: "2px 0",
                      }}
                    >
                      {d}
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 2,
                    marginBottom: 16,
                  }}
                >
                  {semanasPdf.map((semana, si) => (
                    <div
                      key={si}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(7, 1fr)",
                        gap: 2,
                      }}
                    >
                      {semana.map((cell, ci) => {
                        if (cell.vazio)
                          return <div key={cell.key || `${si}-${ci}`} />;
                        const { data, diaObj } = cell;
                        const isHoje = data === hoje;
                        const fora = !diaObj;
                        const selecionado = diasSelecionadosPdf.includes(
                          diaObj?.id,
                        );
                        const dayNum = new Date(data + "T00:00:00").getDate();
                        return (
                          <button
                            key={data}
                            disabled={fora || exportandoPdf}
                            onClick={() => {
                              if (diaObj) toggleDiaExportPdf(diaObj.id);
                            }}
                            style={{
                              background: selecionado
                                ? "linear-gradient(135deg, #6366f1, #4f46e5)"
                                : isHoje
                                  ? "#6366f122"
                                  : "#1f2533",
                              border: isHoje
                                ? "1px solid #6366f1"
                                : "1px solid #ffffff0d",
                              borderRadius: 8,
                              color: fora ? "#334155" : "#f8fafc",
                              fontSize: 12,
                              fontWeight: selecionado ? 700 : 400,
                              padding: "7px 0",
                              cursor: fora ? "default" : "pointer",
                            }}
                          >
                            {dayNum}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    onClick={async () => {
                      if (aindaCarregando(diasSelecionadosPdf)) return;
                      await exportarPdfDias(diasSelecionadosPdf);
                      setModalExportPdf(false);
                      setDiasSelecionadosPdf([]);
                    }}
                    disabled={diasSelecionadosPdf.length === 0 || exportandoPdf}
                    style={{
                      flex: 2,
                      background:
                        diasSelecionadosPdf.length > 0
                          ? "linear-gradient(135deg, #6366f1, #4f46e5)"
                          : "#1f2533",
                      border: "none",
                      color:
                        diasSelecionadosPdf.length > 0 ? "#fff" : "#475569",
                      borderRadius: 8,
                      padding: "11px 0",
                      fontSize: 13,
                      fontWeight: 700,
                      cursor:
                        diasSelecionadosPdf.length > 0 && !exportandoPdf
                          ? "pointer"
                          : "default",
                    }}
                  >
                    {exportandoPdf
                      ? "Gerando..."
                      : diasSelecionadosPdf.length > 0
                        ? `Exportar ${diasSelecionadosPdf.length} dia(s)`
                        : "Selecione os dias"}
                  </button>
                  <button
                    onClick={() => {
                      setModalExportPdf(false);
                      setDiasSelecionadosPdf([]);
                    }}
                    style={{
                      flex: 1,
                      background: "transparent",
                      border: "1px solid #ffffff0d",
                      color: "#64748b",
                      borderRadius: 8,
                      padding: "11px 0",
                      fontSize: 13,
                      cursor: "pointer",
                    }}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {dias.length === 0 ? (
        gerando ? (
          <p className="empty-msg" style={{ marginTop: 40 }}>
            Gerando sua rotina...
          </p>
        ) : (
          // Não veio nenhum dia (sem internet ou o banco recusou): em vez de
          // "Carregando..." pra sempre, avisa e deixa tentar de novo
          <div className="empty-msg" style={{ marginTop: 40, textAlign: "center" }}>
            <p style={{ margin: "0 0 12px" }}>
              Não consegui carregar sua rotina.
            </p>
            <button
              type="button"
              onClick={buscarRotina}
              style={{
                background: "#6366f1",
                color: "#fff",
                border: 0,
                borderRadius: 10,
                padding: "10px 18px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Tentar de novo
            </button>
          </div>
        )
      ) : (
        <>
          {/* Resetar rotina */}
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              marginBottom: 8,
            }}
          >
            <button
              className="rotina-btn-clonar"
              onClick={() => setModalImportar(true)}
              style={{ fontSize: 12, marginRight: 8, padding: "6px 12px" }}
            >
              📥 Importar semana
            </button>
            <button
              className="rotina-btn-reset"
              onClick={resetarRotina}
              style={{ fontSize: 12 }}
            >
              Resetar rotina
            </button>
          </div>

          {/* Navegação de mês */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 12,
              background: "#151a24",
              border: "1px solid #ffffff0d",
              borderRadius: 12,
              padding: "10px 14px",
            }}
          >
            <button
              onClick={() =>
                podePrev && setMesAtual(mesesDisponiveis[mesIdx - 1])
              }
              disabled={!podePrev}
              style={{
                background: "none",
                border: "none",
                color: podePrev ? "#6366f1" : "#334155",
                fontSize: 20,
                cursor: podePrev ? "pointer" : "default",
                padding: "0 8px",
              }}
            >
              ‹
            </button>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: "#f8fafc" }}>
                {MESES[mesAtual.mes]}
              </div>
              <div style={{ fontSize: 12, color: "#64748b" }}>
                {mesAtual.ano}
              </div>
            </div>
            <button
              onClick={() =>
                podeNext && setMesAtual(mesesDisponiveis[mesIdx + 1])
              }
              disabled={!podeNext}
              style={{
                background: "none",
                border: "none",
                color: podeNext ? "#6366f1" : "#334155",
                fontSize: 20,
                cursor: podeNext ? "pointer" : "default",
                padding: "0 8px",
              }}
            >
              ›
            </button>
          </div>

          {/* Grade do mês */}
          <div className="rotina-grade">
            <div className="rotina-grade-header">
              {DOW.map((d) => (
                <div key={d} className="rotina-grade-dow">
                  {d}
                </div>
              ))}
            </div>

            {(() => {
              if (diasDoMes.length === 0)
                return (
                  <div
                    style={{
                      textAlign: "center",
                      color: "#475569",
                      padding: "20px 0",
                      fontSize: 13,
                    }}
                  >
                    Nenhum dia da rotina neste mês.
                  </div>
                );

              // Calcula primeiro dia do mês
              const primeiroDia = new Date(mesAtual.ano, mesAtual.mes, 1);
              const firstDow = primeiroDia.getDay();

              // Monta todas as datas do mês calendário
              const diasNoMes = new Date(
                mesAtual.ano,
                mesAtual.mes + 1,
                0,
              ).getDate();
              const todasDatas = Array.from({ length: diasNoMes }, (_, i) => {
                const d = new Date(mesAtual.ano, mesAtual.mes, i + 1);
                return formatarData(d);
              });

              const cells = [
                ...Array.from({ length: firstDow }, (_, i) => ({
                  vazio: true,
                  key: `pre-${i}`,
                })),
                ...todasDatas.map((data) => {
                  const diaObj = diasDoMes.find((d) => d.data === data);
                  return { vazio: false, data, diaObj };
                }),
              ];
              const resto = cells.length % 7;
              if (resto !== 0)
                for (let i = 0; i < 7 - resto; i++)
                  cells.push({ vazio: true, key: `pos-${i}` });
              const semanasGrid = chunkArray(cells, 7);

              return semanasGrid.map((semana, si) => (
                <div key={si} className="rotina-grade-semana">
                  {semana.map((cell, ci) => {
                    if (cell.vazio)
                      return (
                        <div
                          key={cell.key || `${si}-${ci}`}
                          className="rotina-grade-dia vazio"
                        />
                      );
                    const { data, diaObj } = cell;
                    const isHoje = data === hoje;
                    const isSel = diaObj?.id === diaSelecionado;
                    const fora = !diaObj;
                    const dayNum = new Date(data + "T00:00:00").getDate();
                    const totalT = diaObj
                      ? PERIODOS.flatMap((p) => tarefas[diaObj.id]?.[p] || [])
                          .length
                      : 0;
                    const concT = diaObj
                      ? PERIODOS.flatMap(
                          (p) => tarefas[diaObj.id]?.[p] || [],
                        ).filter((t) => t.concluida).length
                      : 0;

                    return (
                      <button
                        key={data}
                        className={`rotina-grade-dia ${isHoje ? "hoje" : ""} ${isSel ? "selecionado" : ""} ${fora ? "fora" : ""}`}
                        onClick={() =>
                          diaObj && setDiaSelecionado(isSel ? null : diaObj.id)
                        }
                        style={{
                          opacity: fora ? 0.25 : 1,
                          cursor: fora ? "default" : "pointer",
                        }}
                      >
                        <span className="rotina-grade-num">{dayNum}</span>
                        {totalT > 0 && (
                          <div className="rotina-grade-dots">
                            <div
                              className="rotina-grade-dot-bar"
                              style={{
                                width: `${Math.round((concT / totalT) * 100)}%`,
                              }}
                            />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              ));
            })()}
          </div>

          {/* Detalhe do dia selecionado */}
          {diaSel && (
            <div className={`rotina-dia ${diaSel.data === hoje ? "hoje" : ""}`}>
              <div className="rotina-dia-header">
                <div>
                  <div className="rotina-dia-label">
                    {labelData(diaSel.data)}
                  </div>
                  <div className="rotina-dia-data">
                    {new Date(diaSel.data + "T00:00:00").toLocaleDateString(
                      "pt-BR",
                      {
                        weekday: "long",
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                      },
                    )}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <button
                    className="rotina-btn-clonar"
                    onClick={() => setModalImportar(true)}
                    title="Importar semana"
                  >
                    📥
                  </button>
                  <button
                    className="rotina-btn-clonar"
                    onClick={() => {
                      setDiasSelecionadosPdf([diaSel.id]);
                      setMesExportPdf({
                        ano: new Date(diaSel.data + "T00:00:00").getFullYear(),
                        mes: new Date(diaSel.data + "T00:00:00").getMonth(),
                      });
                      setModalExportPdf(true);
                    }}
                    title="Exportar PDF"
                  >
                    <FileDown size={14} />
                  </button>
                  {(() => {
                    const total = PERIODOS.flatMap(
                      (p) => tarefas[diaSel.id]?.[p] || [],
                    ).length;
                    const conc = PERIODOS.flatMap(
                      (p) => tarefas[diaSel.id]?.[p] || [],
                    ).filter((t) => t.concluida).length;
                    return total > 0 ? (
                      <div className="rotina-dia-prog">
                        <span>
                          {conc}/{total}
                        </span>
                        <div className="rotina-dia-prog-bar">
                          <div style={{ width: `${(conc / total) * 100}%` }} />
                        </div>
                      </div>
                    ) : null;
                  })()}
                  <button
                    className="rotina-btn-clonar"
                    onClick={() => {
                      const tarefasDoDia = PERIODOS.flatMap((p) =>
                        (tarefas[diaSel.id]?.[p] || []).map((t) => ({
                          ...t,
                          periodo: p,
                        })),
                      );
                      setTarefasSelecionadasClone(
                        tarefasDoDia.map((t) => t.id),
                      );
                      setModalClone(diaSel.id);
                    }}
                  >
                    ⧉
                  </button>
                </div>
              </div>

              {!tarefas[diaSel.id] && (
                <div style={{ textAlign: "center", color: "#94a3b8", fontSize: 13, padding: "20px 0" }}>
                  {faltou ? (
                    <button type="button" className="rotina-btn-clonar" style={{ width: "auto", padding: "8px 14px" }} onClick={buscarRotina}>
                      Não consegui carregar. Tentar de novo
                    </button>
                  ) : (
                    "Carregando esse dia..."
                  )}
                </div>
              )}
              {tarefas[diaSel.id] && PERIODOS.map((periodo) => {
                const key = `${diaSel.id}_${periodo}`;
                const itens = tarefas[diaSel.id]?.[periodo] || [];
                return (
                  <div key={periodo} className="rotina-periodo">
                    <div className="rotina-periodo-title">{periodo}</div>
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={(e) => handleDragEnd(diaSel.id, periodo, e)}
                    >
                      <SortableContext
                        items={itens.map((t) => t.id)}
                        strategy={verticalListSortingStrategy}
                      >
                        {itens.map((t) => (
                          <TarefaItem
                            key={t.id}
                            t={t}
                            diaId={diaSel.id}
                            periodo={periodo}
                            editando={editando}
                            setEditando={setEditando}
                            toggleTarefa={toggleTarefa}
                            salvarEdicao={salvarEdicao}
                            deletarTarefa={deletarTarefa}
                          />
                        ))}
                      </SortableContext>
                    </DndContext>
                    <div className="rotina-add-row">
                      <input
                        type="text"
                        className="rotina-add-input"
                        placeholder="+ Nova tarefa"
                        value={novasTarefas[key] || ""}
                        onChange={(e) =>
                          setNovasTarefas((prev) => ({
                            ...prev,
                            [key]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter")
                            adicionarTarefa(diaSel.id, periodo);
                        }}
                      />
                      <button
                        className="rotina-add-btn"
                        onClick={() => adicionarTarefa(diaSel.id, periodo)}
                        disabled={!novasTarefas[key]?.trim()}
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
