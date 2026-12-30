import React, { useState } from "react";
import { Copy, Repeat, Target, Trash2 } from "lucide-react";
import { toast } from "../lib/toast";
import { askConfirm } from "../lib/confirm";
import { useTravado } from "../lib/useTravado";
import {
  CATEGORIAS, CORES_CATEGORIA, GRUPOS, INVEST_TIPOS, REGRAS_PRONTAS, chavePessoa, contaPaga, dataBR, dataLocal, deIdx, donoDaMeta, fmtBRL, grupoDaCategoria,
  idxMes, limparPessoa, mesCurto, nomeMes, num, paraCampo, r2, soma,
} from "../lib/financas";
import { metaNoPlano, ritmoMeta } from "../lib/planoAno";
import { ehAssinatura } from "../lib/assinaturas";
import { apagarLancamentos } from "./apagar";
import { Barra, Bloco, Botao, Campo, Chips, COR, Folha, Linha, Lixeira, Marcar, Par, Ponto, QuemE, Valor, Vazio } from "./ui";

export default function Planejar({ fin, m, i, idxHoje, pessoas, lancar, editar, mostra }) {
  const { d } = fin;
  const [pagar, setPagar] = useState(null);
  const [limite, setLimite] = useState(null);
  const [recorrente, setRecorrente] = useState(false);
  const [meta, setMeta] = useState(null);
  const [guardar, setGuardar] = useState(null);
  const [clonar, setClonar] = useState(false);
  const ritmoNovo = meta && ritmoMeta({ valor_meta: num(meta.valor), valor_atual: d.metas.find((x) => x.id === meta.id)?.valor_atual }, meta.prazo, idxHoje);
  // Quem já apareceu nas dívidas, no cartão ou em outra meta
  const nomesMeta = [...pessoas, ...d.metas.map((x) => donoDaMeta(x, fin.regra.donos))].filter(
    (n, k, l) => n && l.findIndex((q) => chavePessoa(q) === chavePessoa(n)) === k,
  );
  const opcoesPrazo = Array.from({ length: 60 }, (_, k) => idxHoje + 1 + k);
  if (meta?.prazo && !opcoesPrazo.includes(meta.prazo)) opcoesPrazo.unshift(meta.prazo);
  const repete = d.recorrentes.filter((r) => !ehAssinatura(r));
  const pagas = m.contas.filter(contaPaga);
  const planejadoPagas = soma(pagas, (c) => c.planejado);
  const pagoTotal = soma(pagas, (c) => c.valor_pago);

  const [confirmarPago, pagando] = useTravado(async () => {
    const v = num(pagar.valor);
    if (v <= 0) return toast("Informe o valor pago!", "error");
    if (await fin.atualizar("contas", pagar.conta.id, { valor_pago: v, data_pago: dataLocal() })) {
      toast("Conta paga!", "success");
      setPagar(null);
    }
  });
  const [salvarLimite] = useTravado(async () => {
    if (num(limite.valor) <= 0) return toast("Informe o limite!", "error");
    if (await fin.salvarLimite(limite.categoria, num(limite.valor))) setLimite(null);
  });
  const [salvarMeta] = useTravado(async () => {
    if (!meta.nome.trim() || num(meta.valor) <= 0) return toast("Preencha nome e valor da meta!", "error");
    const campos = { nome: meta.nome.trim(), valor_meta: num(meta.valor), pessoa: "eu" };
    const ok = await (meta.id ? fin.atualizar("metas", meta.id, campos) : fin.inserir("metas", [campos]));
    if (!ok) return;
    const id = meta.id || ok[0].id;
    if ((await fin.salvarDono(id, limparPessoa(meta.dono))) && (await fin.salvarPrazo(id, meta.prazo))) return setMeta(null);
    setMeta({ ...meta, id }); // a meta entrou, só o mês ou o nome falhou
  });
  const [porNoPlano, pondo] = useTravado(async (x, ritmo) => {
    const anos = [...new Set([deIdx(ritmo.de).ano, deIdx(ritmo.ate).ano])];
    for (let ano = anos[0]; ano <= anos.at(-1); ano++)
      if (!(await fin.salvarPlano(ano, (p) => metaNoPlano(p, x, ritmo, ano)))) return;
    toast(`${fmtBRL(ritmo.porMes)} por mês no plano do ano.`, "success");
  });
  const [salvarGuardado, guardando] = useTravado(async () => {
    const v = num(guardar.valor) * (guardar.tirar ? -1 : 1);
    if (!v) return toast("Informe o valor!", "error");
    const novo = r2(Number(guardar.meta.valor_atual || 0) + v);
    if (novo < 0) return toast("Não dá pra tirar mais do que tem.", "error");
    if (!(await fin.atualizar("metas", guardar.meta.id, { valor_atual: novo }))) return;
    const lancar = v > 0 && guardar.investir;
    const ok = !lancar || (await fin.inserir("investimentos", [{ ...deIdx(idxHoje), tipo: guardar.tipo, valor: v }]));
    if (ok) toast(v < 0 ? "Atualizado." : lancar ? `Guardado e lançado em ${nomeMes(idxHoje)}! 🎯` : "Guardado! 🎯", "success");
    else toast("Guardei na meta, mas o investimento não foi lançado. Lance em Investi.", "error");
    setGuardar(null);
  });

  return (
    <>
      {mostra === "contas" && (
      <Bloco
        titulo="Contas do mês"
        acao={<Botao pequeno tipo="leve" onClick={() => lancar({ tipo: "conta" })}>+ Conta</Botao>}
        dica={m.contas.length ? `${pagas.length} de ${m.contas.length} pagas. Faltam ${fmtBRL(m.totalPendente)}.` : null}
      >
        {m.contas.length === 0 ? (
          <Vazio>Coloque aqui luz, internet, aluguel. Você planeja o valor e confirma quando pagar.</Vazio>
        ) : (
          <>
            <Barra total={m.contas.length} partes={[{ v: pagas.length, cor: "#0d9f6e", nome: "Pagas" }]} altura={8} />
            <div style={{ margin: "8px 0 4px" }}>
              <Par nome="Planejado no mês" valor={fmtBRL(planejadoPagas + m.totalPendente)} />
              <Par nome="Realmente paguei" valor={fmtBRL(pagoTotal)} />
              {pagas.length > 0 && <Par nome="Diferença nas que já paguei" valor={<Diferenca planejado={planejadoPagas} pago={pagoTotal} />} />}
            </div>
            <div>
              {[...m.pendentes, ...pagas].map((c) => (
                <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Linha
                      nome={c.nome}
                      detalhe={
                        contaPaga(c) ? (
                          <>
                            ✓ Paga{c.data_pago && ` em ${dataBR(c.data_pago)}`}<br />
                            Planejado: {fmtBRL(c.planejado)}
                          </>
                        ) : "Falta pagar"
                      }
                      valor={fmtBRL(contaPaga(c) ? c.valor_pago : c.planejado)}
                      extra={contaPaga(c) ? <Diferenca planejado={c.planejado} pago={c.valor_pago} /> : "planejado"}
                      onClick={() => editar("conta", c)}
                    />
                  </div>
                  {!contaPaga(c) && <Botao pequeno onClick={() => setPagar({ conta: c, valor: paraCampo(c.planejado) })}>Paguei</Botao>}
                  <Lixeira nome={c.nome} onClick={() => apagarLancamentos(fin, [{ tipo: "conta", x: c }], `Apagar "${c.nome}" de ${nomeMes(i)}?`)} />
                </div>
              ))}
            </div>
          </>
        )}
      </Bloco>
      )}

      {mostra === "limites" && (
      <Bloco
        titulo="Limites por categoria"
        acao={<Botao pequeno tipo="leve" onClick={() => setLimite({ categoria: CATEGORIAS.find((c) => !d.limites.some((l) => l.categoria === c)) || CATEGORIAS[0], valor: "" })}>+ Limite</Botao>}
      >
        {d.limites.length === 0 && <Vazio>Defina quanto quer gastar por categoria e eu aviso quando chegar perto.</Vazio>}
        {d.limites.map((l) => {
          const g = m.categorias[l.categoria] || 0;
          const lim = Number(l.valor_limite);
          return (
            <button key={l.id} type="button" onClick={() => setLimite({ id: l.id, categoria: l.categoria, valor: paraCampo(lim) })} style={{ width: "100%", background: "none", border: "none", padding: "8px 0", textAlign: "left", cursor: "pointer" }}>
              <span style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: COR.txt, fontWeight: 600, marginBottom: 5 }}>
                <span>{l.categoria}</span>
                <span>{fmtBRL(g)} de {fmtBRL(lim)}</span>
              </span>
              <Barra altura={8} total={Math.max(lim, g)} partes={[{ v: g, cor: g > lim ? "#ef4444" : CORES_CATEGORIA[l.categoria] || "#6366f1", nome: l.categoria }]} />
              <span style={{ fontSize: 12, color: g > lim ? COR.ruim : COR.sub }}>{g > lim ? `⚠ Passou ${fmtBRL(g - lim)}` : `Restam ${fmtBRL(lim - g)}`}</span>
            </button>
          );
        })}
      </Bloco>
      )}

      {mostra === "contas" && (
      <Bloco titulo="Se repete todo mês" acao={<Botao pequeno tipo="leve" onClick={() => setRecorrente(true)}>+ Recorrente</Botao>} dica="Entram sozinhos no mês atual e no próximo. As assinaturas ficam na aba delas.">
        {repete.length === 0 && <Vazio>Aluguel, luz, aporte mensal: cadastre uma vez só.</Vazio>}
        {repete.map((r) => (
          <Linha
            key={r.id}
            icone={<Repeat size={15} />}
            nome={r.nome}
            detalhe={[
              { cartao: "Cartão", investimento: "Investimento", conta: "Conta" }[r.tipo] || "Gasto",
              r.tipo === "cartao" ? d.cartoes.find((c) => c.id === r.cartao_id)?.nome : r.tipo === "investimento" ? r.invest_tipo : r.categoria,
              r.pessoa && `de ${r.pessoa}`,
            ].filter(Boolean).join(" · ")}
            valor={fmtBRL(r.valor)}
            onApagar={async () => {
              if (await askConfirm(`Parar de repetir "${r.nome}"? O que já foi lançado continua.`, { textoConfirmar: "Parar" })) fin.apagar("recorrentes", [r.id]);
            }}
          />
        ))}
      </Bloco>
      )}

      {mostra === "metas" && (
      <Bloco titulo="Metas" acao={<Botao pequeno tipo="leve" onClick={() => setMeta({ nome: "", valor: "", dono: "", prazo: null })}>+ Meta</Botao>}>
        {d.metas.length === 0 && <Vazio>Reserva de emergência, moto, viagem. As metas não zeram na virada do mês.</Vazio>}
        {d.metas.map((x) => {
          const prazo = fin.regra.prazos?.[x.id];
          const dono = donoDaMeta(x, fin.regra.donos);
          const ritmo = ritmoMeta(x, prazo, idxHoje);
          const pc = Number(x.valor_meta) > 0 ? Math.round((Number(x.valor_atual || 0) / Number(x.valor_meta)) * 100) : 0;
          return (
            <div key={x.id} style={{ borderTop: "1px solid #ffffff0a", padding: "11px 0" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button type="button" onClick={() => setMeta({ id: x.id, nome: x.nome, valor: paraCampo(x.valor_meta), dono, prazo: prazo || null })} style={{ background: "none", border: "none", padding: 0, color: COR.txt, fontSize: 14, fontWeight: 600, textAlign: "left", cursor: "pointer", display: "flex", gap: 8, alignItems: "center", minHeight: 36, flex: 1, minWidth: 0 }}>
                  <Target size={15} color="#34d399" /> {x.nome}{dono && ` (${dono})`}
                </button>
                <Botao pequeno tipo="leve" cor="#10b981" onClick={() => setGuardar({ meta: x, valor: "", tirar: false, investir: true, tipo: INVEST_TIPOS[0] })}>Guardar</Botao>
                <Lixeira nome={x.nome} onClick={async () => { if (await askConfirm(`Apagar a meta "${x.nome}"?`, { textoConfirmar: "Apagar" })) fin.apagar("metas", [x.id]); }} />
              </div>
              <div style={{ margin: "6px 0" }}><Barra altura={8} total={100} partes={[{ v: Math.min(100, pc), cor: "#0d9f6e", nome: x.nome }]} /></div>
              <div style={{ fontSize: 12, color: COR.sub }}>{fmtBRL(x.valor_atual)} de {fmtBRL(x.valor_meta)} · {pc}%{prazo ? ` · pra ${nomeMes(prazo)}` : ""}</div>
              {ritmo?.venceu && <div style={{ fontSize: 13, color: COR.aviso, marginTop: 6 }}>⚠ O mês passou e faltam {fmtBRL(ritmo.falta)}. Toque na meta pra mudar.</div>}
              {ritmo?.porMes > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 6 }}>
                  <span style={{ fontSize: 13, color: COR.txt2, lineHeight: 1.45 }}>
                    Guarde <b style={{ color: "#34d399" }}>{fmtBRL(ritmo.porMes)}</b> {ritmo.meses > 1 ? `por mês, de ${mesCurto(ritmo.de)} a ${mesCurto(ritmo.ate)}` : `em ${mesCurto(ritmo.de)}`}
                  </span>
                  <Botao pequeno tipo="leve" disabled={pondo || fin.atualizado === "nao"} onClick={() => porNoPlano(x, ritmo)}>Pôr no plano</Botao>
                </div>
              )}
            </div>
          );
        })}
      </Bloco>
      )}

      {mostra === "contas" && (
      <Bloco titulo="Começar o mês mais rápido">
        <Botao tipo="leve" style={{ width: "100%" }} onClick={() => setClonar(true)}><Copy size={15} /> Copiar lançamentos de {nomeMes(i - 1)}</Botao>
      </Bloco>
      )}

      {pagar && (
        <Folha titulo={`Paguei: ${pagar.conta.nome}`} sub={`Planejado ${fmtBRL(pagar.conta.planejado)}`} onFechar={() => setPagar(null)} rodape={<Botao style={{ flex: 1 }} disabled={pagando} onClick={confirmarPago}>Confirmar</Botao>}>
          <Valor grande autoFocus value={pagar.valor} onChange={(v) => setPagar({ ...pagar, valor: v })} onEnter={confirmarPago} />
        </Folha>
      )}
      {limite && (
        <Folha
          titulo={limite.id ? `Limite de ${limite.categoria}` : "Novo limite"} onFechar={() => setLimite(null)}
          rodape={
            <>
              {limite.id && <Botao tipo="leve" cor="#ef4444" aria-label="Remover limite" onClick={async () => { if (await fin.apagar("limites", [limite.id])) setLimite(null); }}><Trash2 size={16} /></Botao>}
              <Botao style={{ flex: 1 }} onClick={salvarLimite}>Salvar</Botao>
            </>
          }
        >
          <Valor grande autoFocus value={limite.valor} onChange={(v) => setLimite({ ...limite, valor: v })} onEnter={salvarLimite} />
          {!limite.id && (
            <Campo nome="Categoria">
              <Chips opcoes={CATEGORIAS.map((c) => ({ id: c, nome: c, cor: CORES_CATEGORIA[c] }))} valor={limite.categoria} onChange={(c) => setLimite({ ...limite, categoria: c })} />
            </Campo>
          )}
        </Folha>
      )}
      {meta && (
        <Folha
          titulo={meta.id ? "Editar meta" : "Nova meta"} onFechar={() => setMeta(null)}
          rodape={
            <>
              {meta.id && <Botao tipo="leve" cor="#ef4444" aria-label="Apagar meta" onClick={async () => { if ((await askConfirm("Apagar essa meta?")) && (await fin.apagar("metas", [meta.id]))) setMeta(null); }}><Trash2 size={16} /></Botao>}
              <Botao style={{ flex: 1 }} onClick={salvarMeta}>Salvar</Botao>
            </>
          }
        >
          <Valor grande value={meta.valor} onChange={(v) => setMeta({ ...meta, valor: v })} />
          <Campo nome="Pra quê"><input placeholder="Ex: Reserva de emergência" value={meta.nome} onChange={(e) => setMeta({ ...meta, nome: e.target.value })} /></Campo>
          <Campo nome="Pra quando (opcional)" dica={ritmoNovo?.porMes > 0 ? `Guarde ${fmtBRL(ritmoNovo.porMes)} por mês, de ${mesCurto(ritmoNovo.de)} a ${mesCurto(ritmoNovo.ate)}.` : "Com o mês, eu calculo quanto guardar por mês."}>
            <select aria-label="Pra quando" value={meta.prazo || ""} onChange={(e) => setMeta({ ...meta, prazo: Number(e.target.value) || null })}>
              <option value="">Sem data</option>
              {opcoesPrazo.map((k) => <option key={k} value={k}>{nomeMes(k)}</option>)}
            </select>
          </Campo>
          <Campo nome="Pra quem"><QuemE key={meta.id || "nova"} valor={meta.dono} onChange={(dono) => setMeta((q) => ({ ...q, dono }))} pessoas={nomesMeta} eu="Pra mim" exemplo="Ex: nome do filho" /></Campo>
        </Folha>
      )}
      {guardar && (
        <Folha titulo={guardar.meta.nome} sub={`Tem ${fmtBRL(guardar.meta.valor_atual)}`} onFechar={() => setGuardar(null)} rodape={<Botao style={{ flex: 1 }} disabled={guardando} onClick={salvarGuardado}>Confirmar</Botao>}>
          <Chips opcoes={[{ id: false, nome: "Guardar" }, { id: true, nome: "Tirar" }]} valor={guardar.tirar} onChange={(t) => setGuardar({ ...guardar, tirar: t })} style={{ marginBottom: 12 }} />
          <Valor grande autoFocus value={guardar.valor} onChange={(v) => setGuardar({ ...guardar, valor: v })} onEnter={salvarGuardado} />
          {!guardar.tirar && (
            <>
              <Marcar checked={guardar.investir} onChange={(investir) => setGuardar({ ...guardar, investir })}>
                Lançar também como investimento em {nomeMes(idxHoje)}
              </Marcar>
              {guardar.investir ? (
                <Campo nome="Onde"><Chips opcoes={INVEST_TIPOS.map((t) => ({ id: t, nome: t }))} valor={guardar.tipo} onChange={(tipo) => setGuardar({ ...guardar, tipo })} /></Campo>
              ) : (
                <p style={{ margin: "6px 0 0", fontSize: 12, color: COR.sub, lineHeight: 1.45 }}>Deixe desligado se você já lançou esse valor em Investi.</p>
              )}
            </>
          )}
        </Folha>
      )}
      {recorrente && <NovoRecorrente fin={fin} pessoas={pessoas} onFechar={() => setRecorrente(false)} />}
      {clonar && <Clonar fin={fin} i={i} onFechar={() => setClonar(false)} />}
    </>
  );
}

