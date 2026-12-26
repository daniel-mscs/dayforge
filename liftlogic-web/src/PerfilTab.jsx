import { SITE_URL } from "./lib/site";
import React from "react";
import { toast } from "./lib/toast";
import NotificacoesTab from "./NotificacoesTab";
import ConexaoProfissional from "./ConexaoProfissional";
import ExcluirConta from "./ExcluirConta";
import {
  User,
  CircleHelp,
  Bell,
  Hand,
  Mars,
  Venus,
  Flame,
  Scale,
  TrendingUp,
  LogOut,
  Lightbulb,
} from "lucide-react";

export default function PerfilTab({
  user,
  conta,
  setConta,
  perfil,
  setPerfil,
  perfilEditado,
  setPerfilEditado,
  perfilOriginal,
  salvandoPerfil,
  perfilMsg,
  salvarPerfil,
  perfilCompleto,
  subAbaPerfil,
  setSubAbaPerfil,
  notifAtivas,
  setNotifAtivas,
  notifPermissao,
  setNotifPermissao,
  ajudaAncora,
  setAjudaAncora,
  imc,
  tmb,
  classificarIMC,
  logout,
}) {
  return (
    <div className="perfil-section">
      {/* Sub-nav perfil */}
      <div className="treino-subnav" style={{ marginBottom: 20 }}>
        <button
          className={
            subAbaPerfil === "perfil"
              ? "treino-subnav-btn active"
              : "treino-subnav-btn"
          }
          onClick={() => setSubAbaPerfil("perfil")}
        >
          <User size={14} style={{ verticalAlign: -2, marginRight: 5 }} />
          Perfil
        </button>
        <button
          className={
            subAbaPerfil === "ajuda"
              ? "treino-subnav-btn active"
              : "treino-subnav-btn"
          }
          onClick={() => setSubAbaPerfil("ajuda")}
        >
          <CircleHelp size={14} style={{ verticalAlign: -2, marginRight: 5 }} />
          Ajuda
        </button>
        <button
          className={
            subAbaPerfil === "notificacoes"
              ? "treino-subnav-btn active"
              : "treino-subnav-btn"
          }
          onClick={() => setSubAbaPerfil("notificacoes")}
        >
          <Bell size={14} style={{ verticalAlign: -2, marginRight: 5 }} />
          Alertas
        </button>
      </div>

      {/* ── PERFIL ── */}
      {subAbaPerfil === "perfil" && (
        <>
          {!perfilCompleto && (
            <div
              style={{
                background: "#6366f115",
                border: "1px solid #6366f144",
                borderRadius: 10,
                padding: "10px 14px",
                marginBottom: 14,
                fontSize: 13,
                color: "#818cf8",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Hand size={14} />
              Bem-vindo ao DayForge! Complete seu perfil para começar.
            </div>
          )}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 16,
            }}
          >
            <h1
              className="title-divisao"
              style={{
                margin: 0,
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <User size={18} />
              Meu Perfil
            </h1>
            {!perfilEditado && perfilOriginal && (
              <button
                className="peso-btn-alterar"
                onClick={() => setPerfilEditado(true)}
              >
                Alterar
              </button>
            )}
          </div>

          <form className="form-cadastro" onSubmit={salvarPerfil}>
            <input
              type="text"
              placeholder="Seu nome"
              value={perfil.nome}
              onChange={(e) => {
                setPerfil({ ...perfil, nome: e.target.value });
                setPerfilEditado(true);
              }}
              disabled={!perfilEditado}
              style={{ opacity: perfilEditado ? 1 : 0.6 }}
            />
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 8,
              }}
            >
              <input
                type="number"
                placeholder="Peso (kg)"
                value={perfil.peso}
                onChange={(e) => {
                  setPerfil({ ...perfil, peso: e.target.value });
                  setPerfilEditado(true);
                }}
                disabled={!perfilEditado}
                style={{
                  opacity: perfilEditado ? 1 : 0.6,
                  textAlign: "center",
                }}
              />
              <input
                type="number"
                placeholder="Altura (cm)"
                value={perfil.altura}
                onChange={(e) => {
                  setPerfil({ ...perfil, altura: e.target.value });
                  setPerfilEditado(true);
                }}
                disabled={!perfilEditado}
                style={{
                  opacity: perfilEditado ? 1 : 0.6,
                  textAlign: "center",
                }}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <label
                style={{
                  fontSize: 10,
                  color: "#64748b",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                }}
              >
                DATA DE NASCIMENTO
              </label>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 2fr 1fr",
                  gap: 8,
                  opacity: perfilEditado ? 1 : 0.6,
                }}
              >
                <select
                  disabled={!perfilEditado}
                  value={
                    perfil.data_nascimento
                      ? perfil.data_nascimento.split("-")[2]
                      : ""
                  }
                  onChange={(e) => {
                    const parts = (perfil.data_nascimento || "--").split("-");
                    const ano = parts[0] || new Date().getFullYear();
                    const mes = parts[1] || "01";
                    setPerfil({
                      ...perfil,
                      data_nascimento: e.target.value
                        ? `${ano}-${mes}-${e.target.value.padStart(2, "0")}`
                        : "",
                    });
                    setPerfilEditado(true);
                  }}
                  style={{ textAlign: "center", colorScheme: "dark" }}
                >
                  <option value="">Dia</option>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={String(d).padStart(2, "0")}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  disabled={!perfilEditado}
                  value={
                    perfil.data_nascimento
                      ? perfil.data_nascimento.split("-")[1]
                      : ""
                  }
                  onChange={(e) => {
                    const parts = (perfil.data_nascimento || "--").split("-");
                    const ano = parts[0] || new Date().getFullYear();
                    const dia = parts[2] || "01";
                    setPerfil({
                      ...perfil,
                      data_nascimento: e.target.value
                        ? `${ano}-${e.target.value}-${dia}`
                        : "",
                    });
                    setPerfilEditado(true);
                  }}
                  style={{ colorScheme: "dark" }}
                >
                  <option value="">Mês</option>
                  {[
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
                  ].map((m, i) => (
                    <option key={i} value={String(i + 1).padStart(2, "0")}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  disabled={!perfilEditado}
                  value={
                    perfil.data_nascimento
                      ? perfil.data_nascimento.split("-")[0]
                      : ""
                  }
                  onChange={(e) => {
                    const parts = (perfil.data_nascimento || "--").split("-");
                    const mes = parts[1] || "01";
                    const dia = parts[2] || "01";
                    setPerfil({
                      ...perfil,
                      data_nascimento: e.target.value
                        ? `${e.target.value}-${mes}-${dia}`
                        : "",
                    });
                    setPerfilEditado(true);
                  }}
                  style={{ textAlign: "center", colorScheme: "dark" }}
                >
                  <option value="">Ano</option>
                  {Array.from(
                    { length: 100 },
                    (_, i) => new Date().getFullYear() - i,
                  ).map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {perfilEditado ? (
              <>
                <div className="sexo-selector">
                  <button
                    type="button"
                    className={
                      perfil.sexo === "M" ? "sexo-btn active" : "sexo-btn"
                    }
                    onClick={() => setPerfil({ ...perfil, sexo: "M" })}
                  >
                    <Mars
                      size={13}
                      style={{ verticalAlign: -2, marginRight: 4 }}
                    />
                    Masculino
                  </button>
                  <button
                    type="button"
                    className={
                      perfil.sexo === "F" ? "sexo-btn active" : "sexo-btn"
                    }
                    onClick={() => setPerfil({ ...perfil, sexo: "F" })}
                  >
                    <Venus
                      size={13}
                      style={{ verticalAlign: -2, marginRight: 4 }}
                    />
                    Feminino
                  </button>
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: "#64748b",
                    marginBottom: 4,
                    marginTop: 8,
                  }}
                >
                  OBJETIVO
                </div>
                <div className="sexo-selector">
                  <button
                    type="button"
                    className={
                      perfil.objetivo === "emagrecer"
                        ? "sexo-btn active"
                        : "sexo-btn"
                    }
                    onClick={() =>
                      setPerfil({ ...perfil, objetivo: "emagrecer" })
                    }
                  >
                    <Flame
                      size={13}
                      style={{ verticalAlign: -2, marginRight: 4 }}
                    />
                    Emagrecer
                  </button>
                  <button
                    type="button"
                    className={
                      perfil.objetivo === "manter"
                        ? "sexo-btn active"
                        : "sexo-btn"
                    }
                    onClick={() => setPerfil({ ...perfil, objetivo: "manter" })}
                  >
                    <Scale
                      size={13}
                      style={{ verticalAlign: -2, marginRight: 4 }}
                    />
                    Manter
                  </button>
                  <button
                    type="button"
                    className={
                      perfil.objetivo === "ganhar"
                        ? "sexo-btn active"
                        : "sexo-btn"
                    }
                    onClick={() => setPerfil({ ...perfil, objetivo: "ganhar" })}
                  >
                    <TrendingUp
                      size={13}
                      style={{ verticalAlign: -2, marginRight: 4 }}
                    />
                    Ganhar
                  </button>
                </div>
              </>
            ) : (
              <div
                style={{
                  fontSize: 13,
                  color: "#64748b",
                  padding: "4px 0",
                  display: "flex",
                  gap: 12,
                }}
              >
                <span>{perfil.sexo === "M" ? "Masculino" : "Feminino"}</span>
                <span>
                  {perfil.objetivo === "emagrecer"
                    ? "Emagrecer"
                    : perfil.objetivo === "ganhar"
                      ? "Ganhar massa"
                      : "Manter"}
                </span>
              </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <label
                style={{
                  fontSize: 10,
                  color: "#64748b",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                }}
              >
                SOBRE MIM{" "}
                <span style={{ color: "#334155", fontWeight: 400 }}>
                  (contexto para o Coach)
                </span>
              </label>
              <textarea
                placeholder="Ex: Trabalho à noite, tenho 2 filhos, treino 3x por semana, objetivo é hipertrofia..."
                value={perfil.sobre_mim || ""}
                onChange={(e) => {
                  setPerfil({ ...perfil, sobre_mim: e.target.value });
                  setPerfilEditado(true);
                }}
                disabled={!perfilEditado}
                rows={4}
                style={{
                  width: "100%",
                  background: "#0f172a",
                  border: "1px solid #ffffff0d",
                  borderRadius: 10,
                  color: "#f8fafc",
                  fontSize: 13,
                  padding: "10px 12px",
                  resize: "none",
                  opacity: perfilEditado ? 1 : 0.6,
                  fontFamily: "inherit",
                  boxSizing: "border-box",
                }}
              />
            </div>

            {perfilEditado && (
              <button type="submit" disabled={salvandoPerfil}>
                {salvandoPerfil ? "Salvando..." : "Salvar Perfil"}
              </button>
            )}
            {perfilMsg && (
              <p
                className={
                  perfilMsg.includes("Erro") ? "auth-erro" : "auth-sucesso"
                }
              >
                {perfilMsg}
              </p>
            )}
          </form>

          {(imc || tmb) && (
            <div className="stats-grid">
              {imc && (
                <div className="stat-card">
                  <span>IMC</span>
                  <strong style={{ color: classificarIMC(imc).color }}>
                    {imc}
                  </strong>
                  <small>{classificarIMC(imc).label}</small>
                </div>
              )}
              {tmb && (
                <div className="stat-card">
                  <span>TMB</span>
                  <strong>{tmb}</strong>
                  <small>kcal/dia em repouso</small>
                </div>
              )}
              {perfil.peso && perfil.altura && (
                <div className="stat-card">
                  <span>PESO</span>
                  <strong>{perfil.peso} kg</strong>
                  <small>{perfil.altura} cm</small>
                </div>
              )}
              {perfil.idade && (
                <div className="stat-card">
                  <span>IDADE</span>
                  <strong>{perfil.idade}</strong>
                  <small>anos</small>
                </div>
              )}
            </div>
          )}

          {user && (
            <div style={{ marginBottom: 16 }}>
              <ConexaoProfissional
                user={user}
                perfil={conta}
                onPerfilAtualizado={(r) => setConta?.((c) => ({ ...c, ...r }))}
              />
            </div>
          )}
          <button
            className="nav-btn-logout"
            style={{
              marginTop: 24,
              width: "100%",
              padding: 14,
              borderRadius: 10,
              border: "1px solid #ef444433",
              background: "#3a1a1a",
              color: "#ef4444",
              cursor: "pointer",
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
            onClick={logout}
          >
            <LogOut size={16} />
            Sair da conta
          </button>
          <ExcluirConta
            style={{ marginTop: 10 }}
            onExcluida={() => window.location.reload()}
          />
          <a
            href={`${SITE_URL}/privacidade`}
            target="_blank"
            rel="noreferrer"
            style={{
              display: "block",
              textAlign: "center",
              fontSize: 12,
              color: "#64748b",
              marginTop: 4,
            }}
          >
            Política de privacidade
          </a>
        </>
      )}

      {/* ── NOTIFICAÇÕES ── */}
      {subAbaPerfil === "notificacoes" && (
        <NotificacoesTab
          notifAtivas={notifAtivas}
          setNotifAtivas={setNotifAtivas}
          notifPermissao={notifPermissao}
          setNotifPermissao={setNotifPermissao}
        />
      )}

      {/* ── AJUDA ── */}
      {subAbaPerfil === "ajuda" && (
        <div
          className="ajuda-section"
          ref={(el) => {
            if (el && ajudaAncora) {
              setTimeout(() => {
                const target = document.getElementById(ajudaAncora);
                if (target)
                  target.scrollIntoView({ behavior: "smooth", block: "start" });
                setAjudaAncora(null);
              }, 100);
            }
          }}
        >
          <h1
            className="title-divisao"
            style={{ display: "flex", alignItems: "center", gap: 8 }}
          >
            <CircleHelp size={20} />
            Ajuda & Saúde
          </h1>

          <div id="ajuda-geral" className="ajuda-group-title">
            Como usar o app
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">1</div>
            <div className="ajuda-body">
              <strong>Home</strong>
              <p>
                Visão geral do dia — tarefas, água, peso, refeição atual,
                suplementos e hábitos.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">2</div>
            <div className="ajuda-body">
              <strong>Treino</strong>
              <p>
                Exercícios com timer, descanso cronometrado, stats de
                kcal/volume/tempo e histórico completo.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">3</div>
            <div className="ajuda-body">
              <strong>Rotina</strong>
              <p>
                Gere blocos de dias com tarefas por período (Acordar, Manhã,
                Tarde, Noite). Enter cria a próxima tarefa. ⧉ clona o dia.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">4</div>
            <div className="ajuda-body">
              <strong>Mais</strong>
              <p>
                Acessa Água, Peso, Dieta, Suplementos, Macros, Passos e Stats
                pelo menu "Mais".
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">5</div>
            <div className="ajuda-body">
              <strong>Home personalizável</strong>
              <p>
                toque em "Personalizar" na home para reordenar os cards
                arrastando ou ocultar seções que não usa.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">
              <Lightbulb size={13} />
            </div>
            <div className="ajuda-body">
              <strong>Hábitos personalizados</strong>
              <p>
                Na aba Hábitos (menu "Mais") role até o final e toque em "+
                Adicionar hábito" para criar hábitos com emoji e nome
                personalizados.
              </p>
            </div>
          </div>

          <div id="ajuda-cortisol" className="ajuda-group-title">
            Cortisol — o hormônio do estresse
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>O que é o cortisol?</strong>
              <p>
                Hormônio produzido em resposta ao estresse. Cronicamente elevado
                causa retenção de líquido (até 2kg a mais na balança), dificulta
                queima de gordura, prejudica o sono e reduz testosterona.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Como reduzir?</strong>
              <p>
                Dormir 7–8h, treinos moderados (máx. 1h/sessão), alimentação
                equilibrada, hidratação adequada e gerenciar estresse emocional.
              </p>
            </div>
          </div>

          <div id="ajuda-sono" className="ajuda-group-title">
            Sono — por que 7 a 8 horas importam
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>O que acontece dormindo?</strong>
              <p>
                O GH (hormônio do crescimento) é liberado durante o sono —
                responsável pela recuperação muscular e queima de gordura. Menos
                de 6h aumenta cortisol, grelina (fome) e reduz leptina
                (saciedade).
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Dica prática</strong>
              <p>
                Acorde sempre no mesmo horário, mesmo no fim de semana. Evite
                telas 30 minutos antes de dormir.
              </p>
            </div>
          </div>

          <div id="ajuda-musculacao" className="ajuda-group-title">
            Musculação — benefícios além da estética
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Metabolismo acelerado</strong>
              <p>
                Cada kg de músculo queima 13–20 kcal por dia em repouso. Quanto
                mais massa muscular, mais calorias você gasta sem fazer nada.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Saúde mental e hormonal</strong>
              <p>
                Treino de força aumenta testosterona, serotonina e dopamina.
                3–4x por semana já gera benefício comprovado.
              </p>
            </div>
          </div>

          <div id="ajuda-hidratacao" className="ajuda-group-title">
            Hidratação
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>35ml vs 50ml por kg</strong>
              <p>
                35ml/kg é o mínimo para sedentários. Se você treina, use
                50ml/kg. Desidratação de 2% já reduz performance em até 20%.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Água e cortisol</strong>
              <p>
                Cortisol elevado causa retenção hídrica. Beber mais água
                paradoxalmente ajuda a reduzir essa retenção. Comece o dia com
                500ml em jejum.
              </p>
            </div>
          </div>

          <div id="ajuda-dieta" className="ajuda-group-title">
            Dieta e Macros
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Deficit calórico</strong>
              <p>
                1kg de gordura = ~7.700 kcal. Deficit de 500–800 kcal/dia =
                0,5–0,8kg/semana. Acima de 1.000 kcal de deficit queima músculo
                e derruba o metabolismo.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Saldo calórico</strong>
              <p>
                Na aba Macros você vê o saldo do dia: meta base + kcal do treino
                + kcal dos passos - kcal ingeridas. Verde = deficit
                (emagrecendo). Vermelho = superavit (ganhando peso).
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Sugestão de dieta automática</strong>
              <p>
                Na aba Dieta toque em "Sugestão de dieta automática", escolha
                seu objetivo e renda financeira. O app gera um plano alimentar
                completo que você pode editar depois.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Alimentos personalizados</strong>
              <p>
                Não achou seu alimento no banco TACO? Na aba Macros role até
                "Alimentos Personalizados" e cadastre com nome, kcal, proteína,
                carboidrato e gordura por 100g.
              </p>
            </div>
          </div>

          <div id="ajuda-peso" className="ajuda-group-title">
            Pesagem diária — como interpretar
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Por que pesar todo dia?</strong>
              <p>
                O peso oscila 1–3kg por resíduo gástrico, hidratação e sódio.
                Essas variações não são gordura — são fluidos.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>A média de 7 dias é o que importa</strong>
              <p>
                Se a média da semana 2 for menor que a da semana 1, você
                emagreceu. Um único dia nunca conta a história real.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Como se pesar corretamente</strong>
              <p>
                Sempre em jejum logo após acordar, após urinar, sem roupa ou com
                roupa leve sempre igual. Mesmo horário todo dia.
              </p>
            </div>
          </div>

          <div id="ajuda-medidas" className="ajuda-group-title">
            Medidas corporais
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Por que medir?</strong>
              <p>
                A balança não conta tudo — você pode perder gordura e ganhar
                músculo e o peso ficar igual. As medidas corporais mostram a
                real transformação do seu corpo.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Como medir</strong>
              <p>
                Use uma fita métrica flexível encostada na pele sem apertar nem
                folgar. Meça sempre no mesmo horário, de preferência pela manhã
                em jejum.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Bíceps</strong>
              <p>
                Braço flexionado a 90°, fita na parte mais grossa do músculo.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Peito</strong>
              <p>Na altura dos mamilos, braços relaxados ao lado do corpo.</p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Cintura</strong>
              <p>
                Parte mais estreita do abdômen, geralmente 2 dedos acima do
                umbigo.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Quadril</strong>
              <p>
                Parte mais larga do quadril e glúteo, fita paralela ao chão.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Com que frequência medir?</strong>
              <p>
                1x por semana é suficiente. Mudanças significativas levam
                semanas para aparecer.
              </p>
            </div>
          </div>

          <div id="ajuda-passos" className="ajuda-group-title">
            Passos diários
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Como registrar seus passos</strong>
              <p>
                Usa relógio ou celular que conta passos? Ao final do dia vá na
                aba Passos (menu 🗃️) e registre quantos passos você deu.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Por que 10.000 passos?</strong>
              <p>
                A OMS recomenda 10.000 passos por dia — equivale a
                aproximadamente 8km e 400 kcal. Mas qualquer aumento já traz
                benefícios.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Passos e emagrecimento</strong>
              <p>
                Cada 1.000 passos queima aproximadamente 40 kcal. 10.000 passos
                diários = ~400 kcal extras por dia.
              </p>
            </div>
          </div>

          <div id="ajuda-cardio" className="ajuda-group-title">
            Cardio
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">1</div>
            <div className="ajuda-body">
              <strong>O que é?</strong>
              <p>
                A aba Cardio registra suas atividades aeróbicas separadas dos
                treinos de musculação. Acesse pelo menu "Mais" → Cardio.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">2</div>
            <div className="ajuda-body">
              <strong>Registrando uma atividade</strong>
              <p>
                Selecione a atividade no grid (Muay Thai, Corrida, Bike, etc),
                informe a duração em minutos e o app calcula as kcal
                automaticamente usando o MET de cada atividade.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">3</div>
            <div className="ajuda-body">
              <strong>O que é MET?</strong>
              <p>
                MET (Equivalente Metabólico) é uma medida de intensidade da
                atividade. A fórmula é: kcal = MET × peso(kg) × tempo(horas).
                Muay Thai tem MET 10.0, corrida 9.8, caminhada 3.5.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">4</div>
            <div className="ajuda-body">
              <strong>Sobrescrever kcal</strong>
              <p>
                Se seu relógio ou app mediu as kcal com mais precisão, preencha
                o campo "Sobrescrever kcal" e o app usará esse valor em vez do
                calculado.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Histórico do mês</strong>
              <p>
                O app mostra o total de sessões, minutos e kcal do mês atual. O
                gráfico exibe as kcal por sessão ao longo do tempo.
              </p>
            </div>
          </div>

          <div id="ajuda-coach" className="ajuda-group-title">
            Coach
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">1</div>
            <div className="ajuda-body">
              <strong>O que é o Coach?</strong>
              <p>
                O Coach coleta todos os seus dados do app (treinos, cardio,
                sono, água, passos, macros, humor e peso) e gera um relatório
                personalizado para você analisar com uma IA.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">2</div>
            <div className="ajuda-body">
              <strong>Como usar</strong>
              <p>
                Acesse pelo menu "Mais" → Coach. Escolha o período (hoje,
                semana, mês ou um dia específico) e clique em "Gerar Relatório".
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">3</div>
            <div className="ajuda-body">
              <strong>Copiando o relatório</strong>
              <p>
                Após gerar, clique em "Copiar" para copiar o prompt completo com
                todos os seus dados.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">4</div>
            <div className="ajuda-body">
              <strong>Escolhendo a IA</strong>
              <p>
                Cole o prompt em qualquer IA gratuita — ChatGPT
                (chat.openai.com), Gemini (gemini.google.com) ou Claude
                (claude.ai). Os atalhos aparecem direto na tela após gerar o
                relatório.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Dica</strong>
              <p>
                Quanto mais dados você registrar no app (sono, humor, macros,
                passos), mais rica e personalizada será a análise da IA.
              </p>
            </div>
          </div>

          <div id="ajuda-smartpocket" className="ajuda-group-title">
            Finanças
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">1</div>
            <div className="ajuda-body">
              <strong>Início</strong>
              <p>
                Mostra quanto está livre até o fim do mês, o que precisa da sua atenção, pra onde o dinheiro foi e como você está na regra 50/30/20. Se o saldo não bater com o banco, use "Acertar saldo".
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">2</div>
            <div className="ajuda-body">
              <strong>Lançar</strong>
              <p>
                Um botão só pra gasto, conta, compra no cartão, entrada, investimento e empréstimo. Compra parcelada entra sozinha nas próximas faturas.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">3</div>
            <div className="ajuda-body">
              <strong>Extrato</strong>
              <p>
                Tudo do mês em uma lista, com busca e filtros. Toque em um lançamento pra editar ou apagar.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">4</div>
            <div className="ajuda-body">
              <strong>Cartão</strong>
              <p>
                Mostra o que da fatura é realmente seu e o que é de outras pessoas, e o que já está parcelado nos próximos meses. Em "Separar de quem é" você marca várias compras de uma vez.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">5</div>
            <div className="ajuda-body">
              <strong>Pessoas</strong>
              <p>
                Quem te deve, quanto é parcelado e quanto é à vista. "Cobrar" monta a mensagem pronta e "Recebi" dá baixa, mesmo que a pessoa pague só uma parte.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">6</div>
            <div className="ajuda-body">
              <strong>Investir</strong>
              <p>
                Patrimônio, proventos, aportes por mês e uma simulação de quanto pode virar.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">7</div>
            <div className="ajuda-body">
              <strong>Planejar</strong>
              <p>
                Contas que se repetem, limite por categoria, metas e a regra 50/30/20, que você pode ajustar. Em "O ano inteiro" você preenche as projeções do ano e vê quanto sobra em cada mês e no total.
              </p>
            </div>
          </div>
          <div className="ajuda-item">
            <div className="ajuda-num">💡</div>
            <div className="ajuda-body">
              <strong>Fecha dia</strong>
              <p>
                Confira em Cartão › Cartões o dia em que cada um fecha. É ele que decide em qual fatura a compra entra.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
