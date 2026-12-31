import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { X, Trash2 } from "lucide-react";
import { chavePessoa, ehSobra, fmtBRL, limparPessoa, nomeMes, r2, soma } from "../lib/financas";

export const COR = {
  txt: "#f8fafc", txt2: "#cbd5e1", sub: "#94a3b8", fraco: "#7c879b",
  meu: "#6366f1", outros: "#d97706", bom: "#10b981", ruim: "#f87171", aviso: "#fbbf24",
  trilho: "#ffffff12", campo: "#1f2533", borda: "#ffffff14",
};

const cartaoEstilo = {
  background: "linear-gradient(155deg, #181d28, #12161e)",
  border: "1px solid #ffffff10",
  borderRadius: 16,
  padding: 16,
};

export function Bloco({ titulo, dica, acao, children, style }) {
  return (
    <section style={{ ...cartaoEstilo, ...style }}>
      {(titulo || acao) && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: dica ? 2 : 12 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: COR.txt }}>{titulo}</h3>
          {acao}
        </div>
      )}
      {dica && <p style={{ margin: "0 0 12px", fontSize: 12, color: COR.sub, lineHeight: 1.45 }}>{dica}</p>}
      {children}
    </section>
  );
}

export function Botao({ children, onClick, cor = "#6366f1", tipo = "cheio", pequeno, disabled, style, ...p }) {
  const t = {
    cheio: { background: cor, color: "#fff", border: "1px solid transparent" },
    leve: { background: `${cor}1f`, color: COR.txt, border: `1px solid ${cor}66` },
    texto: { background: "transparent", color: COR.sub, border: "1px solid transparent" },
  }[tipo];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        ...t,
        borderRadius: 10,
        fontSize: pequeno ? 12 : 14,
        fontWeight: 700,
        minHeight: pequeno ? 36 : 46,
        padding: pequeno ? "0 12px" : "0 16px",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        cursor: "pointer",
        whiteSpace: "nowrap",
        opacity: disabled ? 0.5 : 1,
        ...style,
      }}
      {...p}
    >
      {children}
    </button>
  );
}

export function Chips({ opcoes, valor, onChange, rolar, style }) {
  return (
    <div
      style={{
        display: "flex", gap: 6, flexWrap: rolar ? "nowrap" : "wrap",
        overflowX: rolar ? "auto" : "visible", scrollbarWidth: "none", ...style,
      }}
    >
      {opcoes.map((o) => {
        const on = o.id === valor;
        return (
          <button
            type="button"
            key={String(o.id)}
            aria-pressed={on}
            onClick={() => onChange(o.id)}
            style={{
              flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
              minHeight: 36, padding: "0 12px", borderRadius: 99, fontSize: 12, fontWeight: 700,
              background: on ? "#6366f1" : COR.campo, color: on ? "#fff" : COR.txt2,
              border: `1px solid ${on ? "#818cf8" : COR.borda}`, cursor: "pointer",
            }}
          >
            {o.cor && <Ponto cor={o.cor} />}
            {o.nome}
          </button>
        );
      })}
    </div>
  );
}

export const Ponto = ({ cor, t = 9 }) => (
  <span style={{ width: t, height: t, borderRadius: 3, background: cor, flexShrink: 0, display: "inline-block" }} />
);

// Barra única com 2px de respiro entre os pedaços
export function Barra({ partes, total, altura = 10 }) {
  const t = total || partes.reduce((s, p) => s + p.v, 0);
  return (
    <div style={{ display: "flex", gap: 2, height: altura, borderRadius: 4, background: COR.trilho, overflow: "hidden" }}>
      {t > 0 &&
        partes.filter((p) => p.v > 0).map((p, i) => (
          <div key={i} title={p.nome} style={{ width: `${Math.min(100, (p.v / t) * 100)}%`, minWidth: 3, background: p.cor, borderRadius: 3 }} />
        ))}
    </div>
  );
}