// Quanto o pago ficou acima ou abaixo do planejado
function Diferenca({ planejado, pago }) {
  const dif = r2(Number(pago) - Number(planejado));
  if (!dif) return <span style={{ color: "#34d399" }}>✓ igual</span>;
  return <span style={{ color: dif > 0 ? COR.aviso : "#34d399" }}>{fmtBRL(Math.abs(dif))} {dif > 0 ? "a mais" : "a menos"}</span>;
}

function NovoRecorrente({ fin, pessoas, onFechar }) {
  const { cartoes } = fin.d;
  const [f, setF] = useState({ tipo: "gasto", nome: "", valor: "", categoria: "Moradia", cartao: cartoes[0]?.id || "", invest: INVEST_TIPOS[0], pessoa: "" });
  const set = (x) => setF((p) => ({ ...p, ...x }));
  const [salvar, salvando] = useTravado(async () => {
    if (!f.nome.trim() || num(f.valor) <= 0) return toast("Preencha nome e valor!", "error");
    if (f.tipo === "cartao" && !f.cartao) return toast("Cadastre um cartão primeiro!", "error");
    const comCategoria = f.tipo === "gasto" || f.tipo === "cartao";
    const ok = await fin.inserir("recorrentes", [{
      nome: f.nome.trim(), valor: num(f.valor), tipo: f.tipo,
      categoria: comCategoria ? f.categoria : null,
      cartao_id: f.tipo === "cartao" ? f.cartao : null,
      invest_tipo: f.tipo === "investimento" ? f.invest : null,
      pessoa: f.tipo === "cartao" ? limparPessoa(f.pessoa) || null : null,
    }]);
    if (ok) {
      toast("Vai se repetir todo mês.", "success");
      onFechar();
    }
  });
  return (
    <Folha titulo="Repetir todo mês" onFechar={onFechar} rodape={<Botao style={{ flex: 1 }} disabled={salvando} onClick={salvar}>Salvar</Botao>}>
      <Chips opcoes={[{ id: "gasto", nome: "Gasto" }, { id: "conta", nome: "Conta" }, { id: "cartao", nome: "Cartão" }, { id: "investimento", nome: "Aporte" }]} valor={f.tipo} onChange={(t) => set({ tipo: t })} style={{ marginBottom: 14 }} />
      <Valor grande value={f.valor} onChange={(v) => set({ valor: v })} />
      <Campo nome="Nome"><input placeholder="Ex: Netflix" value={f.nome} onChange={(e) => set({ nome: e.target.value })} /></Campo>
      {(f.tipo === "gasto" || f.tipo === "cartao") && (
        <Campo nome="Categoria"><Chips opcoes={CATEGORIAS.map((c) => ({ id: c, nome: c, cor: CORES_CATEGORIA[c] }))} valor={f.categoria} onChange={(c) => set({ categoria: c })} /></Campo>
      )}
      {f.tipo === "cartao" && (
        <>
          <Campo nome="Qual cartão"><Chips opcoes={cartoes} valor={f.cartao} onChange={(c) => set({ cartao: c })} /></Campo>
          <Campo nome="De quem é"><QuemE valor={f.pessoa} onChange={(p) => set({ pessoa: p })} pessoas={pessoas} /></Campo>
        </>
      )}
      {f.tipo === "investimento" && (
        <Campo nome="Onde"><Chips opcoes={INVEST_TIPOS.map((t) => ({ id: t, nome: t }))} valor={f.invest} onChange={(t) => set({ invest: t })} /></Campo>
      )}
    </Folha>
  );
}

