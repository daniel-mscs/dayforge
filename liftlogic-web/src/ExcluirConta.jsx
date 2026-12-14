import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Trash2 } from "lucide-react";
import { supabase } from "./lib/supabase";

// Exclusão de conta (exigência da Google Play): apaga todos os dados do
// usuário e a conta de login, pela função excluir_minha_conta() do banco
// (supabase/excluir_conta.sql).
export async function excluirMinhaConta() {
  const { error } = await supabase.rpc("excluir_minha_conta");
  if (error) throw error;
  await supabase.auth.signOut().catch(() => {});
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith("df_") || k.startsWith("dayforge"))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    /* sem localStorage */
  }
}

export default function ExcluirConta({ onExcluida, style }) {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const confirmar = async () => {
    setEnviando(true);
    setErro("");
    try {
      await excluirMinhaConta();
      setAberto(false);
      onExcluida?.();
    } catch (e) {
      setErro(
        "Não consegui excluir agora (" +
          (e?.message || "erro desconhecido") +
          "). Tente de novo em instantes.",
      );
    }
    setEnviando(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setAberto(true);
          setTexto("");
          setErro("");
        }}
        style={{
          width: "100%",
          padding: 12,
          borderRadius: 10,
          border: "none",
          background: "transparent",
          color: "#94a3b8",
          fontSize: 13,
          fontWeight: 600,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          ...style,
        }}
      >
        <Trash2 size={14} /> Excluir minha conta
      </button>

      {aberto &&
        createPortal(
        <div
          onClick={() => !enviando && setAberto(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10050,
            background: "rgba(0,0,0,0.78)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            role="dialog"
            aria-label="Excluir conta"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 400,
              background: "#151a24",
              border: "1px solid #ef444433",
              borderRadius: 16,
              padding: 20,
              color: "#e2e8f0",
            }}
          >
            <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 8 }}>
              Excluir conta para sempre?
            </div>
            <p style={{ fontSize: 13, color: "#94a3b8", lineHeight: 1.55 }}>
              Isso apaga sua conta e <b>todos</b> os seus dados do DayForge:
              treinos, histórico de cargas, dieta, peso e medidas, sono, rotina,
              metas, finanças, RPG e notas. Não dá para desfazer.
            </p>
            <p style={{ fontSize: 13, color: "#94a3b8", margin: "12px 0 6px" }}>
              Para confirmar, digite <b style={{ color: "#f87171" }}>EXCLUIR</b>:
            </p>
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              autoCapitalize="characters"
              placeholder="EXCLUIR"
              style={{ width: "100%", boxSizing: "border-box" }}
            />
            {erro && (
              <div style={{ fontSize: 12, color: "#f87171", marginTop: 8 }}>
                {erro}
              </div>
            )}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 8,
                marginTop: 14,
              }}
            >
              <button
                type="button"
                disabled={enviando}
                onClick={() => setAberto(false)}
                style={{
                  padding: 12,
                  borderRadius: 10,
                  border: "none",
                  background: "#1f2533",
                  color: "#cbd5e1",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={texto.trim().toUpperCase() !== "EXCLUIR" || enviando}
                onClick={confirmar}
                style={{
                  padding: 12,
                  borderRadius: 10,
                  border: "none",
                  background:
                    texto.trim().toUpperCase() === "EXCLUIR"
                      ? "#dc2626"
                      : "#3a1a1a",
                  color: "#fff",
                  fontWeight: 800,
                  cursor: "pointer",
                  opacity: enviando ? 0.6 : 1,
                }}
              >
                {enviando ? "Excluindo..." : "Excluir"}
              </button>
            </div>
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}
