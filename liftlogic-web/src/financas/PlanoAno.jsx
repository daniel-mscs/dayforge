import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { toast } from "../lib/toast";
import { askConfirm } from "../lib/confirm";
import { useTravado } from "../lib/useTravado";
import { MESES, fmtBRL, gerarUUID, num, paraCampo, r2, soma } from "../lib/financas";
import {
  SAIDAS, SUGESTOES, TIPOS_PLANO, anoInicial, calcularPlano, quando, rascunhoDoAno, realDoAno, totalLinha, valoresIguais,
} from "../lib/planoAno";
import { Barra, Bloco, Botao, Campo, Chips, COR, Folha, Linha, Marcar, Par, Ponto, Valor, Vazio } from "./ui";

const curto = (v) => Math.round(v).toLocaleString("pt-BR");
const pct = (v, t) => (t > 0 ? Math.round((v / t) * 100) : 0);
const TODOS = MESES.map((_, m) => m);

export default function PlanoAno({ fin, idxHoje }) {
  const { d, planos, regra, colunas } = fin;
  const [ano, setAno] = useState(() => anoInicial(idxHoje));
  const [linha, setLinha] = useState(null);
  const [saldo, setSaldo] = useState(null);
  const [mesSel, setMesSel] = useState(null);
  const plano = planos[ano] || { saldo: 0, linhas: [] };
  const c = useMemo(() => calcularPlano(planos[ano]), [planos, ano]);
  const real = useMemo(() => realDoAno(d, ano, idxHoje, regra), [d, ano, idxHoje, regra]);
  const temPlano = plano.linhas.length > 0;
  const anterior = planos[ano - 1]?.linhas?.length ? calcularPlano(planos[ano - 1]) : null;
  const anos = Object.keys(planos).filter((a) => planos[a]?.linhas?.length).map(Number).sort();
  const mudarAno = (a) => {
    setAno(a);
    setMesSel(null);
  };

  const guardarLinha = async (l) => {
    const existe = plano.linhas.some((x) => x.id === l.id);
    const linhas = existe ? plano.linhas.map((x) => (x.id === l.id ? l : x)) : [...plano.linhas, l];
    return fin.salvarPlano(ano, { ...plano, linhas });
  };
  const [comecar, comecando] = useTravado(async (origem) => {
    const linhas =
      origem === "anterior"
        ? planos[ano - 1].linhas.map((l) => ({ ...l, id: gerarUUID() }))
        : rascunhoDoAno(d, ano, idxHoje, regra, gerarUUID);
    if (!linhas.length) return toast("Ainda não tenho lançamentos pra montar o rascunho.", "error");
    const inicial = origem === "anterior" ? anterior.final : plano.saldo;
    if (await fin.salvarPlano(ano, { saldo: inicial, linhas })) toast("Pronto. Agora ajuste os valores.", "success");
  });
  const salvarSaldo = async () => {
    if (await fin.salvarPlano(ano, { ...plano, saldo: r2(num(saldo)) })) setSaldo(null);
  };

  const sel = mesSel ?? c.apertado.m;
  const x = c.meses[sel];
  const maior = Math.max(1, ...c.meses.map((q) => Math.abs(q.sobra)));
  const temNegativo = c.vermelhos.length > 0;
  const seta = { width: 44, height: 44, background: "none", border: "none", color: "#a5b4fc", display: "grid", placeItems: "center", cursor: "pointer" };

  return (
    <>
      <Bloco>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "-6px -8px 6px" }}>
          <button type="button" aria-label="Ano anterior" style={seta} onClick={() => mudarAno(ano - 1)}><ChevronLeft size={20} /></button>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: COR.txt }}>Plano de {ano}</h3>
          <button type="button" aria-label="Próximo ano" style={seta} onClick={() => mudarAno(ano + 1)}><ChevronRight size={20} /></button>
        </div>
        {temPlano ? (
          <>
            <div style={{ fontSize: 13, color: COR.sub }}>{c.sobra < 0 ? "Vai faltar no ano" : "Sobra no ano"}</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: c.sobra < 0 ? COR.ruim : COR.txt, letterSpacing: "-0.02em" }}>{fmtBRL(Math.abs(c.sobra))}</div>
            <p style={{ margin: "2px 0 10px", fontSize: 13, color: COR.txt2, lineHeight: 1.45 }}>
              {c.sobra < 0 ? "Os gastos e o que você quer guardar passam do que entra." : `Em média ${fmtBRL(c.sobra / 12)} por mês, já com tudo pago e guardado.`}
            </p>
            <Par nome="Entra" valor={fmtBRL(c.entra)} />
            <Par nome="Gastos" valor={`− ${fmtBRL(c.gasto)}`} />
            <Par nome="Guardar e investir" valor={`− ${fmtBRL(c.futuro)}`} />
            <Par nome={<>Já tenho no começo do ano <Pencil size={13} /></>} valor={fmtBRL(c.saldo)} onClick={() => setSaldo(c.saldo ? String(c.saldo).replace(".", ",") : "")} />
            <div style={{ borderTop: "1px solid #ffffff14", marginTop: 4, paddingTop: 4 }}>
              <Par forte nome={`Na conta no fim de ${ano}`} valor={fmtBRL(c.final)} cor={c.final < 0 ? COR.ruim : undefined} />
            </div>
          </>
        ) : (
          <>
            <Vazio>Preencha o que entra, o que sai e o que quer guardar. Eu mostro quanto sobra em cada mês e no ano.</Vazio>
            <div style={{ display: "grid", gap: 8 }}>
              <Botao onClick={() => setLinha({ tipo: "entra" })}>Preencher do zero</Botao>
              {anterior && <Botao tipo="leve" disabled={comecando} onClick={() => comecar("anterior")}>Copiar o plano de {ano - 1}</Botao>}
              <Botao tipo="leve" disabled={comecando} onClick={() => comecar("app")}>Começar com o que já lancei</Botao>
            </div>
          </>
        )}
        {!colunas && temPlano && (
          <p style={{ margin: "10px 0 0", fontSize: 12, color: COR.sub, lineHeight: 1.45 }}>
            Por enquanto o plano fica só neste aparelho. Pra ir pra sua conta, rode o arquivo financas_pessoas.sql no Supabase.
          </p>
        )}
      </Bloco>

      {temPlano && (
        <Bloco titulo="Sobra mês a mês" dica="Toque no mês pra ver a conta.">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 2 }}>
            {c.meses.map((q) => {
              const h = `${Math.max(q.sobra ? 3 : 0, (Math.abs(q.sobra) / maior) * 100)}%`;
              const on = q.m === sel;
              return (
                <button
                  key={q.m} type="button" aria-pressed={on} title={`${MESES[q.m]}: ${fmtBRL(q.sobra)}`}
                  aria-label={`${MESES[q.m]}: ${q.sobra < 0 ? "falta" : "sobra"} ${fmtBRL(Math.abs(q.sobra))}`}
                  onClick={() => setMesSel(q.m)}
                  style={{ minWidth: 0, padding: "6px 0", border: "none", borderRadius: 8, background: on ? "#ffffff12" : "none", cursor: "pointer" }}
                >
                  <span style={{ display: "flex", height: 76, alignItems: "flex-end", justifyContent: "center" }}>
                    {q.sobra > 0 && <span style={{ width: "62%", height: h, background: "#0d9f6e", borderRadius: "4px 4px 0 0" }} />}
                  </span>
                  <span style={{ display: "block", height: 1, background: "#ffffff30" }} />
                  {temNegativo && (
                    <span style={{ display: "flex", height: 76, alignItems: "flex-start", justifyContent: "center" }}>
                      {q.sobra < 0 && <span style={{ width: "62%", height: h, background: "#ef4444", borderRadius: "0 0 4px 4px" }} />}
                    </span>
                  )}
                  <span style={{ display: "block", marginTop: 5, fontSize: 11, fontWeight: on ? 800 : 600, color: on ? COR.txt : COR.sub }}>{MESES[q.m].slice(0, 3)}</span>
                </button>
              );
            })}
          </div>
          {c.acaba ? (
            <p style={{ margin: "10px 0 0", fontSize: 13, color: COR.ruim, fontWeight: 700 }}>⚠ O dinheiro acaba em {MESES[c.acaba.m]}: faltam {fmtBRL(-c.acaba.acumulado)} pra fechar o mês.</p>
          ) : temNegativo ? (
            <p style={{ margin: "10px 0 0", fontSize: 13, color: COR.aviso, lineHeight: 1.45 }}>⚠ Gasta mais do que entra em {c.vermelhos.map((q) => MESES[q.m]).join(", ")}. O que sobrou antes cobre.</p>
          ) : null}
          <div style={{ marginTop: 12, borderTop: "1px solid #ffffff10", paddingTop: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: COR.txt }}>{MESES[sel]}{mesSel === null && " (o mês mais apertado)"}</div>
            {TIPOS_PLANO.map((t) => (
              <React.Fragment key={t.id}>
                <Par nome={<><Ponto cor={t.cor} /> {t.titulo}</>} valor={`${t.id === "entra" ? "" : "− "}${fmtBRL(x[t.id])}`} />
                {/* O que só acontece em alguns meses é o que explica o mês diferente */}
                {plano.linhas.filter((l) => l.tipo === t.id && l.valores[sel] > 0 && l.valores.some((v) => !v)).map((l) => (
                  <div key={l.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12, color: COR.sub, padding: "0 0 4px 17px" }}>
                    <span>{l.nome}</span><span>{fmtBRL(l.valores[sel])}</span>
                  </div>
                ))}
              </React.Fragment>
            ))}
            <Par forte nome={x.sobra < 0 ? "Falta no mês" : "Sobra no mês"} valor={fmtBRL(Math.abs(x.sobra))} cor={x.sobra < 0 ? COR.ruim : "#34d399"} />
            <Par nome="Na conta no fim do mês" valor={fmtBRL(x.acumulado)} cor={x.acumulado < 0 ? COR.ruim : undefined} />
          </div>
          <details style={{ marginTop: 6 }}>
            <summary style={{ fontSize: 13, fontWeight: 700, color: "#a5b4fc", minHeight: 36, display: "flex", alignItems: "center", cursor: "pointer" }}>Ver os 12 meses em tabela</summary>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, fontVariantNumeric: "tabular-nums", color: COR.txt2 }}>
              <thead>
                <tr>{["Mês", "Entra", "Gastos", "Guardar", "Sobra", "Na conta"].map((h, n) => <th key={h} style={{ textAlign: n ? "right" : "left", padding: "6px 0", color: COR.sub, fontWeight: 600 }}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {c.meses.map((q) => (
                  <tr key={q.m} style={{ borderTop: "1px solid #ffffff0a" }}>
                    <td style={{ padding: "7px 0" }}>{MESES[q.m].slice(0, 3)}</td>
                    {[q.entra, q.essenciais + q.desejos, q.futuro, q.sobra, q.acumulado].map((v, n) => (
                      <td key={n} style={{ textAlign: "right", color: v < 0 ? COR.ruim : n === 3 ? COR.txt : undefined, fontWeight: n === 3 ? 700 : 400 }}>{curto(v)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </Bloco>
      )}

      {temPlano && c.entra > 0 && (
        <Bloco titulo={`Sua regra ${regra.essenciais}/${regra.desejos}/${regra.futuro} no ano`}>
          {SAIDAS.map((g) => {
            const t = TIPOS_PLANO.find((q) => q.id === g);
            const alvo = r2((c.entra * regra[g]) / 100);
            const dif = r2(alvo - c[g]);
            const futuro = g === "futuro";
            const ok = futuro ? dif <= 0 : dif >= 0;
            return (
              <div key={g} style={{ marginBottom: 12 }}>
                <Par nome={<><Ponto cor={t.cor} /> {t.titulo}</>} valor={fmtBRL(c[g])} />
                <Barra altura={8} total={Math.max(alvo, c[g])} partes={[{ v: c[g], cor: t.cor, nome: t.titulo }]} />
                <div style={{ fontSize: 12, color: COR.sub, marginTop: 5 }}>
                  {pct(c[g], c.entra)}% do que entra, alvo {regra[g]}%.{" "}
                  <b style={{ color: ok ? "#34d399" : COR.aviso }}>
                    {ok ? "✓ Dentro" : futuro ? `Falta guardar ${fmtBRL(dif)}` : `⚠ Passa ${fmtBRL(-dif)}`}
                  </b>
                </div>
              </div>
            );
          })}
        </Bloco>
      )}

      {temPlano &&
        TIPOS_PLANO.map((t) => {
          const ls = plano.linhas.filter((l) => l.tipo === t.id).sort((a, b) => totalLinha(b) - totalLinha(a));
          return (
            <Bloco
              key={t.id} titulo={t.titulo}
              dica={ls.length ? `${fmtBRL(c[t.id])} no ano` : null}
              acao={<Botao pequeno tipo="leve" aria-label={`Adicionar em ${t.titulo}`} onClick={() => setLinha({ tipo: t.id })}>+ Adicionar</Botao>}
            >
              {!ls.length && <Vazio>{t.vazio}</Vazio>}
              {ls.map((l) => {
                const q = quando(l);
                return (
                  <Linha
                    key={l.id} nome={l.nome} valor={fmtBRL(totalLinha(l))} extra="no ano" onClick={() => setLinha(l)}
                    detalhe={q.varia ? `${q.texto}, o valor muda` : `${q.texto} · ${fmtBRL(q.porMes)}`}
                  />
                );
              })}
            </Bloco>
          );
        })}

      {temPlano && real && <PlanejadoReal c={c} real={real} />}

      {anos.length > 1 && (
        <Bloco titulo="Ano a ano">
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, fontVariantNumeric: "tabular-nums", color: COR.txt2 }}>
            <thead><tr>{["Ano", "Entra", "Gastos", "Guardar", "Sobra"].map((h, n) => <th key={h} style={{ textAlign: n ? "right" : "left", padding: "6px 0", color: COR.sub, fontWeight: 600, fontSize: 12 }}>{h}</th>)}</tr></thead>
            <tbody>
              {anos.map((a) => {
                const p = calcularPlano(planos[a]);
                return (
                  <tr key={a} style={{ borderTop: "1px solid #ffffff0a" }}>
                    <td><button type="button" onClick={() => mudarAno(a)} style={{ background: "none", border: "none", padding: 0, minHeight: 40, color: a === ano ? COR.txt : "#a5b4fc", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>{a}</button></td>
                    {[p.entra, p.gasto, p.futuro, p.sobra].map((v, n) => <td key={n} style={{ textAlign: "right", fontWeight: n === 3 ? 700 : 400, color: v < 0 ? COR.ruim : n === 3 ? COR.txt : undefined }}>{curto(v)}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Bloco>
      )}

      {temPlano && (
        <Botao
          tipo="texto"
          onClick={async () => {
            if (await askConfirm(`Apagar o plano de ${ano}? Seus lançamentos continuam.`)) fin.salvarPlano(ano, { saldo: 0, linhas: [] });
          }}
        >
          <Trash2 size={15} /> Apagar o plano de {ano}
        </Botao>
      )}

      {linha && (
        <EditarLinha
          linha={linha} ano={ano} onFechar={() => setLinha(null)} onSalvar={guardarLinha}
          onApagar={() => fin.salvarPlano(ano, { ...plano, linhas: plano.linhas.filter((l) => l.id !== linha.id) })}
        />
      )}
      {saldo !== null && (
        <Folha titulo={`Quanto já tem no começo de ${ano}`} sub="Dinheiro na conta, sem os investimentos" onFechar={() => setSaldo(null)} rodape={<Botao style={{ flex: 1 }} onClick={salvarSaldo}>Salvar</Botao>}>
          <input autoFocus aria-label="Saldo no começo do ano" inputMode="text" placeholder="0,00" value={saldo} onChange={(e) => setSaldo(e.target.value.replace(/[^\d.,-]/g, ""))} style={{ fontSize: 24, fontWeight: 800, height: 58 }} />
        </Folha>
      )}
    </>
  );
}

function PlanejadoReal({ c, real }) {
  const plan = (f) => soma(real.meses, (m) => f(c.meses[m]));
  const nomes = real.meses.map((m) => MESES[m].slice(0, 3));
  const linhas = [
    { nome: "Entrou", p: plan((q) => q.entra), r: real.entra, maisEhBom: true },
    { nome: "Gastou", p: plan((q) => q.essenciais + q.desejos), r: real.gasto },
    { nome: "Guardou", p: plan((q) => q.futuro), r: real.futuro, maisEhBom: true },
  ];
  return (
    <Bloco titulo="Planejado x o que aconteceu" dica={`Meses fechados com lançamento: ${nomes.length > 2 ? `${nomes[0]} a ${nomes.at(-1)}` : nomes.join(" e ")}.`}>
      {linhas.map((l) => {
        const dif = r2(l.r - l.p);
        const bom = l.maisEhBom ? dif >= 0 : dif <= 0;
        return (
          <div key={l.nome} style={{ borderTop: "1px solid #ffffff0a", padding: "6px 0" }}>
            <Par nome={l.nome} valor={fmtBRL(l.r)} />
            <div style={{ fontSize: 12, color: COR.sub, marginTop: -4 }}>
              Plano: {fmtBRL(l.p)}.{" "}
              <b style={{ color: bom ? "#34d399" : COR.aviso }}>{Math.abs(dif) < 0.01 ? "✓ Igual ao plano" : `${bom ? "✓" : "⚠"} ${fmtBRL(Math.abs(dif))} ${dif > 0 ? "a mais" : "a menos"}`}</b>
            </div>
          </div>
        );
      })}
    </Bloco>
  );
}

function EditarLinha({ linha, ano, onFechar, onSalvar, onApagar }) {
  const editando = !!linha.id;
  const inicial = editando ? quando(linha) : null;
  const [f, setF] = useState(() => ({
    tipo: linha.tipo,
    nome: linha.nome || "",
    valor: editando && !inicial.varia ? paraCampo(inicial.porMes) : "",
    meses: editando ? TODOS.filter((m) => linha.valores[m] > 0) : TODOS,
    varia: !!inicial?.varia,
    porMes: editando ? linha.valores.map((v) => (v ? paraCampo(v) : "")) : Array(12).fill(""),
  }));
  const set = (x) => setF((p) => ({ ...p, ...x }));
  const valores = f.varia ? f.porMes.map((v) => r2(num(v))) : valoresIguais(num(f.valor), f.meses);
  const total = soma(valores, (v) => v);
  const [salvar, salvando] = useTravado(async () => {
    if (!f.nome.trim()) return toast("Dê um nome!", "error");
    if (total <= 0) return toast(f.meses.length || f.varia ? "Informe o valor!" : "Escolha pelo menos um mês!", "error");
    if (await onSalvar({ id: linha.id || gerarUUID(), tipo: f.tipo, nome: f.nome.trim(), valores })) onFechar();
  });
  return (
    <Folha
      titulo={editando ? "Editar projeção" : "Nova projeção"} sub={`Plano de ${ano}`} onFechar={onFechar}
      rodape={
        <>
          {editando && <Botao tipo="leve" cor="#ef4444" aria-label="Apagar projeção" onClick={async () => { if ((await askConfirm(`Tirar "${linha.nome}" do plano?`)) && (await onApagar())) onFechar(); }}><Trash2 size={16} /></Botao>}
          <Botao style={{ flex: 1 }} disabled={salvando} onClick={salvar}>Salvar{total > 0 && ` · ${fmtBRL(total)} no ano`}</Botao>
        </>
      }
    >
      <Chips opcoes={TIPOS_PLANO} valor={f.tipo} onChange={(tipo) => set({ tipo })} />
      <Campo nome="O que é">
        <input aria-label="Nome da projeção" placeholder={f.tipo === "entra" ? "Ex: Salário" : "Ex: Mercado"} value={f.nome} onChange={(e) => set({ nome: e.target.value })} />
        {!editando && (
          <Chips
            rolar style={{ marginTop: 8 }} valor={f.nome}
            opcoes={SUGESTOES[f.tipo].map((s) => ({ id: s.nome, nome: s.nome }))}
            onChange={(nome) => set({ nome, meses: SUGESTOES[f.tipo].find((s) => s.nome === nome).meses || TODOS })}
          />
        )}
      </Campo>
      {!f.varia && (
        <>
          <Campo nome={f.meses.length === 1 ? "Valor" : "Valor em cada mês marcado"}><Valor grande value={f.valor} onChange={(valor) => set({ valor })} /></Campo>
          <Campo nome="Em quais meses">
            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              <Botao pequeno tipo="leve" onClick={() => set({ meses: TODOS })}>Todo mês</Botao>
              <Botao pequeno tipo="leve" onClick={() => set({ meses: [] })}>Limpar</Botao>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6 }}>
              {TODOS.map((m) => {
                const on = f.meses.includes(m);
                return (
                  <button key={m} type="button" aria-pressed={on} aria-label={MESES[m]} onClick={() => set({ meses: on ? f.meses.filter((q) => q !== m) : [...f.meses, m] })}
                    style={{ minHeight: 40, borderRadius: 10, fontSize: 12, fontWeight: 700, cursor: "pointer", background: on ? "#6366f1" : COR.campo, color: on ? "#fff" : COR.sub, border: `1px solid ${on ? "#818cf8" : COR.borda}` }}>
                    {MESES[m].slice(0, 3)}
                  </button>
                );
              })}
            </div>
          </Campo>
        </>
      )}
      <Marcar
        checked={f.varia}
        onChange={(varia) => {
          if (varia) return set({ varia, porMes: valores.map((v) => (v ? paraCampo(v) : "")) });
          const com = TODOS.filter((m) => valores[m] > 0);
          set({ varia, meses: com.length ? com : TODOS, valor: com.length ? paraCampo(valores[com[0]]) : "" });
        }}
      >
        O valor muda de um mês pro outro
      </Marcar>
      {f.varia && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 10 }}>
          {TODOS.map((m) => (
            <label key={m} style={{ fontSize: 12, color: COR.sub, fontWeight: 600 }}>
              {MESES[m]}
              <input inputMode="decimal" placeholder="0,00" value={f.porMes[m]} style={{ marginTop: 4 }}
                onChange={(e) => set({ porMes: f.porMes.map((v, n) => (n === m ? e.target.value.replace(/[^\d.,]/g, "") : v)) })} />
            </label>
          ))}
        </div>
      )}
    </Folha>
  );
}
