import React, { useState } from "react";
import { toast } from "../lib/toast";
import { useTravado } from "../lib/useTravado";
import { CATEGORIAS, GRUPOS, REGRAS_PRONTAS, fmtBRL, grupoDaCategoria, nomeMes, num, paraCampo, r2, rendaDaRegra, soma } from "../lib/financas";
import { Barra, Bloco, Botao, Campo, COR, Ponto, Valor, Vazio } from "./ui";

// Quanto foi pra cada parte da regra no mês. `onGrupo` abre o detalhe
export function Distribuicao({ m, regra, onGrupo }) {
  const renda = rendaDaRegra(m, regra);
  if (renda <= 0) return <Vazio>Lance sua renda do mês em Entradas pra eu comparar com a regra.</Vazio>;
  return GRUPOS.map((g) => {
    const meta = r2((renda * regra[g.id]) / 100);
    const usado = m.grupos[g.id];
    const futuro = g.id === "futuro";
    const bom = futuro ? usado >= meta : usado <= meta;
    const resto = fmtBRL(Math.abs(meta - usado));
    const Tag = onGrupo ? "button" : "div";
    return (
      <Tag key={g.id} {...(onGrupo ? { type: "button", onClick: () => onGrupo(g) } : {})} style={{ display: "block", width: "100%", background: "none", border: "none", padding: "9px 0", textAlign: "left", cursor: onGrupo ? "pointer" : undefined }}>
        <span style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: COR.txt, fontWeight: 600, marginBottom: 6, gap: 8 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}><Ponto cor={g.cor} /> {g.nome}</span>
          <span style={{ fontWeight: 700, whiteSpace: "nowrap" }}>{fmtBRL(usado)}</span>
        </span>
        <Barra altura={10} total={Math.max(meta, usado)} partes={[{ v: usado, cor: g.cor, nome: g.nome }]} />
        <span style={{ display: "block", fontSize: 12, color: COR.sub, marginTop: 5 }}>
          {Math.round((usado / renda) * 100)}% da renda, alvo {regra[g.id]}% ({fmtBRL(meta)}).{" "}
          <b style={{ color: bom ? "#34d399" : futuro ? COR.aviso : COR.ruim }}>
            {futuro ? (bom ? "✓ Meta batida" : `Falta guardar ${resto}`) : bom ? `✓ Ainda cabem ${resto}` : `⚠ Passou ${resto}`}
          </b>
        </span>
      </Tag>
    );
  });
}

const DONA = "propria";

export default function Regras({ fin, m, i }) {
  const { regra } = fin;
  const metaGuardada = Number(fin.config.meta_investimento_mensal) || 0;
  const [r, setR] = useState({ essenciais: regra.essenciais, desejos: regra.desejos, futuro: regra.futuro, mapa: regra.mapa || {} });
  const [renda, setRenda] = useState(regra.rendaRef ? paraCampo(regra.rendaRef) : "");
  const [meta, setMeta] = useState(metaGuardada ? paraCampo(metaGuardada) : "");
  const nome = `${r.essenciais}/${r.desejos}/${r.futuro}`;
  const [propria, setPropria] = useState(!REGRAS_PRONTAS.some((x) => x.nome === nome));
  const total = soma(GRUPOS, (g) => r[g.id]);
  const nova = { ...regra, ...r, rendaRef: num(renda) > 0 ? num(renda) : null };
  const base = rendaDaRegra(m, nova);
  const mudou = nova.rendaRef !== (regra.rendaRef || null) || num(meta) !== metaGuardada || GRUPOS.some((g) => r[g.id] !== regra[g.id]) || JSON.stringify(r.mapa) !== JSON.stringify(regra.mapa || {});

  const [salvar, salvando] = useTravado(async () => {
    if (total !== 100) return toast(`A soma tem que dar 100%. Está em ${total}%.`, "error");
    if (!(await fin.salvarRegra(nova))) return;
    if (num(meta) !== metaGuardada && !(await fin.salvarMetaInvest(num(meta)))) return;
    toast("Regras salvas!", "success");
  });

  return (
    <>
      <Bloco titulo="Sua regra" dica="Escolha a divisão e compare com o que você gasta de verdade.">
        <div className="fin-regra-campos">
          <Campo nome="Modelo de divisão">
            <select
              aria-label="Modelo de divisão" value={propria ? DONA : nome}
              onChange={(e) => {
                const pronta = REGRAS_PRONTAS.find((x) => x.nome === e.target.value);
                setPropria(!pronta);
                if (pronta) setR({ ...r, ...pronta.v });
              }}
            >
              {REGRAS_PRONTAS.map((x) => <option key={x.nome} value={x.nome}>{x.nome.replaceAll("/", " / ")} · {x.desc}</option>)}
              <option value={DONA}>Do meu jeito</option>
            </select>
          </Campo>
          <Campo nome="Renda de referência" dica={`Vazio: usa a renda de cada mês (${nomeMes(i)}: ${fmtBRL(m.renda)}).`}><Valor value={renda} onChange={setRenda} /></Campo>
          <Campo nome="Meta de aporte por mês"><Valor value={meta} onChange={setMeta} /></Campo>
        </div>
        <Botao style={{ marginTop: 14 }} disabled={salvando || !mudou || total !== 100} onClick={salvar}>{total !== 100 ? `A soma está em ${total}%` : mudou ? "Salvar regras" : "Regras salvas"}</Botao>
      </Bloco>

      <div className="fin-regra-cards">
        {GRUPOS.map((g) => (
          <Bloco key={g.id}>
            <div style={{ fontSize: 13, color: COR.sub }}>{g.nome}</div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, margin: "6px 0" }}>
              <b style={{ fontSize: 26, color: COR.txt }}>{r[g.id]}%</b>
              {propria && (
                <span style={{ display: "flex", gap: 6 }}>
                  <Botao pequeno tipo="leve" aria-label={`Menos ${g.nome}`} onClick={() => setR({ ...r, [g.id]: Math.max(0, r[g.id] - 5) })}>−</Botao>
                  <Botao pequeno tipo="leve" aria-label={`Mais ${g.nome}`} onClick={() => setR({ ...r, [g.id]: Math.min(100, r[g.id] + 5) })}>+</Botao>
                </span>
              )}
            </div>
            <div style={{ fontSize: 13, color: COR.txt2, marginBottom: 10 }}>{fmtBRL((base * r[g.id]) / 100)} por mês</div>
            <Barra altura={8} total={100} partes={[{ v: r[g.id], cor: g.cor, nome: g.nome }]} />
          </Bloco>
        ))}
      </div>

      <Bloco titulo={`O que aconteceu em ${nomeMes(i)}`}>
        <Distribuicao m={m} regra={{ ...regra, ...r, rendaRef: nova.rendaRef }} />
      </Bloco>

      <Bloco titulo="O que é essencial pra você" dica="Toque pra trocar e depois salve. Contas do mês sempre contam como essenciais e aportes sempre como futuro.">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {CATEGORIAS.map((c) => {
            const on = grupoDaCategoria(c, r) === "essenciais";
            return (
              <button key={c} type="button" aria-pressed={on} onClick={() => setR({ ...r, mapa: { ...r.mapa, [c]: on ? "desejos" : "essenciais" } })} style={{ minHeight: 36, padding: "0 12px", borderRadius: 99, border: `1px solid ${on ? "#818cf8" : COR.borda}`, background: on ? "#6366f1" : COR.campo, color: on ? "#fff" : COR.txt2, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                {on ? "✓ " : ""}{c}
              </button>
            );
          })}
        </div>
      </Bloco>
    </>
  );
}
