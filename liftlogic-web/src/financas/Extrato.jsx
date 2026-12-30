import React, { useState } from "react";
import { Banknote, CreditCard, HandCoins, Receipt, Search, TrendingUp, Wallet } from "lucide-react";
import { CORES_CATEGORIA, contaPaga, dataBR, ehSobra, fmtBRL, idxDaData, idxMes, dataLocal, nomeMes, pagamentoDeFatura, soma, valorConta } from "../lib/financas";
import { apagarLancamentos } from "./apagar";
import { Bloco, Botao, Chips, COR, Etiqueta, Linha, Marcar, Par, Vazio } from "./ui";

const TIPOS = {
  entrada: { nome: "Entradas", icone: Wallet, cor: "#10b981", sinal: 1 },
  gasto: { nome: "Gastos", icone: Banknote, cor: "#ef4444", sinal: -1 },
  cartao: { nome: "Cartão", icone: CreditCard, cor: "#f97316", sinal: -1 },
  conta: { nome: "Contas", icone: Receipt, cor: "#06b6d4", sinal: -1 },
  investimento: { nome: "Aportes", icone: TrendingUp, cor: "#f59e0b", sinal: -1 },
  divida: { nome: "Emprestei", icone: HandCoins, cor: "#a78bfa", sinal: 0 },
};
const VAZIOS = { gasto: "Nenhum gasto", entrada: "Nenhuma entrada" };
const semAcento = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const PAGINA = 60;

