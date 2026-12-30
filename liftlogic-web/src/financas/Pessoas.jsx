import React, { useMemo, useState } from "react";
import { ClipboardPaste, ChevronDown, ChevronUp, Copy, CreditCard, HandCoins, MessageCircle } from "lucide-react";
import { toast } from "../lib/toast";
import { askConfirm } from "../lib/confirm";
import { useTravado } from "../lib/useTravado";
import { partesNasEntradas } from "../lib/adiantar";
import {
  camposPagamentoDivida, dataBR, dataLocal, distribuirPagamento, fmtBRL, mensagemCobranca, mesCurto, nomeMes, num, paraCampo, r2, soma,
} from "../lib/financas";
import { Barra, Bloco, Botao, Campo, Chips, COR, Folha, Linha, Marcar, Par, Valor, Vazio } from "./ui";

export default function Pessoas({ fin, pessoas, idxHoje, lancar, editar }) {
  const [aberta, setAberta] = useState(null);
  const [cobrar, setCobrar] = useState(null);
  const [receber, setReceber] = useState(null);
  const nasEntradas = useMemo(() => partesNasEntradas(fin.d, idxHoje, fin.regra), [fin.d, idxHoje, fin.regra]);
  const p = pessoas.find((x) => x.chave === aberta);
  const devendo = pessoas.filter((x) => x.agora + x.depois > 0);
  const quites = pessoas.filter((x) => x.agora + x.depois <= 0);
  const agora = soma(pessoas, (x) => x.agora);
  const depois = soma(pessoas, (x) => x.depois);

  const desfazer = async (it) => {
    if (!(await askConfirm(`Desfazer o recebimento de ${fmtBRL(it.recebido)} (${it.nome})?`))) return;
    const ok =
      it.origem === "cartao"
        ? await fin.atualizarCompra(it.item, { valor_recebido: 0, recebido_em: null })
        : await fin.atualizar("dividas", it.id, { recebido: false, data_recebido: null });
    if (!ok) return;
    const reemb = fin.acharReembolso(it.pessoa, it.recebido, it.recebidoEm);
    if (reemb && (await askConfirm(`Tirar também ${fmtBRL(it.recebido)} das entradas (${reemb.nome})?`, { textoConfirmar: "Tirar", textoCancelar: "Deixar" })))
      await fin.tirarReembolso(reemb, it.recebido);
  };

  return (
    <>
      <Bloco style={{ padding: 20 }}>
        <div style={{ fontSize: 13, color: COR.sub }}>Pra receber agora</div>
        <div style={{ fontSize: 36, fontWeight: 800, color: COR.txt, letterSpacing: "-0.02em", marginTop: 4 }}>{fmtBRL(agora)}</div>
        <div style={{ fontSize: 13, color: COR.txt2, marginTop: 4 }}>
          {depois > 0 ? `Mais ${fmtBRL(depois)} em faturas e parcelas que ainda vão vencer.` : "Nenhuma parcela futura."}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
          <Botao pequeno tipo="leve" onClick={() => lancar({ tipo: "cartao" })}><CreditCard size={14} /> Emprestei o cartão</Botao>
          <Botao pequeno tipo="leve" onClick={() => lancar({ tipo: "divida" })}><HandCoins size={14} /> Emprestei dinheiro</Botao>
          <Botao pequeno tipo="leve" onClick={() => lancar({ tipo: "lista" })}><ClipboardPaste size={14} /> Colar lista</Botao>
        </div>
      </Bloco>

      {nasEntradas.map((x) => (
        <Bloco key={x.chave} titulo={<>{x.nome} no seu cartão <span style={{ color: COR.txt2, fontWeight: 600 }}>· {fmtBRL(soma(x.meses, (q) => q.valor))}</span></>} dica="Você lançou em Entradas, mês a mês. Já está somado lá, por isso não entra em Pra receber.">
          {x.meses.map((q) => <Par key={q.i} nome={nomeMes(q.i)} valor={fmtBRL(q.valor)} />)}
        </Bloco>
      ))}

      {pessoas.length === 0 && !nasEntradas.length && (
        <Bloco>
          <Vazio>
            Ninguém te deve nada. Quando alguém usar seu cartão, marque de quem é a compra e ela aparece aqui, parcela por parcela.
          </Vazio>
        </Bloco>
      )}

      {devendo.map((x) => (
        <Bloco key={x.chave}>
          <button type="button" onClick={() => setAberta(x.chave)} style={{ width: "100%", background: "none", border: "none", padding: 0, textAlign: "left", cursor: "pointer" }}>
            <Cabeca p={x} />
          </button>
          <Faturas p={x} idxHoje={idxHoje} />
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <Botao pequeno style={{ flex: 1 }} onClick={() => setCobrar(x)}><MessageCircle size={14} /> Cobrar</Botao>
            <Botao pequeno tipo="leve" cor="#10b981" style={{ flex: 1 }} onClick={() => setReceber(x)}>Recebi</Botao>
            <Botao pequeno tipo="leve" style={{ flex: 1 }} onClick={() => setAberta(x.chave)}>Ver tudo</Botao>
          </div>
        </Bloco>
      ))}

      {quites.length > 0 && (
        <Bloco titulo="Quites">
          {quites.map((x) => (
            <Linha key={x.chave} nome={x.nome} detalhe={`Já pagou ${fmtBRL(x.pago)}`} valor="✓" corValor="#34d399" onClick={() => setAberta(x.chave)} />
          ))}
        </Bloco>
      )}

      {p && <Detalhe p={p} idxHoje={idxHoje} onFechar={() => setAberta(null)} editar={(t, it) => { setAberta(null); editar(t, it); }} desfazer={desfazer} />}
      {cobrar && <Cobrar p={cobrar} idxHoje={idxHoje} onFechar={() => setCobrar(null)} />}
      {receber && <Receber fin={fin} p={receber} onFechar={() => setReceber(null)} />}
    </>
  );
}

