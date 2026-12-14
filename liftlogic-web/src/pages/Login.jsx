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

  return (
    <div className="login-bg">
      <div className="login-blob login-blob-1" />
      <div className="login-blob login-blob-2" />

      <div className="login-card">
        <div className="login-logo-wrap">
          <div
            className="login-logo"
            style={{
              position: "relative",
              width: 100,
              height: 120,
              margin: "0 auto",
            }}
          >
            <img
              src="/anvil.png"
              alt="bigorna"
              style={{ position: "absolute", bottom: 0, left: 0, width: 100 }}
            />
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: 100,
                height: 200,
                transformOrigin: "66px 0px",
                animation:
                  "hammerSwing 1.2s cubic-bezier(0.4,0,0.2,1) infinite",
              }}
            >
              <svg width="50" height="100" viewBox="0 0 100 120">
                <rect
                  x="42"
                  y="22"
                  width="9"
                  height="36"
                  rx="3"
                  fill="#92400e"
                />
                <rect
                  x="22"
                  y="4"
                  width="54"
                  height="22"
                  rx="4"
                  fill="#e2e8f0"
                />
                <rect
                  x="22"
                  y="4"
                  width="54"
                  height="9"
                  rx="3"
                  fill="#f8fafc"
                />
                <rect
                  x="22"
                  y="20"
                  width="54"
                  height="7"
                  rx="2"
                  fill="#cbd5e1"
                />
              </svg>
            </div>
          </div>
          <div className="login-logo-ring" />
        </div>

        <h1 className="login-title">DayForge</h1>
        <p className="login-subtitle">
          {modo === "login"
            ? "Forje a melhor versão de você."
            : "Crie sua conta e comece a construir."}
        </p>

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
            <div className="login-divider" style={{ margin: "14px 0" }}>
              <span>ou com e-mail</span>
            </div>
          </>
        )}

        <form
          onSubmit={modo === "login" ? handleLogin : handleRegister}
          className="login-form"
        >
          <div className="login-field">
            <label>EMAIL</label>
            <div className="login-input-wrap">
              <span className="login-input-icon">✉️</span>
              <input
                type="email"
                name="email"
                placeholder="seu@email.com"
                value={form.email}
                onChange={handleChange}
                required
                autoComplete="email"
              />
            </div>
          </div>

          <div className="login-field">
            <label>SENHA</label>
            <div className="login-input-wrap">
              <span className="login-input-icon">🔒</span>
              <input
                type={mostrarSenha ? "text" : "password"}
                name="senha"
                placeholder={
                  modo === "register" ? "Mínimo 8 caracteres" : "••••••••"
                }
                value={form.senha}
                onChange={handleChange}
                required
                autoComplete={
                  modo === "login" ? "current-password" : "new-password"
                }
              />
              <button
                type="button"
                onClick={() => setMostrarSenha(!mostrarSenha)}
                style={{
                  position: "absolute",
                  right: 12,
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  fontSize: 16,
                  color: "#64748b",
                }}
              >
                {mostrarSenha ? "ocultar" : "ver"}
              </button>
            </div>
            {forca && (
              <div style={{ marginTop: 6 }}>
                <div
                  style={{
                    height: 4,
                    background: "#ffffff0d",
                    borderRadius: 99,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      height: 4,
                      width: forca.width,
                      background: forca.color,
                      borderRadius: 99,
                      transition: "all 0.3s",
                    }}
                  />
                </div>
                <span
                  style={{
                    fontSize: 11,
                    color: forca.color,
                    marginTop: 3,
                    display: "block",
                  }}
                >
                  Senha {forca.label}
                </span>
              </div>
            )}
          </div>

          {modo === "register" && (
            <div className="login-field">
              <label>CONFIRMAR SENHA</label>
              <div className="login-input-wrap">
                <span className="login-input-icon">🔒</span>
                <input
                  type={mostrarConfirmar ? "text" : "password"}
                  name="confirmarSenha"
                  placeholder="Repita sua senha"
                  value={form.confirmarSenha}
                  onChange={handleChange}
                  required
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setMostrarConfirmar(!mostrarConfirmar)}
                  style={{
                    position: "absolute",
                    right: 12,
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    fontSize: 16,
                    color: "#64748b",
                  }}
                >
                  {mostrarConfirmar ? "ocultar" : "ver"}
                </button>
              </div>
              {form.confirmarSenha && (
                <span
                  style={{
                    fontSize: 11,
                    marginTop: 3,
                    display: "block",
                    color:
                      form.senha === form.confirmarSenha
                        ? "#10b981"
                        : "#ef4444",
                  }}
                >
                  {form.senha === form.confirmarSenha
                    ? "✅ Senhas coincidem"
                    : "❌ Senhas não coincidem"}
                </span>
              )}
            </div>
          )}

          {modo === "register" && (
            <div className="login-field">
              <label>TIPO DE CONTA</label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {[
                  ["aluno", "🏋️ Aluno", "Uso o app para mim"],
                  ["profissional", "💼 Profissional", "Personal / nutri"],
                ].map(([id, rotulo, sub]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTipoConta(id)}
                    style={{
                      textAlign: "left",
                      padding: "10px 12px",
                      borderRadius: 12,
                      cursor: "pointer",
                      background: tipoConta === id ? "rgba(99,102,241,0.16)" : "#1f2533",
                      border: `1px solid ${tipoConta === id ? "#6366f1" : "rgba(255,255,255,0.08)"}`,
                      color: "#f8fafc",
                    }}
                  >
                    <div style={{ fontSize: 14, fontWeight: 700 }}>{rotulo}</div>
                    <div style={{ fontSize: 11, color: "#7c879b", marginTop: 2 }}>{sub}</div>
                  </button>
                ))}
              </div>
              {tipoConta === "profissional" && (
                <span style={{ fontSize: 11, color: "#7c879b", marginTop: 6, display: "block" }}>
                  Você usa o app normalmente e ganha a aba Alunos, com um código para seus alunos se conectarem.
                </span>
              )}
            </div>
          )}

          {erro && <div className="login-erro">⚠️ {erro}</div>}
          {sucesso && <div className="login-sucesso">✅ {sucesso}</div>}

          <button type="submit" disabled={loading} className="login-btn">
            {loading ? (
              <span className="login-btn-loading">
                <span className="login-spinner" />
                Aguarde...
              </span>
            ) : modo === "login" ? (
              "▶ Entrar"
            ) : (
              "🧱 Criar Conta"
            )}
          </button>
          {modo === "login" && (
            <div style={{ textAlign: "center", marginTop: 8 }}>
              {resetSent ? (
                <span style={{ color: "#10b981", fontSize: 13 }}>
                  ✅ E-mail enviado! Verifique sua caixa de entrada.
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={resetLoading}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#64748b",
                    fontSize: 13,
                    cursor: "pointer",
                    textDecoration: "underline",
                    padding: 0,
                  }}
                >
                  {resetLoading ? "Enviando..." : "Esqueci minha senha"}
                </button>
              )}
            </div>
          )}
        </form>

        <div className="login-divider">
          <span>ou</span>
        </div>

        <button
          className="login-switch"
          onClick={() => {
            setModo(modo === "login" ? "register" : "login");
            setErro("");
            setSucesso("");
            setForm((prev) => ({
              email: prev.email,
              senha: "",
              confirmarSenha: "",
            }));
          }}
        >
          {modo === "login"
            ? "Não tem conta? Criar conta →"
            : "← Já tenho conta"}
        </button>

        <p className="login-footer">Construa hábitos. Forje resultados. 🔥</p>
        <a
          href={`${SITE_URL}/privacidade`}
          target="_blank"
          rel="noreferrer"
          style={{ display: "block", textAlign: "center", fontSize: 12, color: "#475569", margin: "4px 0 10px" }}
        >
          Política de privacidade
        </a>
        <PoweredNukze />
      </div>
    </div>
  );
}
