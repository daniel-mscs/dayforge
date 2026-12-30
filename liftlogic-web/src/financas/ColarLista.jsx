import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "../lib/toast";
import { useTravado } from "../lib/useTravado";
import { fmtBRL, gerarUUID, limparPessoa, nomeMes, num, paraCampo, r2, soma } from "../lib/financas";
import { donoDaLista, jaLancado, lerLista, montarLista, valorNoMes } from "../lib/listaCompras";
import { Botao, Campo, Chips, COR, Folha, QuemE } from "./ui";

const inteiro = (s) => parseInt(s, 10) || 0;

// Cola uma lista escrita à mão, confere linha por linha e lança tudo de uma vez
export default function ColarLista({ fin, i: mesDaTela, idxHoje, alvo, pessoas, onFechar }) {
  const { d } = fin;
  const [texto, setTexto] = useState("");
  const [itens, setItens] = useState(null);
  const [ignoradas, setIgnoradas] = useState([]);
  const [i, setI] = useState(Math.max(mesDaTela, idxHoje));
  const [quem, setQuem] = useState("");
  const [destino, setDestino] = useState(alvo.cartaoId || d.cartoes[0]?.id || "dinheiro");
  const pessoa = limparPessoa(quem);

  const ler = () => {
    const dono = donoDaLista(texto, pessoas);
    const r = lerLista(texto, dono);
    if (!r.itens.length) return toast("Não achei nenhum valor nessa lista.", "error");
    if (dono) setQuem(dono);
    setIgnoradas(r.ignoradas);
    setItens(r.itens.map((x) => ({ ...x, id: gerarUUID(), total: paraCampo(x.total), vezes: String(x.vezes), atual: String(x.atual), usar: null })));
  };

  // Os campos ficam como texto enquanto a pessoa digita
  const prontos = (itens || []).map((x) => {
    const vezes = Math.min(99, Math.max(1, inteiro(x.vezes)));
    const y = { ...x, total: r2(num(x.total)), vezes, atual: Math.min(vezes, Math.max(1, inteiro(x.atual))) };
    const repetido = jaLancado(y, d, i);
    // Repetido ou duvidoso começa desmarcado, até a pessoa decidir
    return { ...y, repetido, marcado: x.usar ?? (!repetido && !x.aviso) };
  });
  const escolhidos = prontos.filter((x) => x.marcado);
  const total = soma(escolhidos, valorNoMes);
  const mudar = (id, c) => setItens((l) => l.map((x) => (x.id === id ? { ...x, ...c } : x)));

  const [salvar, salvando] = useTravado(async () => {
    if (!escolhidos.length) return toast("Marque pelo menos um item.", "error");
    if (escolhidos.some((x) => !x.nome.trim())) return toast("Tem item marcado sem nome.", "error");
    if (escolhidos.some((x) => x.total <= 0)) return toast("Tem item marcado sem valor.", "error");
    if (destino === "dinheiro" && !pessoa) return toast("Escolha pra quem você emprestou.", "error");
    const { cartao, dividas } = montarLista(escolhidos.map((x) => ({ ...x, nome: x.nome.trim() })), { i, pessoa, destino, novoId: gerarUUID });
    const ok = destino === "dinheiro" ? await fin.inserir("dividas", dividas) : await fin.inserir("cartao", cartao);
    if (!ok) return;
    toast(`${escolhidos.length} ${escolhidos.length === 1 ? "item lançado" : "itens lançados"} em ${nomeMes(i)}.`, "success");
    onFechar();
  });

  const seta = { width: 44, height: 44, background: "none", border: "none", color: "#a5b4fc", display: "grid", placeItems: "center", cursor: "pointer" };
  const rotulo = { fontSize: 11, color: COR.sub, fontWeight: 600 };

  if (!itens)
    return (
      <Folha titulo="Colar lista" sub="Uma compra por linha, do jeito que você anota" onFechar={onFechar} rodape={<Botao style={{ flex: 1 }} disabled={!texto.trim()} onClick={ler}>Ler a lista</Botao>}>
        <textarea
          autoFocus aria-label="Lista de compras" rows={10} value={texto} onChange={(e) => setTexto(e.target.value)}
          placeholder={"mãe geladeira 1500 em 10x 2/10\nmãe tênis 240 = 80 3/3\ngasolina 50"}
          style={{ width: "100%", boxSizing: "border-box", background: COR.campo, color: COR.txt, border: `1px solid ${COR.borda}`, borderRadius: 12, padding: 12, fontSize: 16, lineHeight: 1.5, resize: "vertical", fontFamily: "inherit" }}
        />
        <p style={{ margin: "10px 0 0", fontSize: 12, color: COR.sub, lineHeight: 1.5 }}>
          O 2/10 quer dizer que está na 2ª de 10 parcelas. Nada é lançado antes de você conferir.
        </p>
      </Folha>
    );

  return (
    <Folha
      titulo="Confira a lista" sub={`${escolhidos.length} de ${prontos.length} marcados`} onFechar={onFechar}
      rodape={
        <>
          <Botao tipo="leve" onClick={() => setItens(null)}>Voltar</Botao>
          <Botao style={{ flex: 1 }} disabled={salvando} onClick={salvar}>Lançar · {fmtBRL(total)}</Botao>
        </>
      }
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: COR.campo, borderRadius: 12 }}>
        <button type="button" aria-label="Mês anterior da lista" style={seta} onClick={() => setI(i - 1)}><ChevronLeft size={18} /></button>
        <span style={{ textAlign: "center", fontSize: 14, fontWeight: 700, color: COR.txt }}>Parcelas de {nomeMes(i)}</span>
        <button type="button" aria-label="Próximo mês da lista" style={seta} onClick={() => setI(i + 1)}><ChevronRight size={18} /></button>
      </div>
      <Campo nome="De quem é"><QuemE key={itens[0].id} valor={quem} onChange={setQuem} pessoas={pessoa && !pessoas.includes(pessoa) && quem === donoDaLista(texto, pessoas) ? [...pessoas, pessoa] : pessoas} /></Campo>
      <Campo nome="Como foi pago" dica={destino === "dinheiro" ? "Entra em A receber como empréstimo, fora da fatura." : null}>
        <Chips opcoes={[...d.cartoes.map((c) => ({ id: c.id, nome: c.nome })), { id: "dinheiro", nome: "Dinheiro ou Pix" }]} valor={destino} onChange={setDestino} />
      </Campo>

      <div style={{ marginTop: 16 }}>
        {prontos.map((x, n) => {
          const cru = itens[n];
          return (
            <div key={x.id} role="group" aria-label={x.original} style={{ borderTop: "1px solid #ffffff12", padding: "12px 0" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <input type="checkbox" aria-label={`Lançar ${x.nome || x.original}`} checked={x.marcado} onChange={(e) => mudar(x.id, { usar: e.target.checked })} />
                <input aria-label="Nome da compra" placeholder="O que foi comprado" value={cru.nome} onChange={(e) => mudar(x.id, { nome: e.target.value })} style={{ flex: 1, minWidth: 0 }} />
                <span style={{ fontSize: 14, fontWeight: 700, color: x.marcado ? COR.txt : COR.sub, whiteSpace: "nowrap", minWidth: 78, textAlign: "right" }}>{fmtBRL(valorNoMes(x))}</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 8, marginTop: 8, paddingLeft: 32 }}>
                <label style={rotulo}>Total<input inputMode="decimal" value={cru.total} onChange={(e) => mudar(x.id, { total: e.target.value.replace(/[^\d.,]/g, "") })} /></label>
                <label style={rotulo}>Parcela<input inputMode="numeric" value={cru.atual} onChange={(e) => mudar(x.id, { atual: e.target.value.replace(/\D/g, "") })} /></label>
                <label style={rotulo}>De<input inputMode="numeric" value={cru.vezes} onChange={(e) => mudar(x.id, { vezes: e.target.value.replace(/\D/g, "") })} /></label>
              </div>
              {(x.repetido || x.aviso) && (
                <div style={{ fontSize: 12, color: COR.aviso, marginTop: 8, paddingLeft: 32, lineHeight: 1.45 }}>
                  ⚠ {x.repetido ? `Parece já estar lançado: ${x.repetido.nome}${x.repetido.pessoa ? ` (${x.repetido.pessoa})` : " (como seu)"}.` : x.aviso}
                  {!x.marcado && " Marque pra lançar."}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {ignoradas.length > 0 && <p style={{ fontSize: 12, color: COR.sub, lineHeight: 1.5 }}>Sem valor, ficou de fora: {ignoradas.join("; ")}.</p>}
    </Folha>
  );
}
