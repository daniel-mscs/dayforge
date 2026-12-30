import React, { useState } from "react";
import { CheckCircle2, CreditCard, Settings2, Users } from "lucide-react";
import { supabase } from "../lib/supabase";
import { toast } from "../lib/toast";
import { askConfirm } from "../lib/confirm";
import { useTravado } from "../lib/useTravado";
import {
  CORES_CATEGORIA, chavePessoa, comprasParceladas, dataLocal, deIdx, diaFechamentoDe, fmtBRL, idxMes, limparPessoa, mesCurto,
  nomeMes, num, paraCampo, soma,
} from "../lib/financas";
import { apagarLancamentos } from "./apagar";
import { Barra, Bloco, Botao, Campo, Chips, COR, Etiqueta, Folha, Linha, Marcar, Par, Ponto, QuemE, Valor, Vazio } from "./ui";

export default function CartaoAba({ fin, m, i, idxHoje, setI, qual: qualPedido, setQual, pessoas, editar, lancar }) {
  const { d } = fin;
  const qual = d.cartoes.some((c) => c.id === qualPedido) ? qualPedido : "todos";
  const [dono, setDono] = useState("tudo");
  const [selecao, setSelecao] = useState(null); // Set de ids, ou null fora do modo
  const [quemSel, setQuemSel] = useState("");
  const [todasParcelas, setTodasParcelas] = useState(true);
  const [passadasPagas, setPassadasPagas] = useState(true);
  const [pagando, setPagando] = useState(null);
  const [config, setConfig] = useState(false);

  const noCartao = (c) => qual === "todos" || c.cartao_id === qual;
  const compras = m.cartao.filter(noCartao);
  const total = soma(compras, (c) => c.valor);
  const meu = soma(compras, (c) => c.meu);
  // Quanto da fatura é de cada pessoa
  const donos = new Map();
  compras.filter((c) => c.parte > 0).forEach((c) => {
    const k = chavePessoa(c.pessoa);
    const a = donos.get(k) || { nome: c.pessoa, valor: 0, recebido: 0 };
    a.valor += c.parte;
    a.recebido += Math.min(c.valor_recebido, c.parte);
    donos.set(k, a);
  });
  const listaDonos = [...donos.entries()].sort((a, b) => b[1].valor - a[1].valor);
  const donoValido = dono === "tudo" || dono === "meu" || donos.has(dono) ? dono : "tudo";
  const visiveis = compras.filter((c) =>
    donoValido === "tudo" ? true : donoValido === "meu" ? c.meu > 0 : c.pessoa && chavePessoa(c.pessoa) === donoValido,
  );
  const parceladas = visiveis.filter((c) => c.total_parcelas > 1);
  const avista = visiveis.filter((c) => !(c.total_parcelas > 1));

  const futuras = Array.from({ length: 12 }, (_, k) => i + 1 + k)
    .map((x) => {
      const l = d.cartao.filter((c) => idxMes(c.ano, c.mes) === x && noCartao(c));
      return { x, meu: soma(l, (c) => c.meu), outros: soma(l, (c) => c.parte), total: soma(l, (c) => c.valor) };
    })
    .filter((f) => f.total > 0);
  const maiorFutura = Math.max(1, ...futuras.map((f) => f.total));
  const andamento = comprasParceladas(d.cartao.filter(noCartao), i).filter((g) => g.restantes > 1);

  // Parcelas de meses anteriores que vão mudar de dono junto
  const gruposSel = new Set(m.cartao.filter((c) => selecao?.has(c.id)).map((c) => c.grupo_parcela_id).filter(Boolean));
  const passadas = d.cartao.filter(
    (c) => idxMes(c.ano, c.mes) < idxHoje && (selecao?.has(c.id) || (todasParcelas && gruposSel.has(c.grupo_parcela_id))),
  );

  const alternar = (id) =>
    setSelecao((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const [aplicarDono, aplicando] = useTravado(async () => {
    const escolhidas = m.cartao.filter((c) => selecao.has(c.id));
    const grupos = new Set(escolhidas.map((c) => c.grupo_parcela_id).filter(Boolean));
    const alvos = todasParcelas ? d.cartao.filter((c) => selecao.has(c.id) || grupos.has(c.grupo_parcela_id)) : escolhidas;
    const pessoa = limparPessoa(quemSel);
    const pagas = new Set(pessoa && passadasPagas ? passadas.map((c) => c.id) : []);
    const ok = await fin.atualizarCompras(alvos, (c) => ({
      pessoa, valor_pessoa: null, ...(pagas.has(c.id) ? { valor_recebido: c.valor } : {}),
    }));
    if (ok) {
      toast(pessoa ? `Marcado como de ${pessoa}.` : "Marcado como seu.", "success");
      setSelecao(null);
    }
  });

  const [registrarPagamento, salvandoPag] = useTravado(async () => {
    const v = num(pagando.valor);
    if (v <= 0) return toast("Informe o valor pago!", "error");
    const { fatura } = pagando;
    const pago = { valor_pago: v, data_pago: pagando.data || dataLocal() };
    const ok = fatura.contaPendente
      ? await fin.atualizar("contas", fatura.contaPendente.id, pago)
      : await fin.inserir("contas", [{ ...deIdx(i), nome: `Fatura ${fatura.cartao?.nome || "do cartão"}`, planejado: v, ...pago }]);
    if (!ok) return;
    toast("Pagamento da fatura registrado!", "success");
    setPagando(null);
  });

  const renderCompra = (c) => (
    <Linha
      key={c.id}
      icone={selecao ? (selecao.has(c.id) ? <CheckCircle2 size={18} /> : <span style={{ width: 16, height: 16, borderRadius: 99, border: "2px solid currentColor" }} />) : <CreditCard size={16} />}
      cor={CORES_CATEGORIA[c.categoria] || "#f97316"}
      nome={c.item}
      marcado={selecao?.has(c.id)}
      detalhe={
        <>
          {[c.categoria || "Outros", qual === "todos" && d.cartoes.length > 1 && (d.cartoes.find((x) => x.id === c.cartao_id)?.nome || "Sem cartão"), c.total_parcelas > 1 && `parcela ${c.parcela_atual}/${c.total_parcelas}`].filter(Boolean).join(" · ")}
          {c.pessoa && <> <Etiqueta>{c.pessoa}{c.valor_recebido >= c.parte - 0.004 ? " ✓ pagou" : ""}</Etiqueta></>}
        </>
      }
      valor={fmtBRL(c.valor)}
      extra={c.parte > 0 && c.meu > 0 ? `seu: ${fmtBRL(c.meu)}` : null}
      onClick={() => (selecao ? alternar(c.id) : editar("cartao", c))}
      onApagar={selecao ? undefined : () => (c.total_parcelas > 1 ? editar("cartao", c) : apagarLancamentos(fin, [{ tipo: "cartao", x: c }], `Apagar "${c.item}" de ${fmtBRL(c.valor)}?`))}
    />
  );

  const faturas = m.faturas.filter((f) => (qual === "todos" ? f.total + f.pago + f.previsto > 0 : f.id === qual));

  return (
    <>
      {d.cartoes.length > 1 && (
        <Chips rolar valor={qual} onChange={setQual} opcoes={[{ id: "todos", nome: "Todos" }, ...d.cartoes]} />
      )}

      <Bloco
        titulo={`Fatura de ${nomeMes(i)}`}
        acao={<Botao pequeno tipo="leve" onClick={() => setConfig(true)} aria-label="Meus cartões"><Settings2 size={14} /> Cartões</Botao>}
      >
        {d.cartoes.length === 0 ? (
          <>
            <Vazio>Cadastre seu cartão com o dia de vencimento e fechamento. As compras caem sozinhas na fatura certa.</Vazio>
            <Botao style={{ width: "100%" }} onClick={() => setConfig(true)}>Cadastrar cartão</Botao>
          </>
        ) : (
          <>
            <div style={{ fontSize: 34, fontWeight: 800, color: COR.txt, letterSpacing: "-0.02em", marginBottom: 12 }}>{fmtBRL(total)}</div>
            {total > 0 && (
              <>
                <Barra altura={12} partes={[{ v: meu, cor: COR.meu, nome: "Meu" }, { v: total - meu, cor: COR.outros, nome: "De outras pessoas" }]} />
                <div style={{ marginTop: 8 }}>
                  <Par nome={<><Ponto cor={COR.meu} /> Realmente meu</>} valor={fmtBRL(meu)} />
                  {listaDonos.map(([k, p]) => (
                    <Par
                      key={k}
                      nome={<><Ponto cor={COR.outros} /> {p.nome}{p.recebido > 0 && <span style={{ color: COR.sub, fontSize: 12 }}>já pagou {fmtBRL(p.recebido)}</span>}</>}
                      valor={fmtBRL(p.valor)}
                    />
                  ))}
                </div>
              </>
            )}
            {faturas.map((f) => {
              const quitada = f.aberto + f.previsto <= 0.004 && f.pago > 0;
              const c = f.cartao;
              return (
                <div key={f.id || "avulsas"} style={{ borderTop: "1px solid #ffffff10", marginTop: 10, paddingTop: 12, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                  <div style={{ fontSize: 12, color: COR.sub, lineHeight: 1.5 }}>
                    <b style={{ color: COR.txt, fontSize: 13 }}>{c?.nome || "Sem cartão"}</b>
                    {qual === "todos" && ` · ${fmtBRL(f.total)}`}
                    <br />
                    {quitada
                      ? <span style={{ color: "#34d399", fontWeight: 700 }}>✓ Paga: {fmtBRL(f.pago)}</span>
                      : <>{c && `Fecha dia ${diaFechamentoDe(c)}, vence dia ${c.dia_vencimento}`}{f.pago > 0 && <><br />Pago {fmtBRL(f.pago)}, falta {fmtBRL(f.aberto + f.previsto)}</>}</>}
                  </div>
                  {!quitada && f.aberto + f.previsto > 0 && (
                    <Botao pequeno onClick={() => setPagando({ fatura: f, valor: paraCampo(f.aberto + f.previsto), data: dataLocal() })}>
                      Já paguei
                    </Botao>
                  )}
                </div>
              );
            })}
          </>
        )}
      </Bloco>

      {d.cartoes.length > 0 && (
        <Bloco
          titulo="Compras"
          dica={selecao ? "Toque nas compras e escolha de quem são." : null}
          acao={
            compras.length > 0 && (
              <Botao pequeno tipo="leve" onClick={() => { setSelecao(selecao ? null : new Set()); setQuemSel(pessoas[0] || ""); }}>
                {selecao ? "Cancelar" : <><Users size={14} /> Separar de quem é</>}
              </Botao>
            )
          }
        >
          {listaDonos.length > 0 && !selecao && (
            <Chips
              rolar valor={donoValido} onChange={setDono} style={{ marginBottom: 8 }}
              opcoes={[{ id: "tudo", nome: "Todas" }, { id: "meu", nome: "Minhas" }, ...listaDonos.map(([k, p]) => ({ id: k, nome: p.nome }))]}
            />
          )}
          {selecao && selecao.size > 0 && (
            <div style={{ background: COR.campo, borderRadius: 12, padding: 14, marginBottom: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: COR.txt, marginBottom: 10 }}>
                {selecao.size} compra{selecao.size > 1 ? "s" : ""}, {fmtBRL(soma(m.cartao.filter((c) => selecao.has(c.id)), (c) => c.valor))}. De quem?
              </div>
              <QuemE valor={quemSel} onChange={setQuemSel} pessoas={pessoas} />
              <Marcar checked={todasParcelas} onChange={setTodasParcelas}>Nas parceladas, marcar todas as parcelas</Marcar>
              {passadas.length > 0 && limparPessoa(quemSel) && (
                <Marcar checked={passadasPagas} onChange={setPassadasPagas}>
                  O que é de meses anteriores ({fmtBRL(soma(passadas, (c) => c.valor))}) já me pagou
                </Marcar>
              )}
              <Botao style={{ width: "100%", marginTop: 12 }} disabled={aplicando} onClick={aplicarDono}>
                {aplicando ? "Salvando..." : limparPessoa(quemSel) ? `Marcar como de ${limparPessoa(quemSel)}` : "Marcar como meu"}
              </Botao>
            </div>
          )}
          {visiveis.length === 0 && (
            <Vazio>Nenhuma compra nessa fatura.</Vazio>
          )}
          {parceladas.length > 0 && (
            <>
              <Par nome={<b style={{ color: COR.txt2 }}>Parceladas</b>} valor={fmtBRL(soma(parceladas, (c) => c.valor))} />
              {parceladas.map(renderCompra)}
            </>
          )}
          {avista.length > 0 && (
            <div style={{ marginTop: parceladas.length ? 14 : 0 }}>
              <Par nome={<b style={{ color: COR.txt2 }}>À vista e assinaturas</b>} valor={fmtBRL(soma(avista, (c) => c.valor))} />
              {avista.map(renderCompra)}
            </div>
          )}
          <Botao tipo="leve" cor="#f97316" style={{ width: "100%", marginTop: 14 }} onClick={() => lancar({ tipo: "cartao", cartaoId: qual === "todos" ? null : qual })}>
            + Compra no cartão
          </Botao>
          <Botao tipo="leve" style={{ width: "100%", marginTop: 8 }} onClick={() => lancar({ tipo: "lista", cartaoId: qual === "todos" ? null : qual })}>
            Colar lista de compras
          </Botao>
        </Bloco>
      )}

      {futuras.length > 0 && (
        <Bloco titulo="Próximas faturas" dica="O que já está comprometido. Toque num mês pra abrir.">
          <div style={{ display: "flex", gap: 16, fontSize: 12, color: COR.txt2, marginBottom: 6 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}><Ponto cor={COR.meu} /> Meu</span>
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}><Ponto cor={COR.outros} /> De outras pessoas</span>
          </div>
          {futuras.map((f) => (
            <button key={f.x} type="button" onClick={() => { setI(f.x); window.scrollTo({ top: 0, behavior: "smooth" }); }} style={{ width: "100%", minHeight: 40, background: "none", border: "none", display: "grid", gridTemplateColumns: "52px 1fr 92px", alignItems: "center", gap: 10, padding: "4px 0", cursor: "pointer", fontSize: 13 }}>
              <span style={{ color: COR.txt2, textAlign: "left" }}>{mesCurto(f.x)}</span>
              <Barra total={maiorFutura} partes={[{ v: f.meu, cor: COR.meu, nome: `Meu: ${fmtBRL(f.meu)}` }, { v: f.outros, cor: COR.outros, nome: `Outros: ${fmtBRL(f.outros)}` }]} />
              <span style={{ color: COR.txt, fontWeight: 700, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtBRL(f.total)}</span>
            </button>
          ))}
        </Bloco>
      )}

      {andamento.length > 0 && (
        <Bloco titulo="Parcelamentos em andamento" dica={`Faltam ${fmtBRL(soma(andamento, (g) => g.falta))} no total, da que termina antes pra que termina depois.`}>
          {andamento.map((g) => {
            const pagas = g.ref.total_parcelas - g.restantes;
            return (
              <button key={g.id} type="button" onClick={() => editar("cartao", g.ref)} style={{ width: "100%", background: "none", border: "none", borderTop: "1px solid #ffffff0a", padding: "11px 0", textAlign: "left", cursor: "pointer" }}>
                <span style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 14, fontWeight: 600, color: COR.txt }}>
                  <span style={{ minWidth: 0 }}>{g.ref.item} {g.ref.pessoa && <Etiqueta>{g.ref.pessoa}</Etiqueta>}</span>
                  <span style={{ whiteSpace: "nowrap", fontWeight: 700 }}>{fmtBRL(g.falta)}</span>
                </span>
                <span style={{ display: "block", margin: "7px 0 5px" }}>
                  <Barra altura={6} total={g.ref.total_parcelas} partes={[{ v: pagas, cor: g.ref.pessoa ? COR.outros : COR.meu, nome: `${pagas} passadas` }]} />
                </span>
                <span style={{ fontSize: 12, color: COR.sub }}>
                  {g.restantes}x de {fmtBRL(g.ref.valor)} pela frente · acaba em {nomeMes(g.fim)}
                </span>
              </button>
            );
          })}
        </Bloco>
      )}

      {pagando && (
        <Folha
          titulo={`Pagamento: ${pagando.fatura.cartao?.nome || "cartão"}`}
          sub={`Fatura de ${nomeMes(i)}`}
          onFechar={() => setPagando(null)}
          rodape={<Botao style={{ flex: 1 }} disabled={salvandoPag} onClick={registrarPagamento}>Registrar pagamento</Botao>}
        >
          <Valor grande value={pagando.valor} onChange={(v) => setPagando({ ...pagando, valor: v })} />
          <Campo
            nome="Data do pagamento"
            dica={'Sai do seu saldo uma vez só: as compras continuam detalhadas e o pagamento não vira gasto de novo. Se você já lançou essa fatura em Gastos ou Contas, basta o nome ter "Fatura" e o nome do cartão que eu reconheço.'}
          >
            <input type="date" value={pagando.data} onChange={(e) => setPagando({ ...pagando, data: e.target.value })} />
          </Campo>
        </Folha>
      )}

      {config && <MeusCartoes fin={fin} onFechar={() => setConfig(false)} />}
    </>
  );
}

function MeusCartoes({ fin, onFechar }) {
  const [novo, setNovo] = useState({ nome: "", venc: "10", fecha: "3" });
  const dia = (v) => {
    const n = parseInt(v, 10);
    return n >= 1 && n <= 31 ? n : null;
  };
  const [criar, criando] = useTravado(async () => {
    if (!novo.nome.trim()) return toast("Dá um nome pro cartão!", "error");
    if (!dia(novo.venc) || !dia(novo.fecha)) return toast("Os dias vão de 1 a 31.", "error");
    if (await fin.inserir("cartoes", [{ nome: novo.nome.trim(), dia_vencimento: dia(novo.venc), dia_fechamento: dia(novo.fecha) }])) {
      toast("Cartão cadastrado!", "success");
      setNovo({ nome: "", venc: "10", fecha: "3" });
    }
  });
  const mudar = async (c, campo, v) => {
    if (!dia(v)) return toast("O dia vai de 1 a 31.", "error");
    if (dia(v) !== c[campo] && (await fin.atualizar("cartoes", c.id, { [campo]: dia(v) }))) toast("Salvo.", "success");
  };
  const remover = async (c) => {
    if (await askConfirm(`Remover ${c.nome}? As compras já lançadas continuam, só ficam sem cartão.`)) {
      const { error } = await supabase.from("financeiro_cartoes").delete().eq("id", c.id);
      if (error) return toast(error.message, "error");
      fin.carregar();
    }
  };
  const campoDia = (rotulo, props) => (
    <label style={{ flex: 1, fontSize: 12, color: COR.sub }}>
      {rotulo}
      <input inputMode="numeric" style={{ marginTop: 5 }} {...props} />
    </label>
  );
  return (
    <Folha titulo="Meus cartões" sub="O dia de fechamento decide em qual fatura a compra cai. Confira no app do banco." onFechar={onFechar}>
      {fin.d.cartoes.map((c) => (
        <div key={c.id} style={{ borderBottom: "1px solid #ffffff10", padding: "12px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <b style={{ color: COR.txt }}>{c.nome}</b>
            <Botao pequeno tipo="texto" onClick={() => remover(c)}>Remover</Botao>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
            {campoDia("Fecha dia", { defaultValue: diaFechamentoDe(c), onBlur: (e) => mudar(c, "dia_fechamento", e.target.value) })}
            {campoDia("Vence dia", { defaultValue: c.dia_vencimento, onBlur: (e) => mudar(c, "dia_vencimento", e.target.value) })}
          </div>
        </div>
      ))}
      <Campo nome="Novo cartão">
        <input placeholder="Nome (ex: Nubank)" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
      </Campo>
      <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
        {campoDia("Fecha dia", { value: novo.fecha, onChange: (e) => setNovo({ ...novo, fecha: e.target.value.replace(/\D/g, "") }) })}
        {campoDia("Vence dia", { value: novo.venc, onChange: (e) => setNovo({ ...novo, venc: e.target.value.replace(/\D/g, "") }) })}
      </div>
      <Botao style={{ width: "100%", marginTop: 14 }} disabled={criando} onClick={criar}>Adicionar cartão</Botao>
    </Folha>
  );
}
