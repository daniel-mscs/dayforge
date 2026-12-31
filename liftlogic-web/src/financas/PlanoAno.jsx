import React, { useMemo, useState } from "react";
import { Calculator, Check, ChevronLeft, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { toast } from "../lib/toast";
import { askConfirm } from "../lib/confirm";
import { useTravado } from "../lib/useTravado";
import { MESES, chavePessoa, fmtBRL, gerarUUID, idxMes, mesCurto, nomeMes, num, paraCampo, r2, soma } from "../lib/financas";
import {
  OPCOES_FERIAS, SAIDAS, SUGESTOES, TIPOS_PLANO, anoInicial, calcularCLT, calcularPlano, ehDoCLT, guardadoNoAno, quando, ritmoMeta, rascunhoDoAno, realDoAno, totalLinha, valoresIguais,
} from "../lib/planoAno";
import { ehDosLancamentos, lancamentosDaLinha, planoVivo } from "../lib/contasNoPlano";
import { apagarLancamentos } from "./apagar";
import Repetidos from "./Repetidos";
import { Barra, Bloco, Botao, Campo, Chips, COR, Folha, Linha, Marcar, Par, Ponto, Valor, Vazio } from "./ui";

const curto = (v) => Math.round(v).toLocaleString("pt-BR");
const pct = (v, t) => (t > 0 ? Math.round((v / t) * 100) : 0);
const TODOS = MESES.map((_, m) => m);

export default function PlanoAno({ fin, idxHoje, editar, lancar, abrirMes }) {
  const { d, planos, regra, colunas } = fin;
  const [ano, setAno] = useState(() => anoInicial(idxHoje));
  const [linha, setLinha] = useState(null);
  const [aberta, setAberta] = useState(null); // linha que vem dos lançamentos
  const [clt, setClt] = useState(false);
  const [saldo, setSaldo] = useState(null);
  const [mesSel, setMesSel] = useState(null);
  // guardado = o que a pessoa preencheu (é o que se salva). plano = com os lançamentos
  const guardado = planos[ano] || { saldo: 0, linhas: [] };
  const vivo = useMemo(() => planoVivo(planos[ano], d, ano, idxHoje, regra), [planos, d, ano, idxHoje, regra]);
  const plano = vivo.plano;
  const c = useMemo(() => calcularPlano(plano), [plano]);
  const real = useMemo(() => realDoAno(d, ano, idxHoje, regra), [d, ano, idxHoje, regra]);
  const guardou = useMemo(() => guardadoNoAno(plano, d, ano, idxHoje), [plano, d, ano, idxHoje]);
  const temPlano = guardado.linhas.length > 0;
  const anterior = planos[ano - 1]?.linhas?.length ? calcularPlano(planoVivo(planos[ano - 1], d, ano - 1, idxHoje, regra).plano) : null;
  const anos = Object.keys(planos).filter((a) => planos[a]?.linhas?.length).map(Number).sort();
  const mudarAno = (a) => {
    setAno(a);
    setMesSel(null);
  };

  const guardarLinha = async (l) => {
    const existe = guardado.linhas.some((x) => x.id === l.id);
    const linhas = existe ? guardado.linhas.map((x) => (x.id === l.id ? l : x)) : [...guardado.linhas, l];
    return fin.salvarPlano(ano, { ...guardado, linhas });
  };
  const [comecar, comecando] = useTravado(async (origem) => {
    const linhas =
      origem === "anterior"
        ? planos[ano - 1].linhas.map((l) => ({ ...l, id: gerarUUID() }))
        : rascunhoDoAno(d, ano, idxHoje, regra, gerarUUID);
    if (!linhas.length) return toast("Ainda não tenho lançamentos pra montar o rascunho.", "error");
    const inicial = origem === "anterior" ? anterior.final : guardado.saldo;
    if (await fin.salvarPlano(ano, { ...(origem === "anterior" ? planos[ano - 1] : guardado), saldo: inicial, linhas })) toast("Pronto. Agora ajuste os valores.", "success");
  });
  const salvarSaldo = async () => {
    if (await fin.salvarPlano(ano, { ...guardado, saldo: r2(num(saldo)) })) setSaldo(null);
  };

  const sel = mesSel ?? c.apertado.m;
  const x = c.meses[sel];
  const antes = r2(x.acumulado - x.sobra); // o que já tinha quando o mês começou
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
            <div style={{ marginTop: 6 }}>
              <Marcar checked={!guardado.soManual} onChange={(on) => fin.salvarPlano(ano, { ...guardado, soManual: !on })}>Usar o que lancei em cada mês</Marcar>
            </div>
            {!guardado.soManual && (
              <p style={{ margin: "2px 0 0", fontSize: 12, color: COR.sub, lineHeight: 1.5 }}>
                Entradas, contas, gastos e cartão entram sozinhos. O que você preencheu aqui vale no que ainda não foi lançado.
                {vivo.repetidos.length > 0 && ` ${vivo.repetidos.length > 2 ? `De ${vivo.repetidos[0]} a ${vivo.repetidos.at(-1)}` : `Em ${vivo.repetidos.join(" e ")}`} não tem nada lançado, então repeti as contas de todo mês.`}
                {vivo.sobras > 0 && " A sobra do mês anterior não entra como renda, porque o plano já soma ela em \"Na conta\"."}
              </p>
            )}
          </>
        ) : (
          <>
            <Vazio>Preencha o que entra, o que sai e o que quer guardar. Eu mostro quanto sobra em cada mês e no ano.</Vazio>
            <div style={{ display: "grid", gap: 8 }}>
              <Botao onClick={() => setLinha({ tipo: "entra" })}>Preencher do zero</Botao>
              <Botao tipo="leve" onClick={() => setClt(true)}><Calculator size={16} /> Calcular salário, férias e 13º</Botao>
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

      <Repetidos fin={fin} />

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
                <Par nome={<><Ponto cor={t.cor} /> {t.titulo}</>} valor={`${t.id === "entra" ? "" : "− "}${fmtBRL(t.id === "entra" ? antes + x.entra : x[t.id])}`} />
                {t.id === "entra" && antes !== 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12, color: antes < 0 ? COR.ruim : COR.sub, padding: "0 0 4px 17px" }}>
                    <span>{antes < 0 ? "Faltou" : "Sobra"} de {MESES[(sel + 11) % 12]}</span><span>{fmtBRL(antes)}</span>
                  </div>
                )}
                {/* O que só acontece em alguns meses é o que explica o mês diferente */}
                {plano.linhas.filter((l) => l.tipo === t.id && l.valores[sel] > 0 && (t.id === "entra" || l.valores.some((v) => !v))).map((l) => (
                  <div key={l.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12, color: COR.sub, padding: "0 0 4px 17px" }}>
                    <span>{l.nome}</span><span>{fmtBRL(l.valores[sel])}</span>
                  </div>
                ))}
              </React.Fragment>
            ))}
            <Par forte nome={`${x.acumulado < 0 ? "Falta" : "Sobra"} em ${MESES[sel]}`} valor={fmtBRL(Math.abs(x.acumulado))} cor={x.acumulado < 0 ? COR.ruim : "#34d399"} />
            <p style={{ margin: "2px 0 0", fontSize: 12, color: COR.sub }}>Só com o que entra e sai em {MESES[sel]}: {fmtBRL(x.sobra)}.</p>
            <Botao tipo="leve" style={{ width: "100%", marginTop: 8 }} onClick={() => abrirMes(idxMes(ano, sel))}>Abrir {MESES[sel]} pra ver e mudar</Botao>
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
              {t.id === "futuro" && guardou.plano > 0 && <Guardou key={ano} g={guardou} cor={t.cor} fin={fin} ano={ano} idxHoje={idxHoje} editar={editar} lancar={lancar} />}
              {t.id === "entra" && (
                <Botao pequeno tipo="leve" style={{ width: "100%", marginBottom: 8 }} onClick={() => setClt(true)}><Calculator size={15} /> Calcular salário, férias e 13º</Botao>
              )}
              {ls.map((l) => {
                const q = quando(l);
                const dela = ehDosLancamentos(l);
                const feito = t.id === "futuro" && ls.length > 1 ? soma(guardou.porLinha[l.id] || [], (v) => v) : 0;
                return (
                  <React.Fragment key={l.id}>
                  <Linha
                    nome={l.nome} valor={fmtBRL(totalLinha(l))} extra="no ano" onClick={() => (dela ? setAberta(l) : setLinha(guardado.linhas.find((x) => x.id === l.id)))}
                    apagado={!totalLinha(l)}
                    detalhe={!totalLinha(l) ? `Já conta em ${vivo.cobertas[l.id] || "seus lançamentos"}` : `${q.varia ? `${q.texto}, o valor muda` : `${q.texto} · ${fmtBRL(q.porMes)}`}${dela ? " · lançado" : ""}`}
                  />
                  {feito > 0 && (
                    <div style={{ paddingBottom: 12 }}>
                      <Barra altura={8} total={Math.max(totalLinha(l), feito)} partes={[{ v: feito, cor: t.cor, nome: "Guardado" }]} />
                      <div style={{ fontSize: 12, color: COR.sub, marginTop: 5 }}>Já guardou {fmtBRL(feito)}</div>
                    </div>
                  )}
                  </React.Fragment>
                );
              })}
            </Bloco>
          );
        })}

      {temPlano && real && <PlanejadoReal c={calcularPlano(guardado)} real={real} />}

      {anos.length > 1 && (
        <Bloco titulo="Ano a ano">
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, fontVariantNumeric: "tabular-nums", color: COR.txt2 }}>
            <thead><tr>{["Ano", "Entra", "Gastos", "Guardar", "Sobra"].map((h, n) => <th key={h} style={{ textAlign: n ? "right" : "left", padding: "6px 0", color: COR.sub, fontWeight: 600, fontSize: 12 }}>{h}</th>)}</tr></thead>
            <tbody>
              {anos.map((a) => {
                const p = calcularPlano(planoVivo(planos[a], d, a, idxHoje, regra).plano);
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
          linha={linha} ano={ano} idxHoje={idxHoje} onFechar={() => setLinha(null)} onSalvar={guardarLinha}
          onApagar={() => fin.salvarPlano(ano, { ...guardado, linhas: guardado.linhas.filter((l) => l.id !== linha.id) })}
        />
      )}
      {aberta && <DaLinha fin={fin} linha={aberta} ano={ano} editar={editar} onFechar={() => setAberta(null)} />}
      {clt && <CalcularCLT plano={guardado} ano={ano} onFechar={() => setClt(false)} onSalvar={(p) => fin.salvarPlano(ano, p)} />}
      {saldo !== null && (
        <Folha titulo={`Quanto já tem no começo de ${ano}`} sub="Dinheiro na conta, sem os investimentos" onFechar={() => setSaldo(null)} rodape={<Botao style={{ flex: 1 }} onClick={salvarSaldo}>Salvar</Botao>}>
          <input autoFocus aria-label="Saldo no começo do ano" inputMode="text" placeholder="0,00" value={saldo} onChange={(e) => setSaldo(e.target.value.replace(/[^\d.,-]/g, ""))} style={{ fontSize: 24, fontWeight: 800, height: 58 }} />
        </Folha>
      )}
    </>
  );
}