function Cabeca({ p }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <span style={{ width: 42, height: 42, borderRadius: 14, background: `${COR.outros}33`, color: COR.txt, display: "grid", placeItems: "center", fontWeight: 800, fontSize: 17, flexShrink: 0 }}>
        {p.nome.slice(0, 1).toUpperCase()}
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 16, fontWeight: 700, color: COR.txt }}>{p.nome}</span>
        <span style={{ display: "block", fontSize: 12, color: COR.sub, marginTop: 2 }}>
          {p.depois > 0 ? `+ ${fmtBRL(p.depois)} até ${nomeMes(p.ultimo)}` : "sem parcelas futuras"}
        </span>
      </span>
      <span style={{ textAlign: "right" }}>
        <span style={{ display: "block", fontSize: 18, fontWeight: 800, color: COR.txt }}>{fmtBRL(p.agora)}</span>
        <span style={{ fontSize: 12, color: COR.sub }}>agora</span>
      </span>
    </span>
  );
}

// Mês a mês: quanto ainda falta de cada fatura, separado em parcelado e à vista
function Faturas({ p, idxHoje, tudo }) {
  const m = new Map();
  p.itens.filter((x) => x.aberto > 0).forEach((x) => {
    const a = m.get(x.idx) || { idx: x.idx, parcelado: 0, avista: 0 };
    a[x.parcelas > 1 ? "parcelado" : "avista"] += x.aberto;
    m.set(x.idx, a);
  });
  const l = [...m.values()].sort((a, b) => a.idx - b.idx);
  if (!l.length) return null;
  const maior = Math.max(...l.map((x) => x.parcelado + x.avista));
  const mostra = tudo ? l : l.slice(0, 4);
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: "flex", gap: 16, fontSize: 12, color: COR.txt2, marginBottom: 4 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}><i style={{ width: 9, height: 9, borderRadius: 3, background: COR.outros }} /> Parcelado</span>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}><i style={{ width: 9, height: 9, borderRadius: 3, background: COR.meu }} /> À vista</span>
      </div>
      {mostra.map((x) => (
        <div key={x.idx} style={{ display: "grid", gridTemplateColumns: "52px 1fr 92px", gap: 10, alignItems: "center", fontSize: 13, minHeight: 28 }}>
          <span style={{ color: x.idx < idxHoje ? COR.ruim : COR.txt2, fontWeight: x.idx <= idxHoje ? 700 : 500 }}>{mesCurto(x.idx)}</span>
          <Barra altura={8} total={maior} partes={[{ v: x.parcelado, cor: COR.outros, nome: `Parcelado: ${fmtBRL(x.parcelado)}` }, { v: x.avista, cor: COR.meu, nome: `À vista: ${fmtBRL(x.avista)}` }]} />
          <span style={{ color: COR.txt, fontWeight: 700, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtBRL(x.parcelado + x.avista)}</span>
        </div>
      ))}
      {l.length > mostra.length && <div style={{ fontSize: 12, color: COR.sub, marginTop: 4 }}>e mais {l.length - mostra.length} meses</div>}
      {l[0].idx < idxHoje && <div style={{ fontSize: 12, color: COR.ruim, marginTop: 4 }}>⚠ Tem mês atrasado em vermelho.</div>}
    </div>
  );
}

