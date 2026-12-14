import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import ExcluirConta from "../ExcluirConta";
import PoweredNukze from "../PoweredNukze";

// Páginas públicas exigidas pela Google Play:
//   /privacidade   → política de privacidade
//   /excluir-conta → como excluir a conta (e excluir pela web)
// Funcionam sem login, no site e no app.

// E-mail de contato mostrado nas páginas. Vazio = não mostra a linha.
export const EMAIL_CONTATO = "suporte@nukze.com.br";
const ATUALIZADO_EM = "14 de dezembro de 2026";

const pagina = {
  minHeight: "100vh",
  background: "#0b0d12",
  color: "#cbd5e1",
  padding: "32px 18px 60px",
  boxSizing: "border-box",
};
const caixa = { maxWidth: 720, margin: "0 auto", lineHeight: 1.65, fontSize: 15 };
const h1 = { color: "#f8fafc", fontSize: 26, fontWeight: 800, margin: "0 0 4px" };
const h2 = { color: "#f1f5f9", fontSize: 17, fontWeight: 800, margin: "26px 0 6px" };
const sub = { color: "#64748b", fontSize: 13, margin: "0 0 18px" };
const link = { color: "#818cf8" };

function Topo() {
  return (
    <a href="/" style={{ display: "inline-flex", alignItems: "center", gap: 8, color: "#f8fafc", textDecoration: "none", fontWeight: 800, marginBottom: 22 }}>
      <img src="/anvil.png" alt="" width={28} height={28} style={{ objectFit: "contain" }} />
      DayForge
    </a>
  );
}

function Contato() {
  if (!EMAIL_CONTATO) return null;
  return (
    <p>
      Contato: <a style={link} href={`mailto:${EMAIL_CONTATO}`}>{EMAIL_CONTATO}</a>
    </p>
  );
}

export function Privacidade() {
  useEffect(() => {
    document.title = "Política de Privacidade · DayForge";
  }, []);
  return (
    <div style={pagina}>
      <div style={caixa}>
        <Topo />
        <h1 style={h1}>Política de Privacidade</h1>
        <p style={sub}>Atualizada em {ATUALIZADO_EM}</p>

        <p>
          O DayForge é um app de rotina, treino, alimentação, saúde, metas e
          finanças pessoais. Esta política explica quais dados o app guarda,
          para quê e como você pode apagá-los.
        </p>

        <h2 style={h2}>Dados que coletamos</h2>
        <ul style={{ paddingLeft: 22 }}>
          <li><b>Conta:</b> e-mail, nome e senha (a senha é guardada criptografada pelo serviço de login, nunca em texto puro).</li>
          <li><b>Perfil:</b> data de nascimento, sexo, altura, objetivo e foto/descrição se você preencher.</li>
          <li><b>Saúde e condicionamento:</b> treinos, cargas, cardio, passos, peso, medidas, sono, água, dieta, macros e suplementos que você registra.</li>
          <li><b>Organização pessoal:</b> rotina, hábitos, metas, notas/diário, estudos e foco.</li>
          <li><b>Finanças:</b> entradas, gastos, contas, cartões, investimentos e metas financeiras que você registra.</li>
          <li><b>RPG e social:</b> nível, XP, conquistas, nome exibido no ranking e pedidos de amizade.</li>
          <li><b>Vínculo com profissional:</b> se você se conectar a um personal/profissional, ele pode ver os treinos que você compartilhar com ele.</li>
        </ul>
        <p>
          Não coletamos localização, contatos, fotos da galeria (a não ser que
          você escolha uma imagem para importar um treino), nem dados de
          publicidade. O app não tem anúncios.
        </p>

        <h2 style={h2}>Para que usamos</h2>
        <p>
          Só para fazer o app funcionar para você: mostrar seu histórico,
          gráficos, metas, lembretes e o seu progresso. Não vendemos nem
          compartilhamos seus dados com terceiros para marketing.
        </p>

        <h2 style={h2}>Onde ficam e como protegemos</h2>
        <p>
          Os dados ficam no Supabase (banco de dados e login), com acesso
          restrito por usuário: cada pessoa só consegue ler e alterar os
          próprios registros. Toda a comunicação entre o app e o servidor é
          criptografada (HTTPS). Algumas preferências ficam salvas só no seu
          aparelho.
        </p>

        <h2 style={h2}>Notificações</h2>
        <p>
          Os lembretes (água, treino, sono etc.) são notificações locais
          agendadas no seu aparelho. Você pode desligar cada uma no app, em
          Perfil → Alertas, ou nas configurações do Android.
        </p>

        <h2 style={h2}>Saúde</h2>
        <p>
          O DayForge não é um dispositivo médico e não faz diagnóstico. Os
          cálculos (calorias, macros, intensidade) são estimativas. Procure um
          profissional antes de mudar treino ou dieta.
        </p>

        <h2 style={h2}>Seus direitos e exclusão da conta</h2>
        <p>
          Você pode ver e corrigir seus dados no próprio app a qualquer
          momento. Para apagar tudo, use <b>Perfil → Excluir minha conta</b> no
          app ou acesse <a style={link} href="/excluir-conta">a página de exclusão de conta</a>.
          A exclusão apaga a conta e todos os dados na hora, de forma
          definitiva.
        </p>

        <h2 style={h2}>Crianças</h2>
        <p>O DayForge é destinado a maiores de 18 anos.</p>

        <h2 style={h2}>Mudanças</h2>
        <p>
          Se esta política mudar, a data no topo é atualizada e avisamos no
          app quando a mudança for importante.
        </p>
        <Contato />
        <PoweredNukze style={{ marginTop: 40 }} />
      </div>
    </div>
  );
}