// A sobra do mês anterior na lista de entradas, quando não foi lançada à mão
export function LinhaSobra({ m }) {
  if (!m.sobraAuto) return null;
  const lancada = m.entradas.some((e) => ehSobra(e.nome));
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 52 }}>
      <span style={{ fontSize: 14, fontWeight: 600, color: COR.txt }}>
        {lancada ? "Acerto do saldo" : `${m.sobraAuto > 0 ? "Sobra" : "Faltou"} de ${nomeMes(m.i - 1)}`}
        <span style={{ display: "block", fontSize: 12, fontWeight: 400, color: COR.sub, marginTop: 2 }}>Vem sozinha do mês anterior</span>
      </span>
      <b style={{ fontSize: 14, whiteSpace: "nowrap", color: m.sobraAuto < 0 ? COR.ruim : "#34d399" }}>{m.sobraAuto < 0 ? "− " : "+ "}{fmtBRL(Math.abs(m.sobraAuto))}</b>
    </div>
  );
}

// O que é meu e o que é de cada um na fatura
export function Divisao({ total, partes }) {
  const meu = r2(total - soma(partes, (p) => p.valor));
  return (
    <>
      <Barra altura={12} partes={[{ v: meu, cor: COR.meu, nome: "Meu" }, ...partes.map((p) => ({ v: p.valor, cor: COR.outros, nome: p.nome }))]} />
      <div style={{ marginTop: 8 }}>
        <Par nome={<><Ponto cor={COR.meu} /> <b style={{ color: COR.txt }}>Meu</b></>} valor={fmtBRL(meu)} />
        {partes.map((p) => <Par key={p.chave} nome={<><Ponto cor={COR.outros} /> {p.nome}{p.recebido > 0 && <span style={{ color: COR.sub, fontSize: 12 }}>já pagou {fmtBRL(p.recebido)}</span>}</>} valor={fmtBRL(p.valor)} />)}
      </div>
    </>
  );
}

export function Campo({ nome, children, dica }) {
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ fontSize: 12, color: COR.sub, fontWeight: 600, marginBottom: 6 }}>{nome}</div>
      {children}
      {dica && <div style={{ fontSize: 12, color: COR.sub, marginTop: 6, lineHeight: 1.45 }}>{dica}</div>}
    </div>
  );
}

export function Valor({ value, onChange, id, autoFocus, placeholder = "0,00", grande, onEnter }) {
  return (
    <div style={{ position: "relative" }}>
      <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: COR.sub, fontWeight: 700, fontSize: grande ? 18 : 14 }}>
        R$
      </span>
      <input
        id={id}
        aria-label="Valor em reais"
        inputMode="decimal"
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))}
        onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
        style={{ paddingLeft: grande ? 50 : 42, ...(grande ? { fontSize: 24, fontWeight: 800, height: 58 } : {}) }}
      />
    </div>
  );
}

export function Marcar({ checked, onChange, children }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12, minHeight: 32, fontSize: 13, color: COR.txt2, cursor: "pointer", lineHeight: 1.4 }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

// Escolher de quem é: eu, alguém já usado ou um nome novo
export function QuemE({ valor, onChange, pessoas, semEu, eu = "Meu", exemplo = "Nome (ex: Mãe)" }) {
  const conhecida = pessoas.find((p) => chavePessoa(p) === chavePessoa(valor));
  const [novo, setNovo] = React.useState(semEu ? pessoas.length === 0 : !!valor && !conhecida);
  return (
    <>
      <Chips
        valor={novo ? "__novo" : valor ? conhecida || "" : semEu ? "" : "__eu"}
        onChange={(v) => {
          setNovo(v === "__novo");
          onChange(v === "__eu" || v === "__novo" ? "" : v);
        }}
        opcoes={[
          ...(semEu ? [] : [{ id: "__eu", nome: eu }]),
          ...pessoas.map((p) => ({ id: p, nome: p })),
          { id: "__novo", nome: "+ Outra pessoa" },
        ]}
      />
      {novo && (
        <input
          placeholder={exemplo}
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          onBlur={(e) => onChange(limparPessoa(e.target.value))}
          style={{ marginTop: 8 }}
        />
      )}
    </>
  );
}

