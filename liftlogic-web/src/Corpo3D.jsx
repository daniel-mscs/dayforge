import React, { useEffect, useMemo, useRef, useState } from "react";
import { Rotate3d } from "lucide-react";
import { PARTES, gerarCorpo } from "./lib/corpo3d";
import { criarCena } from "./lib/desenharCorpo";
import { CAMPOS_MEDIDA, fmtCm } from "./lib/medidas";

const CORES = Object.fromEntries(CAMPOS_MEDIDA.map((c) => [c.id, c.cor]));
const ESQ = ["biceps", "coxa", "panturrilha"];
const DIR = ["peito", "cintura", "quadril"];

// Corpo em 3D com cada medida marcada no lugar. Arrastar gira; tocar escolhe.
// `antes` são as medidas pra mostrar a diferença embaixo de cada número
export default function Corpo3D({ sexo, alturaCm, medidas, antes, sel, onSel, aviso }) {
  const sx = sexo === "F" ? "F" : "M";
  const h = Number(alturaCm);
  const altura = h >= 120 && h <= 230 ? h : sx === "F" ? 163 : 175;
  const chave = PARTES.map((p) => Number(medidas?.[p]) || 0).join();
  const corpo = useMemo(() => {
    const v = chave.split(",").map(Number);
    return gerarCorpo(Object.fromEntries(PARTES.map((p, i) => [p, v[i]])), sx, altura);
  }, [chave, sx, altura]);

  const caixa = useRef(null), tela = useRef(null), cena = useRef(null);
  const linhas = useRef({}), rotulos = useRef({}), giro = useRef(0.35), selRef = useRef(sel), pinta = useRef(() => {});
  const [sem3d, setSem3d] = useState(false);

  useEffect(() => {
    const canvas = tela.current;
    let quadro = 0, vivo = true;
    const pintar = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        if (!vivo || !cena.current) return;
        cena.current.pintar(giro.current, CORES, selRef.current);
        const area = caixa.current.getBoundingClientRect(), cv = canvas.getBoundingClientRect();
        PARTES.forEach((p) => {
          const l = linhas.current[p], r = rotulos.current[p]?.getBoundingClientRect();
          const esq = ESQ.includes(p);
          const alvo = cena.current.ponta(p, giro.current, esq ? -1 : 1);
          if (!l || !r || !alvo) return;
          l.setAttribute("x1", (esq ? r.right : r.left) - area.left);
          l.setAttribute("y1", r.top + r.height / 2 - area.top);
          l.setAttribute("x2", cv.left - area.left + (alvo[0] / 100) * cv.width);
          l.setAttribute("y2", cv.top - area.top + (alvo[1] / 100) * cv.height);
        });
      });
    };
    pinta.current = pintar;
    const iniciar = () => {
      cena.current = criarCena(canvas);
      setSem3d(!cena.current);
    };
    iniciar();
    // O Android pode tomar a placa de vídeo do app em segundo plano
    const perdeu = (e) => e.preventDefault();
    const voltou = () => { iniciar(); cena.current?.carregar(canvas.corpo); pintar(); };
    canvas.addEventListener("webglcontextlost", perdeu);
    canvas.addEventListener("webglcontextrestored", voltou);
    const ro = new ResizeObserver(pintar);
    ro.observe(caixa.current);

    // Entra girando de leve, pra mostrar que é 3D
    let entrada = 0;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t0 = performance.now();
      const passo = (t) => {
        const k = Math.min(1, (t - t0) / 1100);
        giro.current = 0.35 - 1.5 * (1 - k) ** 3;
        pintar();
        if (k < 1 && vivo) entrada = requestAnimationFrame(passo);
      };
      entrada = requestAnimationFrame(passo);
    }
    let x0 = null;
    const desce = (e) => { cancelAnimationFrame(entrada); x0 = e.clientX; canvas.setPointerCapture?.(e.pointerId); };
    const move = (e) => { if (x0 === null) return; giro.current += (e.clientX - x0) * 0.012; x0 = e.clientX; pintar(); };
    const solta = () => { x0 = null; };
    canvas.addEventListener("pointerdown", desce);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", solta);
    canvas.addEventListener("pointercancel", solta);
    return () => {
      vivo = false;
      cancelAnimationFrame(quadro);
      cancelAnimationFrame(entrada);
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", perdeu);
      canvas.removeEventListener("webglcontextrestored", voltou);
      canvas.removeEventListener("pointerdown", desce);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", solta);
      canvas.removeEventListener("pointercancel", solta);
      cena.current?.fechar();
      cena.current = null;
    };
  }, []);

  useEffect(() => {
    tela.current.corpo = corpo;
    cena.current?.carregar(corpo);
    pinta.current();
  }, [corpo]);
  useEffect(() => {
    selRef.current = sel;
    pinta.current();
  }, [sel]);

  const rotulo = (p) => {
    const c = CAMPOS_MEDIDA.find((x) => x.id === p);
    const v = Number(medidas?.[p]) || 0, a = Number(antes?.[p]) || 0;
    const dif = v && a ? Math.round((v - a) * 10) / 10 : null;
    const Tag = onSel ? "button" : "div";
    return (
      <Tag
        key={p}
        ref={(el) => { rotulos.current[p] = el; }}
        className="corpo-rotulo"
        style={{ "--cor": c.cor }}
        {...(onSel ? { type: "button", "aria-pressed": sel === p, onClick: () => onSel(p) } : {})}
      >
        <span>{c.label}</span>
        <b>{v ? fmtCm(v) : "—"}{v ? <small> cm</small> : null}</b>
        <i>{dif === null ? "\u00a0" : dif === 0 ? "igual" : `${dif > 0 ? "+" : "−"}${fmtCm(Math.abs(dif))}`}</i>
      </Tag>
    );
  };

  return (
    <div className="corpo3d" ref={caixa}>
      <svg className="corpo-linhas" aria-hidden="true">
        {!sem3d && PARTES.map((p) => <line key={p} ref={(el) => { linhas.current[p] = el; }} stroke={CORES[p]} strokeWidth={sel === p ? 1.6 : 1} opacity={!sel || sel === p ? 0.9 : 0.3} />)}
      </svg>
      <div className="corpo-coluna">{ESQ.map(rotulo)}</div>
      <div className="corpo-meio">
        <canvas ref={tela} role="img" aria-label="Corpo em 3D feito com as suas medidas. Arraste pra girar." />
        {sem3d ? <span className="corpo-dica">Este aparelho não mostra o corpo em 3D</span> : <span className="corpo-dica"><Rotate3d size={13} /> {aviso || "Arraste pra girar"}</span>}
      </div>
      <div className="corpo-coluna">{DIR.map(rotulo)}</div>
    </div>
  );
}
