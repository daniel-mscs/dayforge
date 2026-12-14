import { SITE_URL } from "../lib/site";
import PoweredNukze from "../PoweredNukze";
import React, { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";
import {
  entrarComGoogle,
  googleDisponivel,
  foiCancelado,
  usarBotaoOficial,
  renderizarBotaoGoogle,
} from "../lib/loginGoogle";

export default function Login({ onLoginSuccess }) {
  const [modo, setModo] = useState("login");
  const [form, setForm] = useState({
    email: "",
    senha: "",
    confirmarSenha: "",
  });
  const [loading, setLoading] = useState(false);
  const [tipoConta, setTipoConta] = useState("aluno");
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmar, setMostrarConfirmar] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  // Site: botão oficial do Google; se não carregar, fica o botão próprio
  const caixaGoogle = useRef(null);
  const [botaoOficial, setBotaoOficial] = useState(usarBotaoOficial);
  useEffect(() => {
    if (!botaoOficial || !caixaGoogle.current) return;
    renderizarBotaoGoogle(caixaGoogle.current, {
      onSessao: (sessao) => sessao && onLoginSuccess(sessao),
      onErro: (err) =>
        setErro("Não consegui entrar com o Google: " + (err?.message || err)),
    }).then((ok) => {
      if (!ok) setBotaoOficial(false);
    });
  }, [botaoOficial, onLoginSuccess]);

  const handleGoogle = async () => {
    if (googleLoading) return;
    setErro("");
    setGoogleLoading(true);
    try {
      const sessao = await entrarComGoogle();
      if (sessao) onLoginSuccess(sessao);
      // no site a página vai pro Google; o loading fica até sair
      else return;
    } catch (err) {
      if (!foiCancelado(err))
        setErro("Não consegui entrar com o Google: " + (err?.message || err));
    }
    setGoogleLoading(false);
  };

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const validarSenha = (senha) => {
    if (senha.length < 8) return "A senha deve ter pelo menos 8 caracteres.";
    if (!/[0-9]/.test(senha)) return "A senha deve ter pelo menos um número.";
    if (!/[a-zA-Z]/.test(senha))
      return "A senha deve ter pelo menos uma letra.";
    return null;
  };

  const forcaSenha = (senha) => {
    if (!senha) return null;
    let pontos = 0;
    if (senha.length >= 8) pontos++;
    if (senha.length >= 12) pontos++;
    if (/[0-9]/.test(senha)) pontos++;
    if (/[a-zA-Z]/.test(senha)) pontos++;
    if (/[^a-zA-Z0-9]/.test(senha)) pontos++;
    if (pontos <= 2) return { label: "Fraca", color: "#ef4444", width: "33%" };
    if (pontos <= 3) return { label: "Média", color: "#f59e0b", width: "66%" };
    return { label: "Forte", color: "#10b981", width: "100%" };
  };

  // O teclado do celular costuma deixar espaço no fim / letra maiúscula no e-mail
  const emailLimpo = () => form.email.trim().toLowerCase();

  // Traduz os erros do Supabase Auth para algo útil
  const mensagemErro = (error) => {
    const code = error?.code || "";
    const msg = (error?.message || "").toLowerCase();
    if (code === "invalid_credentials" || msg.includes("invalid login"))
      return "E-mail ou senha incorretos.";
    if (code === "email_not_confirmed" || msg.includes("not confirmed"))
      return "Confirme seu e-mail antes de entrar (veja a caixa de entrada e o spam).";
    if (code === "user_already_exists" || msg.includes("already registered"))
      return "Já existe uma conta com esse e-mail. Tente entrar.";
    if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit" || msg.includes("rate limit"))
      return "Muitas tentativas. Espere alguns minutos e tente de novo.";
    if (code === "weak_password") return "Senha fraca. Use pelo menos 6 caracteres.";
    if (msg.includes("fetch") || msg.includes("network") || error?.status === 0)
      return "Sem conexão com o servidor. Verifique sua internet.";
    return error?.message || "Algo deu errado. Tente de novo.";
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading) return;
    setErro("");
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailLimpo(),
        password: form.senha,
      });
      if (error) setErro(mensagemErro(error));
      else onLoginSuccess(data.session);
    } catch (err) {
      setErro(mensagemErro(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setErro("");
    setSucesso("");

    if (!emailLimpo()) {
      setErro("Digite seu e-mail.");
      return;
    }
    const erroSenha = validarSenha(form.senha);
    if (erroSenha) {
      setErro(erroSenha);
      return;
    }
    if (form.senha !== form.confirmarSenha) {
      setErro("As senhas não coincidem.");
      return;
    }

    if (loading) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: emailLimpo(),
        password: form.senha,
        // vira perfil.tipo_conta quando o perfil é criado (ver Treino.buscarPerfil)
        options: { data: { tipo_conta: tipoConta } },
      });
      if (error) setErro(mensagemErro(error));
      // Com a confirmação de e-mail desligada no Supabase, a conta já entra direto
      else if (data?.session) onLoginSuccess(data.session);
      else setSucesso("Conta criada! Verifique seu email para confirmar. 📧");
    } catch (err) {
      setErro(mensagemErro(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!emailLimpo()) {
      setErro("Digite seu e-mail antes de solicitar a redefinição.");
      return;
    }
    if (resetLoading) return;
    setResetLoading(true);
    let error = null;
    try {
      ({ error } = await supabase.auth.resetPasswordForEmail(emailLimpo(), {
        redirectTo: `${SITE_URL}/reset-password`,
      }));
    } catch (err) {
      error = err;
    }
    setResetLoading(false);
    if (error) setErro("Erro ao enviar e-mail: " + mensagemErro(error));
    else {
      setResetSent(true);
      setErro("");
    }
  };

  const forca = modo === "register" ? forcaSenha(form.senha) : null;

  const trocarModo = (novoModo) => {
    if (novoModo === modo) return;
    setModo(novoModo);
    setErro("");
    setSucesso("");
    setForm((prev) => ({ email: prev.email, senha: "", confirmarSenha: "" }));
  };

  return (
    <div className="login-bg lg">
      <div className="login-blob login-blob-1" />
      <div className="login-blob login-blob-2" />

      <div className="login-card lg-card">
        <div className="lg-marca">
          <div className="lg-logo-escala">
            <div className="login-logo lg-logo">
              <img src="/anvil.png" alt="" className="lg-bigorna" />
              <div className="lg-martelo">
                <svg width="50" height="100" viewBox="0 0 100 120" aria-hidden="true">
                  <rect x="42" y="22" width="9" height="36" rx="3" fill="#92400e" />
                  <rect x="22" y="4" width="54" height="22" rx="4" fill="#e2e8f0" />
                  <rect x="22" y="4" width="54" height="9" rx="3" fill="#f8fafc" />
                  <rect x="22" y="20" width="54" height="7" rx="2" fill="#cbd5e1" />
                </svg>
              </div>
            </div>
          </div>
          <h1 className="lg-titulo">DayForge</h1>
          <p className="lg-sub">
            {modo === "login"
              ? "Forje a melhor versão de você."
              : "Crie sua conta e comece a construir."}
          </p>
        </div>

        <div className="lg-abas" role="tablist">
          <span className={`lg-abas-pilula ${modo === "register" ? "dir" : ""}`} />
          <button
            type="button"
            role="tab"
            aria-selected={modo === "login"}
            className={modo === "login" ? "ativa" : ""}
            onClick={() => trocarModo("login")}
          >
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={modo === "register"}
            className={modo === "register" ? "ativa" : ""}
            onClick={() => trocarModo("register")}
          >
            Criar conta
          </button>
        </div>

        {googleDisponivel() && (
          <>
            {botaoOficial ? (
              <div
                ref={caixaGoogle}
                className="login-google-oficial"
                aria-label="Continuar com Google"
              />
            ) : (
              <button
                type="button"
                className="login-google"
                onClick={handleGoogle}
                disabled={googleLoading}
              >
                <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                  <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                  <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                  <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
                </svg>
                {googleLoading ? "Abrindo o Google..." : "Continuar com Google"}
              </button>
            )}
            <div className="login-divider lg-divisor">
              <span>ou com e-mail</span>
            </div>
          </>
        )}

        <form
          onSubmit={modo === "login" ? handleLogin : handleRegister}
          className="lg-form"
        >
          <label className="lg-campo">
            <IconeEmail />
            <input
              type="email"
              name="email"
              aria-label="E-mail"
              placeholder="seu@email.com"
              value={form.email}
              onChange={handleChange}
              required
              autoComplete="email"
            />
          </label>

          <div>
            <label className="lg-campo">
              <IconeCadeado />
              <input
                type={mostrarSenha ? "text" : "password"}
                name="senha"
                aria-label="Senha"
                placeholder={modo === "register" ? "Senha (mín. 8, com número)" : "Senha"}
                value={form.senha}
                onChange={handleChange}
                required
                autoComplete={modo === "login" ? "current-password" : "new-password"}
              />
              <button
                type="button"
                className="lg-olho"
                aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                onClick={() => setMostrarSenha(!mostrarSenha)}
              >
                <IconeOlho aberto={mostrarSenha} />
              </button>
            </label>
            {forca && (
              <div className="lg-forca">
                <div className="lg-forca-barra">
                  <div style={{ width: forca.width, background: forca.color }} />
                </div>
                <span style={{ color: forca.color }}>{forca.label}</span>
              </div>
            )}
          </div>

          {modo === "register" && (
            <div>
              <label className="lg-campo">
                <IconeCadeado />
                <input
                  type={mostrarConfirmar ? "text" : "password"}
                  name="confirmarSenha"
                  aria-label="Confirmar senha"
                  placeholder="Repita a senha"
                  value={form.confirmarSenha}
                  onChange={handleChange}
                  required
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="lg-olho"
                  aria-label={mostrarConfirmar ? "Ocultar senha" : "Mostrar senha"}
                  onClick={() => setMostrarConfirmar(!mostrarConfirmar)}
                >
                  <IconeOlho aberto={mostrarConfirmar} />
                </button>
              </label>
              {form.confirmarSenha && form.senha !== form.confirmarSenha && (
                <span className="lg-aviso">As senhas não coincidem</span>
              )}
            </div>
          )}

          {modo === "register" && (
            <div className="lg-tipo" role="radiogroup" aria-label="Tipo de conta">
              {[
                ["aluno", "🏋️", "Aluno", "Uso pra mim"],
                ["profissional", "💼", "Profissional", "Personal / nutri"],
              ].map(([id, emoji, rotulo, sub]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={tipoConta === id}
                  className={tipoConta === id ? "ativo" : ""}
                  onClick={() => setTipoConta(id)}
                >
                  <span className="lg-tipo-emoji">{emoji}</span>
                  <span>
                    <b>{rotulo}</b>
                    <small>{sub}</small>
                  </span>
                </button>
              ))}
            </div>
          )}

          {erro && <div className="login-erro">{erro}</div>}
          {sucesso && <div className="login-sucesso">{sucesso}</div>}

          <button type="submit" disabled={loading} className="login-btn lg-btn">
            {loading ? (
              <span className="login-btn-loading">
                <span className="login-spinner" />
                Aguarde...
              </span>
            ) : modo === "login" ? (
              "Entrar"
            ) : (
              "Criar conta"
            )}
          </button>

          {modo === "login" && (
            <div className="lg-esqueci">
              {resetSent ? (
                <span className="lg-ok">E-mail enviado! Veja sua caixa de entrada.</span>
              ) : (
                <button type="button" onClick={handleForgotPassword} disabled={resetLoading}>
                  {resetLoading ? "Enviando..." : "Esqueci minha senha"}
                </button>
              )}
            </div>
          )}
        </form>

        <div className="lg-rodape">
          <a href={`${SITE_URL}/privacidade`} target="_blank" rel="noreferrer">
            Privacidade
          </a>
          <span className="lg-ponto">·</span>
          <PoweredNukze className="lg-nukze" />
        </div>
      </div>
    </div>
  );
}

function IconeEmail() {
  return (
    <svg className="lg-icone" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}

function IconeCadeado() {
  return (
    <svg className="lg-icone" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

function IconeOlho({ aberto }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {!aberto && <path d="M4 4l16 16" />}
    </svg>
  );
}
