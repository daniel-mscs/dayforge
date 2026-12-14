// Login com Google.
// - Site: botão oficial do Google (Google Identity Services). O token volta
//   direto pro site e entramos com signInWithIdToken, então a tela do Google
//   mostra o nosso domínio, não o do Supabase. Se o script do Google não
//   carregar, cai no fluxo de redirecionamento do Supabase.
// - App Android: o Google bloqueia login dentro de WebView, então usamos a
//   tela nativa de escolher conta (@capgo/capacitor-social-login) e entramos
//   no Supabase com o idToken (signInWithIdToken).
// O botão só aparece com VITE_GOOGLE_WEB_CLIENT_ID definido no build (o Client
// ID "Aplicativo da Web" do Google Cloud, o mesmo configurado no Supabase).
import { Capacitor } from "@capacitor/core";
import { supabase } from "./supabase";

const WEB_CLIENT_ID = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID;

export const googleDisponivel = () => !!WEB_CLIENT_ID;

// Nonce: o Google recebe o hash, o Supabase recebe o valor original e confere
async function gerarNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const bruto = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(bruto));
  const hashHex = Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return { bruto, hashHex };
}

let iniciado = false;

// Devolve a sessão (app) ou null (site: a página vai pro Google e volta logada)
export async function entrarComGoogle() {
  if (!Capacitor.isNativePlatform()) {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) throw error;
    return null;
  }

  const { SocialLogin } = await import("@capgo/capacitor-social-login");
  if (!iniciado) {
    await SocialLogin.initialize({
      google: {
        webClientId: WEB_CLIENT_ID,
        mode: "online",
        skipAuthOnlyAuthorizationAfterSignIn: true,
      },
    });
    iniciado = true;
  }
  const { bruto, hashHex } = await gerarNonce();
  const res = await SocialLogin.login({
    provider: "google",
    options: { nonce: hashHex },
  });
  const idToken = res?.result?.idToken;
  if (!idToken) throw new Error("O Google não devolveu o login. Tente de novo.");
  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: "google",
    token: idToken,
    nonce: bruto,
  });
  if (error) throw error;
  return data.session;
}

// Cancelou a escolha de conta: não é erro pra mostrar
export const foiCancelado = (e) =>
  /cancel/i.test(String(e?.message || e?.code || e || ""));

// ── Site: botão oficial do Google ───────────────────────────────────────
function carregarGsi() {
  return new Promise((ok, erro) => {
    if (window.google?.accounts?.id) return ok();
    const existente = document.getElementById("gsi-client");
    const script = existente || document.createElement("script");
    script.addEventListener("load", () => ok());
    script.addEventListener("error", () =>
      erro(new Error("Não consegui carregar o login do Google")),
    );
    if (!existente) {
      script.id = "gsi-client";
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

export const usarBotaoOficial = () =>
  googleDisponivel() && !Capacitor.isNativePlatform();

// Desenha o botão do Google dentro de `elemento`. Devolve false se não deu
// (aí a tela mostra o botão próprio, que usa o redirecionamento do Supabase).
export async function renderizarBotaoGoogle(elemento, { onSessao, onErro }) {
  try {
    await carregarGsi();
  } catch {
    return false;
  }
  if (!elemento?.isConnected) return true;
  const { bruto, hashHex } = await gerarNonce();
  window.google.accounts.id.initialize({
    client_id: WEB_CLIENT_ID,
    nonce: hashHex,
    use_fedcm_for_button: true,
    itp_support: true,
    callback: async ({ credential }) => {
      try {
        const { data, error } = await supabase.auth.signInWithIdToken({
          provider: "google",
          token: credential,
          nonce: bruto,
        });
        if (error) throw error;
        onSessao?.(data.session);
      } catch (e) {
        onErro?.(e);
        // o nonce vale uma vez: prepara o botão pra próxima tentativa
        renderizarBotaoGoogle(elemento, { onSessao, onErro });
      }
    },
  });
  elemento.innerHTML = "";
  window.google.accounts.id.renderButton(elemento, {
    type: "standard",
    theme: "outline",
    size: "large",
    text: "continue_with",
    shape: "pill",
    logo_alignment: "center",
    locale: "pt-BR",
    width: Math.min(400, Math.max(200, elemento.offsetWidth || 320)),
  });
  return true;
}