// `so` fixa um tipo (abas Gastos e Entradas). Sem ele, procura em tudo.
export default function Extrato({ fin, m, i, so, editar }) {
  const { d } = fin;
  const [filtro, setFiltro] = useState(so || "tudo");
  const [busca, setBusca] = useState("");
  const [todosMeses, setTodosMeses] = useState(!so);
  const [sel, setSel] = useState(null); // ids marcados pra apagar, ou null
  const [limite, setLimite] = useState(PAGINA);

  // Entradas e aportes não têm data própria: usa o dia em que foi lançado,
  // se foi dentro do próprio mês.
  const criadoEm = (x) => {
    if (!x.created_at) return null;
    const dia = dataLocal(new Date(x.created_at));
    return idxDaData(dia) === idxMes(x.ano, x.mes) ? dia : null;
  };
  const tudo = [
    ...d.gastos.map((x) => ({ tipo: "gasto", x, nome: x.nome, cat: x.categoria, valor: x.valor, data: x.data })),
    ...d.cartao.map((x) => ({ tipo: "cartao", x, nome: x.item, cat: x.categoria, valor: x.valor, data: x.data_compra && !(x.parcela_atual > 1) ? x.data_compra : null })),
    ...d.entradas.map((x) => ({ tipo: "entrada", x, nome: x.nome, valor: x.valor, data: criadoEm(x) })),
    ...d.contas.map((x) => ({ tipo: "conta", x, nome: x.nome, valor: valorConta(x), data: x.data_pago })),
    ...d.investimentos.map((x) => ({ tipo: "investimento", x, nome: x.tipo, valor: x.valor, data: criadoEm(x) })),
    ...(so ? [] : d.dividas.map((x) => ({ tipo: "divida", x, nome: x.descricao || `Emprestei pra ${x.pessoa}`, valor: x.valor, data: x.data, idx: idxDaData(x.data || dataLocal()) }))),
  ].map((l) => ({ ...l, id: `${l.tipo}-${l.x.id}`, idx: l.idx ?? idxMes(l.x.ano, l.x.mes) }));
  const q = semAcento(busca.trim());
  const lista = tudo
    .filter((l) => (todosMeses && q) || l.idx === i)
    .filter((l) => filtro === "tudo" || l.tipo === filtro)
    .filter((l) => !q || semAcento([l.nome, l.cat, l.x.pessoa].join(" ")).includes(q));

  const grupos = new Map();
  lista
    .slice()
    .sort((a, b) => b.idx - a.idx || String(b.data || "").localeCompare(String(a.data || "")))
    .slice(0, limite)
    .forEach((l) => {
      const k = l.data ? dataBR(l.data) : l.tipo === "cartao" ? `Fatura de ${nomeMes(l.idx)}` : `${nomeMes(l.idx)}, sem dia`;
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(l);
    });

  const entrou = soma(lista.filter((l) => l.tipo === "entrada" && !ehSobra(l.nome)), (l) => l.valor);
  // Com as compras do cartão na lista, somar também o pagamento da fatura contaria 2x
  const ehFatura = (l) => (l.tipo === "conta" || l.tipo === "gasto") && !!pagamentoDeFatura(l.nome, d.cartoes);
  const temFatura = filtro === "tudo" && lista.some(ehFatura) && lista.some((l) => l.tipo === "cartao");
  const saiu = soma(lista.filter((l) => l.tipo !== "entrada" && l.tipo !== "divida" && !l.x.repetido && !(temFatura && ehFatura(l))), (l) => l.valor);

  // Só vale o que está na tela: mudou o mês ou a busca, o resto não é apagado
  const marcados = sel ? lista.filter((l) => sel.has(l.id)) : [];
  const alternar = (id) => setSel((p) => {
    const n = new Set(p);
    if (!n.delete(id)) n.add(id);
    return n;
  });
  const apagarUm = (l) =>
    l.x.total_parcelas > 1
      ? editar(l.tipo, l.x) // lá escolhe entre só esta e todas as parcelas
      : apagarLancamentos(fin, [l], `Apagar "${l.nome}" de ${fmtBRL(l.valor)}, em ${nomeMes(l.idx)}?`);
  const apagarMarcados = async () => {
    const parcelas = marcados.some((l) => l.x.total_parcelas > 1) ? " Das compras parceladas, só saem as parcelas marcadas." : "";
    if (await apagarLancamentos(fin, marcados, `Apagar ${marcados.length === 1 ? "1 lançamento" : `${marcados.length} lançamentos`}? Não dá pra desfazer.${parcelas}`)) setSel(null);
  };

  return (
    <Bloco>
      {so === "entrada" && (
        <div style={{ borderBottom: "1px solid #ffffff10", paddingBottom: 8, marginBottom: 14 }}>
          <Par nome="Já tinha antes" valor={fmtBRL(m.trazido)} />
          <Par nome={`Entrou em ${nomeMes(i)}`} valor={`+ ${fmtBRL(m.totalEntradas)}`} />
          <Par forte nome={<b style={{ color: COR.txt }}>Total pra usar</b>} valor={fmtBRL(m.trazido + m.totalEntradas)} cor="#34d399" />
        </div>
      )}
      <div style={{ position: "relative" }}>
        <Search size={16} color={COR.sub} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)" }} />
        <input
          type="search"
          aria-label="Buscar lançamento"
          placeholder={so ? `Buscar em ${TIPOS[so].nome.toLowerCase()}` : "Ex: Netflix, mercado, mãe"}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          style={{ paddingLeft: 40 }}
        />
      </div>
      {q && <Marcar checked={todosMeses} onChange={setTodosMeses}>Procurar em todos os meses</Marcar>}
      {!so && <Chips
        rolar
        style={{ marginTop: 12 }}
        valor={filtro}
        onChange={(v) => { setFiltro(v); setLimite(PAGINA); }}
        opcoes={[{ id: "tudo", nome: "Tudo" }, ...Object.entries(TIPOS).map(([id, t]) => ({ id, nome: t.nome }))]}
      />}
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, fontSize: 13, color: COR.sub, margin: "14px 0 4px" }}>
        <span>{lista.length} lançamento{lista.length !== 1 ? "s" : ""}</span>
        <span>
          {entrou > 0 && <b style={{ color: "#34d399" }}>+ {fmtBRL(entrou)}</b>}
          {entrou > 0 && saiu > 0 && "  "}
          {saiu > 0 && <b style={{ color: COR.txt }}>− {fmtBRL(saiu)}</b>}
        </span>
      </div>
      {lista.length > 0 && (
        <div style={{ position: "sticky", top: 0, zIndex: 5, background: "#161b25", padding: "8px 0", display: "flex", flexWrap: "wrap", gap: 8 }}>
          {!sel && <Botao pequeno tipo="leve" onClick={() => setSel(new Set())}>Marcar vários</Botao>}
          {sel && (
            <>
              <Botao pequeno cor="#dc2626" disabled={!marcados.length} onClick={apagarMarcados}>Apagar {marcados.length || ""}</Botao>
              <Botao pequeno tipo="leve" onClick={() => setSel(marcados.length === lista.length ? new Set() : new Set(lista.map((l) => l.id)))}>{marcados.length === lista.length ? "Desmarcar tudo" : `Marcar todos (${lista.length})`}</Botao>
              <Botao pequeno tipo="texto" onClick={() => setSel(null)}>Cancelar</Botao>
            </>
          )}
        </div>
      )}
      {temFatura && <div style={{ fontSize: 12, color: COR.sub }}>O pagamento da fatura não entra na soma, porque as compras já estão nela.</div>}
      {lista.length === 0 && <Vazio>{q ? "Nada encontrado com essa busca." : `${VAZIOS[so] || "Nada lançado"} em ${nomeMes(i)}.`}</Vazio>}
      {[...grupos].map(([titulo, itens]) => (
        <div key={titulo} style={{ marginTop: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: COR.sub, marginBottom: 4 }}>{titulo}</div>
          {itens.map((l) => {
            const t = TIPOS[l.tipo];
            const pendente = l.tipo === "conta" && !contaPaga(l.x);
            return (
              <Linha
                key={l.id}
                icone={sel ? <span style={{ width: 18, height: 18, borderRadius: 5, border: "2px solid currentColor", display: "grid", placeItems: "center", fontSize: 13, fontWeight: 800 }}>{sel.has(l.id) ? "✓" : ""}</span> : <t.icone size={16} />}
                marcado={sel?.has(l.id)}
                onApagar={sel ? undefined : () => apagarUm(l)}
                cor={CORES_CATEGORIA[l.cat] || t.cor}
                nome={l.nome}
                detalhe={
                  <>
                    {[!so && t.nome.replace(/s$/, ""), l.cat, l.x.total_parcelas > 1 && `${l.x.parcela_atual}/${l.x.total_parcelas}`, pendente && "falta pagar", l.x.repetido && "repetido, não soma", l.tipo === "entrada" && ehSobra(l.nome) && "saldo do começo do mês"].filter(Boolean).join(" · ")}
                    {l.x.pessoa && <> <Etiqueta>{l.x.pessoa}</Etiqueta></>}
                  </>
                }
                valor={`${t.sinal > 0 ? "+ " : t.sinal < 0 ? "− " : ""}${fmtBRL(l.valor)}`}
                corValor={t.sinal > 0 ? "#34d399" : undefined}
                extra={l.x.parte > 0 && l.x.meu > 0 ? `seu: ${fmtBRL(l.x.meu)}` : null}
                onClick={() => (sel ? alternar(l.id) : editar(l.tipo, l.x))}
              />
            );
          })}
        </div>
      ))}
      {lista.length > limite && (
        <button type="button" onClick={() => setLimite((n) => n + PAGINA)} style={{ width: "100%", minHeight: 44, marginTop: 10, background: COR.campo, border: "none", borderRadius: 10, color: COR.txt2, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
          Mostrar mais
        </button>
      )}
    </Bloco>
  );
}
