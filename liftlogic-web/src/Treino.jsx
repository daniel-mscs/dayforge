import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  lazy,
  Suspense,
} from "react";
import { supabase } from "./lib/supabase";
import { salvou } from "./lib/salvou";
import { faltouArquivo, recarregarUmaVez } from "./lib/recarregar";
import { TextToSpeech } from "@capacitor-community/text-to-speech";
import ModalDescanso from "./ModalDescanso";
import {
  DndContext,
  closestCenter,
  MouseSensor,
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
import "./App.css";
import Home from "./Home";
import Faculdade from "./Faculdade";
import Ingles from "./Ingles";
import Notas from "./Notas";
import Habitos from "./Habitos";
import Suplementos from "./Suplementos";
import Dieta from "./Dieta";
import BottomNav from "./BottomNav";
import { definirTipoConta } from "./lib/profissional";
import { ganharXP } from "./lib/rpg";
import { acharGif, rankearGifs, buscarGifs, normalizar } from "./lib/gifs";
import { CATALOGO_GIFS } from "./lib/catalogoGifs";
import { nomeBonitoGif } from "./lib/nomesGif";
import MidiaExercicio from "./MidiaExercicio";
import {
  TECNICAS,
  OPCOES_TECNICA,
  tecnicaDoExercicio,
  observacaoSemTecnica,
  gravarComTecnica,
} from "./lib/tecnicas";
import {
  ROTINAS_MOBILIDADE,
  tempoEstimadoMin,
  tipoRotina,
  tipoPorNome,
} from "./lib/mobilidadeRotinas";
import { FlexHoje } from "./FlexHoje";
import { gerarPdfTreino } from "./lib/pdfTreino";
import { salvarECompartilhar } from "./lib/pdfRotina";
import { toast } from "./lib/toast";
import Tour from "./lib/tour";
import { useTour } from "./lib/useTour";
import {
  getNotificacoes,
  agendarNotificacaoDescanso,
  cancelarNotificacaoDescanso,
  agendarNotificacaoAusencia,
} from "./lib/notifications";
import { askPrompt } from "./lib/confirm";
import {
  Dumbbell,
  ScrollText,
  ClipboardList,
  FileText,
  Trash2,
  CalendarClock,
  Trophy,
  Link2,
  Pencil,
  Flame,
  BarChart3,
  Settings,
  StretchHorizontal,
  Play,
  Pause,
  SkipForward,
  X,
} from "lucide-react";
import {
  extrairTextoPDF,
  extrairTextoImagem,
  parsearTreinoTexto,
} from "./lib/pdfImportarTreino";

// ─── Telas carregadas sob demanda ───────────────────────────────────────
// Antes todas as telas iam juntas no arquivo principal (~1,6 MB), o que
// deixava a abertura do app mais lenta. Agora cada uma vem só quando é aberta
// e, logo depois que o app abre, são pré-carregadas em segundo plano.
const IMPORTS_TELAS = {
  ModalResumo: () => import("./ModalResumo"),
  Rotina: () => import("./Rotina"),
  Planos: () => import("./Planos"),
  Foco: () => import("./Foco"),
  Agua: () => import("./Agua"),
  Peso: () => import("./Peso"),
  Insights: () => import("./Insights"),
  Macros: () => import("./Macros"),
  Passos: () => import("./Passos"),
  Stats: () => import("./Stats"),
  HomeWP: () => import("./HomeWP"),
  SmartPocket: () => import("./SmartPocket"),
  RPG: () => import("./RPG"),
  Sono: () => import("./Sono"),
  Cardio: () => import("./Cardio"),
  RoundTimer: () => import("./RoundTimer"),
  Coach: () => import("./Coach"),
  TreinoStats: () => import("./TreinoStats"),
  PerfilTab: () => import("./PerfilTab"),
  Alunos: () => import("./Alunos"),
  BibliotecaGifs: () => import("./BibliotecaGifs"),
};

// Escolha da técnica avançada (drop-set, rest-pause...): abre uma lista
// com o que é cada técnica, pra escolher sabendo o que vai fazer.
function SeletorTecnica({ valor, onChange }) {
  const [aberto, setAberto] = useState(false);
  const t = TECNICAS[valor];
  const escolher = (id) => {
    onChange(id);
    setAberto(false);
  };
  return (
    <div className="tec-sel">
      <label style={{ fontSize: 11, color: "#64748b", marginBottom: 4 }}>
        Técnica
      </label>
      <button
        type="button"
        className="tec-sel-botao"
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
        style={t ? { borderColor: `${t.cor}80` } : undefined}
      >
        <span>{t ? `${t.emoji} ${t.nome}` : "Normal (sem técnica)"}</span>
        <span className="tec-sel-seta">{aberto ? "▴" : "▾"}</span>
      </button>
      {t && !aberto && (
        <div style={{ fontSize: 11, color: t.cor, marginTop: 4 }}>
          {t.dica}
          {t.quando === "ultima" ? " (na última série)" : ""}
        </div>
      )}
      {aberto && (
        <div className="tec-sel-lista" role="listbox">
          {OPCOES_TECNICA.map(([id, nome]) => {
            const info = TECNICAS[id];
            const ativo = (valor || "") === id;
            return (
              <button
                key={id || "normal"}
                type="button"
                role="option"
                aria-selected={ativo}
                className={`tec-sel-item ${ativo ? "ativo" : ""}`}
                style={info ? { "--tec-cor": info.cor } : undefined}
                onClick={() => escolher(id)}
              >
                <span className="tec-sel-emoji">{info ? info.emoji : "🏋️"}</span>
                <span className="tec-sel-texto">
                  <b>
                    {nome}
                    {info && (
                      <small>
                        {info.quando === "ultima"
                          ? "só na última série"
                          : "em todas as séries"}
                      </small>
                    )}
                  </b>
                  <span>
                    {info
                      ? info.dica
                      : "Séries normais, sem técnica avançada."}
                  </span>
                </span>
                {ativo && <span className="tec-sel-check">✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TelaCarregando() {
  return (
    <div
      style={{
        padding: "48px 0",
        textAlign: "center",
        color: "#64748b",
        fontSize: 13,
      }}
    >
      Carregando...
    </div>
  );
}

// Se uma tela der erro, mostra um aviso só nela em vez de derrubar o app
// inteiro (tela preta, sem a barra de baixo).
class ProtecaoTela extends React.Component {
  constructor(props) {
    super(props);
    this.state = { erro: null };
  }
  static getDerivedStateFromError(erro) {
    return { erro };
  }
  componentDidCatch(erro) {
    console.error(`Erro na tela ${this.props.nome}:`, erro);
  }
  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div style={{ padding: "48px 20px", textAlign: "center", color: "#94a3b8" }}>
        <div style={{ fontSize: 32, marginBottom: 8 }}>😵</div>
        <div style={{ fontSize: 15, fontWeight: 700, color: "#f8fafc" }}>
          Essa tela teve um problema
        </div>
        <div style={{ fontSize: 13, margin: "6px 0 16px" }}>
          O resto do app continua funcionando.
        </div>
        <button
          type="button"
          onClick={() =>
            faltouArquivo(this.state.erro)
              ? window.location.reload()
              : this.setState({ erro: null })
          }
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
    );
  }
}

function telaSobDemanda(nome) {
  const Componente = lazy(() =>
    IMPORTS_TELAS[nome]().catch((e) => {
      // Recarregando: segura o "Carregando..." em vez de piscar o erro
      if (faltouArquivo(e) && recarregarUmaVez()) return new Promise(() => {});
      throw e;
    }),
  );
  const Tela = (props) => (
    <ProtecaoTela nome={nome}>
      <Suspense fallback={<TelaCarregando />}>
        <Componente {...props} />
      </Suspense>
    </ProtecaoTela>
  );
  Tela.displayName = nome;
  return Tela;
}

const ModalResumo = telaSobDemanda("ModalResumo");
const BibliotecaGifs = telaSobDemanda("BibliotecaGifs");
const Rotina = telaSobDemanda("Rotina");
const Planos = telaSobDemanda("Planos");
const Foco = telaSobDemanda("Foco");
const Agua = telaSobDemanda("Agua");
const Peso = telaSobDemanda("Peso");
const Insights = telaSobDemanda("Insights");
const Macros = telaSobDemanda("Macros");
const Passos = telaSobDemanda("Passos");
const Stats = telaSobDemanda("Stats");
const HomeWP = telaSobDemanda("HomeWP");
const SmartPocket = telaSobDemanda("SmartPocket");
const RPG = telaSobDemanda("RPG");
const Sono = telaSobDemanda("Sono");
const Cardio = telaSobDemanda("Cardio");
const RoundTimer = telaSobDemanda("RoundTimer");
const Coach = telaSobDemanda("Coach");
const TreinoStats = telaSobDemanda("TreinoStats");
const PerfilTab = telaSobDemanda("PerfilTab");
const Alunos = telaSobDemanda("Alunos");

// Pré-carrega as telas quando o app fica ocioso (navegação instantânea depois)
function preCarregarTelas() {
  const carregar = () =>
    Object.values(IMPORTS_TELAS).forEach((imp) => imp().catch(() => {}));
  if ("requestIdleCallback" in window)
    window.requestIdleCallback(carregar, { timeout: 4000 });
  else setTimeout(carregar, 2500);
}

// Fallback pra gerar um id único quando crypto.randomUUID() não existe
// (acontece em alguns WebViews Android mais antigos, ou fora de HTTPS).
function gerarUUID() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// Ícone customizado de barra (barbell) — o lucide não tem um de verdade,
// os candidatos (GripHorizontal etc) viravam só uma bolinha sem sentido.
function IconBarra({ size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="5" y1="12" x2="19" y2="12" />
      <line x1="7" y1="8" x2="7" y2="16" />
      <line x1="17" y1="8" x2="17" y2="16" />
      <line x1="3" y1="9" x2="3" y2="15" />
      <line x1="21" y1="9" x2="21" y2="15" />
    </svg>
  );
}

// Ícone do tipo de equipamento — halter/barra/máquina.
function IconEquipamento({ tipo, size = 14 }) {
  if (tipo === "halter") return <Dumbbell size={size} />;
  if (tipo === "barra") return <IconBarra size={size} />;
  return <Settings size={size} />;
}

function ExercicioCard({
  ex,
  concluidos,
  seriesFeitas,
  treinando,
  toggleConcluido,
  atualizarExercicio,
  deletarExercicio,
  onEditar,
  onVincular,
  pulados,
  pularExercicio,
  desfazerPular,
  corSuperset,
  onDuplicar,
  onVerGif,
  gifDoExercicio,
}) {
  const [gifAberto, setGifAberto] = useState(false);
  const gif = gifAberto ? gifDoExercicio?.(ex) : null;
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: ex.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : pulados?.[ex.id] ? 0.5 : 1,
    borderLeft: ex.superset_id
      ? `3px solid ${corSuperset(ex.superset_id)}`
      : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`card ${concluidos[ex.id] ? "concluido" : ""}`}
    >
      <div className="card-header">
        <span className="tag">{ex.grupo_muscular}</span>
        <div className="card-header-actions">
          <span className="drag-handle" {...attributes} {...listeners}>
            ☰
          </span>
          {!treinando && (
            <>
              <button
                className="btn-delete-mini"
                aria-label="Editar exercício"
                onClick={() => onEditar(ex)}
                style={{ color: "#818cf8", marginRight: 2 }}
              >
                <Pencil size={14} />
              </button>
              <button
                className="btn-delete-mini"
                onClick={() => onVincular(ex)}
                style={{
                  color: ex.superset_id ? "#f97316" : "#64748b",
                  marginRight: 2,
                }}
                title="Superset"
              >
                <Link2 size={14} />
              </button>
              <button
                className="btn-delete-mini"
                onClick={() => onDuplicar(ex)}
                style={{ color: "#64748b", marginRight: 2 }}
                title="Duplicar pra outro treino"
              >
                <ClipboardList size={14} />
              </button>
            </>
          )}
          <button
            className="btn-delete-mini"
            aria-label="Apagar exercício"
            onClick={() => deletarExercicio(ex.id)}
          >
            ×
          </button>
        </div>
      </div>
      <div className="card-main-row">
        {treinando && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 4,
            }}
          >
            {concluidos[ex.id] ? (
              <span style={{ fontSize: 22 }}>✅</span>
            ) : pulados?.[ex.id] ? (
              <button
                onClick={() => desfazerPular(ex.id)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: 11,
                  color: "#64748b",
                  fontWeight: 700,
                  cursor: "pointer",
                  textDecoration: "underline",
                }}
              >
                ⏭ Pulado (desfazer)
              </button>
            ) : (
              <>
                <button
                  className="btn-check"
                  onClick={() => toggleConcluido(ex.id)}
                  style={{
                    fontSize: 13,
                    padding: "6px 10px",
                    whiteSpace: "nowrap",
                  }}
                >
                  ▶ Iniciar
                </button>
                <button
                  onClick={() => pularExercicio(ex.id)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#475569",
                    fontSize: 10,
                    cursor: "pointer",
                    marginTop: 2,
                  }}
                >
                  ⏭ Pular
                </button>
              </>
            )}
            <span
              style={{
                fontSize: 11,
                color: concluidos[ex.id] ? "#10b981" : "#94a3b8",
                fontWeight: 700,
              }}
            >
              {seriesFeitas[ex.id] || 0}/{ex.series}
            </span>
          </div>
        )}
        <div className="exercise-details">
          <h3
            onClick={() => setGifAberto((a) => !a)}
            style={{ cursor: "pointer" }}
            title="Ver o movimento"
          >
            {ex.nome}
          </h3>
          <button
            onClick={() => setGifAberto((a) => !a)}
            aria-expanded={gifAberto}
            style={{
              background: "none",
              border: "none",
              color: "#818cf8",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
              padding: 0,
              marginBottom: 6,
            }}
          >
            {gifAberto ? "🎬 Esconder movimento ▴" : "🎬 Ver movimento ▾"}
          </button>
          {gifAberto && (
            <div className="card-gif">
              {gif ? (
                <MidiaExercicio
                  url={gif.url}
                  alt={ex.nome}
                  onClick={() => setGifAberto(false)}
                  style={{ width: "100%", maxHeight: 260, borderRadius: 12 }}
                />
              ) : (
                <div className="card-gif-vazio">
                  Ainda sem animação pra esse exercício.
                </div>
              )}
              <button
                type="button"
                className="card-gif-trocar"
                onClick={() => onVerGif(ex)}
              >
                {gif ? "Trocar animação" : "Escolher animação"}
              </button>
            </div>
          )}
          {ex.superset_id && (
            <div
              style={{
                fontSize: 11,
                color: "#f97316",
                fontWeight: 600,
                marginBottom: 4,
                display: "flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              🔗 Superset
            </div>
          )}
          {Number(ex.aquecimento_series) > 0 && (
            <div style={{ fontSize: 11, color: "#22d3ee", marginBottom: 4 }}>
              🔥 {ex.aquecimento_series} série
              {ex.aquecimento_series > 1 ? "s" : ""} de aquecimento
            </div>
          )}
          {TECNICAS[tecnicaDoExercicio(ex)] && (
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: TECNICAS[tecnicaDoExercicio(ex)].cor,
                marginBottom: 4,
              }}
            >
              {TECNICAS[tecnicaDoExercicio(ex)].emoji}{" "}
              {TECNICAS[tecnicaDoExercicio(ex)].nome}
            </div>
          )}
          {ex.observacao && (
            <div
              style={{
                fontSize: 11,
                color: "#94a3b8",
                marginBottom: 4,
                fontStyle: "italic",
              }}
            >
              📝 {ex.observacao}
            </div>
          )}
          <div className="edit-stats-row">
            <input
              type="number"
              className="inline-edit"
              defaultValue={ex.series}
              onBlur={(e) =>
                atualizarExercicio(ex.id, "series", e.target.value)
              }
            />
            <span>séries x</span>
            {ex.reps_por_serie && ex.reps_por_serie.length > 0 ? (
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: "#818cf8",
                  background: "rgba(99,102,241,0.12)",
                  border: "1px solid rgba(99,102,241,0.3)",
                  borderRadius: 8,
                  padding: "3px 8px",
                }}
                title={ex.reps_por_serie.join(" / ")}
              >
                {ex.reps_por_serie.join("-")} reps
              </span>
            ) : (
              <>
                <input
                  type="number"
                  className="inline-edit"
                  defaultValue={ex.repeticoes}
                  onBlur={(e) =>
                    atualizarExercicio(ex.id, "repeticoes", e.target.value)
                  }
                />
                <span>reps</span>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="info">
        <div className="carga-edit">
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <IconEquipamento tipo={ex.equipamento} size={13} />
            Carga:
          </span>
          {ex.carga_por_serie && ex.carga_por_serie.length > 0 ? (
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: "#818cf8",
                background: "rgba(99,102,241,0.12)",
                border: "1px solid rgba(99,102,241,0.3)",
                borderRadius: 8,
                padding: "3px 8px",
              }}
              title={ex.carga_por_serie.join(" / ")}
            >
              {ex.carga_por_serie.join("-")}kg
            </span>
          ) : (
            <>
              <input
                type="number"
                className="inline-edit carga-input"
                defaultValue={ex.carga}
                onBlur={(e) =>
                  atualizarExercicio(ex.id, "carga", e.target.value)
                }
              />
              <strong>kg</strong>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Treino({ logout, user, abrirPerfil, onAbrirPerfilConcluido }) {
  useEffect(() => {
    preCarregarTelas();
  }, []);
  const TREINO_START_KEY = "liftlogic_treino_inicio";
  const TREINO_ATIVO_KEY = "liftlogic_treino_ativo";
  const MAX_TREINO_SEG = 5 * 60 * 60;
  const [exercicios, setExercicios] = useState([]);
  const [divisao, setDivisao] = useState(
    localStorage.getItem("divisao") || null,
  );
  const [cicloInicio, setCicloInicio] = useState(() => {
    const v = localStorage.getItem("df_ciclo_treino_inicio");
    return v ? Number(v) : null;
  });
  const [cicloDias, setCicloDias] = useState(() => {
    const v = localStorage.getItem("df_ciclo_treino_dias");
    return v ? Number(v) : null;
  });
  const [modalCicloConfig, setModalCicloConfig] = useState(false);
  const [modalConfirmarApagarTreino, setModalConfirmarApagarTreino] =
    useState(false);
  const [modalImportarPDF, setModalImportarPDF] = useState(false);
  // Tipo de conta (aluno/profissional) e código do profissional
  const [conta, setConta] = useState({
    tipo_conta: "aluno",
    codigo_profissional: null,
  });
  const [textoTreinoImport, setTextoTreinoImport] = useState("");
  const [processandoPDF, setProcessandoPDF] = useState(false);
  const [progressoOCR, setProgressoOCR] = useState(0);
  const [treinoImportado, setTreinoImportado] = useState(null);
  const [aplicandoImportado, setAplicandoImportado] = useState(false);
  const [treinoAtivo, setTreinoAtivo] = useState(
    () => localStorage.getItem(TREINO_ATIVO_KEY) || "A",
  );
  const [concluidos, setConcluidos] = useState({});
  const [pulados, setPulados] = useState({});
  const [modalDuplicar, setModalDuplicar] = useState(null);
  const [seriesFeitas, setSeriesFeitas] = useState({});
  const [modalDescanso, setModalDescanso] = useState(null);
  const [modalMinimizado, setModalMinimizado] = useState(false);
  const [modalEditEx, setModalEditEx] = useState(null);
  const [salvandoTreino, setSalvandoTreino] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [abaPrincipal, setAbaPrincipal] = useState("home");
  const [perfilCompleto, setPerfilCompleto] = useState(true);
  const [historico, setHistorico] = useState([]);
  const [modalResumo, setModalResumo] = useState(null);
  const [showMore, setShowMore] = useState(false);
  const [subAbaTreino, setSubAbaTreino] = useState("exercicios");
  const [tipoMobTab, setTipoMobTab] = useState("mobilidade");
  const [mobilidadeExercicios, setMobilidadeExercicios] = useState([]);
  const [mobilidadeCarregando, setMobilidadeCarregando] = useState(false);
  const [novoMobNome, setNovoMobNome] = useState("");
  const [novoMobDuracao, setNovoMobDuracao] = useState("30");
  const [novoMobTipo, setNovoMobTipo] = useState("reps");
  const [novoMobReps, setNovoMobReps] = useState("10");
  const [novoMobLados, setNovoMobLados] = useState(false);
  const [novoMobInstrucoes, setNovoMobInstrucoes] = useState("");
  const [ladoMobilidade, setLadoMobilidade] = useState(1);
  const [mobRotinaAberta, setMobRotinaAberta] = useState(null);
  const [nomeRotinaGuiada, setNomeRotinaGuiada] = useState("");
  const [modoGuiadoMobilidade, setModoGuiadoMobilidade] = useState(false);
  const [idxMobilidadeAtual, setIdxMobilidadeAtual] = useState(0);
  const [tempoRestanteMobilidade, setTempoRestanteMobilidade] = useState(0);
  const [pausadoMobilidade, setPausadoMobilidade] = useState(false);
  const [subAbaPerfil, setSubAbaPerfil] = useState("perfil");
  const [ajudaAncora, setAjudaAncora] = useState(null);
  const { ativo: tourAtivo, fechar: fecharTour } = useTour();
  const [celebrando, setCelebrando] = useState(false);
  const [xpGanho, setXpGanho] = useState(0);
  const [mensagemCelebracao, setMensagemCelebracao] = useState("");
  const [novosRecordes, setNovosRecordes] = useState([]);
  const [notifAtivas, setNotifAtivas] = useState(() => {
    const salvo = localStorage.getItem("df_notif_ativas");
    return salvo ? JSON.parse(salvo) : getNotificacoes().map((n) => n.id);
  });
  const [notifPermissao, setNotifPermissao] = useState(
    typeof Notification !== "undefined" ? Notification.permission : "default",
  );
  const [treinando, setTreinando] = useState(() => {
    const salvo = localStorage.getItem(TREINO_START_KEY);
    if (!salvo) return false;
    const elapsed = Math.floor((Date.now() - Number(salvo)) / 1000);
    return elapsed < MAX_TREINO_SEG;
  });
  const [tempoTotal, setTempoTotal] = useState(() => {
    const salvo = localStorage.getItem(TREINO_START_KEY);
    if (!salvo) return 0;
    const elapsed = Math.floor((Date.now() - Number(salvo)) / 1000);
    return elapsed < MAX_TREINO_SEG ? elapsed : 0;
  });
  const [descanso, setDescanso] = useState(0);
  const [descansoPausado, setDescansoPausado] = useState(false);
  const [inputDescanso, setInputDescanso] = useState("");
  const [perfil, setPerfil] = useState({
    nome: "",
    peso: "",
    altura: "",
    idade: "",
    sexo: "M",
    data_nascimento: "",
    sobre_mim: "",
  });
  const [perfilEditado, setPerfilEditado] = useState(false);
  const [perfilOriginal, setPerfilOriginal] = useState(null);
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);
  const [perfilMsg, setPerfilMsg] = useState("");
  const [dashData, setDashData] = useState({
    historico: [],
    exercicioSelecionado: null,
    evolucao: [],
  });
  const [prs, setPrs] = useState({});
  const [modalSuperset, setModalSuperset] = useState(null);
  const [modalTreinosProntos, setModalTreinosProntos] = useState(false);
  const [previewPreset, setPreviewPreset] = useState(null);
  const [aplicandoPreset, setAplicandoPreset] = useState(false);
  const [treinosProntos, setTreinosProntos] = useState([]);
  const [carregandoPresets, setCarregandoPresets] = useState(false);

  const timerRef = useRef(null);
  const descansoRef = useRef(null);
  const alertaAtivoRef = useRef(false);
  const alerta10sDisparadoRef = useRef(false);
  const inicioTreinoRef = useRef(
    localStorage.getItem(TREINO_START_KEY)
      ? Number(localStorage.getItem(TREINO_START_KEY))
      : null,
  );
  const inicioDescansoRef = useRef(null);
  const restanteAoPausarRef = useRef(0);
  const duracaoDescansoRef = useRef(0);
  const nomeExercicioRef = useRef(null);

  const tocarTom = (frequencia, duracaoMs, volume = 0.35) => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = frequencia;
      osc.type = "sine";
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + duracaoMs / 1000,
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duracaoMs / 1000);
    } catch (e) {
      // AudioContext indisponível, ignora silenciosamente
    }
  };

  const tocarSinoDescanso = () => {
    tocarTom(1046, 260);
    setTimeout(() => tocarTom(1318, 300), 200);
  };

  const falar = (texto) => {
    TextToSpeech.speak({
      text: texto,
      lang: "pt-BR",
      rate: 1.05,
      pitch: 1.0,
      volume: 1.0,
      category: "ambient",
    }).catch(() => {
      // TTS indisponível (ex: rodando no navegador sem o plugin nativo)
      try {
        if (!("speechSynthesis" in window)) return;
        const utter = new SpeechSynthesisUtterance(texto);
        utter.lang = "pt-BR";
        window.speechSynthesis.cancel();
        setTimeout(() => window.speechSynthesis.speak(utter), 50);
      } catch (e) {}
    });
  };

  const tocarAvisoDescanso = () => {
    tocarTom(660, 150, 0.3);
    falar("Prepare-se!");
  };

  const [novoExercicio, setNovoExercicio] = useState({
    nome: "",
    series: "",
    repeticoes: "",
    carga: "",
    grupo_muscular: "",
    treino: "A",
    equipamento: "maquina",
    descanso_segundos: "90",
    reps_variam: false,
    reps_por_serie: [],
    carga_variam: false,
    carga_por_serie: [],
    tecnica: "",
  });
  const [sugestoesExercicio, setSugestoesExercicio] = useState([]);
  const [mostrarSugestoes, setMostrarSugestoes] = useState(false);
  const [exerciciosPreset, setExerciciosPreset] = useState([]);
  const [gifsBanco, setGifsBanco] = useState([]);
  const [modalGif, setModalGif] = useState(null);
  // Biblioteca: null | { modo: "novo" } | { modo: "trocar", ex }
  const [biblioteca, setBiblioteca] = useState(null);
  const [buscaGif, setBuscaGif] = useState("");

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 400, tolerance: 6 },
    }),
  );

  const tocarAlertaLongo = () => {
    if (alertaAtivoRef.current) return;
    alertaAtivoRef.current = true;
    tocarSinoDescanso();
    falar("Bora treinar!");
    setTimeout(() => {
      alertaAtivoRef.current = false;
    }, 2500);
  };

  const buscarExercicios = async () => {
    setCarregando(true);
    const { data, error } = await supabase
      .from("exercicio")
      .select("*")
      .eq("user_id", user.id)
      .order("ordem", { ascending: true });
    if (error) console.error("Erro:", error.message);
    else setExercicios(data || []);
    setCarregando(false);
  };

  const [exportandoTreinoPdf, setExportandoTreinoPdf] = useState(false);

  const exportarTreinoPdf = async () => {
    if (exercicios.length === 0) {
      toast("Nenhum exercício pra exportar", "error");
      return;
    }
    setExportandoTreinoPdf(true);
    try {
      const { doc, nomeArquivo } = await gerarPdfTreino({
        exercicios,
        divisao,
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
    setExportandoTreinoPdf(false);
  };

  const buscarHistorico = async () => {
    const { data, error } = await supabase
      .from("treinos_finalizados")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) console.error("Erro:", error.message);
    else setHistorico(data || []);
  };

  const buscarPerfil = async () => {
    const { data, error } = await supabase
      .from("perfil")
      .select("*")
      .eq("user_id", user.id)
      .single();
    if (error && error.code !== "PGRST116")
      console.error("Erro perfil:", error.message);
    // Sem internet não é "sem perfil": abrir o formulário vazio faria a pessoa
    // salvar por cima do perfil dela
    if (error && error.code !== "PGRST116") return;
    if (data) {
      setConta({
        tipo_conta: data.tipo_conta || "aluno",
        codigo_profissional: data.codigo_profissional || null,
      });
      // Escolheu "profissional" no cadastro: ativa na primeira vez que o perfil existe
      if (
        user.user_metadata?.tipo_conta === "profissional" &&
        data.tipo_conta === "aluno" &&
        !data.codigo_profissional &&
        !localStorage.getItem("df_tipo_conta_sincronizado")
      ) {
        localStorage.setItem("df_tipo_conta_sincronizado", "1");
        definirTipoConta(user.id, "profissional", null)
          .then(setConta)
          .catch(() => {});
      }
      const p = {
        nome: data.nome || "",
        peso: data.peso || "",
        altura: data.altura || "",
        idade: data.idade || "",
        sexo: data.sexo || "M",
        data_nascimento: data.data_nascimento || "",
        sobre_mim: data.sobre_mim || "",
        objetivo: data.objetivo || "manter",
      };
      setPerfil(p);
      setPerfilOriginal(p);
      setPerfilEditado(false);
      const completo = !!(
        data.nome &&
        data.peso &&
        data.altura &&
        data.idade &&
        data.sexo
      );
      setPerfilCompleto(completo);
      if (!completo) {
        setAbaPrincipal("perfil");
        setPerfilEditado(true);
      }
    } else {
      setPerfilCompleto(false);
      setAbaPrincipal("perfil");
      setPerfilEditado(true);
    }
  };

  const salvarPerfil = async (e) => {
    e.preventDefault();
    setSalvandoPerfil(true);
    setPerfilMsg("");
    const payload = {
      user_id: user.id,
      nome: perfil.nome,
      peso: Number(perfil.peso),
      altura: Number(perfil.altura),
      idade: perfil.data_nascimento
        ? (() => {
            const nasc = new Date(perfil.data_nascimento + "T00:00:00");
            const hoje = new Date();
            let idade = hoje.getFullYear() - nasc.getFullYear();
            if (
              hoje.getMonth() < nasc.getMonth() ||
              (hoje.getMonth() === nasc.getMonth() &&
                hoje.getDate() < nasc.getDate())
            )
              idade--;
            return idade;
          })()
        : Number(perfil.idade),
      sexo: perfil.sexo,
      objetivo: perfil.objetivo || "manter",
      data_nascimento: perfil.data_nascimento || null,
      sobre_mim: perfil.sobre_mim || "",
    };
    const { error } = await supabase
      .from("perfil")
      .upsert(payload, { onConflict: "user_id" });
    if (error) setPerfilMsg("Erro ao salvar: " + error.message);
    else {
      setPerfilMsg("Perfil salvo com sucesso! ✅");
      setPerfilCompleto(true);
      setPerfilOriginal(perfil);
      setPerfilEditado(false);
    }
    setSalvandoPerfil(false);
    setTimeout(() => setPerfilMsg(""), 3000);
  };

  const buscarDashboard = async () => {
    const { data } = await supabase
      .from("treinos_finalizados")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });
    const filtrado = (data || []).filter((t) => t.created_at !== null);
    setDashData((prev) => ({ ...prev, historico: filtrado }));
  };

  const buscarEvolucao = async (nomeExercicio) => {
    const { data } = await supabase
      .from("historico_carga")
      .select("carga, created_at")
      .eq("user_id", user.id)
      .eq("exercicio_nome", nomeExercicio)
      .order("created_at", { ascending: true });
    setDashData((prev) => ({
      ...prev,
      evolucao: data || [],
      exercicioSelecionado: nomeExercicio,
    }));
  };

  const calcularIMC = () => {
    if (!perfil.peso || !perfil.altura) return null;
    const alturaM = Number(perfil.altura) / 100;
    return (Number(perfil.peso) / (alturaM * alturaM)).toFixed(1);
  };

  const classificarIMC = (imc) => {
    if (imc < 18.5) return { label: "Abaixo do peso", color: "#fbbf24" };
    if (imc < 25) return { label: "Peso normal", color: "#10b981" };
    if (imc < 30) return { label: "Sobrepeso", color: "#f97316" };
    return { label: "Obesidade", color: "#ef4444" };
  };

  const calcularTMB = () => {
    if (!perfil.peso || !perfil.altura || !perfil.idade || !perfil.sexo)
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
  };

  useEffect(() => {
    buscarExercicios();
    buscarPerfil();
    agendarNotificacaoAusencia(3);
    supabase
      .from("exercicios_preset")
      .select("nome, grupo_muscular")
      .then(({ data, error }) => {
        if (error) console.error("Erro ao buscar presets:", error.message);
        else setExerciciosPreset(data || []);
      });
    supabase
      .from("exercicio_gifs")
      .select("*")
      .then(({ data, error }) => {
        if (error) console.error("Erro ao buscar GIFs:", error.message);
        else
          setGifsBanco(
            (data || []).map((g) => ({
              ...g,
              nome: g.nome_exibicao || nomeBonitoGif(g.nome) || g.nome,
              grupo: GRUPO_DO_GIF[g.grupo] || g.grupo,
            })),
          );
      });
  }, []);

  useEffect(() => {
    if (abrirPerfil) {
      setAbaPrincipal("perfil");
      setPerfilEditado(true);
      onAbrirPerfilConcluido?.();
    }
  }, [abrirPerfil]);
  useEffect(() => {
    if (divisao) localStorage.setItem("divisao", divisao);
  }, [divisao]);
  useEffect(() => {
    if (!modalDescanso || modalMinimizado) return;
    const scrollY = window.scrollY;
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = "100%";
    document.body.style.overscrollBehavior = "none";
    document.documentElement.style.overflow = "hidden";
    document.documentElement.style.overscrollBehavior = "none";
    return () => {
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.width = "";
      document.body.style.overscrollBehavior = "";
      document.documentElement.style.overflow = "";
      document.documentElement.style.overscrollBehavior = "";
      window.scrollTo(0, scrollY);
    };
  }, [modalDescanso, modalMinimizado]);

  // Reabre o modal cheio sozinho quando o descanso minimizado CHEGA a
  // zero (transição de >0 pra 0) — nunca por já estar em zero, senão
  // minimizar sem descanso ativo desfazia a si mesmo na hora.
  const descansoAnteriorRef = useRef(0);
  useEffect(() => {
    if (!modalDescanso) {
      setModalMinimizado(false);
      descansoAnteriorRef.current = 0;
      return;
    }
    if (modalMinimizado && descansoAnteriorRef.current > 0 && descanso === 0) {
      setModalMinimizado(false);
    }
    descansoAnteriorRef.current = descanso;
  }, [modalDescanso, modalMinimizado, descanso]);

  // Minimizar sempre esconde o modal em vez de fechar — a única forma
  // de encerrar de vez é o ✕ na pilula flutuante.
  const fecharModalDescanso = () => {
    setModalMinimizado(true);
  };
  useEffect(() => {
    buscarHistorico();
  }, []);
  useEffect(() => {
    if (abaPrincipal === "perfil") buscarPerfil();
  }, [abaPrincipal]);
  useEffect(() => {
    if (abaPrincipal === "dashboard") buscarDashboard();
  }, [abaPrincipal]);

  useEffect(() => {
    if (subAbaTreino !== "stats" || exercicios.length === 0) return;
    // Uma consulta só (antes era uma por exercício) e o recorde sai daqui
    supabase
      .from("historico_carga")
      .select("exercicio_nome, carga, created_at")
      .eq("user_id", user.id)
      .order("carga", { ascending: false })
      .order("id")
      .then(({ data }) => {
        const map = Object.fromEntries(
          exercicios.map((ex) => [ex.nome, { pr: null, data: null }]),
        );
        (data || []).forEach((r) => {
          const m = map[r.exercicio_nome];
          if (m && !m.data) map[r.exercicio_nome] = { pr: r.carga || null, data: r.created_at };
        });
        setPrs(map);
      });
  }, [subAbaTreino, exercicios.length]);

  // ── Mobilidade ──────────────────────────────────────────────
  const ROTINA_5_MIN = [
    {
      nome: "Balanço frontal",
      tipo: "reps",
      repeticoes: 20,
      lados: false,
      instrucoes:
        "Em pé, apoie uma mão na parede ou numa cadeira. Com a perna esticada, balance ela pra frente e pra trás de forma controlada, sem arquear as costas. Faça 10 com uma perna e 10 com a outra.",
    },
    {
      nome: "Balanço lateral",
      tipo: "reps",
      repeticoes: 20,
      lados: false,
      instrucoes:
        "De frente pra parede, apoie as duas mãos. Balance a perna esticada de um lado pro outro, cruzando na frente do corpo, mantendo o tronco parado. Faça 10 com uma perna e 10 com a outra.",
    },
    {
      nome: "Abrir e fechar o quadril",
      tipo: "reps",
      repeticoes: 15,
      lados: false,
      instrucoes:
        "Em pé, levante um joelho na frente do corpo (na altura do quadril). Gire o joelho pra fora, abrindo o quadril, e traga de volta pro meio. Alterne as pernas durante as repetições, sem tombar o tronco.",
    },
    {
      nome: "Cossack Squat",
      tipo: "reps",
      repeticoes: 10,
      lados: true,
      instrucoes:
        "Pés bem afastados, bem mais que a largura dos ombros. Jogue o peso pra um lado e agache fundo nessa perna, com o calcanhar no chão e o peito erguido. A outra perna fica esticada, com a ponta do pé pra cima. Empurre de volta pro centro e faça pro outro lado.",
    },
    {
      nome: "Segurar joelho alto",
      tipo: "tempo",
      duracao_segundos: 20,
      lados: true,
      instrucoes:
        "Em pé, puxe um joelho em direção ao peito com as duas mãos e segure. Mantenha o corpo alto e a perna de apoio firme (estica o joelho dela). Depois troque de perna.",
    },
  ];

  const rotuloMob = (ex) =>
    (ex.tipo === "reps" ? `${ex.repeticoes}x` : `${ex.duracao_segundos}s`) +
    (ex.lados ? " cada lado" : "");

  const buscarMobilidade = async () => {
    setMobilidadeCarregando(true);
    const { data } = await supabase
      .from("mobilidade_exercicios")
      .select("*")
      .eq("user_id", user.id)
      .order("ordem", { ascending: true });
    setMobilidadeExercicios(data || []);
    setMobilidadeCarregando(false);
  };

  const carregarRotina5Min = async () => {
    const { data, error } = await supabase
      .from("mobilidade_exercicios")
      .insert(
        ROTINA_5_MIN.map((ex, i) => ({
          user_id: user.id,
          nome: ex.nome,
          tipo: ex.tipo,
          repeticoes: ex.repeticoes || null,
          duracao_segundos: ex.duracao_segundos || 30,
          lados: ex.lados,
          instrucoes: ex.instrucoes,
          ordem: mobilidadeExercicios.length + i,
        })),
      )
      .select();
    if (error) return toast(error.message, "error");
    setMobilidadeExercicios((prev) => [...prev, ...(data || [])]);
  };

  // copia uma rotina pronta pra "Minha rotina" (aí dá pra editar/apagar)
  const copiarRotinaParaMinha = async (rotina) => {
    const { data, error } = await supabase
      .from("mobilidade_exercicios")
      .insert(
        rotina.exercicios.map((ex, i) => ({
          user_id: user.id,
          nome: ex.nome,
          tipo: ex.tipo,
          repeticoes: ex.repeticoes || null,
          duracao_segundos: ex.duracao_segundos || 30,
          lados: ex.lados,
          instrucoes: ex.instrucoes,
          ordem: mobilidadeExercicios.length + i,
        })),
      )
      .select();
    if (error) return toast(error.message, "error");
    setMobilidadeExercicios((prev) => [...prev, ...(data || [])]);
    toast(`"${rotina.nome}" copiada pra Minha rotina ✅`, "success");
  };

  useEffect(() => {
    // não recarrega a lista no meio de uma rotina guiada
    if (subAbaTreino !== "mobilidade" || modoGuiadoMobilidade) return;
    buscarMobilidade();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subAbaTreino]);

  const adicionarExercicioMobilidade = async () => {
    if (!novoMobNome.trim()) return toast("Dá um nome pro exercício!", "error");
    const ehReps = novoMobTipo === "reps";
    const { data, error } = await supabase
      .from("mobilidade_exercicios")
      .insert([
        {
          user_id: user.id,
          nome: novoMobNome.trim(),
          tipo: novoMobTipo,
          repeticoes: ehReps
            ? Math.max(1, parseInt(novoMobReps, 10) || 10)
            : null,
          duracao_segundos: Math.max(5, parseInt(novoMobDuracao, 10) || 30),
          lados: novoMobLados,
          instrucoes: novoMobInstrucoes.trim() || null,
          ordem: mobilidadeExercicios.length,
        },
      ])
      .select();
    if (error) return toast(error.message, "error");
    setMobilidadeExercicios((prev) => [...prev, data[0]]);
    setNovoMobNome("");
    setNovoMobDuracao("30");
    setNovoMobReps("10");
    setNovoMobLados(false);
    setNovoMobInstrucoes("");
  };

  const removerExercicioMobilidade = async (id) => {
    if (!(await salvou(supabase.from("mobilidade_exercicios").delete().eq("id", id)))) return;
    setMobilidadeExercicios((prev) => prev.filter((ex) => ex.id !== id));
  };

  const iniciarListaMobilidade = (lista, nome) => {
    if (lista.length === 0) return;
    setNomeRotinaGuiada(nome);
    setIdxMobilidadeAtual(0);
    setLadoMobilidade(1);
    setTempoRestanteMobilidade(lista[0].duracao_segundos || 30);
    setPausadoMobilidade(false);
    setModoGuiadoMobilidade(true);
  };

  const iniciarRotinaMobilidade = () =>
    iniciarListaMobilidade(mobilidadeExercicios, "Minha rotina");

  // rotina pronta: a lista guiada usa o mesmo estado; ao sair, recarrega a sua
  const iniciarRotinaPronta = (rotina) => {
    const lista = rotina.exercicios.map((ex, i) => ({
      ...ex,
      id: `${rotina.id}-${i}`,
      duracao_segundos: ex.duracao_segundos || 30,
    }));
    setMobilidadeExercicios(lista);
    iniciarListaMobilidade(lista, rotina.nome);
  };

  const sairRotinaMobilidade = () => {
    setModoGuiadoMobilidade(false);
    buscarMobilidade();
  };

  const finalizarRotinaMobilidade = async () => {
    setModoGuiadoMobilidade(false);
    const agora = new Date();
    const hojeStr = new Date(
      agora.getTime() - agora.getTimezoneOffset() * 60000,
    )
      .toISOString()
      .split("T")[0];
    // XP só na primeira rotina do dia
    const { count } = await supabase
      .from("mobilidade_log")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("tipo", tipoPorNome(nomeRotinaGuiada))
      .eq("data", hojeStr);
    if (!(await salvou(supabase.from("mobilidade_log").insert([
      {
        user_id: user.id,
        data: hojeStr,
        rotina: nomeRotinaGuiada,
        tipo: tipoPorNome(nomeRotinaGuiada),
      },
    ])))) return;
    if (!count)
      await ganharXP(
        user.id,
        tipoPorNome(nomeRotinaGuiada) === "alongamento"
          ? "alongamento_concluido"
          : "mobilidade_concluida",
      );
    toast(
      count ? "Mobilidade concluída! 🧘" : "Mobilidade concluída! +15 XP 🧘",
      "success",
    );
    buscarMobilidade();
  };

  const proximoExercicioMobilidade = () => {
    const proximoIdx = idxMobilidadeAtual + 1;
    if (proximoIdx >= mobilidadeExercicios.length) {
      finalizarRotinaMobilidade();
      return;
    }
    setIdxMobilidadeAtual(proximoIdx);
    setLadoMobilidade(1);
    setTempoRestanteMobilidade(
      mobilidadeExercicios[proximoIdx].duracao_segundos,
    );
  };

  // fim do tempo: se o exercício tem 2 lados, troca de lado antes de avançar
  const terminouTempoMobilidade = () => {
    const ex = mobilidadeExercicios[idxMobilidadeAtual];
    if (ex?.lados && ladoMobilidade === 1) {
      setLadoMobilidade(2);
      setTempoRestanteMobilidade(ex.duracao_segundos);
      return;
    }
    proximoExercicioMobilidade();
  };

  useEffect(() => {
    if (!modoGuiadoMobilidade || pausadoMobilidade) return;
    if (mobilidadeExercicios[idxMobilidadeAtual]?.tipo === "reps") return;
    if (tempoRestanteMobilidade <= 0) {
      terminouTempoMobilidade();
      return;
    }
    const id = setTimeout(() => {
      setTempoRestanteMobilidade((t) => t - 1);
    }, 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modoGuiadoMobilidade, pausadoMobilidade, tempoRestanteMobilidade]);

  useEffect(() => {
    if (treinando) {
      timerRef.current = setInterval(() => {
        const elapsed = Math.floor(
          (Date.now() - inicioTreinoRef.current) / 1000,
        );
        if (elapsed >= MAX_TREINO_SEG) {
          clearInterval(timerRef.current);
          localStorage.removeItem(TREINO_START_KEY);
          localStorage.removeItem(TREINO_ATIVO_KEY);
          setTreinando(false);
          setTempoTotal(MAX_TREINO_SEG);
          return;
        }
        setTempoTotal(elapsed);
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [treinando]);

  const iniciarTimerDescanso = (segundos) => {
    clearInterval(descansoRef.current);
    descansoRef.current = null;
    inicioDescansoRef.current = Date.now();
    duracaoDescansoRef.current = segundos;
    setDescanso(segundos);
    setDescansoPausado(false);
    alerta10sDisparadoRef.current = false;
    agendarNotificacaoDescanso(segundos);
    falar("Iniciando intervalo");
    descansoRef.current = setInterval(() => {
      const restante =
        duracaoDescansoRef.current -
        Math.floor((Date.now() - inicioDescansoRef.current) / 1000);
      if (restante <= 0) {
        clearInterval(descansoRef.current);
        descansoRef.current = null;
        inicioDescansoRef.current = null;
        duracaoDescansoRef.current = 0;
        setDescanso(0);
        alerta10sDisparadoRef.current = false;
        cancelarNotificacaoDescanso();
        tocarAlertaLongo();
      } else {
        if (restante === 5 && !alerta10sDisparadoRef.current) {
          alerta10sDisparadoRef.current = true;
          tocarAvisoDescanso();
        }
        setDescanso(restante);
      }
    }, 1000);
  };

  const adicionarDescanso = (segundos) => {
    const atual =
      duracaoDescansoRef.current > 0
        ? duracaoDescansoRef.current -
          Math.floor((Date.now() - inicioDescansoRef.current) / 1000)
        : 0;
    iniciarTimerDescanso(Math.max(0, atual) + segundos);
  };

  const iniciarDescansoManual = () => {
    const segundos = parseInt(inputDescanso, 10);
    if (!Number.isFinite(segundos) || segundos <= 0) return;
    iniciarTimerDescanso(segundos);
    setInputDescanso("");
  };

  const cancelarDescanso = () => {
    clearInterval(descansoRef.current);
    descansoRef.current = null;
    inicioDescansoRef.current = null;
    duracaoDescansoRef.current = 0;
    setDescanso(0);
    setDescansoPausado(false);
    cancelarNotificacaoDescanso();
  };

  const pausarDescanso = () => {
    if (!descansoRef.current) return;
    clearInterval(descansoRef.current);
    descansoRef.current = null;
    const restante =
      duracaoDescansoRef.current -
      Math.floor((Date.now() - inicioDescansoRef.current) / 1000);
    restanteAoPausarRef.current = Math.max(0, restante);
    setDescansoPausado(true);
    cancelarNotificacaoDescanso();
  };

  const retomarDescanso = () => {
    if (restanteAoPausarRef.current <= 0) return;
    setDescansoPausado(false);
    iniciarTimerDescanso(restanteAoPausarRef.current);
  };

  const handleDragEnd = async (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const exerciciosFiltrados = exercicios.filter(
      (ex) => ex.treino === treinoAtivo,
    );
    const outrosExercicios = exercicios.filter(
      (ex) => ex.treino !== treinoAtivo,
    );
    const oldIndex = exerciciosFiltrados.findIndex((ex) => ex.id === active.id);
    const newIndex = exerciciosFiltrados.findIndex((ex) => ex.id === over.id);
    const novaOrdem = arrayMove(exerciciosFiltrados, oldIndex, newIndex);
    setExercicios([...outrosExercicios, ...novaOrdem]);
    const updates = novaOrdem.map((ex, index) =>
      supabase
        .from("exercicio")
        .update({ ordem: index })
        .eq("id", ex.id)
        .eq("user_id", user.id),
    );
    if (!(await salvou(...updates))) buscarExercicios();
  };

  const finalizarTreino = () => {
    clearInterval(timerRef.current);
    const treinoIniciado =
      localStorage.getItem(TREINO_ATIVO_KEY) || treinoAtivo;
    const filtrados = exercicios.filter((ex) => ex.treino === treinoIniciado);
    const naoPulados = filtrados.filter((ex) => !pulados[ex.id]);
    const volumeTotal = naoPulados.reduce((acc, ex) => {
      const seriesEfetivas = Math.max(
        0,
        Number(ex.series || 0) - Number(ex.aquecimento_series || 0),
      );
      return (
        acc +
        seriesEfetivas * Number(ex.repeticoes || 0) * Number(ex.carga || 0)
      );
    }, 0);
    const concluídosCount = Object.values(concluidos).filter(Boolean).length;
    // Começa em "moderado" (MET 5); o resumo pergunta como foi e recalcula
    const pesoKg = Number(perfil.peso) || null;
    const kcal = pesoKg ? Math.round(5.0 * pesoKg * (tempoTotal / 3600)) : null;
    const maisHeavy = naoPulados.reduce(
      (max, ex) => (Number(ex.carga) > Number(max?.carga || 0) ? ex : max),
      null,
    );
    setModalResumo({
      volumeTotal,
      concluídosCount,
      total: naoPulados.length,
      puladosCount: filtrados.length - naoPulados.length,
      kcal,
      pesoKg,
      intensidade: "moderado",
      maisHeavy,
      treinoIniciado,
    });
  };

  // Finalizar: só 2 consultas (em paralelo) antes de fechar o resumo; o resto
  // (histórico de carga, recarregar histórico, XP) roda em segundo plano.
  const confirmarFinalizarTreino = async () => {
    if (salvandoTreino) return;
    setSalvandoTreino(true);
    const treinoIniciado =
      modalResumo?.treinoIniciado ||
      localStorage.getItem(TREINO_ATIVO_KEY) ||
      treinoAtivo;
    const filtrados = exercicios.filter((ex) => ex.treino === treinoIniciado);
    const naoPulados = filtrados.filter((ex) => !pulados[ex.id]);
    // Mesmo volume mostrado no resumo (sem exercícios pulados/aquecimento)
    const volumeTotal = Math.round(modalResumo?.volumeTotal ?? 0);
    const cargaEfetiva = (ex) =>
      ex.carga_por_serie && ex.carga_por_serie.length > 0
        ? Math.max(...ex.carga_por_serie.map(Number))
        : Number(ex.carga || 0);
    const nomesExercicios = naoPulados.map((ex) => ex.nome);

    const [salvo, anteriores] = await Promise.all([
      supabase
        .from("treinos_finalizados")
        .insert([
          {
            treino: treinoIniciado,
            tempo_segundos: tempoTotal,
            volume_total: volumeTotal,
            kcal: modalResumo?.kcal || 0,
            user_id: user.id,
          },
        ])
        .select(),
      nomesExercicios.length
        ? supabase
            .from("historico_carga")
            .select("exercicio_nome, carga")
            .eq("user_id", user.id)
            .in("exercicio_nome", nomesExercicios)
        : Promise.resolve({ data: [] }),
    ]);
    if (salvo.error) {
      // Não perde o treino: continua em andamento para tentar de novo
      toast("Erro ao salvar o treino: " + salvo.error.message, "error", 6000);
      setSalvandoTreino(false);
      return;
    }
    // Só agora (salvo com sucesso) apaga o treino em andamento do aparelho
    localStorage.removeItem(TREINO_START_KEY);
    localStorage.removeItem(TREINO_ATIVO_KEY);

    const maximosAnteriores = {};
    (anteriores.data || []).forEach((r) => {
      const atual = maximosAnteriores[r.exercicio_nome] || 0;
      if (Number(r.carga) > atual)
        maximosAnteriores[r.exercicio_nome] = Number(r.carga);
    });
    const novosRecordesDetectados = [];
    naoPulados.forEach((ex) => {
      const recordeAnterior = maximosAnteriores[ex.nome];
      const cargaNova = cargaEfetiva(ex);
      if (recordeAnterior && cargaNova > recordeAnterior) {
        novosRecordesDetectados.push({
          nome: ex.nome,
          cargaNova,
          cargaAntiga: recordeAnterior,
        });
      }
    });

    // Tela: fecha e comemora na hora
    setModalResumo(null);
    setTreinando(false);
    setTempoTotal(0);
    // Fecha o treino guiado junto (se o descanso estava rolando, zerar ele
    // com o guiado minimizado fazia o guiado reabrir sozinho)
    setModalDescanso(null);
    setModalMinimizado(false);
    cancelarDescanso();
    setConcluidos({});
    setPulados({});
    setSeriesFeitas({});
    setSalvandoTreino(false);
    setNovosRecordes(novosRecordesDetectados);

    // Segundo plano
    supabase
      .from("historico_carga")
      .insert(
        naoPulados.map((ex) => ({
          user_id: user.id,
          exercicio_nome: ex.nome,
          carga: cargaEfetiva(ex),
          treino: treinoIniciado,
        })),
      )
      .then(
        ({ error }) =>
          error && console.error("historico_carga:", error.message),
      );
    buscarHistorico();
    ganharXP(user.id, "treino_finalizado").catch(() => {});

    const mensagens = [
      "Mais um tijolo na forja. Continue assim! 💪",
      "Sem desculpas, só resultado. Você mandou bem! 🔥",
      "Enquanto outros dormiam, você estava aqui. Respeito! ⚔️",
      "Consistência é o segredo. Você tá provando isso! 🏆",
      "Seu eu do futuro agradece esse treino hoje. 🚀",
      "Dor passa, fraqueza vai embora, orgulho fica! 💥",
      "Mais forte do que ontem. Sempre. 🧱",
      "Cada rep conta. Cada treino forja quem você é! ⭐",
    ];
    const msg = mensagens[Math.floor(Math.random() * mensagens.length)];
    setMensagemCelebracao(msg);
    setXpGanho(50);
    setCelebrando(true);
    setTimeout(() => setCelebrando(false), 3500);
  };

  // Todos os GIFs: os modelos animados da biblioteca + os do banco que não
  // repetem um modelo (mesmo nome).
  const todasGifs = useMemo(() => {
    const nomes = new Set(CATALOGO_GIFS.map((g) => normalizar(g.nome)));
    return [
      ...CATALOGO_GIFS,
      ...gifsBanco.filter((g) => g.url && !nomes.has(normalizar(g.nome))),
    ];
  }, [gifsBanco]);

  // GIF do exercício: o escolhido à mão (gif_url) ou o mais parecido pelo nome
  const gifDoExercicio = (ex) => {
    if (ex.gif_url) return { url: ex.gif_url, automatico: false };
    const g = acharGif(ex.nome, todasGifs);
    return g ? { url: g.url, automatico: true, nome: g.nome } : null;
  };

  // Quantas vezes cada GIF aparece nos seus treinos (só com a biblioteca aberta)
  const usadosGif = useMemo(() => {
    if (!biblioteca) return null;
    const m = new Map();
    exercicios.forEach((ex) => {
      const url = ex.gif_url || acharGif(ex.nome, todasGifs)?.url;
      if (url) m.set(url, (m.get(url) || 0) + 1);
    });
    return m;
  }, [biblioteca, exercicios, todasGifs]);

  const escolherDaBiblioteca = (g) => {
    if (biblioteca?.modo === "trocar") {
      salvarGifExercicio(biblioteca.ex, g.url);
    } else {
      setNovoExercicio((n) => ({
        ...n,
        nome: g.nome,
        grupo_muscular: g.grupo || n.grupo_muscular,
        gif_url: g.url,
      }));
      setSugestoesExercicio([]);
      setMostrarSugestoes(false);
    }
    setBiblioteca(null);
  };

  const salvarGifExercicio = async (ex, url) => {
    const { error } = await supabase
      .from("exercicio")
      .update({ gif_url: url })
      .eq("id", ex.id);
    if (error) return toast(error.message, "error");
    setExercicios((prev) =>
      prev.map((e) => (e.id === ex.id ? { ...e, gif_url: url } : e)),
    );
    setModalGif((m) => (m ? { ...m, ex: { ...m.ex, gif_url: url } } : m));
    setBuscaGif("");
  };

  const GRUPO_DO_GIF = {
    "ABDOMEN E CORE": "Abdômen",
    "BÍCEPS E ANTE BRAÇO": "Bíceps",
    "COSTAS E TRAPEZIO": "Costas",
    OMBRO: "Ombro",
    PANTURRILHA: "Panturrilha",
    PEITORAL: "Peitoral",
    PERNAS: "Pernas",
    TRÍCEPS: "Tríceps",
  };

  const buscarSugestoesExercicio = (texto) => {
    // digitou à mão = desvincula o GIF escolhido antes
    setNovoExercicio({ ...novoExercicio, nome: texto, gif_url: null });
    if (texto.trim().length < 2) {
      setSugestoesExercicio([]);
      setMostrarSugestoes(false);
      return;
    }
    const normalizar = (str) =>
      str
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    const termo = normalizar(texto.trim());
    const palavras = termo.split(/\s+/).filter(Boolean);
    const dosGifs = todasGifs
      .filter((g) => {
        const n = normalizar(g.nome);
        return palavras.every((p) => n.includes(p));
      })
      .slice(0, 6)
      .map((g) => ({
        nome: g.nome,
        grupo_muscular: GRUPO_DO_GIF[g.grupo] || g.grupo,
        gif_url: g.url,
      }));
    const nomesGif = new Set(dosGifs.map((g) => normalizar(g.nome)));
    const dosPresets = exerciciosPreset
      .filter(
        (ex) =>
          !nomesGif.has(normalizar(ex.nome)) &&
          (normalizar(ex.nome).includes(termo) ||
            normalizar(ex.grupo_muscular).includes(termo)),
      )
      .slice(0, 8 - dosGifs.length);
    const encontrados = [...dosGifs, ...dosPresets];
    setSugestoesExercicio(encontrados);
    setMostrarSugestoes(encontrados.length > 0);
  };

  const selecionarExercicioPreset = (preset) => {
    setNovoExercicio({
      ...novoExercicio,
      nome: preset.nome,
      grupo_muscular: preset.grupo_muscular,
      gif_url: preset.gif_url || null,
    });
    setSugestoesExercicio([]);
    setMostrarSugestoes(false);
  };

  const salvarExercicio = async (e) => {
    e.preventDefault();
    setCarregando(true);
    const exerciciosFiltrados = exercicios.filter(
      (ex) => ex.treino === treinoAtivo,
    );
    const repsPorSerieFinal = novoExercicio.reps_variam
      ? (novoExercicio.reps_por_serie || []).map((r) => Number(r) || 0)
      : null;
    const cargaPorSerieFinal = novoExercicio.carga_variam
      ? (novoExercicio.carga_por_serie || []).map((c) => Number(c) || 0)
      : null;
    const { error } = await gravarComTecnica(
      (d) => supabase.from("exercicio").insert(d),
      [
        {
          nome: novoExercicio.nome,
          grupo_muscular: novoExercicio.grupo_muscular,
          series: Number(novoExercicio.series),
          repeticoes: Number(novoExercicio.repeticoes),
          reps_por_serie: repsPorSerieFinal,
          carga: Number(novoExercicio.carga),
          carga_por_serie: cargaPorSerieFinal,
          treino: treinoAtivo,
          user_id: user.id,
          ordem: exerciciosFiltrados.length,
          equipamento: novoExercicio.equipamento,
          descanso_segundos: Number(novoExercicio.descanso_segundos) || 90,
          gif_url: novoExercicio.gif_url || null,
          ...(novoExercicio.tecnica ? { tecnica: novoExercicio.tecnica } : {}),
        },
      ],
    );
    if (error) toast(error.message, "error");
    else {
      buscarExercicios();
      setNovoExercicio({
        nome: "",
        series: "",
        repeticoes: "",
        carga: "",
        grupo_muscular: "",
        gif_url: null,
        treino: treinoAtivo,
        equipamento: "maquina",
        reps_variam: false,
        reps_por_serie: [],
        carga_variam: false,
        carga_por_serie: [],
        tecnica: "",
      });
      nomeExercicioRef.current?.focus();
    }
    setCarregando(false);
  };

  const atualizarExercicio = async (id, campo, valor) => {
    const valorFinal = ["carga", "series", "repeticoes"].includes(campo)
      ? Number(valor)
      : valor;
    const { error } = await supabase
      .from("exercicio")
      .update({ [campo]: valorFinal })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) console.error(error.message);
    else buscarExercicios();
  };

  const deletarExercicio = async (id) => {
    const { error } = await supabase
      .from("exercicio")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) toast(error.message, "error");
    else buscarExercicios();
  };

  // Treino guiado: alterar a carga já salva no exercício (vale pros próximos
  // treinos). Na tela muda na hora; no banco grava ~0,7s depois do último toque.
  const timersCarga = useRef({});
  const alterarCargaExercicio = (exId, novaCarga, serieIdx = null) => {
    const valor = Math.max(0, Math.round(Number(novaCarga) * 100) / 100 || 0);
    let alteracao = null;
    setExercicios((prev) =>
      prev.map((e) => {
        if (e.id !== exId) return e;
        const piramide =
          Array.isArray(e.carga_por_serie) && e.carga_por_serie.length > 0;
        if (
          piramide &&
          serieIdx !== null &&
          serieIdx < e.carga_por_serie.length
        ) {
          const lista = [...e.carga_por_serie];
          lista[serieIdx] = valor;
          alteracao = { carga_por_serie: lista };
        } else {
          alteracao = { carga: valor };
        }
        return { ...e, ...alteracao };
      }),
    );
    clearTimeout(timersCarga.current[exId]);
    timersCarga.current[exId] = setTimeout(async () => {
      if (!alteracao) return;
      const { error } = await supabase
        .from("exercicio")
        .update(alteracao)
        .eq("id", exId)
        .eq("user_id", user.id);
      if (error)
        toast("Não foi possível salvar a carga: " + error.message, "error");
    }, 700);
  };

  const toggleConcluido = (id) => {
    const ex = exercicios.find((e) => e.id === id);
    if (!ex) return;
    if (concluidos[id]) return;
    const supersetGrupo = ex.superset_id
      ? exerciciosFiltrados.filter((e) => e.superset_id === ex.superset_id)
      : null;
    setModalDescanso({
      exId: ex.id,
      nomeEx: ex.nome,
      serieAtual: seriesFeitas[ex.id] || 0,
      totalSeries: Number(ex.series),
      descansoSeg: Number(ex.descanso_segundos) || 90,
      carga: ex.carga,
      repeticoes: ex.repeticoes,
      repsPorSerie: ex.reps_por_serie || null,
      cargaPorSerie: ex.carga_por_serie || null,
      supersetExs: supersetGrupo,
      supersetIdx: supersetGrupo
        ? supersetGrupo.findIndex((e) => e.id === ex.id)
        : 0,
    });
    cancelarDescanso();
  };

  const vincularSuperset = async (exOrigem, exDestino) => {
    const supersetId = exOrigem.superset_id || gerarUUID();
    const { error: erro1 } = await supabase
      .from("exercicio")
      .update({ superset_id: supersetId })
      .eq("id", exOrigem.id)
      .eq("user_id", user.id);
    const { error: erro2 } = await supabase
      .from("exercicio")
      .update({ superset_id: supersetId })
      .eq("id", exDestino.id)
      .eq("user_id", user.id);
    if (erro1 || erro2) {
      toast(
        "Erro ao vincular superset: " + (erro1?.message || erro2?.message),
        "error",
      );
      return;
    }
    await buscarExercicios();
    toast("Superset vinculado! 🔗", "success");
    setModalSuperset(null);
  };

  const pularExercicio = (id) => {
    setPulados((prev) => ({ ...prev, [id]: true }));
  };

  const desfazerPular = (id) => {
    setPulados((prev) => {
      const copia = { ...prev };
      delete copia[id];
      return copia;
    });
  };

  const duplicarExercicio = async (ex, letraDestino) => {
    const exerciciosDestino = exercicios.filter(
      (e) => e.treino === letraDestino,
    );
    const { error } = await supabase.from("exercicio").insert([
      {
        nome: ex.nome,
        grupo_muscular: ex.grupo_muscular,
        series: ex.series,
        repeticoes: ex.repeticoes,
        reps_por_serie: ex.reps_por_serie,
        carga: ex.carga,
        carga_por_serie: ex.carga_por_serie,
        treino: letraDestino,
        user_id: user.id,
        ordem: exerciciosDestino.length,
        equipamento: ex.equipamento,
        descanso_segundos: ex.descanso_segundos,
        observacao: ex.observacao,
        aquecimento_series: ex.aquecimento_series,
        ...(ex.tecnica ? { tecnica: ex.tecnica } : {}),
      },
    ]);
    if (error) toast(error.message, "error");
    else {
      toast(`Duplicado pro Treino ${letraDestino}! ✅`, "success");
      buscarExercicios();
    }
    setModalDuplicar(null);
  };

  // Cor consistente por superset_id, só pra dar destaque visual na lista
  const corSuperset = (supersetId) => {
    if (!supersetId) return null;
    const cores = ["#f97316", "#06b6d4", "#ec4899", "#a3e635", "#f472b6"];
    let hash = 0;
    for (let i = 0; i < supersetId.length; i++)
      hash = (hash * 31 + supersetId.charCodeAt(i)) % cores.length;
    return cores[hash];
  };

  const desvincularSuperset = async (ex) => {
    if (!(await salvou(supabase
      .from("exercicio")
      .update({ superset_id: null })
      .eq("superset_id", ex.superset_id)
      .eq("user_id", user.id)))) return;
    buscarExercicios();
  };

  const buscarTreinosProntos = async () => {
    if (treinosProntos.length > 0 || carregandoPresets) return;
    setCarregandoPresets(true);
    const { data: presets, error: erroPresets } = await supabase
      .from("treinos_prontos")
      .select("*")
      .order("categoria", { ascending: true })
      .order("ordem", { ascending: true });
    if (erroPresets) {
      toast("Erro ao buscar treinos prontos: " + erroPresets.message, "error");
      setCarregandoPresets(false);
      return;
    }
    const { data: exs, error: erroExs } = await supabase
      .from("treinos_prontos_exercicios")
      .select("*")
      .order("ordem", { ascending: true });
    if (erroExs) {
      toast("Erro ao buscar exercícios: " + erroExs.message, "error");
      setCarregandoPresets(false);
      return;
    }
    const montados = (presets || []).map((p) => {
      const exsDoPreset = (exs || []).filter(
        (e) => e.treino_pronto_id === p.id,
      );
      const dias = {};
      exsDoPreset.forEach((e) => {
        if (!dias[e.letra]) dias[e.letra] = [];
        dias[e.letra].push(e);
      });
      return { ...p, dias };
    });
    setTreinosProntos(montados);
    setCarregandoPresets(false);
  };

  const configurarCiclo = (dias) => {
    const agora = Date.now();
    localStorage.setItem("df_ciclo_treino_inicio", String(agora));
    localStorage.setItem("df_ciclo_treino_dias", String(dias));
    setCicloInicio(agora);
    setCicloDias(dias);
    setModalCicloConfig(false);
    toast(`Troca de treino configurada pra cada ${dias} dias!`, "success");
  };

  const desativarCiclo = () => {
    localStorage.removeItem("df_ciclo_treino_inicio");
    localStorage.removeItem("df_ciclo_treino_dias");
    setCicloInicio(null);
    setCicloDias(null);
    setModalCicloConfig(false);
  };

  const reiniciarCicloSeAtivo = () => {
    if (!cicloDias) return;
    const agora = Date.now();
    localStorage.setItem("df_ciclo_treino_inicio", String(agora));
    setCicloInicio(agora);
  };

  const processarPDF = async (file) => {
    if (!file) return;
    setProcessandoPDF(true);
    setProgressoOCR(0);
    try {
      const ehImagem = file.type.startsWith("image/");
      const texto = ehImagem
        ? await extrairTextoImagem(file, (pct) => setProgressoOCR(pct))
        : await extrairTextoPDF(file);
      const dias = parsearTreinoTexto(texto);
      const totalExercicios = Object.values(dias).reduce(
        (acc, lista) => acc + lista.length,
        0,
      );
      if (totalExercicios === 0) {
        toast(
          ehImagem
            ? "Não consegui reconhecer nenhum exercício nessa imagem. Se for letra de mão, o OCR costuma errar bastante — tenta uma foto mais nítida ou edita manualmente."
            : "Não consegui reconhecer nenhum exercício nesse PDF. Tenta editar manualmente ou usar outro arquivo.",
          "warning",
          6000,
        );
        setTreinoImportado({ A: [] });
      } else {
        setTreinoImportado(dias);
      }
    } catch (err) {
      toast("Erro ao ler o arquivo: " + err.message, "error");
    }
    setProcessandoPDF(false);
    setProgressoOCR(0);
  };

  const atualizarExercicioImportado = (letra, index, campo, valor) => {
    setTreinoImportado((prev) => {
      const copia = { ...prev };
      copia[letra] = [...copia[letra]];
      copia[letra][index] = { ...copia[letra][index], [campo]: valor };
      return copia;
    });
  };

  const alternarPiramideImportado = (letra, index) => {
    setTreinoImportado((prev) => {
      const copia = { ...prev };
      copia[letra] = [...copia[letra]];
      const ex = copia[letra][index];
      const ligado = !(ex.reps_variam || ex.carga_variam);
      const totalSeries = Number(ex.series) || 1;
      copia[letra][index] = {
        ...ex,
        reps_variam: ligado,
        carga_variam: ligado,
        reps_por_serie: ligado
          ? Array.from(
              { length: totalSeries },
              (_, i) => ex.reps_por_serie?.[i] ?? ex.repeticoes,
            )
          : ex.reps_por_serie,
        carga_por_serie: ligado
          ? Array.from(
              { length: totalSeries },
              (_, i) => ex.carga_por_serie?.[i] ?? ex.carga,
            )
          : ex.carga_por_serie,
      };
      return copia;
    });
  };

  const atualizarSerieImportada = (letra, index, campo, serieIdx, valor) => {
    setTreinoImportado((prev) => {
      const copia = { ...prev };
      copia[letra] = [...copia[letra]];
      const ex = { ...copia[letra][index] };
      const arr = [...(ex[campo] || [])];
      arr[serieIdx] = valor;
      ex[campo] = arr;
      copia[letra][index] = ex;
      return copia;
    });
  };

  const removerExercicioImportado = (letra, index) => {
    setTreinoImportado((prev) => {
      const copia = { ...prev };
      copia[letra] = copia[letra].filter((_, i) => i !== index);
      return copia;
    });
  };

  const adicionarLinhaImportada = (letra) => {
    setTreinoImportado((prev) => ({
      ...prev,
      [letra]: [
        ...(prev[letra] || []),
        {
          nome: "",
          grupo_muscular: "",
          series: 3,
          repeticoes: 10,
          carga: 0,
          descanso_segundos: 90,
          equipamento: "maquina",
        },
      ],
    }));
  };

  const aplicarTreinoImportado = async () => {
    if (aplicandoImportado || !treinoImportado) return;
    setAplicandoImportado(true);

    const { error: erroDelete } = await supabase
      .from("exercicio")
      .delete()
      .eq("user_id", user.id);
    if (erroDelete) {
      toast("Erro ao substituir: " + erroDelete.message, "error");
      setAplicandoImportado(false);
      return;
    }

    const novosExercicios = [];
    // Chave de bi-set do leitor ("ss1") → um superset_id de verdade por treino
    const idsSuperset = {};
    Object.entries(treinoImportado).forEach(([letra, lista]) => {
      lista.forEach((ex, index) => {
        const chaveSs = ex.superset ? `${letra}|${ex.superset}` : null;
        if (chaveSs && !idsSuperset[chaveSs])
          idsSuperset[chaveSs] = gerarUUID();
        novosExercicios.push({
          nome: ex.nome || "Exercício sem nome",
          grupo_muscular: ex.grupo_muscular || "Geral",
          series: Number(ex.series) || 1,
          repeticoes: Number(ex.repeticoes) || 1,
          carga: Number(ex.carga) || 0,
          reps_por_serie: ex.reps_variam
            ? (ex.reps_por_serie || []).map((r) => Number(r) || 0)
            : null,
          carga_por_serie: ex.carga_variam
            ? (ex.carga_por_serie || []).map((c) => Number(c) || 0)
            : null,
          treino: letra,
          user_id: user.id,
          ordem: index,
          equipamento: ex.equipamento || "maquina",
          descanso_segundos: Number(ex.descanso_segundos) || 90,
          observacao: ex.observacao || null,
          superset_id: chaveSs ? idsSuperset[chaveSs] : null,
        });
      });
    });

    if (novosExercicios.length === 0) {
      toast("Não tem nenhum exercício pra aplicar!", "warning");
      setAplicandoImportado(false);
      return;
    }

    const { error: erroInsert } = await supabase
      .from("exercicio")
      .insert(novosExercicios);
    if (erroInsert) {
      toast("Erro ao aplicar: " + erroInsert.message, "error");
      setAplicandoImportado(false);
      return;
    }

    const novaDivisao = Object.keys(treinoImportado).sort().join("");
    localStorage.setItem("divisao", novaDivisao);
    setDivisao(novaDivisao);
    setTreinoAtivo(Object.keys(treinoImportado).sort()[0]);
    localStorage.setItem(
      TREINO_ATIVO_KEY,
      Object.keys(treinoImportado).sort()[0],
    );
    localStorage.setItem(
      "df_ultimo_treino_pronto",
      "Importado de PDF (ficha própria)",
    );
    reiniciarCicloSeAtivo();
    await buscarExercicios();
    setAplicandoImportado(false);
    setTreinoImportado(null);
    setModalImportarPDF(false);
    setTextoTreinoImport("");
    toast("Treino importado com sucesso! 💪", "success");
  };

  const aplicarPreset = async (preset) => {
    if (aplicandoPreset) return;
    setAplicandoPreset(true);

    // Apaga TODOS os exercícios atuais (todas as letras), já que o preset
    // define a divisão inteira do zero.
    const { error: erroDelete } = await supabase
      .from("exercicio")
      .delete()
      .eq("user_id", user.id);
    if (erroDelete) {
      toast("Erro ao substituir: " + erroDelete.message, "error");
      setAplicandoPreset(false);
      return;
    }

    const novosExercicios = [];
    Object.entries(preset.dias).forEach(([letra, lista]) => {
      lista.forEach((ex, index) => {
        novosExercicios.push({
          nome: ex.nome,
          grupo_muscular: ex.grupo_muscular,
          series: ex.series,
          repeticoes: ex.repeticoes,
          carga: 0,
          treino: letra,
          user_id: user.id,
          ordem: index,
          equipamento: ex.equipamento,
          descanso_segundos: ex.descanso_segundos,
        });
      });
    });

    const { error: erroInsert } = await supabase
      .from("exercicio")
      .insert(novosExercicios);
    if (erroInsert) {
      toast("Erro ao aplicar: " + erroInsert.message, "error");
      setAplicandoPreset(false);
      return;
    }

    localStorage.setItem("divisao", preset.divisao);
    setDivisao(preset.divisao);
    setTreinoAtivo("A");
    localStorage.setItem(TREINO_ATIVO_KEY, "A");
    localStorage.setItem(
      "df_ultimo_treino_pronto",
      `${preset.nome} (${preset.categoria})`,
    );
    reiniciarCicloSeAtivo();
    await buscarExercicios();
    setAplicandoPreset(false);
    setPreviewPreset(null);
    setModalTreinosProntos(false);
    toast(`"${preset.nome}" aplicado! 💪`, "success");
  };

  const abrirAjuda = (ancora) => {
    setAjudaAncora(ancora);
    setAbaPrincipal("perfil");
    setSubAbaPerfil("ajuda");
  };

  const formatarTempo = (segundos) => {
    const s = Number(segundos || 0);
    return `${Math.floor(s / 60)
      .toString()
      .padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;
  };

  const abasDisponiveis = divisao ? divisao.split("") : [];
  const exerciciosFiltrados = exercicios.filter(
    (ex) => ex.treino === treinoAtivo,
  );
  const imc = calcularIMC();
  const tmb = calcularTMB();
  const diasRestantesCiclo =
    cicloDias && cicloInicio
      ? cicloDias -
        Math.floor((Date.now() - cicloInicio) / (1000 * 60 * 60 * 24))
      : null;
  const semanaDeload =
    cicloInicio &&
    (() => {
      const semanasPassadas = Math.floor(
        (Date.now() - cicloInicio) / (1000 * 60 * 60 * 24 * 7),
      );
      return semanasPassadas > 0 && semanasPassadas % 4 === 0;
    })();

  return (
    <div className="container">
      {tourAtivo && (
        <Tour
          onFechar={fecharTour}
          onNavegar={(aba) => {
            if (aba === "perfil") {
              setAbaPrincipal("perfil");
              setSubAbaPerfil("ajuda");
            } else setAbaPrincipal(aba);
          }}
        />
      )}

      {/* ── Celebração ── */}
      {celebrando && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(0,0,0,0.85)",
            animation: "tourFadeIn 0.3s ease",
            pointerEvents: "none",
          }}
        >
          <style>{`
            @keyframes celebPop { 0%{transform:scale(0.5) rotate(-10deg);opacity:0} 60%{transform:scale(1.15) rotate(5deg);opacity:1} 100%{transform:scale(1) rotate(0deg);opacity:1} }
            @keyframes celebFloat { 0%{transform:translateY(0px);opacity:1} 100%{transform:translateY(-40px);opacity:0} }
            @keyframes xpBadge { 0%{transform:scale(0) translateY(20px);opacity:0} 50%{transform:scale(1.2) translateY(-5px);opacity:1} 100%{transform:scale(1) translateY(0);opacity:1} }
          `}</style>
          <div
            style={{
              animation: "celebPop 0.5s cubic-bezier(0.16,1,0.3,1)",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 80, lineHeight: 1, marginBottom: 16 }}>
              🏆
            </div>
            <div
              style={{
                fontSize: 26,
                fontWeight: 800,
                color: "#f8fafc",
                marginBottom: 8,
              }}
            >
              Treino Concluído!
            </div>
            <div
              style={{
                fontSize: 15,
                color: "#94a3b8",
                marginBottom: 24,
                maxWidth: 280,
                lineHeight: 1.6,
              }}
            >
              {mensagemCelebracao}
            </div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                background: "#6366f122",
                border: "1px solid #6366f144",
                borderRadius: 99,
                padding: "10px 24px",
                animation: "xpBadge 0.5s cubic-bezier(0.16,1,0.3,1) 0.3s both",
              }}
            >
              <span style={{ fontSize: 20 }}>⭐</span>
              <span style={{ fontSize: 20, fontWeight: 800, color: "#818cf8" }}>
                +{xpGanho} XP
              </span>
            </div>
            {novosRecordes.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  marginTop: 18,
                  maxWidth: 280,
                }}
              >
                {novosRecordes.map((r) => (
                  <div
                    key={r.nome}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      background: "rgba(245,158,11,0.12)",
                      border: "1px solid rgba(245,158,11,0.35)",
                      borderRadius: 10,
                      padding: "8px 12px",
                      fontSize: 12,
                      color: "#fbbf24",
                      fontWeight: 700,
                    }}
                  >
                    <Trophy
                      size={16}
                      color="#fbbf24"
                      style={{
                        filter: "drop-shadow(0 0 4px rgba(251,191,36,0.6))",
                      }}
                    />
                    <span>
                      Recorde em {r.nome}: {r.cargaNova}kg (antes{" "}
                      {r.cargaAntiga}
                      kg)
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div
              style={{
                position: "absolute",
                inset: 0,
                pointerEvents: "none",
                overflow: "hidden",
              }}
            >
              {["🎉", "✨", "🌟", "💥", "🎊", "⚡", "🔥"].map((e, i) => (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    left: `${10 + i * 13}%`,
                    top: `${20 + (i % 3) * 20}%`,
                    fontSize: 24 + (i % 3) * 8,
                    animation: `celebFloat ${1.5 + i * 0.2}s ease ${i * 0.1}s infinite`,
                  }}
                >
                  {e}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Modal de exercício / descanso ── */}
      {modalDescanso && !modalMinimizado && !modalResumo && (
        <ModalDescanso
          modalDescanso={modalDescanso}
          descanso={descanso}
          descansoPausado={descansoPausado}
          pausarDescanso={pausarDescanso}
          retomarDescanso={retomarDescanso}
          seriesFeitas={seriesFeitas}
          concluidos={concluidos}
          pulados={pulados}
          exerciciosFiltrados={exerciciosFiltrados}
          formatarTempo={formatarTempo}
          adicionarDescanso={adicionarDescanso}
          cancelarDescanso={cancelarDescanso}
          iniciarTimerDescanso={iniciarTimerDescanso}
          iniciarDescansoManual={iniciarDescansoManual}
          inputDescanso={inputDescanso}
          setInputDescanso={setInputDescanso}
          setModalDescanso={setModalDescanso}
          setSeriesFeitas={setSeriesFeitas}
          setConcluidos={setConcluidos}
          onFechar={fecharModalDescanso}
          onAlterarCarga={alterarCargaExercicio}
          gifDoExercicio={gifDoExercicio}
        />
      )}

      {/* ── Card flutuante (exercício minimizado) ── */}
      {modalDescanso && modalMinimizado && !modalResumo && (
        <div
          onClick={() => setModalMinimizado(false)}
          style={{
            position: "fixed",
            bottom: 150,
            right: 16,
            zIndex: 9995,
            background: "linear-gradient(135deg,#6366f1,#4f46e5)",
            borderRadius: 999,
            padding: "10px 10px 10px 18px",
            display: "flex",
            alignItems: "center",
            gap: 10,
            boxShadow: "0 8px 24px rgba(99,102,241,0.5)",
            cursor: "pointer",
            maxWidth: "calc(100% - 32px)",
          }}
        >
          <span
            style={{
              fontSize: 18,
              fontWeight: 900,
              color: "#fff",
              fontVariantNumeric: "tabular-nums",
              whiteSpace: "nowrap",
            }}
          >
            {descanso > 0 ? formatarTempo(descanso) : "▶"}
          </span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: "#e0e7ff",
              maxWidth: 110,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {modalDescanso.nomeEx}
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              cancelarDescanso();
              setModalDescanso(null);
              setModalMinimizado(false);
            }}
            style={{
              background: "rgba(255,255,255,0.2)",
              border: "none",
              borderRadius: "50%",
              width: 22,
              height: 22,
              color: "#fff",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* ── Modal superset ── */}
      {modalSuperset && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9992,
            background: "rgba(0,0,0,0.85)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          onClick={() => setModalSuperset(null)}
        >
          <div
            style={{
              background: "#151a24",
              borderRadius: 20,
              padding: "24px 20px",
              width: "90%",
              maxWidth: 380,
              border: "1px solid #1e1e1e",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                fontSize: 15,
                fontWeight: 800,
                color: "#f8fafc",
                marginBottom: 6,
              }}
            >
              🔗 Vincular ao superset
            </div>
            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 16 }}>
              Escolha o exercício que vem em seguida:
            </div>
            {modalSuperset.superset_id && (
              <button
                onClick={() => {
                  desvincularSuperset(modalSuperset);
                  setModalSuperset(null);
                }}
                style={{
                  width: "100%",
                  background: "#ef444415",
                  border: "1px solid #ef444433",
                  borderRadius: 10,
                  color: "#ef4444",
                  fontSize: 13,
                  fontWeight: 600,
                  padding: "10px 0",
                  cursor: "pointer",
                  marginBottom: 12,
                }}
              >
                🔓 Remover do superset
              </button>
            )}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                maxHeight: 300,
                overflowY: "auto",
              }}
            >
              {exercicios
                .filter(
                  (e) => e.treino === treinoAtivo && e.id !== modalSuperset.id,
                )
                .map((e) => (
                  <button
                    key={e.id}
                    onClick={() => vincularSuperset(modalSuperset, e)}
                    style={{
                      background: "#1f2533",
                      border: "1px solid #ffffff0d",
                      borderRadius: 10,
                      color: "#f8fafc",
                      fontSize: 14,
                      padding: "12px 16px",
                      cursor: "pointer",
                      textAlign: "left",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    {e.superset_id &&
                      e.superset_id === modalSuperset.superset_id && (
                        <span style={{ color: "#f97316" }}>🔗</span>
                      )}
                    <div>
                      <div style={{ fontWeight: 600 }}>{e.nome}</div>
                      <div style={{ fontSize: 11, color: "#64748b" }}>
                        {e.series}x{e.repeticoes} · {e.carga}kg
                      </div>
                    </div>
                  </button>
                ))}
            </div>
            <button
              onClick={() => setModalSuperset(null)}
              style={{
                marginTop: 14,
                width: "100%",
                background: "transparent",
                border: "1px solid #ffffff0d",
                borderRadius: 8,
                color: "#64748b",
                fontSize: 13,
                padding: "10px 0",
                cursor: "pointer",
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {biblioteca && (
        <BibliotecaGifs
          gifs={todasGifs}
          usados={usadosGif}
          nomeSugestao={
            biblioteca.modo === "trocar"
              ? biblioteca.ex.nome
              : novoExercicio.nome || ""
          }
          selecionado={
            biblioteca.modo === "trocar"
              ? biblioteca.ex.gif_url
              : novoExercicio.gif_url
          }
          titulo={
            biblioteca.modo === "trocar"
              ? `GIF de ${biblioteca.ex.nome}`
              : "Biblioteca de exercícios"
          }
          textoBotao={
            biblioteca.modo === "trocar"
              ? "Usar este GIF"
              : "Usar este exercício"
          }
          onEscolher={escolherDaBiblioteca}
          onFechar={() => setBiblioteca(null)}
        />
      )}

      {/* ── Modal editar exercício ── */}
      {modalGif &&
        (() => {
          const atual = gifDoExercicio(modalGif.ex);
          const opcoes = buscaGif.trim()
            ? buscarGifs(buscaGif, todasGifs, 20)
            : rankearGifs(modalGif.ex.nome, todasGifs)
                .slice(0, 8)
                .map((r) => r.gif);
          return (
            <div
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,0.75)",
                zIndex: 1000,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 16,
              }}
            >
              <div
                style={{
                  background: "#151a24",
                  border: "1px solid #ffffff10",
                  borderRadius: 16,
                  width: "100%",
                  maxWidth: 420,
                  maxHeight: "90vh",
                  overflowY: "auto",
                  padding: 16,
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
                  <div
                    style={{ fontSize: 15, fontWeight: 700, color: "#f8fafc" }}
                  >
                    {modalGif.ex.nome}
                  </div>
                  <button
                    onClick={() => {
                      setModalGif(null);
                      setBuscaGif("");
                    }}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#94a3b8",
                      cursor: "pointer",
                    }}
                  >
                    <X size={20} />
                  </button>
                </div>
                {atual ? (
                  <>
                    <MidiaExercicio
                      url={atual.url}
                      alt={modalGif.ex.nome}
                      style={{
                        width: "100%",
                        maxHeight: "55vh",
                        objectFit: "contain",
                        borderRadius: 10,
                        background: "#fff",
                      }}
                    />
                    {atual.automatico && (
                      <div
                        style={{ fontSize: 11, color: "#64748b", marginTop: 6 }}
                      >
                        GIF sugerido pelo nome ({atual.nome}). Se não for esse,
                        escolhe outro abaixo.
                      </div>
                    )}
                  </>
                ) : (
                  <div style={{ fontSize: 13, color: "#94a3b8" }}>
                    Não achei um GIF parecido. Busca abaixo.
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setBiblioteca({ modo: "trocar", ex: modalGif.ex });
                    setModalGif(null);
                    setBuscaGif("");
                  }}
                  style={{
                    marginTop: 12,
                    width: "100%",
                    background: "#6366f11f",
                    border: "1px solid #6366f155",
                    color: "#c7d2fe",
                    borderRadius: 10,
                    padding: "11px 12px",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  📚 Ver todos os exercícios animados
                </button>
                <input
                  placeholder="Buscar outro GIF (ex: supino inclinado)"
                  value={buscaGif}
                  onChange={(e) => setBuscaGif(e.target.value)}
                  style={{ marginTop: 12 }}
                />
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                    marginTop: 8,
                  }}
                >
                  {opcoes.map((g) => (
                    <button
                      key={g.url}
                      onClick={() => salvarGifExercicio(modalGif.ex, g.url)}
                      style={{
                        textAlign: "left",
                        background:
                          modalGif.ex.gif_url === g.url
                            ? "#6366f122"
                            : "#1f2533",
                        border: "1px solid #ffffff0d",
                        borderRadius: 8,
                        color: "#f8fafc",
                        fontSize: 12,
                        padding: "8px 10px",
                        cursor: "pointer",
                      }}
                    >
                      {g.nome}{" "}
                      <span style={{ color: "#64748b" }}>· {g.grupo}</span>
                    </button>
                  ))}
                </div>
                {modalGif.ex.gif_url && (
                  <button
                    onClick={() => salvarGifExercicio(modalGif.ex, null)}
                    style={{
                      marginTop: 10,
                      background: "none",
                      border: "none",
                      color: "#94a3b8",
                      fontSize: 12,
                      textDecoration: "underline",
                      cursor: "pointer",
                    }}
                  >
                    Voltar pro GIF automático
                  </button>
                )}
              </div>
            </div>
          );
        })()}

      {modalEditEx && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9991,
            background: "rgba(0,0,0,0.82)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              background: "#1e293b",
              borderRadius: 20,
              padding: "24px 20px",
              width: "90%",
              maxWidth: 380,
              border: "1px solid #334155",
              boxShadow: "0 8px 40px #0008",
            }}
          >
            <div
              style={{
                fontSize: 16,
                fontWeight: 800,
                color: "#f8fafc",
                marginBottom: 20,
              }}
            >
              ✏️ Editar Exercício
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <input
                type="text"
                placeholder="Nome do exercício"
                value={modalEditEx.nome}
                onChange={(e) =>
                  setModalEditEx({ ...modalEditEx, nome: e.target.value })
                }
              />
              <input
                type="text"
                placeholder="Grupo muscular"
                value={modalEditEx.grupo_muscular}
                onChange={(e) =>
                  setModalEditEx({
                    ...modalEditEx,
                    grupo_muscular: e.target.value,
                  })
                }
              />
              <input
                type="text"
                placeholder="Observação (ex: pegada aberta, cuidado com lombar)"
                value={modalEditEx.observacao || ""}
                onChange={(e) =>
                  setModalEditEx({
                    ...modalEditEx,
                    observacao: e.target.value,
                  })
                }
              />
              <SeletorTecnica
                valor={modalEditEx.tecnica}
                onChange={(v) => setModalEditEx({ ...modalEditEx, tecnica: v })}
              />
              <div>
                <label
                  style={{ fontSize: 11, color: "#64748b", marginBottom: 4 }}
                >
                  Séries de aquecimento (não contam no volume)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={modalEditEx.aquecimento_series || 0}
                  onChange={(e) =>
                    setModalEditEx({
                      ...modalEditEx,
                      aquecimento_series: e.target.value,
                    })
                  }
                />
              </div>
              <div className="sexo-selector">
                {[
                  { val: "halter", label: "Halter" },
                  { val: "barra", label: "Barra" },
                  { val: "maquina", label: "Máquina" },
                ].map((eq) => (
                  <button
                    key={eq.val}
                    type="button"
                    className={
                      modalEditEx.equipamento === eq.val
                        ? "sexo-btn active"
                        : "sexo-btn"
                    }
                    onClick={() =>
                      setModalEditEx({ ...modalEditEx, equipamento: eq.val })
                    }
                  >
                    <IconEquipamento tipo={eq.val} size={13} /> {eq.label}
                  </button>
                ))}
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 10,
                }}
              >
                <input
                  type="number"
                  placeholder="Descanso (seg)"
                  value={modalEditEx.descanso_segundos}
                  onChange={(e) =>
                    setModalEditEx({
                      ...modalEditEx,
                      descanso_segundos: e.target.value,
                    })
                  }
                />
                <input
                  type="number"
                  placeholder="Séries"
                  value={modalEditEx.series}
                  onChange={(e) => {
                    const novaQtd = e.target.value;
                    setModalEditEx((prev) => ({
                      ...prev,
                      series: novaQtd,
                      reps_por_serie: prev.reps_variam
                        ? Array.from(
                            { length: Number(novaQtd) || 0 },
                            (_, i) =>
                              prev.reps_por_serie?.[i] ?? prev.repeticoes,
                          )
                        : prev.reps_por_serie,
                      carga_por_serie: prev.carga_variam
                        ? Array.from(
                            { length: Number(novaQtd) || 0 },
                            (_, i) => prev.carga_por_serie?.[i] ?? prev.carga,
                          )
                        : prev.carga_por_serie,
                    }));
                  }}
                />
                <input
                  type="number"
                  placeholder="Reps"
                  value={modalEditEx.repeticoes}
                  disabled={modalEditEx.reps_variam}
                  onChange={(e) =>
                    setModalEditEx({
                      ...modalEditEx,
                      repeticoes: e.target.value,
                    })
                  }
                  style={modalEditEx.reps_variam ? { opacity: 0.4 } : undefined}
                />
                <input
                  type="number"
                  placeholder="Kg"
                  value={modalEditEx.carga}
                  disabled={modalEditEx.carga_variam}
                  onChange={(e) =>
                    setModalEditEx({ ...modalEditEx, carga: e.target.value })
                  }
                  style={
                    modalEditEx.carga_variam ? { opacity: 0.4 } : undefined
                  }
                />
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#cbd5e1",
                  cursor: "pointer",
                  marginTop: 2,
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: 10,
                  padding: "10px 14px",
                }}
              >
                <input
                  type="checkbox"
                  checked={modalEditEx.reps_variam}
                  style={{
                    width: 18,
                    height: 18,
                    accentColor: "#6366f1",
                    flexShrink: 0,
                  }}
                  onChange={(e) => {
                    const ligado = e.target.checked;
                    setModalEditEx({
                      ...modalEditEx,
                      reps_variam: ligado,
                      reps_por_serie: ligado
                        ? Array.from(
                            { length: Number(modalEditEx.series) || 1 },
                            (_, i) =>
                              modalEditEx.reps_por_serie?.[i] ??
                              modalEditEx.repeticoes,
                          )
                        : modalEditEx.reps_por_serie,
                    });
                  }}
                />
                Repetições variam por série (ex: pirâmide)
              </label>

              {modalEditEx.reps_variam && (
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                    background: "#0f172a",
                    border: "1px solid #334155",
                    borderRadius: 10,
                    padding: 10,
                  }}
                >
                  {Array.from({ length: Number(modalEditEx.series) || 0 }).map(
                    (_, i) => (
                      <div
                        key={i}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: 3,
                        }}
                      >
                        <span style={{ fontSize: 10, color: "#64748b" }}>
                          Série {i + 1}
                        </span>
                        <input
                          type="number"
                          value={modalEditEx.reps_por_serie?.[i] ?? ""}
                          onChange={(e) => {
                            const novo = [
                              ...(modalEditEx.reps_por_serie || []),
                            ];
                            novo[i] = e.target.value;
                            setModalEditEx({
                              ...modalEditEx,
                              reps_por_serie: novo,
                            });
                          }}
                          style={{ width: 52, textAlign: "center" }}
                        />
                      </div>
                    ),
                  )}
                </div>
              )}

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#cbd5e1",
                  cursor: "pointer",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: 10,
                  padding: "10px 14px",
                }}
              >
                <input
                  type="checkbox"
                  checked={modalEditEx.carga_variam}
                  style={{
                    width: 18,
                    height: 18,
                    accentColor: "#6366f1",
                    flexShrink: 0,
                  }}
                  onChange={(e) => {
                    const ligado = e.target.checked;
                    setModalEditEx({
                      ...modalEditEx,
                      carga_variam: ligado,
                      carga_por_serie: ligado
                        ? Array.from(
                            { length: Number(modalEditEx.series) || 1 },
                            (_, i) =>
                              modalEditEx.carga_por_serie?.[i] ??
                              modalEditEx.carga,
                          )
                        : modalEditEx.carga_por_serie,
                    });
                  }}
                />
                Carga varia por série (ex: pirâmide)
              </label>

              {modalEditEx.carga_variam && (
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                    background: "#0f172a",
                    border: "1px solid #334155",
                    borderRadius: 10,
                    padding: 10,
                  }}
                >
                  {Array.from({ length: Number(modalEditEx.series) || 0 }).map(
                    (_, i) => (
                      <div
                        key={i}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: 3,
                        }}
                      >
                        <span style={{ fontSize: 10, color: "#64748b" }}>
                          Série {i + 1}
                        </span>
                        <input
                          type="number"
                          value={modalEditEx.carga_por_serie?.[i] ?? ""}
                          onChange={(e) => {
                            const novo = [
                              ...(modalEditEx.carga_por_serie || []),
                            ];
                            novo[i] = e.target.value;
                            setModalEditEx({
                              ...modalEditEx,
                              carga_por_serie: novo,
                            });
                          }}
                          style={{ width: 52, textAlign: "center" }}
                        />
                      </div>
                    ),
                  )}
                </div>
              )}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
              <button
                onClick={() => setModalEditEx(null)}
                style={{
                  flex: 1,
                  background: "#0f172a",
                  border: "1px solid #334155",
                  borderRadius: 10,
                  color: "#94a3b8",
                  fontSize: 13,
                  fontWeight: 600,
                  padding: "12px 0",
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                onClick={async () => {
                  const repsPorSerieFinal = modalEditEx.reps_variam
                    ? (modalEditEx.reps_por_serie || []).map(
                        (r) => Number(r) || 0,
                      )
                    : null;
                  const cargaPorSerieFinal = modalEditEx.carga_variam
                    ? (modalEditEx.carga_por_serie || []).map(
                        (c) => Number(c) || 0,
                      )
                    : null;
                  const trocouTecnica =
                    modalEditEx.tecnica !== modalEditEx.tecnicaOriginal;
                  const { error } = await gravarComTecnica(
                    (d) =>
                      supabase
                        .from("exercicio")
                        .update(d)
                        .eq("id", modalEditEx.id)
                        .eq("user_id", user.id),
                    {
                      nome: modalEditEx.nome,
                      grupo_muscular: modalEditEx.grupo_muscular,
                      equipamento: modalEditEx.equipamento,
                      series: Number(modalEditEx.series),
                      repeticoes: Number(modalEditEx.repeticoes),
                      reps_por_serie: repsPorSerieFinal,
                      carga: Number(modalEditEx.carga),
                      carga_por_serie: cargaPorSerieFinal,
                      descanso_segundos:
                        Number(modalEditEx.descanso_segundos) || 90,
                      observacao:
                        (trocouTecnica
                          ? observacaoSemTecnica(modalEditEx.observacao)
                          : modalEditEx.observacao) || null,
                      aquecimento_series:
                        Number(modalEditEx.aquecimento_series) || 0,
                      tecnica: modalEditEx.tecnica || null,
                    },
                  );
                  if (error) toast(error.message, "error");
                  else {
                    buscarExercicios();
                    setModalEditEx(null);
                    toast("Exercício atualizado! ✅", "success");
                  }
                }}
                style={{
                  flex: 2,
                  background: "#6366f1",
                  border: "none",
                  borderRadius: 10,
                  color: "#fff",
                  fontSize: 13,
                  fontWeight: 700,
                  padding: "12px 0",
                  cursor: "pointer",
                }}
              >
                💾 Salvar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal importar treino de PDF */}
      {modalImportarPDF && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9993,
            background: "rgba(0,0,0,0.85)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          onClick={() => {
            if (!processandoPDF) {
              setModalImportarPDF(false);
              setTextoTreinoImport("");
              setTreinoImportado(null);
            }
          }}
        >
          <div
            style={{
              background: "#151a24",
              borderRadius: 20,
              padding: "24px 20px",
              width: "92%",
              maxWidth: 460,
              maxHeight: "85vh",
              overflowY: "auto",
              border: "1px solid #1e1e1e",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                fontSize: 16,
                fontWeight: 800,
                color: "#f8fafc",
                marginBottom: 4,
              }}
            >
              <FileText
                size={15}
                style={{ verticalAlign: -2, marginRight: 6 }}
              />
              Importar treino (Texto/PDF/Foto)
            </div>

            {!treinoImportado && (
              <>
                <div
                  style={{ fontSize: 12, color: "#64748b", marginBottom: 18 }}
                >
                  Sobe o PDF ou uma foto da sua ficha de treino, ou cole o
                  treino em texto lá embaixo. Eu tento reconhecer os exercícios
                  sozinho (procurando padrões tipo "3x12" e "40kg") — depois
                  você confere e corrige antes de aplicar.
                  <br />
                  <span style={{ color: "#f59e0b" }}>
                    ⚠️ Foto de texto impresso funciona bem. Letra de mão pode
                    sair bem errado — é limitação do OCR, não do app.
                  </span>
                </div>
                <label
                  style={{
                    display: "block",
                    textAlign: "center",
                    background: "rgba(16,185,129,0.08)",
                    border: "2px dashed rgba(16,185,129,0.3)",
                    borderRadius: 14,
                    padding: "32px 16px",
                    cursor: processandoPDF ? "default" : "pointer",
                    color: "#10b981",
                    fontSize: 13,
                    fontWeight: 700,
                  }}
                >
                  {processandoPDF
                    ? progressoOCR > 0
                      ? `Lendo a imagem... ${progressoOCR}%`
                      : "Lendo o arquivo..."
                    : "📎 Toque pra escolher PDF ou foto"}
                  <input
                    type="file"
                    accept="application/pdf,image/*"
                    disabled={processandoPDF}
                    onChange={(e) => processarPDF(e.target.files?.[0])}
                    style={{ display: "none" }}
                  />
                </label>

                {/* Colar texto (igual à importação da Rotina) */}
                {(() => {
                  const lido = parsearTreinoTexto(textoTreinoImport);
                  const letras = Object.keys(lido).filter(
                    (l) => lido[l].length,
                  );
                  const total = letras.reduce(
                    (acc, l) => acc + lido[l].length,
                    0,
                  );
                  return (
                    <div style={{ marginTop: 18 }}>
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 800,
                          color: "#cbd5e1",
                          marginBottom: 6,
                        }}
                      >
                        ✍️ Ou cole o treino em texto
                      </div>
                      <textarea
                        value={textoTreinoImport}
                        onChange={(e) => setTextoTreinoImport(e.target.value)}
                        disabled={processandoPDF}
                        rows={8}
                        placeholder={`Treino A - Peito e Tríceps
1. Supino reto 4x10 60kg
2. Crucifixo 3x12
3. Tríceps corda 3x15 60s

Treino B - Costas e Bíceps
Puxada frontal 4x10
...`}
                        style={{
                          width: "100%",
                          background: "#1f2533",
                          border: "1px solid #ffffff14",
                          borderRadius: 12,
                          color: "#f8fafc",
                          fontSize: 13,
                          padding: 12,
                          resize: "vertical",
                          fontFamily: "inherit",
                        }}
                      />
                      <div
                        style={{
                          fontSize: 12,
                          color: total ? "#10b981" : "#64748b",
                          margin: "6px 0 10px",
                        }}
                      >
                        {textoTreinoImport.trim()
                          ? total
                            ? `✓ ${total} exercício(s) em ${letras.length} treino(s): ${letras.join(", ")}`
                            : 'Nenhum exercício reconhecido ainda. Use o formato "Nome 4x12".'
                          : 'Cabeçalhos "Treino A", "Treino B"... e exercícios no formato "Nome 4x12 40kg 60s".'}
                      </div>
                      <button
                        type="button"
                        disabled={!total}
                        onClick={() => setTreinoImportado(lido)}
                        style={{
                          width: "100%",
                          background: total ? "#6366f1" : "#2a2e34",
                          border: "none",
                          borderRadius: 10,
                          color: total ? "#fff" : "#64748b",
                          fontSize: 14,
                          fontWeight: 700,
                          padding: 12,
                          cursor: total ? "pointer" : "default",
                        }}
                      >
                        Revisar e importar
                      </button>
                    </div>
                  );
                })()}
              </>
            )}

            {treinoImportado && (
              <>
                <div
                  style={{ fontSize: 12, color: "#64748b", marginBottom: 16 }}
                >
                  Confere se ficou certo — pode editar qualquer campo, apagar
                  linha errada ou adicionar uma que ficou de fora.
                </div>

                {Object.entries(treinoImportado).map(([letra, lista]) => (
                  <div key={letra} style={{ marginBottom: 18 }}>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 800,
                        color: "#818cf8",
                        marginBottom: 8,
                      }}
                    >
                      TREINO {letra}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      {lista.map((ex, i) => (
                        <div
                          key={i}
                          style={{
                            background: "#1f2533",
                            border: "1px solid #ffffff0d",
                            borderRadius: 10,
                            padding: 10,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              gap: 6,
                              marginBottom: 6,
                            }}
                          >
                            <input
                              type="text"
                              placeholder="Nome do exercício"
                              value={ex.nome}
                              onChange={(e) =>
                                atualizarExercicioImportado(
                                  letra,
                                  i,
                                  "nome",
                                  e.target.value,
                                )
                              }
                              style={{ flex: 1, fontSize: 13, padding: 8 }}
                            />
                            <button
                              onClick={() =>
                                removerExercicioImportado(letra, i)
                              }
                              style={{
                                background: "transparent",
                                border: "1px solid #ef444433",
                                borderRadius: 8,
                                color: "#ef4444",
                                fontSize: 13,
                                padding: "0 10px",
                                cursor: "pointer",
                              }}
                            >
                              ×
                            </button>
                          </div>
                          {(ex.superset || ex.observacao) && (
                            <div
                              style={{
                                display: "flex",
                                flexWrap: "wrap",
                                gap: 6,
                                fontSize: 11,
                                marginBottom: 6,
                              }}
                            >
                              {ex.superset && (
                                <span
                                  style={{ color: "#f97316", fontWeight: 700 }}
                                >
                                  🔗 Bi-set
                                </span>
                              )}
                              {ex.observacao && (
                                <span style={{ color: "#94a3b8" }}>
                                  📝 {ex.observacao}
                                </span>
                              )}
                            </div>
                          )}
                          <input
                            type="text"
                            placeholder="Grupo muscular (ex: Peito)"
                            value={ex.grupo_muscular}
                            onChange={(e) =>
                              atualizarExercicioImportado(
                                letra,
                                i,
                                "grupo_muscular",
                                e.target.value,
                              )
                            }
                            style={{
                              fontSize: 12,
                              padding: 8,
                              marginBottom: 6,
                            }}
                          />
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "1fr 1fr 1fr 1fr",
                              gap: 6,
                              marginBottom: 2,
                              fontSize: 10,
                              fontWeight: 700,
                              color: "#7c879b",
                              textAlign: "center",
                            }}
                          >
                            <span>Séries</span>
                            <span>Reps</span>
                            <span>Kg</span>
                            <span>Descanso (s)</span>
                          </div>
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "1fr 1fr 1fr 1fr",
                              gap: 6,
                              marginBottom: 6,
                            }}
                          >
                            <input
                              type="number"
                              placeholder="Séries"
                              value={ex.series}
                              onChange={(e) =>
                                atualizarExercicioImportado(
                                  letra,
                                  i,
                                  "series",
                                  e.target.value,
                                )
                              }
                              style={{ fontSize: 12, padding: 8 }}
                            />
                            <input
                              type="number"
                              placeholder="Reps"
                              value={ex.repeticoes}
                              disabled={ex.reps_variam}
                              onChange={(e) =>
                                atualizarExercicioImportado(
                                  letra,
                                  i,
                                  "repeticoes",
                                  e.target.value,
                                )
                              }
                              style={{
                                fontSize: 12,
                                padding: 8,
                                opacity: ex.reps_variam ? 0.4 : 1,
                              }}
                            />
                            <input
                              type="number"
                              placeholder="Kg"
                              value={ex.carga}
                              disabled={ex.carga_variam}
                              onChange={(e) =>
                                atualizarExercicioImportado(
                                  letra,
                                  i,
                                  "carga",
                                  e.target.value,
                                )
                              }
                              style={{
                                fontSize: 12,
                                padding: 8,
                                opacity: ex.carga_variam ? 0.4 : 1,
                              }}
                            />
                            <input
                              type="number"
                              placeholder="Descanso (s)"
                              value={ex.descanso_segundos}
                              onChange={(e) =>
                                atualizarExercicioImportado(
                                  letra,
                                  i,
                                  "descanso_segundos",
                                  e.target.value,
                                )
                              }
                              style={{ fontSize: 12, padding: 8 }}
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => alternarPiramideImportado(letra, i)}
                            style={{
                              width: "100%",
                              background:
                                ex.reps_variam || ex.carga_variam
                                  ? "rgba(99,102,241,0.15)"
                                  : "transparent",
                              border: "1px dashed #6366f155",
                              borderRadius: 8,
                              color: "#a5b4fc",
                              fontSize: 11,
                              fontWeight: 600,
                              padding: "6px 0",
                              cursor: "pointer",
                            }}
                          >
                            {ex.reps_variam || ex.carga_variam
                              ? "🔺 Pirâmide ativada"
                              : "🔺 É exercício pirâmide? (reps/carga variam)"}
                          </button>

                          {(ex.reps_variam || ex.carga_variam) && (
                            <div
                              style={{
                                display: "flex",
                                flexWrap: "wrap",
                                gap: 6,
                                background: "#0f172a",
                                border: "1px solid #334155",
                                borderRadius: 8,
                                padding: 8,
                                marginTop: 6,
                              }}
                            >
                              {Array.from({
                                length: Number(ex.series) || 0,
                              }).map((_, serieIdx) => (
                                <div
                                  key={serieIdx}
                                  style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    alignItems: "center",
                                    gap: 3,
                                  }}
                                >
                                  <span
                                    style={{ fontSize: 9, color: "#64748b" }}
                                  >
                                    Série {serieIdx + 1}
                                  </span>
                                  <input
                                    type="number"
                                    placeholder="reps"
                                    value={ex.reps_por_serie?.[serieIdx] ?? ""}
                                    onChange={(e) =>
                                      atualizarSerieImportada(
                                        letra,
                                        i,
                                        "reps_por_serie",
                                        serieIdx,
                                        e.target.value,
                                      )
                                    }
                                    style={{
                                      width: 44,
                                      fontSize: 11,
                                      padding: 4,
                                      textAlign: "center",
                                    }}
                                  />
                                  <input
                                    type="number"
                                    placeholder="kg"
                                    value={ex.carga_por_serie?.[serieIdx] ?? ""}
                                    onChange={(e) =>
                                      atualizarSerieImportada(
                                        letra,
                                        i,
                                        "carga_por_serie",
                                        serieIdx,
                                        e.target.value,
                                      )
                                    }
                                    style={{
                                      width: 44,
                                      fontSize: 11,
                                      padding: 4,
                                      textAlign: "center",
                                    }}
                                  />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={() => adicionarLinhaImportada(letra)}
                      style={{
                        marginTop: 8,
                        width: "100%",
                        background: "transparent",
                        border: "1px dashed #334155",
                        borderRadius: 8,
                        color: "#64748b",
                        fontSize: 12,
                        padding: "8px 0",
                        cursor: "pointer",
                      }}
                    >
                      + Adicionar exercício no Treino {letra}
                    </button>
                  </div>
                ))}

                <div
                  style={{
                    fontSize: 11,
                    color: "#f59e0b",
                    background: "rgba(245,158,11,0.1)",
                    border: "1px solid rgba(245,158,11,0.25)",
                    borderRadius: 8,
                    padding: "8px 10px",
                    marginBottom: 14,
                    lineHeight: 1.4,
                  }}
                >
                  ⚠️ Aplicar substitui TODOS os seus exercícios cadastrados
                  atualmente pelos desse arquivo.
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    onClick={() => {
                      setTreinoImportado(null);
                    }}
                    style={{
                      flex: 1,
                      background: "#0f172a",
                      border: "1px solid #334155",
                      borderRadius: 10,
                      color: "#94a3b8",
                      fontSize: 13,
                      fontWeight: 600,
                      padding: "12px 0",
                      cursor: "pointer",
                    }}
                  >
                    Tentar outro arquivo
                  </button>
                  <button
                    onClick={aplicarTreinoImportado}
                    disabled={aplicandoImportado}
                    style={{
                      flex: 2,
                      background: "#10b981",
                      border: "none",
                      borderRadius: 10,
                      color: "#fff",
                      fontSize: 13,
                      fontWeight: 700,
                      padding: "12px 0",
                      cursor: "pointer",
                    }}
                  >
                    {aplicandoImportado
                      ? "Aplicando..."
                      : "✅ Substituir e aplicar"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal duplicar exercício pra outro treino */}
      {modalDuplicar && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9993,
            background: "rgba(0,0,0,0.85)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          onClick={() => setModalDuplicar(null)}
        >
          <div
            style={{
              background: "#151a24",
              borderRadius: 20,
              padding: "24px 20px",
              width: "90%",
              maxWidth: 360,
              border: "1px solid #1e1e1e",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                fontSize: 15,
                fontWeight: 800,
                color: "#f8fafc",
                marginBottom: 6,
              }}
            >
              <ClipboardList
                size={15}
                style={{ verticalAlign: -2, marginRight: 6 }}
              />
              Duplicar "{modalDuplicar.nome}"
            </div>
            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 16 }}>
              Pra qual treino você quer copiar?
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              {abasDisponiveis
                .filter((letra) => letra !== modalDuplicar.treino)
                .map((letra) => (
                  <button
                    key={letra}
                    onClick={() => duplicarExercicio(modalDuplicar, letra)}
                    style={{
                      background: "#1f2533",
                      border: "1px solid #ffffff0d",
                      borderRadius: 10,
                      color: "#f8fafc",
                      fontSize: 14,
                      fontWeight: 600,
                      padding: "12px 16px",
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    Treino {letra}
                  </button>
                ))}
            </div>
            <button
              onClick={() => setModalDuplicar(null)}
              style={{
                marginTop: 14,
                width: "100%",
                background: "transparent",
                border: "1px solid #ffffff0d",
                borderRadius: 8,
                color: "#64748b",
                fontSize: 13,
                padding: "10px 0",
                cursor: "pointer",
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Modal confirmar apagar treino */}
      {modalConfirmarApagarTreino && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9993,
            background: "rgba(0,0,0,0.85)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          onClick={() => setModalConfirmarApagarTreino(false)}
        >
          <div
            style={{
              background: "#151a24",
              borderRadius: 20,
              padding: "24px 20px",
              width: "90%",
              maxWidth: 360,
              border: "1px solid #ef444433",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                fontSize: 15,
                fontWeight: 800,
                color: "#f8fafc",
                marginBottom: 6,
              }}
            >
              <Trash2 size={14} style={{ verticalAlign: -2, marginRight: 5 }} />
              Apagar Treino {treinoAtivo}?
            </div>
            <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 20 }}>
              Isso apaga todos os {exerciciosFiltrados.length} exercícios
              cadastrados no Treino {treinoAtivo}. Não dá pra desfazer.
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                onClick={() => setModalConfirmarApagarTreino(false)}
                style={{
                  flex: 1,
                  background: "#0f172a",
                  border: "1px solid #334155",
                  borderRadius: 10,
                  color: "#94a3b8",
                  fontSize: 13,
                  fontWeight: 600,
                  padding: "12px 0",
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                onClick={async () => {
                  const apagou = await salvou(
                    ...exerciciosFiltrados.map((ex) =>
                      supabase
                        .from("exercicio")
                        .delete()
                        .eq("id", ex.id)
                        .eq("user_id", user.id),
                    ),
                  );
                  buscarExercicios();
                  if (apagou) setModalConfirmarApagarTreino(false);
                }}
                style={{
                  flex: 1,
                  background: "#ef4444",
                  border: "none",
                  borderRadius: 10,
                  color: "#fff",
                  fontSize: 13,
                  fontWeight: 700,
                  padding: "12px 0",
                  cursor: "pointer",
                }}
              >
                <Trash2 size={14} />
                Apagar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal configurar ciclo de troca de treino */}
      {modalCicloConfig && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9993,
            background: "rgba(0,0,0,0.85)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          onClick={() => setModalCicloConfig(false)}
        >
          <div
            style={{
              background: "#151a24",
              borderRadius: 20,
              padding: "24px 20px",
              width: "90%",
              maxWidth: 380,
              border: "1px solid #1e1e1e",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                fontSize: 15,
                fontWeight: 800,
                color: "#f8fafc",
                marginBottom: 6,
              }}
            >
              <CalendarClock
                size={15}
                style={{ verticalAlign: -2, marginRight: 6 }}
              />
              Troca de treino
            </div>
            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 16 }}>
              De quanto em quanto tempo você quer ser lembrado de trocar de
              treino?
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                marginBottom: 14,
              }}
            >
              {[
                { label: "15 dias", dias: 15 },
                { label: "1 mês", dias: 30 },
                { label: "2 meses", dias: 60 },
                { label: "3 meses", dias: 90 },
                { label: "6 meses", dias: 180 },
              ].map((op) => (
                <button
                  key={op.dias}
                  onClick={() => configurarCiclo(op.dias)}
                  style={{
                    background: cicloDias === op.dias ? "#6366f1" : "#1f2533",
                    border: "1px solid #ffffff0d",
                    borderRadius: 10,
                    color: "#f8fafc",
                    fontSize: 14,
                    fontWeight: 600,
                    padding: "12px 16px",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  {op.label}
                </button>
              ))}
            </div>
            {cicloDias !== null && (
              <button
                onClick={desativarCiclo}
                style={{
                  width: "100%",
                  background: "#ef444415",
                  border: "1px solid #ef444433",
                  borderRadius: 10,
                  color: "#ef4444",
                  fontSize: 13,
                  fontWeight: 600,
                  padding: "10px 0",
                  cursor: "pointer",
                  marginBottom: 8,
                }}
              >
                Desativar lembrete
              </button>
            )}
            <button
              onClick={() => setModalCicloConfig(false)}
              style={{
                width: "100%",
                background: "transparent",
                border: "1px solid #ffffff0d",
                borderRadius: 8,
                color: "#64748b",
                fontSize: 13,
                padding: "10px 0",
                cursor: "pointer",
              }}
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* Modal navegar treinos prontos */}
      {modalTreinosProntos && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9993,
            background: "rgba(0,0,0,0.85)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          onClick={() => setModalTreinosProntos(false)}
        >
          <div
            style={{
              background: "#151a24",
              borderRadius: 20,
              padding: "24px 20px",
              width: "92%",
              maxWidth: 420,
              maxHeight: "85vh",
              overflowY: "auto",
              border: "1px solid #1e1e1e",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                fontSize: 16,
                fontWeight: 800,
                color: "#f8fafc",
                marginBottom: 4,
              }}
            >
              <ClipboardList
                size={15}
                style={{ verticalAlign: -2, marginRight: 6 }}
              />
              Treinos prontos
            </div>
            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 18 }}>
              Escolha um treino pronto pra aplicar. Você vê tudo antes de
              decidir substituir.
            </div>

            {carregandoPresets && (
              <p style={{ fontSize: 13, color: "#64748b", padding: "20px 0" }}>
                Carregando treinos...
              </p>
            )}

            {[...new Set(treinosProntos.map((p) => p.categoria))]
              .filter(
                (categoria) => categoria !== "Feminino" || perfil.sexo === "F",
              )
              .map((categoria) => (
                <div key={categoria} style={{ marginBottom: 20 }}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: "#6366f1",
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      marginBottom: 8,
                    }}
                  >
                    {categoria}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    {treinosProntos
                      .filter((p) => p.categoria === categoria)
                      .map((preset) => (
                        <button
                          key={preset.id}
                          onClick={() => setPreviewPreset(preset)}
                          style={{
                            textAlign: "left",
                            background: "#1f2533",
                            border: "1px solid #ffffff0d",
                            borderRadius: 12,
                            padding: "12px 14px",
                            cursor: "pointer",
                          }}
                        >
                          <div
                            style={{
                              fontSize: 14,
                              fontWeight: 700,
                              color: "#f8fafc",
                              marginBottom: 3,
                            }}
                          >
                            {preset.nome}{" "}
                            <span style={{ color: "#475569", fontWeight: 600 }}>
                              · {preset.divisao}
                            </span>
                          </div>
                          <div
                            style={{
                              fontSize: 12,
                              color: "#94a3b8",
                              lineHeight: 1.4,
                            }}
                          >
                            {preset.descricao}
                          </div>
                        </button>
                      ))}
                  </div>
                </div>
              ))}

            <button
              onClick={() => setModalTreinosProntos(false)}
              style={{
                width: "100%",
                background: "transparent",
                border: "1px solid #ffffff0d",
                borderRadius: 8,
                color: "#64748b",
                fontSize: 13,
                padding: "10px 0",
                cursor: "pointer",
                marginTop: 4,
              }}
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* Modal preview + aplicar treino pronto */}
      {previewPreset && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9994,
            background: "rgba(0,0,0,0.9)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          onClick={() => setPreviewPreset(null)}
        >
          <div
            style={{
              background: "#151a24",
              borderRadius: 20,
              width: "92%",
              maxWidth: 420,
              maxHeight: "85vh",
              border: "1px solid #6366f133",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                padding: "24px 20px 0",
                overflowY: "auto",
              }}
            >
              <div
                style={{
                  fontSize: 16,
                  fontWeight: 800,
                  color: "#f8fafc",
                  marginBottom: 3,
                }}
              >
                {previewPreset.nome}
              </div>
              <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 16 }}>
                {previewPreset.descricao}
              </div>

              {Object.entries(previewPreset.dias).map(([letra, lista]) => (
                <div key={letra} style={{ marginBottom: 16 }}>
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 800,
                      color: "#818cf8",
                      marginBottom: 6,
                    }}
                  >
                    TREINO {letra}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 4,
                    }}
                  >
                    {lista.map((ex, i) => (
                      <div
                        key={i}
                        style={{
                          fontSize: 12,
                          color: "#cbd5e1",
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 8,
                        }}
                      >
                        <span>{ex.nome}</span>
                        <span style={{ color: "#64748b", flexShrink: 0 }}>
                          {ex.series}x{ex.repeticoes}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <div
                style={{
                  fontSize: 11,
                  color: "#f59e0b",
                  background: "rgba(245,158,11,0.1)",
                  border: "1px solid rgba(245,158,11,0.25)",
                  borderRadius: 8,
                  padding: "8px 10px",
                  marginBottom: 14,
                  lineHeight: 1.4,
                }}
              >
                ⚠️ Aplicar substitui TODOS os seus exercícios cadastrados
                atualmente pelos desse treino. As cargas começam zeradas — você
                ajusta pro seu peso.
              </div>
            </div>

            <div
              style={{
                display: "flex",
                gap: 8,
                padding: "14px 20px",
                borderTop: "1px solid #ffffff0d",
                background: "#151a24",
                flexShrink: 0,
              }}
            >
              <button
                onClick={() => setPreviewPreset(null)}
                style={{
                  flex: 1,
                  background: "#0f172a",
                  border: "1px solid #334155",
                  borderRadius: 10,
                  color: "#94a3b8",
                  fontSize: 13,
                  fontWeight: 600,
                  padding: "12px 0",
                  cursor: "pointer",
                }}
              >
                ← Voltar
              </button>
              <button
                onClick={() => aplicarPreset(previewPreset)}
                disabled={aplicandoPreset}
                style={{
                  flex: 2,
                  background: "#6366f1",
                  border: "none",
                  borderRadius: 10,
                  color: "#fff",
                  fontSize: 13,
                  fontWeight: 700,
                  padding: "12px 0",
                  cursor: "pointer",
                }}
              >
                {aplicandoPreset ? "Aplicando..." : "✅ Substituir e aplicar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {modalResumo && (
        <ModalResumo
          modalResumo={modalResumo}
          treinoAtivo={treinoAtivo}
          tempoTotal={tempoTotal}
          exercicios={exercicios}
          concluidos={concluidos}
          confirmarFinalizarTreino={confirmarFinalizarTreino}
          setModalResumo={setModalResumo}
          inicioTreinoRef={inicioTreinoRef}
          timerRef={timerRef}
          setTempoTotal={setTempoTotal}
          formatarTempo={formatarTempo}
          salvandoTreino={salvandoTreino}
        />
      )}
      <BottomNav
        abaPrincipal={abaPrincipal}
        setAbaPrincipal={setAbaPrincipal}
        showMore={showMore}
        setShowMore={setShowMore}
        logout={logout}
        ehProfissional={conta.tipo_conta === "profissional"}
      />

      <ProtecaoTela key={abaPrincipal} nome={abaPrincipal}>
      {abaPrincipal === "home" && (
        <Home
          user={user}
          onIniciarTreino={() => setAbaPrincipal("treino")}
          treinando={treinando}
          treinoAtivo={treinoAtivo}
          divisao={divisao}
          onNavegar={setAbaPrincipal}
        />
      )}
      {abaPrincipal === "rotina" && <Rotina user={user} />}
      {abaPrincipal === "habitos" && (
        <Habitos user={user} onAjuda={abrirAjuda} />
      )}
      {abaPrincipal === "agua" && <Agua user={user} onAjuda={abrirAjuda} />}
      {abaPrincipal === "peso" && <Peso user={user} onAjuda={abrirAjuda} />}
      {abaPrincipal === "insights" && <Insights user={user} />}
      {abaPrincipal === "suplementos" && (
        <Suplementos user={user} onAjuda={abrirAjuda} />
      )}
      {abaPrincipal === "dieta" && <Dieta user={user} onAjuda={abrirAjuda} />}
      {abaPrincipal === "macros" && <Macros user={user} onAjuda={abrirAjuda} />}
      {abaPrincipal === "passos" && <Passos user={user} onAjuda={abrirAjuda} />}
      {abaPrincipal === "stats" && <Stats user={user} />}
      {abaPrincipal === "smartpocket" && <SmartPocket user={user} />}
      {abaPrincipal === "planos" && <Planos user={user} />}
      {abaPrincipal === "foco" && <Foco user={user} />}
      {abaPrincipal === "faculdade" && <Faculdade user={user} />}
      {abaPrincipal === "ingles" && <Ingles user={user} />}
      {abaPrincipal === "notas" && <Notas user={user} />}
      {abaPrincipal === "rpg" && <RPG user={user} />}
      {abaPrincipal === "sono" && <Sono user={user} onAjuda={abrirAjuda} />}
      {abaPrincipal === "cardio" && <Cardio user={user} />}
      {abaPrincipal === "roundtimer" && <RoundTimer user={user} />}
      {abaPrincipal === "alunos" && (
        <Alunos
          perfil={conta}
          onAbrirPerfil={() => setAbaPrincipal("perfil")}
        />
      )}
      {abaPrincipal === "coach" && <Coach user={user} />}
      </ProtecaoTela>

      {abaPrincipal === "treino" && (
        <>
          <div className="treino-subnav">
            <button
              className={
                subAbaTreino === "exercicios"
                  ? "treino-subnav-btn active"
                  : "treino-subnav-btn"
              }
              onClick={() => setSubAbaTreino("exercicios")}
            >
              <Dumbbell
                size={14}
                style={{ verticalAlign: -2, marginRight: 5 }}
              />
              Exercícios
            </button>
            <button
              className={
                subAbaTreino === "stats"
                  ? "treino-subnav-btn active"
                  : "treino-subnav-btn"
              }
              onClick={() => {
                setSubAbaTreino("stats");
                buscarDashboard();
              }}
            >
              <BarChart3
                size={14}
                style={{ verticalAlign: -2, marginRight: 5 }}
              />
              Stats
            </button>
            <button
              className={
                subAbaTreino === "historico"
                  ? "treino-subnav-btn active"
                  : "treino-subnav-btn"
              }
              onClick={() => setSubAbaTreino("historico")}
            >
              <ScrollText
                size={14}
                style={{ verticalAlign: -2, marginRight: 5 }}
              />
              Histórico
            </button>
            <button
              className={
                subAbaTreino === "mobilidade"
                  ? "treino-subnav-btn active"
                  : "treino-subnav-btn"
              }
              onClick={() => setSubAbaTreino("mobilidade")}
            >
              <StretchHorizontal
                size={14}
                style={{ verticalAlign: -2, marginRight: 5 }}
              />
              Mobilidade
            </button>
          </div>

          {subAbaTreino === "exercicios" && (
            <>
              {!divisao ? (
                <div className="selection-screen" style={{ padding: "20px 0" }}>
                  <p className="subtitle">Escolha sua divisão de treino:</p>
                  <div className="selection-grid">
                    {["AB", "ABC", "ABCD", "ABCDE"].map((op) => (
                      <button
                        key={op}
                        onClick={() => {
                          setDivisao(op);
                          setTreinoAtivo("A");
                        }}
                        className="select-btn"
                      >
                        {op}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => {
                      setModalTreinosProntos(true);
                      buscarTreinosProntos();
                    }}
                    style={{
                      marginTop: 16,
                      width: "100%",
                      background: "rgba(99,102,241,0.1)",
                      border: "1px solid rgba(99,102,241,0.3)",
                      borderRadius: 12,
                      color: "#a5b4fc",
                      fontSize: 14,
                      fontWeight: 700,
                      padding: "14px 0",
                      cursor: "pointer",
                    }}
                  >
                    <ClipboardList
                      size={15}
                      style={{ verticalAlign: -2, marginRight: 6 }}
                    />
                    Ver treinos prontos
                  </button>
                  <button
                    onClick={() => setModalImportarPDF(true)}
                    style={{
                      marginTop: 8,
                      width: "100%",
                      background: "rgba(16,185,129,0.1)",
                      border: "1px solid rgba(16,185,129,0.3)",
                      borderRadius: 12,
                      color: "#10b981",
                      fontSize: 14,
                      fontWeight: 700,
                      padding: "14px 0",
                      cursor: "pointer",
                    }}
                  >
                    <FileText
                      size={15}
                      style={{ verticalAlign: -2, marginRight: 6 }}
                    />
                    Importar treino (Texto/PDF/Foto)
                  </button>
                </div>
              ) : (
                <header
                  className="header-app"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 8,
                  }}
                >
                  <button
                    className="back-btn"
                    onClick={() => {
                      localStorage.removeItem("divisao");
                      setDivisao(null);
                    }}
                  >
                    ← Trocar Divisão
                  </button>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      onClick={exportarTreinoPdf}
                      disabled={exportandoTreinoPdf}
                      style={{
                        background: "rgba(245,158,11,0.1)",
                        border: "1px solid rgba(245,158,11,0.3)",
                        borderRadius: 10,
                        color: "#fbbf24",
                        fontSize: 12,
                        fontWeight: 700,
                        padding: "8px 12px",
                        cursor: "pointer",
                      }}
                    >
                      {exportandoTreinoPdf ? "Gerando..." : "📄 PDF"}
                    </button>
                    <button
                      onClick={() => setModalImportarPDF(true)}
                      style={{
                        background: "rgba(16,185,129,0.1)",
                        border: "1px solid rgba(16,185,129,0.3)",
                        borderRadius: 10,
                        color: "#10b981",
                        fontSize: 12,
                        fontWeight: 700,
                        padding: "8px 12px",
                        cursor: "pointer",
                      }}
                    >
                      <FileText
                        size={13}
                        style={{ verticalAlign: -2, marginRight: 4 }}
                      />
                      Importar
                    </button>
                    <button
                      onClick={() => {
                        setModalTreinosProntos(true);
                        buscarTreinosProntos();
                      }}
                      style={{
                        background: "rgba(99,102,241,0.1)",
                        border: "1px solid rgba(99,102,241,0.3)",
                        borderRadius: 10,
                        color: "#a5b4fc",
                        fontSize: 12,
                        fontWeight: 700,
                        padding: "8px 12px",
                        cursor: "pointer",
                      }}
                    >
                      <ClipboardList
                        size={13}
                        style={{ verticalAlign: -2, marginRight: 4 }}
                      />
                      Treinos prontos
                    </button>
                  </div>
                </header>
              )}

              {divisao && (
                <div
                  onClick={() => setModalCicloConfig(true)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    background:
                      diasRestantesCiclo !== null && diasRestantesCiclo <= 0
                        ? "rgba(239,68,68,0.1)"
                        : "rgba(255,255,255,0.03)",
                    border: `1px solid ${
                      diasRestantesCiclo !== null && diasRestantesCiclo <= 0
                        ? "rgba(239,68,68,0.3)"
                        : "rgba(255,255,255,0.08)"
                    }`,
                    borderRadius: 10,
                    padding: "8px 12px",
                    marginBottom: 14,
                    cursor: "pointer",
                  }}
                >
                  <span
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: 12,
                      fontWeight: 700,
                      color:
                        diasRestantesCiclo !== null && diasRestantesCiclo <= 0
                          ? "#ef4444"
                          : "#94a3b8",
                    }}
                  >
                    {cicloDias !== null && diasRestantesCiclo <= 0 ? (
                      <Flame size={13} />
                    ) : (
                      <CalendarClock size={13} />
                    )}
                    {cicloDias === null
                      ? "Configurar troca de treino"
                      : diasRestantesCiclo <= 0
                        ? "Hora de trocar de treino!"
                        : `Troca de treino em ${diasRestantesCiclo} dia${diasRestantesCiclo !== 1 ? "s" : ""}`}
                  </span>
                  <Settings size={13} color="#475569" />
                </div>
              )}

              {semanaDeload && (
                <div
                  style={{
                    background: "rgba(6,182,212,0.1)",
                    border: "1px solid rgba(6,182,212,0.3)",
                    borderRadius: 10,
                    padding: "8px 12px",
                    marginBottom: 14,
                    fontSize: 12,
                    color: "#22d3ee",
                    fontWeight: 700,
                  }}
                >
                  🪶 Já faz um tempo nesse ritmo — considere uma semana mais
                  leve (deload) pra recuperar.
                </div>
              )}

              {divisao && (
                <>
                  <div className="timer-section">
                    {!treinando ? (
                      <button
                        className="btn-start-workout"
                        onClick={() => {
                          const agora = Date.now();
                          localStorage.setItem(TREINO_START_KEY, agora);
                          localStorage.setItem(TREINO_ATIVO_KEY, treinoAtivo);
                          inicioTreinoRef.current = agora;
                          setTreinando(true);
                          setTempoTotal(0);
                          falar("Vamos treinar!");
                          if (exerciciosFiltrados.length > 0) {
                            toggleConcluido(exerciciosFiltrados[0].id);
                          }
                        }}
                      >
                        ▶ Iniciar Treino {treinoAtivo}
                      </button>
                    ) : (
                      <div className="active-timer-container">
                        <div className="main-timer">
                          <span>TEMPO DE TREINO</span>
                          <strong>{formatarTempo(tempoTotal)}</strong>
                        </div>
                        <div
                          className={`rest-timer ${descanso > 0 ? "active" : ""}`}
                        >
                          <span>DESCANSO</span>
                          <strong>{formatarTempo(descanso)}</strong>
                          <div className="quick-rest-buttons">
                            <button
                              className="btn-quick-rest"
                              onClick={() => adicionarDescanso(30)}
                            >
                              +30s
                            </button>
                            <button
                              className="btn-quick-rest"
                              onClick={() => adicionarDescanso(60)}
                            >
                              +60s
                            </button>
                            <button
                              className="btn-quick-rest"
                              onClick={() => adicionarDescanso(90)}
                            >
                              +90s
                            </button>
                          </div>
                          <div className="custom-rest-input">
                            <input
                              type="number"
                              inputMode="numeric"
                              placeholder="Tempo manual (seg)"
                              value={inputDescanso}
                              onChange={(e) => setInputDescanso(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") iniciarDescansoManual();
                              }}
                            />
                            <div className="rest-actions">
                              <button
                                type="button"
                                className="btn-play-rest"
                                onClick={iniciarDescansoManual}
                              >
                                ▶
                              </button>
                              <button
                                type="button"
                                className="btn-cancel-rest"
                                onClick={cancelarDescanso}
                                disabled={descanso === 0}
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        </div>
                        <button
                          className="btn-stop-workout"
                          onClick={finalizarTreino}
                          disabled={salvandoTreino}
                        >
                          {salvandoTreino ? "Salvando..." : "Finalizar Treino"}
                        </button>
                      </div>
                    )}
                  </div>

                  <h1 className="title-divisao">Treino {divisao}</h1>
                  <div className="tabs">
                    {abasDisponiveis.map((letra) => (
                      <button
                        key={letra}
                        className={
                          treinoAtivo === letra
                            ? "tab-button active"
                            : "tab-button"
                        }
                        onClick={() => setTreinoAtivo(letra)}
                      >
                        {letra}
                      </button>
                    ))}
                  </div>

                  {!treinando && exerciciosFiltrados.length > 0 && (
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "flex-end",
                        marginBottom: 8,
                      }}
                    >
                      <button
                        onClick={() => setModalConfirmarApagarTreino(true)}
                        style={{
                          background: "transparent",
                          border: "1px solid #ef444433",
                          borderRadius: 8,
                          color: "#ef4444",
                          fontSize: 12,
                          padding: "5px 12px",
                          cursor: "pointer",
                        }}
                      >
                        <Trash2
                          size={12}
                          style={{ verticalAlign: -2, marginRight: 4 }}
                        />
                        Apagar Treino {treinoAtivo}
                      </button>
                    </div>
                  )}

                  {!treinando && (
                    <form className="form-cadastro" onSubmit={salvarExercicio}>
                      <div style={{ position: "relative" }}>
                        <input
                          ref={nomeExercicioRef}
                          type="text"
                          placeholder="Nome do Exercício (ex: Supino Reto)"
                          value={novoExercicio.nome}
                          onChange={(e) =>
                            buscarSugestoesExercicio(e.target.value)
                          }
                          onFocus={() =>
                            sugestoesExercicio.length > 0 &&
                            setMostrarSugestoes(true)
                          }
                          onBlur={() =>
                            setTimeout(() => setMostrarSugestoes(false), 150)
                          }
                          required
                        />
                        {mostrarSugestoes && (
                          <div
                            style={{
                              position: "absolute",
                              top: "100%",
                              left: 0,
                              right: 0,
                              zIndex: 20,
                              background: "#151a24",
                              border: "1px solid #ffffff0d",
                              borderRadius: 10,
                              marginTop: 4,
                              overflow: "hidden",
                            }}
                          >
                            {(() => {
                              const comGif = sugestoesExercicio.filter(
                                (p) => p.gif_url,
                              );
                              const semGif = sugestoesExercicio.filter(
                                (p) => !p.gif_url,
                              );
                              return (
                                <>
                                  {comGif.length > 0 && (
                                    <div
                                      className={`sug-gifs ${comGif.length === 1 ? "um" : ""}`}
                                    >
                                      {comGif.map((preset) => (
                                        <button
                                          key={"g-" + preset.nome}
                                          type="button"
                                          className="sug-gif"
                                          onMouseDown={(e) => e.preventDefault()}
                                          onClick={() =>
                                            selecionarExercicioPreset(preset)
                                          }
                                        >
                                          <MidiaExercicio
                                            url={preset.gif_url}
                                            alt={preset.nome}
                                            style={{ width: "100%", borderRadius: 10 }}
                                          />
                                          <b>{preset.nome}</b>
                                          <small>{preset.grupo_muscular}</small>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                  {semGif.map((preset) => (
                                    <button
                                      key={"p-" + preset.nome}
                                      type="button"
                                      className="sug-texto"
                                      onMouseDown={(e) => e.preventDefault()}
                                      onClick={() =>
                                        selecionarExercicioPreset(preset)
                                      }
                                    >
                                      <span>{preset.nome}</span>
                                      <small>{preset.grupo_muscular}</small>
                                    </button>
                                  ))}
                                </>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setBiblioteca({ modo: "novo" })}
                        style={{
                          background: "#6366f11a",
                          border: "1px dashed #6366f166",
                          color: "#c7d2fe",
                          borderRadius: 12,
                          padding: "11px 12px",
                          fontWeight: 700,
                          fontSize: 13,
                          cursor: "pointer",
                        }}
                      >
                        📚 Escolher na biblioteca ({todasGifs.length} exercícios
                        com animação)
                      </button>
                      {novoExercicio.gif_url && (
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            gap: 8,
                            fontSize: 12,
                            color: "#94a3b8",
                            background: "#ffffff06",
                            border: "1px solid #ffffff0d",
                            borderRadius: 14,
                            padding: 10,
                          }}
                        >
                          <MidiaExercicio
                            url={novoExercicio.gif_url}
                            alt={novoExercicio.nome}
                            style={{
                              width: "100%",
                              maxHeight: 240,
                              borderRadius: 12,
                            }}
                          />
                          <span>🎬 Animação vinculada ao exercício</span>
                        </div>
                      )}
                      <input
                        type="text"
                        placeholder="Grupo Muscular (ex: Peitoral)"
                        value={novoExercicio.grupo_muscular}
                        onChange={(e) =>
                          setNovoExercicio({
                            ...novoExercicio,
                            grupo_muscular: e.target.value,
                          })
                        }
                        required
                      />
                      <SeletorTecnica
                        valor={novoExercicio.tecnica}
                        onChange={(v) =>
                          setNovoExercicio({ ...novoExercicio, tecnica: v })
                        }
                      />
                      <div className="sexo-selector">
                        {[
                          { val: "halter", label: "Halter" },
                          { val: "barra", label: "Barra" },
                          { val: "maquina", label: "Máquina" },
                        ].map((eq) => (
                          <button
                            key={eq.val}
                            type="button"
                            className={
                              novoExercicio.equipamento === eq.val
                                ? "sexo-btn active"
                                : "sexo-btn"
                            }
                            onClick={() =>
                              setNovoExercicio({
                                ...novoExercicio,
                                equipamento: eq.val,
                              })
                            }
                          >
                            <IconEquipamento tipo={eq.val} size={13} />{" "}
                            {eq.label}
                          </button>
                        ))}
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: 10,
                        }}
                      >
                        <input
                          type="number"
                          placeholder="Descanso (seg)"
                          value={novoExercicio.descanso_segundos}
                          onChange={(e) =>
                            setNovoExercicio({
                              ...novoExercicio,
                              descanso_segundos: e.target.value,
                            })
                          }
                        />
                        <input
                          type="number"
                          placeholder="Séries"
                          value={novoExercicio.series}
                          onChange={(e) => {
                            const novaQtd = e.target.value;
                            setNovoExercicio((prev) => ({
                              ...prev,
                              series: novaQtd,
                              reps_por_serie: prev.reps_variam
                                ? Array.from(
                                    { length: Number(novaQtd) || 0 },
                                    (_, i) =>
                                      prev.reps_por_serie?.[i] ??
                                      prev.repeticoes,
                                  )
                                : prev.reps_por_serie,
                              carga_por_serie: prev.carga_variam
                                ? Array.from(
                                    { length: Number(novaQtd) || 0 },
                                    (_, i) =>
                                      prev.carga_por_serie?.[i] ?? prev.carga,
                                  )
                                : prev.carga_por_serie,
                            }));
                          }}
                          required
                        />
                        <input
                          type="number"
                          placeholder="Reps"
                          value={novoExercicio.repeticoes}
                          disabled={novoExercicio.reps_variam}
                          onChange={(e) =>
                            setNovoExercicio({
                              ...novoExercicio,
                              repeticoes: e.target.value,
                            })
                          }
                          required={!novoExercicio.reps_variam}
                          style={
                            novoExercicio.reps_variam
                              ? { opacity: 0.4 }
                              : undefined
                          }
                        />
                        <input
                          type="number"
                          placeholder="Kg"
                          value={novoExercicio.carga}
                          disabled={novoExercicio.carga_variam}
                          onChange={(e) =>
                            setNovoExercicio({
                              ...novoExercicio,
                              carga: e.target.value,
                            })
                          }
                          required={!novoExercicio.carga_variam}
                          style={
                            novoExercicio.carga_variam
                              ? { opacity: 0.4 }
                              : undefined
                          }
                        />
                      </div>

                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          fontSize: 13,
                          fontWeight: 600,
                          color: "#cbd5e1",
                          cursor: "pointer",
                          margin: "6px 0",
                          background: "rgba(255,255,255,0.03)",
                          border: "1px solid rgba(255,255,255,0.08)",
                          borderRadius: 10,
                          padding: "10px 14px",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={novoExercicio.reps_variam}
                          style={{
                            width: 18,
                            height: 18,
                            accentColor: "#6366f1",
                            flexShrink: 0,
                          }}
                          onChange={(e) => {
                            const ligado = e.target.checked;
                            setNovoExercicio({
                              ...novoExercicio,
                              reps_variam: ligado,
                              reps_por_serie: ligado
                                ? Array.from(
                                    {
                                      length: Number(novoExercicio.series) || 1,
                                    },
                                    (_, i) =>
                                      novoExercicio.reps_por_serie?.[i] ??
                                      novoExercicio.repeticoes,
                                  )
                                : novoExercicio.reps_por_serie,
                            });
                          }}
                        />
                        Repetições variam por série (ex: pirâmide)
                      </label>

                      {novoExercicio.reps_variam && (
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 8,
                            background: "#0f172a",
                            border: "1px solid #334155",
                            borderRadius: 10,
                            padding: 10,
                            marginBottom: 10,
                          }}
                        >
                          {Array.from({
                            length: Number(novoExercicio.series) || 0,
                          }).map((_, i) => (
                            <div
                              key={i}
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: 3,
                              }}
                            >
                              <span style={{ fontSize: 10, color: "#64748b" }}>
                                Série {i + 1}
                              </span>
                              <input
                                type="number"
                                value={novoExercicio.reps_por_serie?.[i] ?? ""}
                                onChange={(e) => {
                                  const novo = [
                                    ...(novoExercicio.reps_por_serie || []),
                                  ];
                                  novo[i] = e.target.value;
                                  setNovoExercicio({
                                    ...novoExercicio,
                                    reps_por_serie: novo,
                                  });
                                }}
                                style={{ width: 52, textAlign: "center" }}
                              />
                            </div>
                          ))}
                          {Number(novoExercicio.series) === 0 && (
                            <span style={{ fontSize: 11, color: "#475569" }}>
                              Preenche "Séries" primeiro
                            </span>
                          )}
                        </div>
                      )}

                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          fontSize: 13,
                          fontWeight: 600,
                          color: "#cbd5e1",
                          cursor: "pointer",
                          margin: "6px 0",
                          background: "rgba(255,255,255,0.03)",
                          border: "1px solid rgba(255,255,255,0.08)",
                          borderRadius: 10,
                          padding: "10px 14px",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={novoExercicio.carga_variam}
                          style={{
                            width: 18,
                            height: 18,
                            accentColor: "#6366f1",
                            flexShrink: 0,
                          }}
                          onChange={(e) => {
                            const ligado = e.target.checked;
                            setNovoExercicio({
                              ...novoExercicio,
                              carga_variam: ligado,
                              carga_por_serie: ligado
                                ? Array.from(
                                    {
                                      length: Number(novoExercicio.series) || 1,
                                    },
                                    (_, i) =>
                                      novoExercicio.carga_por_serie?.[i] ??
                                      novoExercicio.carga,
                                  )
                                : novoExercicio.carga_por_serie,
                            });
                          }}
                        />
                        Carga varia por série (ex: pirâmide)
                      </label>

                      {novoExercicio.carga_variam && (
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 8,
                            background: "#0f172a",
                            border: "1px solid #334155",
                            borderRadius: 10,
                            padding: 10,
                            marginBottom: 10,
                          }}
                        >
                          {Array.from({
                            length: Number(novoExercicio.series) || 0,
                          }).map((_, i) => (
                            <div
                              key={i}
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: 3,
                              }}
                            >
                              <span style={{ fontSize: 10, color: "#64748b" }}>
                                Série {i + 1}
                              </span>
                              <input
                                type="number"
                                value={novoExercicio.carga_por_serie?.[i] ?? ""}
                                onChange={(e) => {
                                  const novo = [
                                    ...(novoExercicio.carga_por_serie || []),
                                  ];
                                  novo[i] = e.target.value;
                                  setNovoExercicio({
                                    ...novoExercicio,
                                    carga_por_serie: novo,
                                  });
                                }}
                                style={{ width: 52, textAlign: "center" }}
                              />
                            </div>
                          ))}
                          {Number(novoExercicio.series) === 0 && (
                            <span style={{ fontSize: 11, color: "#475569" }}>
                              Preenche "Séries" primeiro
                            </span>
                          )}
                        </div>
                      )}
                      <button type="submit" disabled={carregando}>
                        {carregando
                          ? "Salvando..."
                          : `+ Adicionar ao Treino ${treinoAtivo}`}
                      </button>
                    </form>
                  )}

                  <div className="lista-exercicios">
                    {carregando && (
                      <p className="empty-msg">Forjando seu treino...</p>
                    )}
                    {!carregando && exerciciosFiltrados.length === 0 && (
                      <p className="empty-msg">
                        Nenhum exercício no Treino {treinoAtivo}. Adicione um!
                        💪
                      </p>
                    )}
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={handleDragEnd}
                    >
                      <SortableContext
                        items={exerciciosFiltrados.map((ex) => ex.id)}
                        strategy={rectSortingStrategy}
                      >
                        {exerciciosFiltrados.map((ex) => (
                          <ExercicioCard
                            key={ex.id}
                            ex={ex}
                            concluidos={concluidos}
                            seriesFeitas={seriesFeitas}
                            treinando={treinando}
                            toggleConcluido={toggleConcluido}
                            atualizarExercicio={atualizarExercicio}
                            deletarExercicio={deletarExercicio}
                            onEditar={(ex) =>
                              setModalEditEx({
                                ...ex,
                                tecnica: tecnicaDoExercicio(ex),
                                tecnicaOriginal: tecnicaDoExercicio(ex),
                                descanso_segundos: ex.descanso_segundos || 90,
                                reps_variam: !!(
                                  ex.reps_por_serie &&
                                  ex.reps_por_serie.length > 0
                                ),
                                reps_por_serie:
                                  ex.reps_por_serie &&
                                  ex.reps_por_serie.length === Number(ex.series)
                                    ? ex.reps_por_serie
                                    : Array.from(
                                        { length: Number(ex.series) || 1 },
                                        () => ex.repeticoes,
                                      ),
                                carga_variam: !!(
                                  ex.carga_por_serie &&
                                  ex.carga_por_serie.length > 0
                                ),
                                carga_por_serie:
                                  ex.carga_por_serie &&
                                  ex.carga_por_serie.length ===
                                    Number(ex.series)
                                    ? ex.carga_por_serie
                                    : Array.from(
                                        { length: Number(ex.series) || 1 },
                                        () => ex.carga,
                                      ),
                              })
                            }
                            onVincular={(ex) => setModalSuperset(ex)}
                            pulados={pulados}
                            pularExercicio={pularExercicio}
                            desfazerPular={desfazerPular}
                            corSuperset={corSuperset}
                            onDuplicar={(ex) => setModalDuplicar(ex)}
                            onVerGif={(ex) => setModalGif({ ex })}
                            gifDoExercicio={gifDoExercicio}
                          />
                        ))}
                      </SortableContext>
                    </DndContext>
                  </div>
                </>
              )}
            </>
          )}

          {subAbaTreino === "stats" && (
            <TreinoStats
              dashData={dashData}
              exercicios={exercicios}
              prs={prs}
              buscarEvolucao={buscarEvolucao}
            />
          )}

          {subAbaTreino === "historico" && (
            <div className="historico-section">
              <h1
                className="title-divisao"
                style={{ display: "flex", alignItems: "center", gap: 8 }}
              >
                Histórico
                <ScrollText size={18} />
              </h1>
              {historico.length === 0 ? (
                <div style={{ textAlign: "center", padding: "40px 0" }}>
                  <div style={{ marginBottom: 10 }}>
                    <ScrollText size={40} color="#334155" />
                  </div>
                  <div
                    style={{
                      fontSize: 15,
                      fontWeight: 700,
                      color: "#f8fafc",
                      marginBottom: 6,
                    }}
                  >
                    Nenhum treino finalizado
                  </div>
                  <div
                    style={{ fontSize: 13, color: "#475569", lineHeight: 1.6 }}
                  >
                    Conclua seu primeiro treino para ver o histórico aqui.
                  </div>
                </div>
              ) : (
                historico.map((t) => (
                  <div key={t.id} className="card-historico">
                    <div className="hist-header">
                      <span className="hist-tag">Treino {t.treino || "—"}</span>
                      <span className="hist-date">
                        {t.created_at
                          ? new Date(t.created_at).toLocaleDateString("pt-BR")
                          : "-"}
                      </span>
                    </div>
                    <div className="hist-stats">
                      <div className="hist-stat-item">
                        <span>TEMPO</span>
                        <strong>{formatarTempo(t.tempo_segundos)}</strong>
                        <button
                          onClick={async () => {
                            const input = await askPrompt(
                              "Novo tempo em minutos:",
                              Math.round((t.tempo_segundos || 0) / 60),
                            );
                            if (!input) return;
                            const mins = parseInt(input);
                            if (!mins || mins <= 0) {
                              toast("Tempo inválido!", "warning");
                              return;
                            }
                            const novosSeg = mins * 60;
                            const novaKcal = perfil.peso
                              ? Math.round(
                                  5.0 * Number(perfil.peso) * (novosSeg / 3600),
                                )
                              : t.kcal;
                            supabase
                              .from("treinos_finalizados")
                              .update({
                                tempo_segundos: novosSeg,
                                kcal: novaKcal,
                              })
                              .eq("id", t.id)
                              .then(({ error }) => {
                                if (error) {
                                  toast(
                                    "Erro ao salvar: " + error.message,
                                    "error",
                                  );
                                  return;
                                }
                                setHistorico((prev) =>
                                  prev.map((h) =>
                                    h.id === t.id
                                      ? {
                                          ...h,
                                          tempo_segundos: novosSeg,
                                          kcal: novaKcal,
                                        }
                                      : h,
                                  ),
                                );
                              });
                          }}
                          style={{
                            background: "none",
                            border: "none",
                            color: "#64748b",
                            cursor: "pointer",
                            fontSize: 11,
                            marginLeft: 4,
                          }}
                        >
                          ✏️
                        </button>
                      </div>
                      <div className="hist-stat-item">
                        <span>🔥 KCAL</span>
                        <strong>{t.kcal || "—"}</strong>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {subAbaTreino === "mobilidade" && (
            <div className="mobilidade-section" style={{ padding: "4px 0" }}>
              <h1
                className="title-divisao"
                style={{ display: "flex", alignItems: "center", gap: 8 }}
              >
                Mobilidade
                <StretchHorizontal size={18} />
              </h1>

              {!modoGuiadoMobilidade && (
                <>
                  <FlexHoje user={user} refreshKey={modoGuiadoMobilidade} />
                  <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                    {[
                      { id: "mobilidade", nome: "🧘 Mobilidade" },
                      { id: "alongamento", nome: "🤸 Alongamento" },
                    ].map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setTipoMobTab(t.id)}
                        style={{
                          flex: 1,
                          background:
                            tipoMobTab === t.id ? "#6366f133" : "#0f1115",
                          border:
                            tipoMobTab === t.id
                              ? "1px solid #6366f1"
                              : "1px solid #ffffff14",
                          borderRadius: 10,
                          color: tipoMobTab === t.id ? "#f8fafc" : "#94a3b8",
                          fontWeight: 700,
                          fontSize: 13,
                          padding: "9px 0",
                          cursor: "pointer",
                        }}
                      >
                        {t.nome}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {modoGuiadoMobilidade ? (
                <div
                  style={{
                    textAlign: "center",
                    background: "linear-gradient(155deg, #181d28, #12161e)",
                    border: "1px solid #ffffff10",
                    borderRadius: 16,
                    padding: "32px 20px",
                  }}
                >
                  <div
                    style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}
                  >
                    {nomeRotinaGuiada} · {idxMobilidadeAtual + 1}/
                    {mobilidadeExercicios.length}
                  </div>
                  <div
                    style={{
                      fontSize: 20,
                      fontWeight: 700,
                      color: "#f8fafc",
                      marginBottom: 18,
                    }}
                  >
                    {mobilidadeExercicios[idxMobilidadeAtual]?.nome}
                  </div>
                  {(() => {
                    const g = acharGif(
                      mobilidadeExercicios[idxMobilidadeAtual]?.nome,
                      todasGifs,
                    );
                    return g ? (
                      <MidiaExercicio
                        url={g.url}
                        alt={g.nome}
                        style={{
                          width: "100%",
                          maxHeight: 220,
                          objectFit: "contain",
                          borderRadius: 10,
                          background: "#fff",
                          marginBottom: 12,
                        }}
                      />
                    ) : null;
                  })()}
                  {mobilidadeExercicios[idxMobilidadeAtual]?.instrucoes && (
                    <p
                      style={{
                        fontSize: 13,
                        color: "#94a3b8",
                        lineHeight: 1.5,
                        textAlign: "left",
                        background: "#ffffff08",
                        borderRadius: 10,
                        padding: "10px 12px",
                        margin: "0 0 12px",
                      }}
                    >
                      {mobilidadeExercicios[idxMobilidadeAtual].instrucoes}
                    </p>
                  )}
                  <a
                    href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                      mobilidadeExercicios[idxMobilidadeAtual]?.nome +
                        " como fazer exercício",
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: "inline-block",
                      fontSize: 12,
                      color: "#818cf8",
                      marginBottom: 18,
                    }}
                  >
                    ▶ Ver vídeo de como fazer
                  </a>
                  {mobilidadeExercicios[idxMobilidadeAtual]?.tipo === "reps" ? (
                    <div style={{ marginBottom: 20 }}>
                      <div
                        style={{
                          fontSize: 56,
                          fontWeight: 800,
                          color: "#6366f1",
                        }}
                      >
                        {mobilidadeExercicios[idxMobilidadeAtual].repeticoes}x
                      </div>
                      {mobilidadeExercicios[idxMobilidadeAtual].lados && (
                        <div
                          style={{
                            fontSize: 13,
                            color: "#94a3b8",
                            marginBottom: 14,
                          }}
                        >
                          cada lado
                        </div>
                      )}
                      <button
                        onClick={proximoExercicioMobilidade}
                        style={{
                          background: "#6366f1",
                          border: "none",
                          borderRadius: 10,
                          color: "#fff",
                          fontSize: 14,
                          fontWeight: 700,
                          padding: "12px 28px",
                          cursor: "pointer",
                          marginTop: 8,
                        }}
                      >
                        ✓ Feito
                      </button>
                    </div>
                  ) : (
                    <div style={{ marginBottom: 20 }}>
                      {mobilidadeExercicios[idxMobilidadeAtual]?.lados && (
                        <div
                          style={{
                            fontSize: 12,
                            color: "#94a3b8",
                            marginBottom: 4,
                          }}
                        >
                          Lado {ladoMobilidade}/2
                        </div>
                      )}
                      <div
                        style={{
                          fontSize: 56,
                          fontWeight: 800,
                          color: "#6366f1",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {tempoRestanteMobilidade}s
                      </div>
                    </div>
                  )}
                  {mobilidadeExercicios[idxMobilidadeAtual + 1] && (
                    <div
                      style={{
                        fontSize: 12,
                        color: "#64748b",
                        marginBottom: 22,
                      }}
                    >
                      Próximo:{" "}
                      {mobilidadeExercicios[idxMobilidadeAtual + 1].nome} (
                      {rotuloMob(mobilidadeExercicios[idxMobilidadeAtual + 1])})
                    </div>
                  )}
                  <div
                    style={{
                      display: "flex",
                      gap: 10,
                      justifyContent: "center",
                    }}
                  >
                    {mobilidadeExercicios[idxMobilidadeAtual]?.tipo !==
                      "reps" && (
                      <button
                        onClick={() => setPausadoMobilidade((p) => !p)}
                        style={{
                          background: "#1f2533",
                          border: "1px solid #ffffff0d",
                          borderRadius: 10,
                          color: "#f8fafc",
                          padding: "10px 16px",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        {pausadoMobilidade ? (
                          <Play size={16} />
                        ) : (
                          <Pause size={16} />
                        )}
                        {pausadoMobilidade ? "Continuar" : "Pausar"}
                      </button>
                    )}
                    <button
                      onClick={proximoExercicioMobilidade}
                      style={{
                        background: "#1f2533",
                        border: "1px solid #ffffff0d",
                        borderRadius: 10,
                        color: "#f8fafc",
                        padding: "10px 16px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <SkipForward size={16} />
                      Pular
                    </button>
                    <button
                      onClick={sairRotinaMobilidade}
                      style={{
                        background: "transparent",
                        border: "1px solid #ef444444",
                        borderRadius: 10,
                        color: "#ef4444",
                        padding: "10px 16px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <X size={16} />
                      Sair
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div
                    style={{
                      fontSize: 10,
                      color: "#64748b",
                      fontWeight: 800,
                      letterSpacing: "0.08em",
                      margin: "4px 0 8px",
                    }}
                  >
                    ROTINAS PRONTAS
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      marginBottom: 10,
                    }}
                  >
                    {ROTINAS_MOBILIDADE.filter(
                      (r) => tipoRotina(r) === tipoMobTab,
                    ).map((r) => (
                      <div
                        key={r.id}
                        style={{
                          background:
                            "linear-gradient(155deg, #181d28, #12161e)",
                          border: "1px solid #ffffff10",
                          borderRadius: 14,
                          padding: 14,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: 14,
                                fontWeight: 700,
                                color: "#f8fafc",
                              }}
                            >
                              {r.emoji} {r.nome}
                            </div>
                            <div
                              style={{
                                fontSize: 11,
                                color: "#64748b",
                                marginTop: 2,
                              }}
                            >
                              {r.exercicios.length} exercícios · ~
                              {tempoEstimadoMin(r)} min
                            </div>
                          </div>
                          <button
                            onClick={() => iniciarRotinaPronta(r)}
                            style={{
                              background: "#6366f1",
                              border: "none",
                              borderRadius: 10,
                              color: "#fff",
                              fontSize: 13,
                              fontWeight: 700,
                              padding: "8px 14px",
                              cursor: "pointer",
                              flexShrink: 0,
                            }}
                          >
                            ▶ Iniciar
                          </button>
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            color: "#94a3b8",
                            marginTop: 6,
                            lineHeight: 1.4,
                          }}
                        >
                          {r.descricao}
                        </div>
                        <div style={{ display: "flex", gap: 14, marginTop: 8 }}>
                          <button
                            onClick={() =>
                              setMobRotinaAberta(
                                mobRotinaAberta === r.id ? null : r.id,
                              )
                            }
                            style={{
                              background: "none",
                              border: "none",
                              color: "#818cf8",
                              fontSize: 12,
                              cursor: "pointer",
                              padding: 0,
                            }}
                          >
                            {mobRotinaAberta === r.id
                              ? "Esconder exercícios"
                              : "Ver exercícios"}
                          </button>
                          <button
                            onClick={() => copiarRotinaParaMinha(r)}
                            style={{
                              background: "none",
                              border: "none",
                              color: "#818cf8",
                              fontSize: 12,
                              cursor: "pointer",
                              padding: 0,
                            }}
                          >
                            Copiar pra minha rotina
                          </button>
                        </div>
                        {mobRotinaAberta === r.id && (
                          <div
                            style={{
                              marginTop: 10,
                              display: "flex",
                              flexDirection: "column",
                              gap: 6,
                            }}
                          >
                            {r.exercicios.map((ex, i) => (
                              <div
                                key={i}
                                style={{
                                  background: "#151a24",
                                  border: "1px solid #ffffff0d",
                                  borderRadius: 8,
                                  padding: "8px 10px",
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    gap: 8,
                                    fontSize: 12,
                                    color: "#f8fafc",
                                  }}
                                >
                                  <span>{ex.nome}</span>
                                  <span
                                    style={{ color: "#64748b", flexShrink: 0 }}
                                  >
                                    {rotuloMob(ex)}
                                  </span>
                                </div>
                                <div
                                  style={{
                                    fontSize: 11,
                                    color: "#64748b",
                                    marginTop: 3,
                                    lineHeight: 1.4,
                                  }}
                                >
                                  {ex.instrucoes}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: "#f59e0b",
                      marginBottom: 20,
                      lineHeight: 1.4,
                    }}
                  >
                    ⚠️ Alongamento é desconforto leve, nunca dor. Se sentir dor
                    aguda, para.
                  </div>

                  <div
                    style={{
                      fontSize: 10,
                      color: "#64748b",
                      fontWeight: 800,
                      letterSpacing: "0.08em",
                      marginBottom: 8,
                    }}
                  >
                    MINHA ROTINA
                  </div>
                  <button
                    onClick={iniciarRotinaMobilidade}
                    disabled={mobilidadeExercicios.length === 0}
                    style={{
                      width: "100%",
                      background: "linear-gradient(135deg, #6366f1, #4f46e5)",
                      border: "none",
                      borderRadius: 12,
                      color: "#fff",
                      fontSize: 14,
                      fontWeight: 700,
                      padding: 14,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      marginBottom: 16,
                    }}
                  >
                    <Play size={16} />
                    Iniciar rotina ({mobilidadeExercicios.length} exercícios)
                  </button>

                  {mobilidadeCarregando ? (
                    <p
                      style={{
                        textAlign: "center",
                        color: "#475569",
                        fontSize: 13,
                      }}
                    >
                      Carregando...
                    </p>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                        marginBottom: 16,
                      }}
                    >
                      {mobilidadeExercicios.length === 0 && (
                        <button
                          onClick={carregarRotina5Min}
                          style={{
                            background: "#151a24",
                            border: "1px dashed #6366f1",
                            borderRadius: 10,
                            color: "#818cf8",
                            fontSize: 13,
                            fontWeight: 700,
                            padding: 12,
                            cursor: "pointer",
                          }}
                        >
                          + Carregar &quot;Rotina de 5 minutos&quot;
                        </button>
                      )}
                      {mobilidadeExercicios.map((ex) => (
                        <div
                          key={ex.id}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            background: "#151a24",
                            border: "1px solid #ffffff0d",
                            borderRadius: 10,
                            padding: "10px 12px",
                          }}
                        >
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 13, color: "#f8fafc" }}>
                              {ex.nome}
                            </div>
                            {ex.instrucoes && (
                              <div
                                style={{
                                  fontSize: 11,
                                  color: "#64748b",
                                  marginTop: 3,
                                  lineHeight: 1.4,
                                }}
                              >
                                {ex.instrucoes}
                              </div>
                            )}
                          </div>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <span style={{ fontSize: 12, color: "#64748b" }}>
                              {rotuloMob(ex)}
                            </span>
                            <button
                              onClick={() => removerExercicioMobilidade(ex.id)}
                              style={{
                                background: "none",
                                border: "none",
                                color: "#ef4444",
                                opacity: 0.6,
                                cursor: "pointer",
                                fontSize: 15,
                              }}
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    style={{
                      background: "linear-gradient(155deg, #181d28, #12161e)",
                      border: "1px solid #ffffff10",
                      borderRadius: 16,
                      padding: 16,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 10,
                        color: "#64748b",
                        fontWeight: 800,
                        letterSpacing: "0.08em",
                        marginBottom: 10,
                      }}
                    >
                      ADICIONAR EXERCÍCIO
                    </div>
                    <input
                      placeholder="Nome (ex: Alongamento de panturrilha)"
                      value={novoMobNome}
                      onChange={(e) => setNovoMobNome(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === "Enter" &&
                        document.getElementById("mob-duracao")?.focus()
                      }
                    />
                    <select
                      value={novoMobTipo}
                      onChange={(e) => setNovoMobTipo(e.target.value)}
                      style={{ marginTop: 8 }}
                    >
                      <option value="reps">Repetições</option>
                      <option value="tempo">Tempo (segundos)</option>
                    </select>
                    {novoMobTipo === "reps" ? (
                      <input
                        type="number"
                        placeholder="Repetições"
                        value={novoMobReps}
                        onChange={(e) => setNovoMobReps(e.target.value)}
                        style={{ marginTop: 8 }}
                      />
                    ) : (
                      <input
                        id="mob-duracao"
                        type="number"
                        placeholder="Duração (segundos)"
                        value={novoMobDuracao}
                        onChange={(e) => setNovoMobDuracao(e.target.value)}
                        style={{ marginTop: 8 }}
                      />
                    )}
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        fontSize: 13,
                        color: "#94a3b8",
                        marginTop: 10,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={novoMobLados}
                        onChange={(e) => setNovoMobLados(e.target.checked)}
                        style={{ width: "auto", margin: 0 }}
                      />
                      Cada lado
                    </label>
                    <textarea
                      placeholder="Como fazer (opcional)"
                      value={novoMobInstrucoes}
                      onChange={(e) => setNovoMobInstrucoes(e.target.value)}
                      rows={3}
                      style={{
                        marginTop: 8,
                        width: "100%",
                        resize: "vertical",
                      }}
                    />
                    <button
                      onClick={adicionarExercicioMobilidade}
                      style={{
                        marginTop: 10,
                        width: "100%",
                        background: "#6366f1",
                        border: "none",
                        borderRadius: 10,
                        color: "#fff",
                        fontSize: 13,
                        fontWeight: 700,
                        padding: 10,
                        cursor: "pointer",
                      }}
                    >
                      + Adicionar
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}

      {abaPrincipal === "perfil" && (
        <PerfilTab
          user={user}
          conta={conta}
          setConta={setConta}
          perfil={perfil}
          setPerfil={setPerfil}
          perfilEditado={perfilEditado}
          setPerfilEditado={setPerfilEditado}
          perfilOriginal={perfilOriginal}
          salvandoPerfil={salvandoPerfil}
          perfilMsg={perfilMsg}
          salvarPerfil={salvarPerfil}
          perfilCompleto={perfilCompleto}
          subAbaPerfil={subAbaPerfil}
          setSubAbaPerfil={setSubAbaPerfil}
          notifAtivas={notifAtivas}
          setNotifAtivas={setNotifAtivas}
          notifPermissao={notifPermissao}
          setNotifPermissao={setNotifPermissao}
          ajudaAncora={ajudaAncora}
          setAjudaAncora={setAjudaAncora}
          imc={imc}
          tmb={tmb}
          classificarIMC={classificarIMC}
          logout={logout}
        />
      )}
    </div>
  );
}

export default Treino;