function Detalhe({ p, idxHoje, onFechar, editar, desfazer }) {
  const [verPagos, setVerPagos] = useState(false);
  const abertos = p.itens.filter((x) => x.aberto > 0);
  const pagos = p.itens.filter((x) => x.recebido > 0).sort((a, b) => String(b.recebidoEm || "").localeCompare(String(a.recebidoEm || "")));
  // Compras parceladas agrupadas: uma linha por compra, com o que falta
  const grupos = new Map();
  abertos.filter((x) => x.grupo).forEach((x) => grupos.set(x.grupo, [...(grupos.get(x.grupo) || []), x]));
  const avulsos = abertos.filter((x) => !x.grupo);
  const abrir = (x) => editar(x.origem, x.item);
  return (
    <Folha titulo={p.nome} sub={`${fmtBRL(p.agora)} agora, ${fmtBRL(p.depois)} depois`} onFechar={onFechar}>
      <Faturas p={p} idxHoje={idxHoje} tudo />
      {grupos.size > 0 && (
        <div style={{ marginTop: 20 }}>
          <Par nome={<b style={{ color: COR.txt }}>Parcelado</b>} valor={fmtBRL(soma([...grupos.values()].flat(), (x) => x.aberto))} />
          {[...grupos.values()].map((l) => (
            <Linha
              key={l[0].grupo}
              icone={l[0].origem === "cartao" ? <CreditCard size={16} /> : <HandCoins size={16} />}
              cor={COR.outros}
              nome={l[0].nome}
              detalhe={`${l.length === 1 ? "última parcela" : `faltam ${l.length} de ${l[0].parcelas}`} · ${fmtBRL(l[0].valor)} por mês · até ${nomeMes(l[l.length - 1].idx)}`}
              valor={fmtBRL(soma(l, (x) => x.aberto))}
              onClick={() => abrir(l[0])}
            />
          ))}
        </div>
      )}
      {avulsos.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <Par nome={<b style={{ color: COR.txt }}>À vista</b>} valor={fmtBRL(soma(avulsos, (x) => x.aberto))} />
          {avulsos.map((x) => (
            <Linha
              key={`${x.origem}-${x.id}`}
              icone={x.origem === "cartao" ? <CreditCard size={16} /> : <HandCoins size={16} />}
              cor={COR.meu}
              nome={x.nome}
              detalhe={[x.origem === "cartao" ? `Fatura de ${nomeMes(x.idx)}` : `Emprestado · ${x.data ? dataBR(x.data) : "sem data"}`, x.dividido && "compra dividida", x.recebido > 0 && `já pagou ${fmtBRL(x.recebido)}`].filter(Boolean).join(" · ")}
              valor={fmtBRL(x.aberto)}
              onClick={() => abrir(x)}
            />
          ))}
        </div>
      )}
      {pagos.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <Par
            nome={<b style={{ color: COR.txt }}>Já recebido {verPagos ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</b>}
            valor={fmtBRL(p.pago)} cor="#34d399" onClick={() => setVerPagos((v) => !v)}
          />
          {verPagos && pagos.map((x) => (
            <Linha
              key={`${x.origem}-${x.id}`}
              nome={`${x.nome}${x.parcelas > 1 ? ` (${x.parcela}/${x.parcelas})` : ""}`}
              detalhe={`${x.recebidoEm ? dataBR(x.recebidoEm) : nomeMes(x.idx)} · toque pra desfazer`}
              valor={fmtBRL(x.recebido)}
              onClick={() => desfazer(x)}
            />
          ))}
        </div>
      )}
    </Folha>
  );
}