// Quanto já foi guardado do planejado: o ano numa barra, cada mês numa coluna e
// os aportes do mês tocado. O que passa num mês cobre o que faltou em outro.
function Guardou({ g, cor, fin, ano, idxHoje, editar, lancar }) {
  const [tocado, setTocado] = useState(null);
  const mesHoje = idxHoje - idxMes(ano, 0);
  const sel = tocado ?? g.ate ?? (mesHoje >= 0 && mesHoje < 12 ? mesHoje : 0);
  const x = g.meses[sel];
  const aportes = fin.d.investimentos.filter((a) => idxMes(a.ano, a.mes) === idxMes(ano, sel));
  const dif = r2(x.feito - x.plano);
  const falta = r2(g.plano - g.feito);
  return (
    <div style={{ background: COR.campo, borderRadius: 14, padding: 14, margin: "4px 0 12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, marginBottom: 8 }}>
        <span style={{ fontSize: 13, color: COR.txt2 }}>Já guardou <b style={{ fontSize: 18, color: COR.txt }}>{fmtBRL(g.feito)}</b></span>
        <b style={{ fontSize: 14, color: "#34d399" }}>{pct(g.feito, g.plano)}%</b>
      </div>
      <Barra altura={12} total={Math.max(g.plano, g.feito)} partes={[{ v: g.feito, cor, nome: "Guardado" }]} />
      <div style={{ fontSize: 13, color: COR.sub, marginTop: 6 }}>{falta > 0 ? `Faltam ${fmtBRL(falta)} pros ${fmtBRL(g.plano)} do ano` : "✓ Bateu o plano do ano"}</div>
      {g.ate !== null && falta > 0 && (
        <div style={{ fontSize: 13, fontWeight: 700, marginTop: 4, lineHeight: 1.45, color: g.saldo < 0 ? COR.aviso : "#34d399" }}>
          {g.saldo > 0 ? `${fmtBRL(g.saldo)} adiantado. Já cobre parte de outro mês.` : g.saldo < 0 ? `Até ${MESES[g.ate]}, faltam ${fmtBRL(-g.saldo)}. Dá pra completar em qualquer mês.` : `✓ Em dia até ${MESES[g.ate]}`}
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 4, marginTop: 14 }}>
        {g.meses.map((q) => {
          const ok = q.plano > 0 ? q.feito + q.veio >= q.plano - 0.004 : q.feito > 0;
          const alto = (v) => (v > 0 ? `${Math.max(10, Math.min(100, q.plano ? (v / q.plano) * 100 : 100))}%` : 0);
          const on = q.m === sel;
          return (
            <button
              key={q.m} type="button" aria-pressed={on} onClick={() => setTocado(q.m)}
              aria-label={`Guardado em ${MESES[q.m]}: ${fmtBRL(q.feito)} de ${fmtBRL(q.plano)}${q.veio > 0 ? `, mais ${fmtBRL(q.veio)} que sobrou de outro mês` : ""}`}
              style={{ minWidth: 0, padding: 0, border: "none", background: "none", textAlign: "center", cursor: "pointer" }}
            >
              <span style={{ height: 44, borderRadius: 6, background: COR.trilho, display: "flex", flexDirection: "column", justifyContent: "flex-end", overflow: "hidden", position: "relative", boxShadow: on ? "0 0 0 2px #a5b4fc" : "none" }}>
                <span style={{ height: alto(q.veio), background: cor, opacity: 0.5 }} />
                <span style={{ height: alto(q.feito), flexShrink: 0, background: cor }} />
                {ok && <Check size={14} strokeWidth={3} color="#fff" style={{ position: "absolute", inset: 0, margin: "auto" }} />}
              </span>
              <span style={{ display: "block", marginTop: 4, fontSize: 10, color: on || q.feito > 0 ? COR.txt : COR.sub, fontWeight: on ? 800 : 500 }}>{MESES[q.m].slice(0, 3)}</span>
            </button>
          );
        })}
      </div>
      {g.meses.some((q) => q.veio > 0) && <div style={{ fontSize: 12, color: COR.sub, marginTop: 8 }}>Verde mais fraco: veio do que passou em outro mês.</div>}
      <div style={{ marginTop: 12 }}>
        <Par forte nome={MESES[sel]} valor={`${fmtBRL(x.feito)} de ${fmtBRL(x.plano)}`} />
        {x.feito > 0 && dif !== 0 && <div style={{ fontSize: 12, color: dif > 0 ? "#34d399" : COR.sub, marginBottom: 6 }}>{dif > 0 ? `${fmtBRL(dif)} a mais que o planejado` : x.veio >= -dif ? "O que faltou já foi coberto por outro mês" : `Faltam ${fmtBRL(-dif - x.veio)} neste mês`}</div>}
        {aportes.map((a) => (
          <Linha
            key={a.id} nome={a.tipo} detalhe={a.deFora && "Freela ou extra, não sai da sobra"} valor={fmtBRL(a.valor)} onClick={() => editar("investimento", a)}
            onApagar={() => apagarLancamentos(fin, [{ tipo: "investimento", x: a }], `Apagar o aporte de ${fmtBRL(a.valor)}?`)}
          />
        ))}
        <Botao pequeno tipo="leve" cor="#10b981" style={{ width: "100%", marginTop: 8 }} onClick={() => lancar({ tipo: "investimento", i: idxMes(ano, sel) })}>+ Registrar aporte em {MESES[sel]}</Botao>
      </div>
      {g.soltos > 0 && <div style={{ fontSize: 12, color: COR.sub, marginTop: 10, lineHeight: 1.45 }}>{fmtBRL(g.soltos)} em aportes não têm o nome nem o valor de nenhuma linha abaixo. Contam só no total.</div>}
    </div>
  );
}

const ONDE = { gasto: "Gastos", conta: "Contas", entrada: "Entradas", cartao: "Cartão" };

// Os lançamentos que formam a linha do plano: toque edita, lixeira apaga
function DaLinha({ fin, linha, ano, editar, onFechar }) {
  const lista = lancamentosDaLinha(fin.d, ano, linha.id, fin.regra);
  const recorrentes = fin.d.recorrentes.filter((r) => linha.id === `conta-${chavePessoa(r.nome)}`);
  const n = lista.length;
  const abrir = (l) => {
    onFechar();
    editar(l.tipo, l.x);
  };
  const apagar = (l) =>
    l.x.total_parcelas > 1 ? abrir(l) : apagarLancamentos(fin, [l], `Apagar "${l.nome}" de ${nomeMes(l.i)}?`);
  return (
    <Folha
      titulo={linha.nome} sub={`O que está lançado em ${ano}. Toque pra editar.`} onFechar={onFechar}
      rodape={n > 1 && !linha.id.startsWith("conta-cartao-") && (
        <Botao cor="#dc2626" style={{ flex: 1 }} onClick={async () => (await apagarLancamentos(fin, lista, `Apagar os ${n} lançamentos de "${linha.nome}" em ${ano}? Não dá pra desfazer.`)) && onFechar()}>
          <Trash2 size={16} /> Apagar os {n}
        </Botao>
      )}
    >
      {!n && <Vazio>Nada lançado em {ano}.</Vazio>}
      {lista.map((l) => (
        <Linha
          key={`${l.tipo}-${l.x.id}`} nome={linha.id.startsWith("conta-cartao-") ? l.nome : nomeMes(l.i)}
          detalhe={[linha.id.startsWith("conta-cartao-") && nomeMes(l.i), ONDE[l.tipo], l.x.total_parcelas > 1 && `parcela ${l.x.parcela_atual}/${l.x.total_parcelas}`, l.x.repetido && "repetido, não soma"].filter(Boolean).join(" · ")}
          valor={fmtBRL(l.valor)} onClick={() => abrir(l)} onApagar={() => apagar(l)}
        />
      ))}
      {recorrentes.map((r) => (
        <Linha
          key={r.id} nome="Se repete todo mês" detalhe="A lixeira faz parar de repetir" valor={fmtBRL(r.valor)}
          onApagar={async () => { if (await askConfirm(`Parar de repetir "${r.nome}"? O que já foi lançado continua.`, { textoConfirmar: "Parar" })) fin.apagar("recorrentes", [r.id]); }}
        />
      ))}
    </Folha>
  );
}

function CalcularCLT({ plano, ano, onFechar, onSalvar }) {
  const atual = plano.linhas.find((l) => l.tipo === "entra" && l.nome === "Salário");
  const [f, setF] = useState(() => ({
    liquido: atual ? paraCampo(Math.max(...atual.valores)) : "", bruto: "", mes: 0, opcao: "30", decimoNasFerias: false, ...plano.clt,
  }));
  const set = (x) => setF((p) => ({ ...p, ...x }));
  const L = num(f.liquido);
  const r = calcularCLT({ ...f, liquido: L, bruto: num(f.bruto) });
  const trocadas = plano.linhas.filter(ehDoCLT);
  const comFerias = f.mes !== null;
  const dias = OPCOES_FERIAS.find((o) => o.id === f.opcao).dias;
  const [salvar, salvando] = useTravado(async () => {
    if (L <= 0) return toast("Informe quanto cai na conta!", "error");
    if (num(f.bruto) && num(f.bruto) < L) return toast("O bruto não pode ser menor que o líquido.", "error");
    const novas = r.linhas.map((l) => ({ ...l, id: gerarUUID() }));
    if (await onSalvar({ ...plano, clt: f, linhas: [...plano.linhas.filter((l) => !ehDoCLT(l)), ...novas] })) {
      toast("Salário, férias e 13º no plano!", "success");
      onFechar();
    }
  });
  const nota = { margin: "8px 0 0", fontSize: 12, color: COR.sub, lineHeight: 1.45 };
  return (
    <Folha titulo="Salário, férias e 13º" sub={`Plano de ${ano}`} onFechar={onFechar} rodape={<Botao style={{ flex: 1 }} disabled={salvando} onClick={salvar}>Colocar no plano</Botao>}>
      <Campo nome="Salário líquido (o que cai na conta)"><Valor grande value={f.liquido} onChange={(liquido) => set({ liquido })} /></Campo>
      <Campo nome="Salário bruto (opcional, deixa a conta mais certa)"><Valor value={f.bruto} onChange={(bruto) => set({ bruto })} /></Campo>
      <Campo nome="Mês das férias">
        <Chips
          valor={f.mes === null ? "nao" : f.mes} onChange={(m) => set({ mes: m === "nao" ? null : m })}
          opcoes={[...TODOS.map((m) => ({ id: m, nome: MESES[m].slice(0, 3) })), { id: "nao", nome: "Sem férias" }]}
        />
      </Campo>
      {comFerias && (
        <>
          <Campo nome="Quantos dias"><Chips opcoes={OPCOES_FERIAS} valor={f.opcao} onChange={(opcao) => set({ opcao })} /></Campo>
          <Marcar checked={f.decimoNasFerias} onChange={(decimoNasFerias) => set({ decimoNasFerias })}>Recebo a 1ª parcela do 13º junto com as férias</Marcar>
        </>
      )}
      {L > 0 && (
        <div style={{ marginTop: 14, padding: "8px 14px 12px", borderRadius: 12, background: COR.campo }}>
          {comFerias && (
            <>
              <Par nome={`${dias} dias adiantados`} valor={fmtBRL(r.adiantado)} />
              <Par nome="1/3 das férias" valor={fmtBRL(r.terco)} />
              {r.vendidos > 0 && <Par nome="10 dias vendidos" valor={fmtBRL(r.vendidos)} />}
              <Par forte nome={`Férias em ${MESES[f.mes]}`} valor={fmtBRL(r.adiantado + r.terco + r.vendidos)} />
              {f.mes < 11 && <Par nome={`Salário de ${MESES[f.mes + 1]}`} valor={fmtBRL(L - r.adiantado)} />}
            </>
          )}
          <Par nome={`13º, 1ª parcela (${MESES[comFerias && f.decimoNasFerias ? f.mes : 10]})`} valor={fmtBRL(r.primeira)} />
          <Par nome="13º, 2ª parcela (Dezembro)" valor={fmtBRL(r.segunda)} />
          {comFerias && (
            <p style={nota}>
              {f.mes < 11
                ? `As férias caem adiantadas, por isso o salário de ${MESES[f.mes + 1]} vem menor.`
                : `As férias caem adiantadas. O salário menor vem em janeiro de ${ano + 1}, então desconte lá.`}
            </p>
          )}
        </div>
      )}
      <p style={nota}>É uma estimativa pra 12 meses trabalhados no ano. INSS e imposto podem mudar um pouco o valor.</p>
      {trocadas.length > 0 && <p style={{ ...nota, color: COR.aviso }}>Vai substituir no plano: {trocadas.map((l) => l.nome).join(", ")}.</p>}
    </Folha>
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

function EditarLinha({ linha, ano, idxHoje, onFechar, onSalvar, onApagar }) {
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
  // Gasto grande num mês só: mostra quanto juntar por mês até lá
  const gastoUnico = !f.varia && f.meses.length === 1 && total > 0 && SAIDAS.slice(0, 2).includes(f.tipo);
  const ritmo = gastoUnico ? ritmoMeta({ valor_meta: total }, idxMes(ano, f.meses[0]), idxHoje) : null;
  const juntar = ritmo?.meses > 1 ? ritmo : null;
  const cabeNoAno = juntar && juntar.de >= idxMes(ano, 0);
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
      {juntar && (
        <div style={{ marginTop: 14, padding: "12px 14px", borderRadius: 12, background: COR.campo, fontSize: 13, color: COR.txt2, lineHeight: 1.5 }}>
          Pra ter {fmtBRL(total)} em {MESES[f.meses[0]]}, junte <b style={{ color: "#34d399" }}>{fmtBRL(juntar.porMes)} por mês</b>, de {mesCurto(juntar.de)} a {mesCurto(juntar.ate)}.
          {cabeNoAno && (
            <Botao pequeno tipo="leve" style={{ width: "100%", marginTop: 10 }}
              onClick={() => set({ tipo: "futuro", valor: paraCampo(juntar.porMes), meses: TODOS.filter((m) => idxMes(ano, m) >= juntar.de && idxMes(ano, m) <= juntar.ate) })}>
              Trocar por {fmtBRL(juntar.porMes)} por mês
            </Botao>
          )}
        </div>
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
