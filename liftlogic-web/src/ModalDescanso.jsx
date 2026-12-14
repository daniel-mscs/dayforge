import React, { useState } from "react";
import {
  TECNICAS,
  tecnicaDoExercicio,
  observacaoSemTecnica,
} from "./lib/tecnicas";
import MidiaExercicio from "./MidiaExercicio";

// Animação do exercício no treino guiado: ocupa todo o espaço que sobra na
// tela (o treino guiado cabe na tela inteira, sem rolagem). Dá pra ocultar
// (fica salvo no aparelho).
const CHAVE_OCULTAR_ANIM = "df_guiado_ocultar_animacao";
function AnimacaoGuiada({ url, nome }) {
  const [oculta, setOculta] = useState(
    () => localStorage.getItem(CHAVE_OCULTAR_ANIM) === "1",
  );
  if (!url) return null;
  const alternarOculta = () => {
    const nova = !oculta;
    setOculta(nova);
    localStorage.setItem(CHAVE_OCULTAR_ANIM, nova ? "1" : "0");
  };
  const botao = {
    background: "none",
    border: "none",
    color: "#818cf8",
    fontSize: 11,
    fontWeight: 700,
    cursor: "pointer",
    padding: "2px 8px",
  };
  if (oculta) {
    return (
      <button
        type="button"
        onClick={alternarOculta}
        style={{ ...botao, marginBottom: 8, flexShrink: 0 }}
      >
        🎬 Mostrar movimento
      </button>
    );
  }
  return (
    <div
      style={{
        flex: "1 1 0",
        minHeight: 56,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        marginBottom: 8,
      }}
    >
      <div
        style={{
          flex: "1 1 0",
          minHeight: 0,
          width: "100%",
          display: "flex",
          justifyContent: "center",
        }}
      >
        <MidiaExercicio
          url={url}
          alt={nome}
          style={{
            height: "100%",
            width: "auto",
            aspectRatio: "1 / 1",
            maxWidth: "100%",
            maxHeight: 420,
            margin: 0,
            borderRadius: 14,
          }}
        />
      </div>
      <button type="button" onClick={alternarOculta} style={{ ...botao, color: "#64748b" }}>
        Ocultar animação
      </button>
    </div>
  );
}

// Arredonda pra anilha mais próxima (2,5 kg); cargas pequenas, pra 1 kg
const arredondarCarga = (kg) => {
  if (!kg) return 0;
  const passo = kg < 10 ? 1 : 2.5;
  return Math.max(passo, Math.round(kg / passo) * passo);
};
const fmtKg = (kg) =>
  Number(kg || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

// Campo da carga: guarda o texto enquanto digita (ex.: "22," antes do "5")
// e aplica quando o número está completo, ou ao sair do campo.
function CampoCarga({ valor, onAplicar }) {
  const [rascunho, setRascunho] = useState(null);
  const aplicar = (texto) => {
    const n = parseFloat(String(texto).replace(",", "."));
    if (Number.isFinite(n)) onAplicar(n);
  };
  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label="Carga em kg"
      value={rascunho ?? fmtKg(valor)}
      onFocus={(e) => {
        setRascunho(fmtKg(valor));
        e.target.select();
      }}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,]/g, "");
        setRascunho(t);
        if (/^\d+([.,]\d+)?$/.test(t)) aplicar(t);
      }}
      onBlur={() => {
        if (rascunho !== null && rascunho !== "") aplicar(rascunho);
        setRascunho(null);
      }}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      style={{
        width: 64,
        padding: "2px 0",
        textAlign: "right",
        fontSize: 22,
        fontWeight: 800,
        color: "inherit",
        background: "transparent",
        border: "none",
        borderBottom: "1px dashed rgba(165,180,252,0.5)",
        borderRadius: 0,
        boxShadow: "none",
      }}
    />
  );
}