export function Folha({ titulo, sub, onFechar, children, rodape }) {
  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = antes;
      window.removeEventListener("keydown", esc);
    };
  }, [onFechar]);
  return createPortal(
    <div
      onClick={onFechar}
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}
    >
      <div
        role="dialog"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%", maxWidth: 520, height: "min(88dvh, 700px)", display: "flex", flexDirection: "column",
          background: "#161b26", border: "1px solid #ffffff14", borderBottom: "none", borderRadius: "20px 20px 0 0",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "16px 18px 10px" }}>
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: COR.txt }}>{titulo}</h2>
            {sub && <div style={{ fontSize: 12, color: COR.sub, marginTop: 2 }}>{sub}</div>}
          </div>
          <button type="button" aria-label="Fechar" onClick={onFechar} style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 12, border: "none", background: COR.campo, color: COR.txt2, display: "grid", placeItems: "center", cursor: "pointer" }}>
            <X size={18} />
          </button>
        </div>
        <div style={{ overflowY: "auto", scrollbarGutter: "stable", overscrollBehavior: "contain", padding: "0 18px 18px", flex: 1, minHeight: 0 }}>{children}</div>
        {rodape && (
          <div style={{ padding: "12px 18px calc(14px + env(safe-area-inset-bottom))", borderTop: "1px solid #ffffff10", display: "flex", gap: 8 }}>
            {rodape}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

export const Lixeira = ({ nome, onClick }) => (
  <button type="button" aria-label={`Apagar ${nome}`} onClick={onClick} style={{ width: 40, height: 44, flexShrink: 0, marginRight: -8, background: "none", border: "none", color: "#f87171", display: "grid", placeItems: "center", cursor: "pointer" }}>
    <Trash2 size={17} />
  </button>
);

// Linha de lançamento: ícone, nome, detalhe e valor. Toque abre.
export function Linha({ icone, cor, nome, detalhe, valor, corValor, extra, onClick, marcado, apagado, onApagar }) {
  const linha = (
    <button
      type="button"
      onClick={onClick}
      style={{
        width: "100%", display: "flex", alignItems: "center", gap: 12, minHeight: 56, padding: "8px 0", textAlign: "left",
        background: marcado ? "#6366f122" : "transparent", border: "none", borderTop: "1px solid #ffffff0a",
        cursor: onClick ? "pointer" : "default", opacity: apagado ? 0.6 : 1,
      }}
    >
      {icone && (
        <span style={{ width: 34, height: 34, borderRadius: 10, background: `${cor || "#64748b"}22`, color: cor || COR.sub, display: "grid", placeItems: "center", flexShrink: 0 }}>
          {icone}
        </span>
      )}
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 14, fontWeight: 600, color: COR.txt, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nome}</span>
        {detalhe && <span style={{ display: "block", fontSize: 12, color: COR.sub, marginTop: 2, lineHeight: 1.35 }}>{detalhe}</span>}
      </span>
      <span style={{ textAlign: "right", flexShrink: 0 }}>
        <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: corValor || COR.txt, fontVariantNumeric: "tabular-nums" }}>{valor}</span>
        {extra && <span style={{ display: "block", fontSize: 11, color: COR.sub, marginTop: 2 }}>{extra}</span>}
      </span>
    </button>
  );
  if (!onApagar) return linha;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
      <div style={{ flex: 1, minWidth: 0 }}>{linha}</div>
      <Lixeira nome={nome} onClick={onApagar} />
    </div>
  );
}

export function Etiqueta({ children, cor = COR.outros }) {
  return (
    <span style={{ display: "inline-block", fontSize: 11, fontWeight: 700, color: COR.txt, background: `${cor}40`, borderRadius: 6, padding: "1px 7px" }}>
      {children}
    </span>
  );
}

export function Par({ nome, valor, cor, forte, onClick }) {
  const E = onClick ? "button" : "div";
  return (
    <E
      {...(onClick ? { type: "button", onClick } : {})}
      style={{ width: "100%", background: "none", border: "none", padding: "7px 0", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, fontSize: 13, color: COR.txt2, textAlign: "left", cursor: onClick ? "pointer" : "default" }}
    >
      <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>{nome}</span>
      <span style={{ fontWeight: forte ? 800 : 700, color: cor || COR.txt, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{valor}</span>
    </E>
  );
}

export const Vazio = ({ children }) => (
  <p style={{ textAlign: "center", color: COR.sub, fontSize: 13, margin: "12px 0", lineHeight: 1.5 }}>{children}</p>
);