const CHAVE_PIX = "dayforge-fin-pix";
function lerPix() {
  try {
    return localStorage.getItem(CHAVE_PIX) || "";
  } catch {
    return "";
  }
}

function Cobrar({ p, idxHoje, onFechar }) {
  const abertos = p.itens.filter((x) => x.aberto > 0);
  const temProxima = abertos.some((x) => x.futuro && x.idx <= idxHoje + 1);
  const [ate, setAte] = useState(p.agora > 0 || !temProxima ? "agora" : "proxima");
  const [pix, setPix] = useState(lerPix);
  const [editado, setEditado] = useState(null);
  const itens = abertos.filter((x) => (ate === "tudo" ? true : !x.futuro || (ate === "proxima" && x.idx <= idxHoje + 1)));
  const futuros = abertos.filter((x) => !itens.includes(x));
  const texto = editado ?? mensagemCobranca({ nome: p.nome, itens, futuros, pix: pix.trim() });
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      toast("Mensagem copiada!", "success");
    } catch {
      toast("Não consegui copiar. Selecione o texto e copie.", "error");
    }
  };
  return (
    <Folha
      titulo={`Cobrar ${p.nome}`}
      onFechar={onFechar}
      rodape={
        <>
          <Botao tipo="leve" onClick={copiar} aria-label="Copiar mensagem"><Copy size={16} /></Botao>
          <Botao
            cor="#0b8457" style={{ flex: 1 }} disabled={!itens.length && editado === null}
            onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank", "noopener")}
          >
            <MessageCircle size={16} /> Abrir no WhatsApp
          </Botao>
        </>
      }
    >
      <Campo nome="O que cobrar">
        <Chips
          valor={ate}
          onChange={(v) => { setAte(v); setEditado(null); }}
          opcoes={[
            { id: "agora", nome: "Só o que já venceu" },
            ...(temProxima ? [{ id: "proxima", nome: `Até ${nomeMes(idxHoje + 1)}` }] : []),
            { id: "tudo", nome: "Tudo que falta" },
          ]}
        />
      </Campo>
      <Campo nome="Sua chave Pix (opcional, fica só neste aparelho)">
        <input
          value={pix}
          placeholder="E-mail, celular ou chave aleatória"
          onChange={(e) => {
            setPix(e.target.value);
            setEditado(null);
            try {
              localStorage.setItem(CHAVE_PIX, e.target.value);
            } catch {
              // sem armazenamento: vale só pra esta mensagem
            }
          }}
        />
      </Campo>
      <Campo nome="Mensagem (pode mudar)" dica="Você escolhe o contato no WhatsApp e confirma o envio lá.">
        <textarea
          rows={12} value={texto} onChange={(e) => setEditado(e.target.value)}
          style={{ width: "100%", boxSizing: "border-box", background: COR.campo, border: `1px solid ${COR.borda}`, color: COR.txt, padding: 12, fontSize: 14, lineHeight: 1.5, resize: "vertical" }}
        />
      </Campo>
    </Folha>
  );
}