// Carga: atual à esquerda, − / + no meio, como vai ficar à direita e as
// repetições embaixo. A "atual" é a de quando abriu o exercício/série (o
// key do componente muda a cada um). A nova fica salva pros próximos treinos.
function PainelCarga({
  cargaAlvo,
  mudarCarga,
  repAlvo,
  repsPorSerie,
  cargaPorSerie,
}) {
  const [cargaInicial] = useState(cargaAlvo);
  const passo = (sobe) =>
    Number(cargaAlvo) < 10 || (!sobe && Number(cargaAlvo) <= 10) ? 1 : 2.5;
  const tendencia =
    Number(cargaAlvo) > Number(cargaInicial)
      ? "sobe"
      : Number(cargaAlvo) < Number(cargaInicial)
        ? "desce"
        : "";
  return (
    <div className="guiado-carga">
      <div className="guiado-carga-linha">
        <div className="guiado-carga-col">
          <span className="guiado-carga-rot">ATUAL</span>
          <span className="guiado-carga-atual">
            {fmtKg(cargaInicial)} <small>kg</small>
          </span>
        </div>
        <div className="guiado-carga-botoes">
          <button
            type="button"
            onClick={() => mudarCarga(Number(cargaAlvo || 0) - passo(false))}
            aria-label="Diminuir carga"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => mudarCarga(Number(cargaAlvo || 0) + passo(true))}
            aria-label="Aumentar carga"
          >
            +
          </button>
        </div>
        <div className="guiado-carga-col dir">
          <span className="guiado-carga-rot">VAI FICAR</span>
          <span className={`guiado-carga-nova ${tendencia}`}>
            <CampoCarga valor={cargaAlvo} onAplicar={mudarCarga} />
            <small>kg</small>
          </span>
        </div>
      </div>
      <div className="guiado-carga-reps">
        <b>{repAlvo} reps</b>
        {repsPorSerie && repsPorSerie.length > 0 && (
          <span>({repsPorSerie.join("-")})</span>
        )}
        {cargaPorSerie && cargaPorSerie.length > 0 && (
          <span>· cargas {cargaPorSerie.join("-")} kg</span>
        )}
      </div>
    </div>
  );
}

// "Parar aqui": pede confirmação antes, pra não encerrar o exercício
// com um toque sem querer.
function BotaoPararAqui({ feitas, total, onConfirmar }) {
  const [confirmando, setConfirmando] = useState(false);
  if (!confirmando)
    return (
      <button
        type="button"
        className="guiado-parar"
        onClick={() => setConfirmando(true)}
      >
        Parar aqui e marcar como concluído ({feitas}/{total} séries)
      </button>
    );
  return (
    <div className="guiado-parar confirmando" role="alertdialog">
      <span>
        Encerrar com {feitas}/{total} séries?
      </span>
      <button type="button" onClick={() => setConfirmando(false)}>
        Não
      </button>
      <button type="button" className="sim" onClick={onConfirmar}>
        Sim, encerrar
      </button>
    </div>
  );
}

