import React, { useState, useEffect } from "react";
import { supabase } from "./lib/supabase";
import { limparCaches } from "./lib/cacheTela";
import Login from "./pages/Login";
import PoweredNukze from "./PoweredNukze";
import RedefinirSenha from "./pages/RedefinirSenha";
import { Privacidade, ExcluirContaPagina } from "./pages/Legal";
import Treino from "./Treino";
import Onboarding from "./Onboarding";
import { ToastContainer } from "./lib/toast";
import { ConfirmContainer } from "./lib/confirm";

function App() {
  const [session, setSession] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [precisaOnboarding, setPrecisaOnboarding] = useState(false);
  const [abrirPerfil, setAbrirPerfil] = useState(false);
  const [modoRecuperacao, setModoRecuperacao] = useState(false);

  useEffect(() => {
    const processarLinkRecuperacao = async () => {
      const hash = window.location.hash;
      if (!hash.includes("type=recovery")) return;
      const params = new URLSearchParams(hash.substring(1));
      const access_token = params.get("access_token");
      const refresh_token = params.get("refresh_token");
      if (!access_token) return;
      const { error } = await supabase.auth.setSession({
        access_token,
        refresh_token,
      });
      if (!error) setModoRecuperacao(true);
    };

    processarLinkRecuperacao();
    window.addEventListener("hashchange", processarLinkRecuperacao);
    return () =>
      window.removeEventListener("hashchange", processarLinkRecuperacao);
  }, []);

  useEffect(() => {
    import("./lib/notifications").then(
      ({ agendarNotificacoes, NOTIFICACOES_PADRAO }) => {
        const salvo = localStorage.getItem("df_notif_ativas");
        const notifAtivas = salvo
          ? JSON.parse(salvo)
          : NOTIFICACOES_PADRAO.map((n) => n.id);
        agendarNotificacoes(notifAtivas);
      },
    );
  }, []);

  useEffect(() => {
    // Listener primeiro — captura qualquer mudança incluindo login
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (_event === "SIGNED_OUT") limparCaches();
      setSession(session);
      setCarregando(false);
    });

    // Depois verifica sessão existente
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => setSession(session))
      .catch(() => {})
      .finally(() => setCarregando(false));

    const refreshInterval = setInterval(
      async () => {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session) await supabase.auth.refreshSession();
      },
      10 * 60 * 1000,
    );

    return () => {
      subscription.unsubscribe();
      clearInterval(refreshInterval);
    };
  }, []);

  // Conta sem nome no perfil: abre o cadastro inicial. Vale também pra quem
  // acabou de criar a conta. Se a consulta falhar (sem internet), não abre.
  const userId = session?.user?.id;
  useEffect(() => {
    if (!userId) return;
    const chave = `df_cadastro_ok_${userId}`;
    if (localStorage.getItem(chave)) return;
    let vale = true;
    supabase
      .from("perfil")
      .select("nome")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!vale || error) return;
        if (data?.nome) localStorage.setItem(chave, "1");
        else setPrecisaOnboarding(true);
      });
    return () => {
      vale = false;
    };
  }, [userId]);

  const logout = async () => {
    await supabase.auth.signOut();
    setPrecisaOnboarding(false);
    setSession(null);
  };

  // Páginas públicas (Google Play): funcionam com ou sem login
  const rota = window.location.pathname.replace(/\/+$/, "");
  if (rota === "/privacidade") return <Privacidade />;
  if (rota === "/excluir-conta") return <ExcluirContaPagina />;

  if (carregando) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
          background: "#0b0d12",
          gap: 16,
          position: "relative",
        }}
      >
        <div style={{ position: "relative", width: 120, height: 140 }}>
          <img
            src="/anvil.png"
            alt="bigorna"
            style={{ position: "absolute", bottom: 0, left: 0, width: 120 }}
          />
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 120,
              height: 140,
              transformOrigin: "56px 30px",
              animation: "hammerSwing 1.2s cubic-bezier(0.4,0,0.2,1) infinite",
            }}
          >
            <svg width="120" height="140" viewBox="0 0 120 140">
              <rect
                x="51"
                y="28"
                width="10"
                height="42"
                rx="3"
                fill="#92400e"
              />
              <rect x="28" y="6" width="64" height="26" rx="4" fill="#e2e8f0" />
              <rect x="28" y="6" width="64" height="10" rx="3" fill="#f8fafc" />
              <rect x="28" y="24" width="64" height="8" rx="2" fill="#cbd5e1" />
            </svg>
          </div>
        </div>
        <div style={{ color: "#f8fafc", fontSize: 18, fontWeight: 700 }}>
          DayForge
        </div>
        <div style={{ color: "#64748b", fontSize: 13 }}>
          Forjando seu dia...
        </div>
        <PoweredNukze
          style={{ position: "absolute", left: 0, right: 0, bottom: 28 }}
        />
      </div>
    );
  }

  if (modoRecuperacao) {
    return (
      <RedefinirSenha
        onConcluido={() => {
          setModoRecuperacao(false);
        }}
      />
    );
  }

  if (!session) {
    return <Login onLoginSuccess={setSession} />;
  }

  if (precisaOnboarding) {
    return (
      <Onboarding
        user={session.user}
        onConcluir={() => {
          setPrecisaOnboarding(false);
          setAbrirPerfil(true);
        }}
      />
    );
  }

  return (
    <>
      <ToastContainer />
      <ConfirmContainer />
      <Treino
        logout={logout}
        user={session.user}
        abrirPerfil={abrirPerfil}
        onAbrirPerfilConcluido={() => setAbrirPerfil(false)}
      />
    </>
  );
}

export default App;