function Receber({ fin, p, onFechar }) {
  const abertos = p.itens.filter((x) => x.aberto > 0);
  const total = soma(abertos, (x) => x.aberto);
  const [valor, setValor] = useState(paraCampo(p.agora || total));
  const [data, setData] = useState(dataLocal());
  const [somar, setSomar] = useState(false); // só vira entrada se a pessoa marcar
  const v = num(valor);
  const { partes, sobra } = distribuirPagamento(abertos, v);

  const [salvar, salvando] = useTravado(async () => {
    if (v <= 0) return toast("Informe quanto recebeu!", "error");
    if (sobra > 0) return toast(`${p.nome} só te deve ${fmtBRL(total)}.`, "error");
    if (!data) return toast("Informe a data!", "error");
    let baixado = 0;
    for (const { it, valor: pago, quita } of partes) {
      let ok;
      if (it.origem === "cartao")
        ok = await fin.atualizarCompra(it.item, { valor_recebido: r2(it.item.valor_recebido + pago), recebido_em: data });
      else if (quita) ok = await fin.atualizar("dividas", it.id, { recebido: true, data_recebido: data });
      else {
        // Pagou só um pedaço: a dívida fica com o resto e o pedaço vira histórico
        ok = await fin.atualizar("dividas", it.id, { valor: r2(it.valor - pago) });
        if (ok) ok = await fin.inserir("dividas", [camposPagamentoDivida(it.item, pago, data)]);
      }
      if (!ok) break;
      baixado = r2(baixado + pago);
    }
    if (baixado > 0 && somar) await fin.somarReembolso(p.nome, baixado, data);
    if (baixado < v) return toast(`Só consegui dar baixa em ${fmtBRL(baixado)}. Confira a lista.`, "error");
    toast(`Recebido ${fmtBRL(v)} de ${p.nome}!`, "success");
    onFechar();
  });

  return (
    <Folha
      titulo={`Recebi de ${p.nome}`}
      sub={`Deve ${fmtBRL(p.agora)} agora, ${fmtBRL(total)} contando o que vai vencer`}
      onFechar={onFechar}
      rodape={<Botao cor="#0b8457" style={{ flex: 1 }} disabled={salvando} onClick={salvar}>{salvando ? "Salvando..." : "Confirmar recebimento"}</Botao>}
    >
      <Valor grande value={valor} onChange={setValor} />
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
        {p.agora > 0 && <Botao pequeno tipo="leve" onClick={() => setValor(paraCampo(p.agora))}>O que deve agora</Botao>}
        {p.depois > 0 && <Botao pequeno tipo="leve" onClick={() => setValor(paraCampo(total))}>Quitar tudo</Botao>}
      </div>
      <Campo nome="Quando">
        <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
      </Campo>
      <Marcar checked={somar} onChange={setSomar}>
        Somar no meu saldo (entra como reembolso, não conta como renda)
      </Marcar>
      {partes.length > 0 && (
        <Campo nome="Vai dar baixa em (do mais antigo pro mais novo)">
          {partes.map(({ it, valor: x, quita }) => (
            <Par key={`${it.origem}-${it.id}`} nome={`${it.nome}${it.parcelas > 1 ? ` (${it.parcela}/${it.parcelas})` : ""} · ${mesCurto(it.idx)}`} valor={`${fmtBRL(x)}${quita ? "" : " (parte)"}`} />
          ))}
        </Campo>
      )}
      {sobra > 0 && <div style={{ fontSize: 13, color: COR.aviso, marginTop: 10 }}>Sobram {fmtBRL(sobra)} além do que {p.nome} deve.</div>}
    </Folha>
  );
}