// Lê as técnicas da observação do exercício ("+1 dropset", "até a falha"...)
export default function ModalDescanso({
  modalDescanso,
  descanso,
  descansoPausado,
  pausarDescanso,
  retomarDescanso,
  seriesFeitas,
  concluidos = {},
  pulados = {},
  exerciciosFiltrados,
  formatarTempo,
  adicionarDescanso,
  cancelarDescanso,
  iniciarTimerDescanso,
  iniciarDescansoManual,
  inputDescanso,
  setInputDescanso,
  setModalDescanso,
  setSeriesFeitas,
  setConcluidos,
  onFechar,
  onAlterarCarga,
  gifDoExercicio,
}) {
  if (!modalDescanso) return null;

  const supersetExs = modalDescanso.supersetExs || null;
  const supersetIdx = modalDescanso.supersetIdx ?? 0;
  const emSuperset = supersetExs && supersetExs.length > 1;
  const ultimoDoSuperset = emSuperset && supersetIdx === supersetExs.length - 1;

  const repsPorSerie = modalDescanso.repsPorSerie;
  const repAlvo =
    repsPorSerie && repsPorSerie.length > modalDescanso.serieAtual
      ? repsPorSerie[modalDescanso.serieAtual]
      : modalDescanso.repeticoes;

  // Dados atuais do exercício (a carga pode ter sido editada aqui mesmo)
  const exAtual =
    exerciciosFiltrados.find((e) => e.id === modalDescanso.exId) || {};
  const cargaPorSerie =
    exAtual.carga_por_serie && exAtual.carga_por_serie.length > 0
      ? exAtual.carga_por_serie
      : modalDescanso.cargaPorSerie;
  const serieIdxCarga = Math.min(
    modalDescanso.serieAtual,
    Math.max(0, modalDescanso.totalSeries - 1),
  );
  const cargaAlvo =
    cargaPorSerie && cargaPorSerie.length > serieIdxCarga
      ? cargaPorSerie[serieIdxCarga]
      : (exAtual.carga ?? modalDescanso.carga);
  const obsAtual = String(exAtual.observacao || "");
  const tecId = tecnicaDoExercicio(exAtual);
  const tec = TECNICAS[tecId] || null;
  const ateFalha = /at[ée] a falha/i.test(obsAtual);
  const outrasObs = observacaoSemTecnica(obsAtual)
    .split("·")
    .map((t) => t.trim())
    .filter((t) => t && !/at[ée] a falha/i.test(t));
  const ultimaSerie =
    modalDescanso.serieAtual === modalDescanso.totalSeries - 1;
  const destaque = !!tec && (tec.quando === "todas" || ultimaSerie);
  const nDrops =
    tecId === "drop"
      ? Number((obsAtual.match(/(\d+)\s*drop/i) || [])[1] || 1)
      : 0;
  // Cargas que aparecem no cartão: drops (~25% a menos cada) ou pirâmide
  const base = Number(cargaAlvo || 0);
  let chipsCarga = [];
  if (tecId === "drop") {
    chipsCarga = [
      { texto: `${fmtKg(base)} kg` },
      ...Array.from({ length: nDrops }, (_, k) => ({
        texto:
          base > 0
            ? `${fmtKg(arredondarCarga(base * Math.pow(0.75, k + 1)))} kg`
            : `−${25 * (k + 1)}%`,
      })),
    ];
  } else if (tecId === "piramideC" || tecId === "piramideD") {
    const total = modalDescanso.totalSeries || 1;
    const primeira =
      cargaPorSerie && cargaPorSerie.length > 0
        ? null
        : Number(exAtual.carga || 0);
    chipsCarga = Array.from({ length: total }, (_, k) => {
      const kg =
        primeira === null
          ? Number(cargaPorSerie[k] ?? cargaPorSerie[cargaPorSerie.length - 1])
          : arredondarCarga(
              primeira * (tecId === "piramideC" ? 1 + 0.1 * k : 1 - 0.1 * k),
            );
      return {
        texto: kg > 0 ? `${fmtKg(kg)} kg` : `S${k + 1}`,
        ativo: k === modalDescanso.serieAtual,
      };
    });
  }
  const mudarCarga = (nova) =>
    onAlterarCarga?.(
      modalDescanso.exId,
      Math.max(0, Number(nova) || 0),
      cargaPorSerie && cargaPorSerie.length > 0 ? serieIdxCarga : null,
    );

  const posicaoAtual = exerciciosFiltrados.findIndex(
    (e) => e.id === modalDescanso.exId,
  );
  const temAnterior = posicaoAtual > 0;
  const temProximo =
    posicaoAtual >= 0 && posicaoAtual < exerciciosFiltrados.length - 1;

  // Exercício ainda pendente = não concluído, não pulado e com séries faltando.
  const estaPendente = (e) =>
    !concluidos[e.id] &&
    !pulados[e.id] &&
    (seriesFeitas[e.id] || 0) < Number(e.series);
  const pendentes = exerciciosFiltrados.filter(
    (e) => estaPendente(e) && e.id !== modalDescanso.exId,
  );
  // Próximo pendente depois do atual (dá a volta na lista); ignora os ids em `ignorar`.
  const proximoPendente = (ignorar = [modalDescanso.exId]) => {
    const n = exerciciosFiltrados.length;
    for (let i = 1; i <= n; i++) {
      const e = exerciciosFiltrados[(Math.max(posicaoAtual, 0) + i) % n];
      if (!ignorar.includes(e.id) && estaPendente(e)) return e;
    }
    return null;
  };
  const faltam = exerciciosFiltrados.filter(estaPendente).length;
  const temProximoPendente = !!proximoPendente();

  const irParaExercicio = (proximo, manterDescanso = false) => {
    if (!manterDescanso) cancelarDescanso();
    if (!proximo) {
      setModalDescanso(null);
      return;
    }
    const supersetGrupo = proximo.superset_id
      ? exerciciosFiltrados.filter((e) => e.superset_id === proximo.superset_id)
      : null;
    setModalDescanso({
      exId: proximo.id,
      nomeEx: proximo.nome,
      serieAtual: seriesFeitas[proximo.id] || 0,
      totalSeries: Number(proximo.series),
      descansoSeg: Number(proximo.descanso_segundos) || 90,
      carga: proximo.carga,
      repeticoes: proximo.repeticoes,
      repsPorSerie: proximo.reps_por_serie || null,
      cargaPorSerie: proximo.carga_por_serie || null,
      supersetExs: supersetGrupo,
      supersetIdx: supersetGrupo
        ? supersetGrupo.findIndex((e) => e.id === proximo.id)
        : 0,
    });
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9990,
        background: "rgba(0,0,0,0.88)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        touchAction: "none",
      }}
      onTouchMove={(e) => e.preventDefault()}
    >
      <style>{`
        @keyframes modalSlideUp { from{transform:translateY(30px);opacity:0} to{transform:translateY(0);opacity:1} }
        .guiado-tela::-webkit-scrollbar { display: none; }
        .guiado-tela > * { flex-shrink: 0; }
        @media (max-height: 700px) { .guiado-secundario { display: none !important; } }
        @keyframes timerPulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.04)} }
      `}</style>
      <div
        style={{
          background: "linear-gradient(180deg,#1c1f24,#161819)",
          // Tela cheia, sem rolagem: a animação encolhe pra caber o resto
          borderRadius: 0,
          padding:
            "max(14px, env(safe-area-inset-top)) 18px max(12px, env(safe-area-inset-bottom))",
          width: "100%",
          maxWidth: 520,
          height: "100vh",
          maxHeight: "100dvh",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          overflowY: "auto",
          scrollbarWidth: "none",
          textAlign: "center",
          border: "1px solid #ffffff12",
          boxShadow: "0 24px 60px rgba(0,0,0,0.8)",
          animation: "modalSlideUp 0.3s cubic-bezier(0.16,1,0.3,1)",
          touchAction: "pan-y",
        }}
        className="guiado-tela"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            marginBottom: 8,
          }}
        >
          {posicaoAtual >= 0 && (
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: "#475569",
                letterSpacing: "0.08em",
              }}
            >
              EXERCÍCIO {posicaoAtual + 1}/{exerciciosFiltrados.length}
              {faltam > 0 ? ` · FALTAM ${faltam}` : " · TUDO FEITO ✅"}
            </span>
          )}
        </div>

        <div
          style={{
            display: "inline-block",
            alignSelf: "center",
            background: emSuperset
              ? "rgba(249,115,22,0.12)"
              : "rgba(99,102,241,0.12)",
            border: `1px solid ${emSuperset ? "rgba(249,115,22,0.25)" : "rgba(99,102,241,0.25)"}`,
            borderRadius: 99,
            padding: "4px 14px",
            fontSize: 10,
            fontWeight: 800,
            letterSpacing: "0.12em",
            color: emSuperset ? "#f97316" : "#818cf8",
            marginBottom: 10,
            textTransform: "uppercase",
          }}
        >
          {emSuperset
            ? `🔗 Superset ${supersetIdx + 1}/${supersetExs.length}`
            : "Exercício em andamento"}
        </div>

        {emSuperset && (
          <div
            style={{
              display: "flex",
              gap: 6,
              justifyContent: "center",
              marginBottom: 12,
              flexWrap: "wrap",
            }}
          >
            {supersetExs.map((e, i) => (
              <div
                key={e.id}
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "4px 10px",
                  borderRadius: 8,
                  background:
                    i === supersetIdx
                      ? "#f97316"
                      : i < supersetIdx
                        ? "#f9731633"
                        : "#1e293b",
                  color:
                    i === supersetIdx
                      ? "#fff"
                      : i < supersetIdx
                        ? "#f97316"
                        : "#475569",
                  border: `1px solid ${i === supersetIdx ? "#f97316" : "#ffffff0d"}`,
                }}
              >
                {e.nome}
              </div>
            ))}
          </div>
        )}
        <div
          style={{
            fontSize: 21,
            fontWeight: 900,
            color: "#f1f5f9",
            marginBottom: 6,
            lineHeight: 1.2,
          }}
        >
          {modalDescanso.nomeEx}
        </div>
        <AnimacaoGuiada
          key={modalDescanso.exId}
          url={gifDoExercicio?.(exAtual.id ? exAtual : { nome: modalDescanso.nomeEx })?.url}
          nome={modalDescanso.nomeEx}
        />
        <PainelCarga
          key={`${modalDescanso.exId}-${serieIdxCarga}`}
          cargaAlvo={cargaAlvo}
          mudarCarga={mudarCarga}
          repAlvo={repAlvo}
          repsPorSerie={repsPorSerie}
          cargaPorSerie={cargaPorSerie}
        />

        <div
          className="guiado-secundario"
          style={{
            fontSize: 10,
            color: "#475569",
            marginTop: -6,
            marginBottom: 10,
          }}
        >
          a carga editada fica salva pros próximos treinos
        </div>

        {(tec || ateFalha || outrasObs.length > 0) && (
          <div
            style={{
              textAlign: "left",
              background: destaque
                ? `linear-gradient(135deg, ${tec.cor}2e, ${tec.cor}12)`
                : "rgba(255,255,255,0.03)",
              border: `1px solid ${destaque ? `${tec.cor}73` : "rgba(255,255,255,0.08)"}`,
              borderRadius: 14,
              padding: "12px 14px",
              marginBottom: 12,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            {tec && (
              <div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    color: tec.cor,
                    letterSpacing: "0.04em",
                  }}
                >
                  {tec.emoji} {tec.nome.toUpperCase()}
                  {tecId === "drop" && nDrops > 1
                    ? ` (${nDrops} drops)`
                    : ""} ·{" "}
                  {tec.quando === "ultima"
                    ? "NA ÚLTIMA SÉRIE"
                    : "EM TODAS AS SÉRIES"}
                </div>
                <div style={{ fontSize: 12, color: "#cbd5e1", marginTop: 4 }}>
                  {tec.quando === "ultima" &&
                    (ultimaSerie ? (
                      <strong style={{ color: "#fff" }}>Agora: </strong>
                    ) : (
                      "Na última série: "
                    ))}
                  {tec.dica}
                </div>
                {chipsCarga.length > 0 && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      marginTop: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    {chipsCarga.map((c, k) => (
                      <React.Fragment key={k}>
                        {k > 0 && (
                          <span style={{ color: tec.cor, fontWeight: 800 }}>
                            →
                          </span>
                        )}
                        <span
                          style={{
                            fontSize: 13,
                            fontWeight: 800,
                            color: c.ativo ? "#fff" : "#e2e8f0",
                            background: c.ativo
                              ? tec.cor
                              : k === 0
                                ? "rgba(255,255,255,0.08)"
                                : `${tec.cor}2e`,
                            borderRadius: 8,
                            padding: "4px 9px",
                          }}
                        >
                          {c.texto}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                )}
                {tec.pausa && (tec.quando === "todas" || ultimaSerie) && (
                  <button
                    type="button"
                    onClick={() => iniciarTimerDescanso(tec.pausa)}
                    style={{
                      marginTop: 10,
                      background: `${tec.cor}26`,
                      border: `1px solid ${tec.cor}66`,
                      color: "#fff",
                      borderRadius: 10,
                      padding: "8px 12px",
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    ⏱ Pausa de {tec.pausa} s
                  </button>
                )}
              </div>
            )}
            {ateFalha && (
              <div style={{ fontSize: 12, fontWeight: 700, color: "#fbbf24" }}>
                🔥 Até a falha: faça repetições até não conseguir mais com boa
                execução
              </div>
            )}
            {outrasObs.map((t, k) => (
              <div key={k} style={{ fontSize: 12, color: "#94a3b8" }}>
                📝 {t}
              </div>
            ))}
          </div>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 10,
            marginBottom: 14,
            flexWrap: "wrap",
          }}
        >
          {Array.from({ length: modalDescanso.totalSeries }).map((_, i) => {
            const feita = i < modalDescanso.serieAtual;
            const atual = i === modalDescanso.serieAtual;
            const repDaSerie =
              repsPorSerie && repsPorSerie.length > i
                ? repsPorSerie[i]
                : modalDescanso.repeticoes;
            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 3,
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: "50%",
                    background: feita
                      ? "linear-gradient(135deg,#6366f1,#4f46e5)"
                      : atual
                        ? "rgba(99,102,241,0.15)"
                        : "rgba(255,255,255,0.04)",
                    border: `2px solid ${feita ? "#6366f1" : atual ? "#6366f1" : "rgba(255,255,255,0.12)"}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 13,
                    fontWeight: 800,
                    color: feita ? "#fff" : atual ? "#a5b4fc" : "#64748b",
                    boxShadow: feita
                      ? "0 4px 14px rgba(99,102,241,0.45)"
                      : "none",
                    transition: "all 0.3s",
                  }}
                >
                  {feita ? "✓" : i + 1}
                </div>
                {repsPorSerie && repsPorSerie.length > 0 && (
                  <span
                    style={{
                      fontSize: 9,
                      fontWeight: 700,
                      color: atual ? "#a5b4fc" : "#475569",
                    }}
                  >
                    {repDaSerie}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {descanso > 0 ? (
          <>
            <div
              style={{
                fontSize: 10,
                fontWeight: 800,
                letterSpacing: "0.14em",
                color: "#334155",
                textTransform: "uppercase",
                marginBottom: 6,
              }}
            >
              Descanso
            </div>
            <div
              style={{
                fontSize: 60,
                fontWeight: 900,
                lineHeight: 1,
                marginBottom: 4,
                color: descanso <= 10 ? "#ef4444" : "#6366f1",
                fontVariantNumeric: "tabular-nums",
                animation:
                  descanso <= 10 ? "timerPulse 0.8s ease infinite" : "none",
                transition: "color 0.3s",
              }}
            >
              {formatarTempo(descanso)}
            </div>
            {descanso <= 10 && (
              <div
                style={{
                  fontSize: 12,
                  color: "#ef444488",
                  marginBottom: 10,
                  fontWeight: 600,
                }}
              >
                Prepare-se! ⚡
              </div>
            )}
            {descansoPausado && (
              <div
                style={{
                  fontSize: 12,
                  color: "#f59e0b",
                  marginBottom: 10,
                  fontWeight: 700,
                }}
              >
                ⏸ Pausado
              </div>
            )}
            <div
              style={{
                display: "flex",
                gap: 6,
                justifyContent: "center",
                marginBottom: 10,
              }}
            >
              {[30, 60, 90].map((s) => (
                <button
                  key={s}
                  onClick={() => adicionarDescanso(s)}
                  disabled={descansoPausado}
                  style={{
                    background: "#1e293b",
                    border: "1px solid #334155",
                    borderRadius: 10,
                    color: descansoPausado ? "#334155" : "#94a3b8",
                    fontSize: 12,
                    fontWeight: 600,
                    padding: "7px 14px",
                    cursor: descansoPausado ? "default" : "pointer",
                  }}
                >
                  +{s}s
                </button>
              ))}
              <button
                onClick={cancelarDescanso}
                style={{
                  background: "#1e293b",
                  border: "1px solid #334155",
                  borderRadius: 10,
                  color: "#ef4444",
                  fontSize: 12,
                  padding: "7px 12px",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>
            <button
              onClick={descansoPausado ? retomarDescanso : pausarDescanso}
              style={{
                width: "100%",
                background: descansoPausado
                  ? "rgba(16,185,129,0.12)"
                  : "rgba(245,158,11,0.12)",
                border: `1px solid ${descansoPausado ? "rgba(16,185,129,0.35)" : "rgba(245,158,11,0.35)"}`,
                borderRadius: 12,
                color: descansoPausado ? "#10b981" : "#f59e0b",
                fontSize: 13,
                fontWeight: 700,
                padding: "12px 0",
                cursor: "pointer",
                marginBottom: 14,
              }}
            >
              {descansoPausado ? "▶ Retomar descanso" : "⏸ Pausar descanso"}
            </button>
          </>
        ) : (
          <div style={{ marginBottom: 10 }}>
            <div
              style={{
                fontSize: 10,
                fontWeight: 800,
                letterSpacing: "0.14em",
                color: "#334155",
                textTransform: "uppercase",
                marginBottom: 10,
              }}
            >
              Iniciar descanso
            </div>
            <div
              style={{
                display: "flex",
                gap: 8,
                justifyContent: "center",
                marginBottom: 10,
              }}
            >
              {[30, 60, 90].map((s) => (
                <button
                  key={s}
                  onClick={() => iniciarTimerDescanso(s)}
                  style={{
                    background: "rgba(99,102,241,0.12)",
                    border: "1px solid rgba(99,102,241,0.35)",
                    borderRadius: 12,
                    color: "#a5b4fc",
                    fontSize: 15,
                    fontWeight: 800,
                    padding: "12px 20px",
                    cursor: "pointer",
                  }}
                >
                  {s}s
                </button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                type="number"
                inputMode="numeric"
                placeholder="Outro (seg)"
                value={inputDescanso}
                onChange={(e) => setInputDescanso(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") iniciarDescansoManual();
                }}
                style={{
                  flex: 1,
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 10,
                  color: "#f1f5f9",
                  padding: "11px 14px",
                  fontSize: 14,
                  outline: "none",
                }}
              />
              <button
                onClick={iniciarDescansoManual}
                style={{
                  background: "linear-gradient(135deg,#6366f1,#4f46e5)",
                  border: "none",
                  borderRadius: 10,
                  color: "#fff",
                  fontSize: 16,
                  fontWeight: 800,
                  padding: "11px 20px",
                  cursor: "pointer",
                  boxShadow: "0 4px 14px rgba(99,102,241,0.4)",
                }}
              >
                ▶
              </button>
            </div>
          </div>
        )}

        {modalDescanso.serieAtual < modalDescanso.totalSeries && (
          <button
            onClick={() => {
              const novasSeries = modalDescanso.serieAtual + 1;
              setSeriesFeitas((prev) => ({
                ...prev,
                [modalDescanso.exId]: novasSeries,
              }));
              if (novasSeries >= modalDescanso.totalSeries)
                setConcluidos((prev) => ({
                  ...prev,
                  [modalDescanso.exId]: true,
                }));

              // Descobre dinamicamente se essa foi a última pessoa do
              // superset a fazer a série dessa rodada — não depende de
              // qual exercício foi aberto primeiro. A rodada só termina
              // quando TODOS os exercícios do superset ficam com a
              // mesma contagem de séries.
              const contagemDe = (exId) =>
                exId === modalDescanso.exId
                  ? novasSeries
                  : seriesFeitas[exId] || 0;
              const rodadaCompleta =
                !emSuperset ||
                supersetExs.every(
                  (e) => contagemDe(e.id) === contagemDe(modalDescanso.exId),
                );

              if (emSuperset && !rodadaCompleta) {
                // Ainda falta o(s) outro(s) do superset fazerem essa
                // rodada — vai direto pro próximo, sem descanso.
                const proximo = supersetExs.find(
                  (e) => contagemDe(e.id) < novasSeries,
                );
                setModalDescanso((prev) => ({
                  ...prev,
                  exId: proximo.id,
                  nomeEx: proximo.nome,
                  carga: proximo.carga,
                  repeticoes: proximo.repeticoes,
                  repsPorSerie: proximo.reps_por_serie || null,
                  cargaPorSerie: proximo.carga_por_serie || null,
                  totalSeries: Number(proximo.series),
                  serieAtual: seriesFeitas[proximo.id] || 0,
                  supersetIdx: supersetExs.findIndex(
                    (e) => e.id === proximo.id,
                  ),
                }));
                return;
              }

              // Rodada completa (ou não é superset) — começa o descanso.
              iniciarTimerDescanso(modalDescanso.descansoSeg || 90);

              const todosTerminaram = emSuperset
                ? supersetExs.every((e) => contagemDe(e.id) >= Number(e.series))
                : novasSeries >= modalDescanso.totalSeries;

              if (todosTerminaram) {
                const idsAtuais = emSuperset
                  ? supersetExs.map((e) => e.id)
                  : [modalDescanso.exId];
                const proximo = proximoPendente(idsAtuais);
                if (proximo) {
                  irParaExercicio(proximo, true);
                  return;
                }
              }

              if (emSuperset) {
                // Volta pro início do superset pra próxima rodada.
                const proximoAlvo = supersetExs.reduce((menor, e) =>
                  contagemDe(e.id) < contagemDe(menor.id) ? e : menor,
                );
                setModalDescanso((prev) => ({
                  ...prev,
                  exId: proximoAlvo.id,
                  nomeEx: proximoAlvo.nome,
                  carga: proximoAlvo.carga,
                  repeticoes: proximoAlvo.repeticoes,
                  repsPorSerie: proximoAlvo.reps_por_serie || null,
                  cargaPorSerie: proximoAlvo.carga_por_serie || null,
                  totalSeries: Number(proximoAlvo.series),
                  serieAtual: contagemDe(proximoAlvo.id),
                  supersetIdx: supersetExs.findIndex(
                    (e) => e.id === proximoAlvo.id,
                  ),
                }));
              } else {
                setModalDescanso((prev) => ({
                  ...prev,
                  serieAtual: novasSeries,
                }));
              }
            }}
            style={{
              width: "100%",
              background: "linear-gradient(135deg,#10b981,#059669)",
              border: "none",
              borderRadius: 14,
              color: "#fff",
              fontSize: 15,
              fontWeight: 800,
              padding: "15px 0",
              cursor: "pointer",
              marginBottom: 10,
              boxShadow: "0 4px 20px rgba(16,185,129,0.35)",
            }}
          >
            ✅ Série feita
          </button>
        )}

        {modalDescanso.serieAtual > 0 &&
          modalDescanso.serieAtual < modalDescanso.totalSeries && (
            <BotaoPararAqui
              key={`parar-${modalDescanso.exId}`}
              feitas={modalDescanso.serieAtual}
              total={modalDescanso.totalSeries}
              onConfirmar={() => {
                setConcluidos((prev) => ({
                  ...prev,
                  [modalDescanso.exId]: true,
                }));
                cancelarDescanso();
                const proximo = proximoPendente();
                if (proximo) {
                  irParaExercicio(proximo);
                } else {
                  setModalDescanso(null);
                }
              }}
            />
          )}

        {pendentes.length > 0 && (
          <div className="guiado-secundario" style={{ marginBottom: 12 }}>
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: "#475569",
                letterSpacing: "0.08em",
                marginBottom: 6,
              }}
            >
              AINDA FALTAM
            </div>
            <div
              style={{
                display: "flex",
                gap: 6,
                overflowX: "auto",
                paddingBottom: 4,
                touchAction: "pan-x",
              }}
            >
              {pendentes.map((e) => (
                <button
                  key={e.id}
                  onClick={() => irParaExercicio(e)}
                  style={{
                    flexShrink: 0,
                    background: "rgba(99,102,241,0.1)",
                    border: "1px solid rgba(99,102,241,0.25)",
                    borderRadius: 999,
                    color: "#a5b4fc",
                    fontSize: 11,
                    fontWeight: 600,
                    padding: "6px 12px",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  {e.nome}
                </button>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={() => {
              const anterior = exerciciosFiltrados[posicaoAtual - 1];
              irParaExercicio(anterior);
            }}
            disabled={!temAnterior}
            style={{
              flex: 1,
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: 12,
              color: temAnterior ? "#94a3b8" : "#334155",
              fontSize: 13,
              fontWeight: 700,
              padding: "13px 0",
              cursor: temAnterior ? "pointer" : "default",
            }}
          >
            ← Anterior
          </button>
          <button
            onClick={onFechar}
            style={{
              flex: 1,
              background: "transparent",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: 12,
              color: "#475569",
              fontSize: 13,
              fontWeight: 600,
              padding: "13px 0",
              cursor: "pointer",
            }}
          >
            ⤵ Minimizar
          </button>
          <button
            onClick={() => {
              // Prioriza o que ainda falta; se não sobrar nada, segue a ordem normal.
              const proximo =
                proximoPendente() || exerciciosFiltrados[posicaoAtual + 1];
              irParaExercicio(proximo);
            }}
            disabled={!temProximoPendente && !temProximo}
            style={{
              flex: 1,
              background:
                temProximoPendente || temProximo
                  ? "rgba(99,102,241,0.1)"
                  : "rgba(255,255,255,0.02)",
              border: `1px solid ${temProximoPendente || temProximo ? "rgba(99,102,241,0.25)" : "rgba(255,255,255,0.06)"}`,
              borderRadius: 12,
              color: temProximoPendente || temProximo ? "#818cf8" : "#334155",
              fontSize: 13,
              fontWeight: 700,
              padding: "13px 0",
              cursor: temProximoPendente || temProximo ? "pointer" : "default",
            }}
          >
            {temProximoPendente ? "Próx. pendente →" : "Próximo →"}
          </button>
        </div>
      </div>
    </div>
  );
}