export function ExcluirContaPagina() {
  const [sessao, setSessao] = useState(null);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [excluida, setExcluida] = useState(false);

  useEffect(() => {
    document.title = "Excluir conta · DayForge";
    supabase.auth.getSession().then(({ data }) => setSessao(data.session));
  }, []);

  const entrar = async (e) => {
    e.preventDefault();
    setEntrando(true);
    setErro("");
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: senha });
    if (error) setErro("E-mail ou senha incorretos.");
    else setSessao(data.session);
    setEntrando(false);
  };

  return (
    <div style={pagina}>
      <div style={caixa}>
        <Topo />
        <h1 style={h1}>Excluir conta do DayForge</h1>
        <p style={sub}>Apaga a conta e todos os dados, de forma definitiva.</p>

        <h2 style={h2}>Pelo app</h2>
        <ol style={{ paddingLeft: 22 }}>
          <li>Abra o DayForge e entre na sua conta.</li>
          <li>Toque em <b>Perfil</b> (barra de baixo).</li>
          <li>No fim da página, toque em <b>Excluir minha conta</b> e confirme digitando EXCLUIR.</li>
        </ol>

        <h2 style={h2}>Por aqui, pela web</h2>
        {excluida ? (
          <p style={{ color: "#34d399", fontWeight: 700 }}>
            Pronto: sua conta e todos os seus dados foram excluídos.
          </p>
        ) : sessao ? (
          <div style={{ background: "#151a24", border: "1px solid #ffffff10", borderRadius: 14, padding: 16 }}>
            <p style={{ margin: "0 0 10px" }}>
              Conectado como <b>{sessao.user?.email}</b>.
            </p>
            <ExcluirConta
              onExcluida={() => setExcluida(true)}
              style={{ background: "#3a1a1a", border: "1px solid #ef444433", color: "#f87171", fontSize: 14 }}
            />
          </div>
        ) : (
          <form onSubmit={entrar} style={{ background: "#151a24", border: "1px solid #ffffff10", borderRadius: 14, padding: 16, display: "grid", gap: 10 }}>
            <span>Entre com a conta que deseja excluir:</span>
            <input type="email" required placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <input type="password" required placeholder="Senha" value={senha} onChange={(e) => setSenha(e.target.value)} />
            {erro && <span style={{ color: "#f87171", fontSize: 13 }}>{erro}</span>}
            <button type="submit" disabled={entrando} style={{ padding: 12, borderRadius: 10, border: "none", background: "#6366f1", color: "#fff", fontWeight: 800, cursor: "pointer" }}>
              {entrando ? "Entrando..." : "Entrar"}
            </button>
          </form>
        )}

        <h2 style={h2}>O que é apagado</h2>
        <p>
          Conta de login, perfil, treinos, histórico de cargas, cardio, peso,
          medidas, sono, água, dieta, rotina, hábitos, metas, notas, finanças,
          RPG e vínculos com profissionais. Nada fica guardado depois da
          exclusão.
        </p>
        <p>
          Veja também a <a style={link} href="/privacidade">política de privacidade</a>.
        </p>
        <Contato />
        <PoweredNukze style={{ marginTop: 40 }} />
      </div>
    </div>
  );
}