function Clonar({ fin, i, onFechar }) {
  const { d } = fin;
  const OPCOES = [
    { k: "gastos", nome: "Gastos", f: (g) => ({ nome: g.nome, valor: g.valor, categoria: g.categoria, essencial: g.essencial !== false }) },
    { k: "cartao", nome: "Cartão (só à vista)", f: (c) => ({ nome: c.item, valor: c.valor, categoria: c.categoria, cartao_id: c.cartao_id, pessoa: c.pessoa, valor_pessoa: c.valor_pessoa }) },
    { k: "entradas", nome: "Entradas (sem reembolsos)", f: (e) => ({ nome: e.nome, valor: e.valor }) },
    { k: "contas", nome: "Contas (só o planejado)", f: (c) => ({ nome: c.nome, planejado: c.planejado }) },
    { k: "investimentos", nome: "Aportes", f: (x) => ({ tipo: x.tipo, valor: x.valor }) },
  ];
  const [sel, setSel] = useState({ entradas: true, contas: true });
  const nomeDe = (x) => x.item || x.nome || x.tipo;
  // Pula o que já existe com o mesmo nome no mês, pra não duplicar
  const faltam = (k) => {
    const ja = new Set(d[k].filter((x) => idxMes(x.ano, x.mes) === i).map(nomeDe));
    return d[k].filter((x) =>
      idxMes(x.ano, x.mes) === i - 1 && !x.grupo_parcela_id && !ja.has(nomeDe(x)) &&
      !(k === "entradas" && x.nome.startsWith("Reembolso · ")));
  };
  const [copiar, copiando] = useTravado(async () => {
    let n = 0;
    for (const o of OPCOES.filter((x) => sel[x.k])) {
      const linhas = faltam(o.k).map((x) => ({ ...deIdx(i), ...o.f(x) }));
      if (linhas.length && !(await fin.inserir(o.k, linhas))) return;
      n += linhas.length;
    }
    toast(n ? `${n} lançamento${n > 1 ? "s" : ""} copiado${n > 1 ? "s" : ""}.` : "Nada novo pra copiar.", "success");
    onFechar();
  });
  return (
    <Folha titulo={`Copiar de ${nomeMes(i - 1)}`} sub={`Pra ${nomeMes(i)}. O que já existe com o mesmo nome não é duplicado.`} onFechar={onFechar} rodape={<Botao style={{ flex: 1 }} disabled={copiando} onClick={copiar}>{copiando ? "Copiando..." : "Copiar"}</Botao>}>
      {OPCOES.map((o) => (
        <Marcar key={o.k} checked={!!sel[o.k]} onChange={(v) => setSel({ ...sel, [o.k]: v })}>{o.nome}: {faltam(o.k).length} pra copiar</Marcar>
      ))}
    </Folha>
  );
}

export function AjustarRegra({ fin, renda, onFechar }) {
  const [r, setR] = useState(fin.regra);
  const total = soma(GRUPOS, (g) => r[g.id]);
  const cats = CATEGORIAS;
  const salvar = async () => {
    if (total !== 100) return toast(`A soma tem que dar 100%. Está em ${total}%.`, "error");
    if (!(await fin.salvarRegra(r))) return;
    toast("Regra atualizada!", "success");
    onFechar();
  };
  return (
    <Folha titulo="Sua regra" sub="Quanto da renda vai pra cada parte" onFechar={onFechar} rodape={<Botao style={{ flex: 1 }} disabled={total !== 100} onClick={salvar}>{total === 100 ? "Salvar" : `A soma está em ${total}%`}</Botao>}>
      <Campo nome="Modelos prontos">
        <Chips
          opcoes={REGRAS_PRONTAS.map((x) => ({ id: x.nome, nome: `${x.nome} · ${x.desc}` }))}
          valor={`${r.essenciais}/${r.desejos}/${r.futuro}`}
          onChange={(n) => setR({ ...r, ...REGRAS_PRONTAS.find((x) => x.nome === n).v })}
        />
      </Campo>
      {GRUPOS.map((g) => (
        <div key={g.id} style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 14 }}>
          <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: COR.txt }}>
            <Ponto cor={g.cor} /> {g.nome}
            <span style={{ display: "block", fontSize: 12, color: COR.sub, fontWeight: 500 }}>{g.dica}{renda > 0 && ` · ${fmtBRL((renda * r[g.id]) / 100)}`}</span>
          </span>
          <Botao pequeno tipo="leve" aria-label={`Menos ${g.nome}`} onClick={() => setR({ ...r, [g.id]: Math.max(0, r[g.id] - 5) })}>−</Botao>
          <b style={{ width: 44, textAlign: "center", color: COR.txt }}>{r[g.id]}%</b>
          <Botao pequeno tipo="leve" aria-label={`Mais ${g.nome}`} onClick={() => setR({ ...r, [g.id]: Math.min(100, r[g.id] + 5) })}>+</Botao>
        </div>
      ))}
      <Campo nome="O que é essencial pra você" dica="Toque pra trocar. Contas do mês sempre contam como essenciais e aportes sempre como futuro.">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {cats.map((c) => {
            const on = grupoDaCategoria(c, r) === "essenciais";
            return (
              <button key={c} type="button" aria-pressed={on} onClick={() => setR({ ...r, mapa: { ...r.mapa, [c]: on ? "desejos" : "essenciais" } })} style={{ minHeight: 36, padding: "0 12px", borderRadius: 99, border: `1px solid ${on ? "#818cf8" : COR.borda}`, background: on ? "#6366f1" : COR.campo, color: on ? "#fff" : COR.txt2, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                {on ? "✓ " : ""}{c}
              </button>
            );
          })}
        </div>
      </Campo>
    </Folha>
  );
}
