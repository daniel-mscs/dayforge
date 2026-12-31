import React, { useState } from "react";
import { Check } from "lucide-react";
import { toast } from "../lib/toast";
import { useTravado } from "../lib/useTravado";
import { cartoesDoMes, planoDeAdiantar, podeAdiantar, proximasFaturas } from "../lib/adiantar";
import { contaPaga, dataLocal, deIdx, fmtBRL, mesCurto, nomeMes, num, pagamentoDeFatura, paraCampo, r2, soma, valorConta } from "../lib/financas";
import { ehSalario, lerSalario } from "../lib/salario";
import { Receber, SalarioDoMes } from "./Salario";
import { apagarLancamentos } from "./apagar";
import { Bloco, Botao, Campo, Chips, COR, Divisao, Folha, Linha, LinhaSobra, Lixeira, Par, Valor, Vazio } from "./ui";

// O mês inteiro numa página, como numa planilha: entradas, contas, cartão e gastos
export default function MesNaFolha({ fin, m, i, lancar, editar }) {
  const [adiantar, setAdiantar] = useState(false);
  const [receber, setReceber] = useState(null);
  const { d } = fin;
  const ehFatura = (x) => !!pagamentoDeFatura(x.nome, d.cartoes);
  const contas = [...m.contas.filter((c) => !ehFatura(c))].sort((a, b) => contaPaga(a) - contaPaga(b));
  const gastos = m.gastos.filter((g) => !ehFatura(g));
  const cartoes = cartoesDoMes(m);
  const totalCartao = soma(cartoes, (c) => c.valor);
  const proximas = proximasFaturas(d, i, fin.regra);
  const comOutros = proximas.some((p) => p.partes.length > 0);
  const apagar = (tipo, x, nome) => apagarLancamentos(fin, [{ tipo, x }], `Apagar "${nome}" de ${nomeMes(i)}?`);
  const deixar = fin.regra.deixar ?? 1000;
  const livre = r2(m.livre - deixar);

  const [marcar, marcando] = useTravado((c) =>
    fin.atualizar("contas", c.id, contaPaga(c) ? { valor_pago: null, data_pago: null } : { valor_pago: Number(c.planejado) || 0, data_pago: dataLocal() }),
  );
  const mais = (tipo, nome) => <Botao pequeno tipo="leve" aria-label={`Adicionar ${nome}`} onClick={() => lancar({ tipo })}>+</Botao>;
  const titulo = (nome, v) => <>{nome} <span style={{ color: COR.txt2, fontWeight: 600 }}>· {fmtBRL(v)}</span></>;
  const linhaConta = (c) => (
    <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <button
        type="button" role="checkbox" aria-checked={contaPaga(c)} aria-label={`${c.nome} paga`} disabled={marcando} onClick={() => marcar(c)}
        style={{ width: 26, height: 26, flexShrink: 0, borderRadius: 7, border: `2px solid ${contaPaga(c) ? "#10b981" : "#64748b"}`, background: contaPaga(c) ? "#10b981" : "none", color: "#fff", display: "grid", placeItems: "center", cursor: "pointer", padding: 0 }}
      >
        {contaPaga(c) && <Check size={16} strokeWidth={3} />}
      </button>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Linha nome={c.nome} detalhe={contaPaga(c) ? "Paga" : "Falta pagar"} valor={fmtBRL(valorConta(c))} onClick={() => editar("conta", c)} />
      </div>
      <Lixeira nome={c.nome} onClick={() => apagar("conta", c, c.nome)} />
    </div>
  );

  return (
    <>
      <Bloco titulo={titulo("Cartão", totalCartao)} acao={mais("cartao", "compra")}>
        {!cartoes.length && <Vazio>Nenhuma fatura em {nomeMes(i)}. Lance a fatura inteira em Contas com o nome do cartão, ou compra por compra aqui.</Vazio>}
        {cartoes.map((c) => {
          const contasDele = m.contas.filter((x) => pagamentoDeFatura(x.nome, d.cartoes)?.cartaoId === c.id);
          if (contasDele.length === 1 && valorConta(contasDele[0]) === c.valor) return linhaConta(contasDele[0]);
          return <Par key={c.id} nome={c.nome} valor={fmtBRL(c.valor)} />;
        })}
        {m.partes.length > 0 && <div style={{ marginTop: 14 }}><Divisao total={totalCartao} partes={m.partes} /></div>}
        {proximas.length > 0 && (
          <div style={{ borderTop: "1px solid #ffffff10", marginTop: 8, paddingTop: 10 }}>
            <div style={{ fontSize: 13, color: COR.txt2, marginBottom: 6 }}>Depois de {nomeMes(i)} ainda vêm <b style={{ color: COR.txt }}>{fmtBRL(soma(proximas, (p) => p.total))}</b>{comOutros && <>. Seu: <b style={{ color: COR.txt }}>{fmtBRL(soma(proximas, (p) => p.meu))}</b></>}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))", gap: 6 }}>
              {proximas.map((p) => (
                <div key={p.i} style={{ background: COR.campo, borderRadius: 8, padding: "7px 8px", fontSize: 11, color: COR.sub }}>
                  {mesCurto(p.i)}
                  <b style={{ display: "block", fontSize: 13, color: COR.txt, marginTop: 2 }}>{Math.round(p.total).toLocaleString("pt-BR")}</b>
                  {comOutros && <span style={{ color: "#a5b4fc" }}>seu {Math.round(p.meu).toLocaleString("pt-BR")}</span>}
                </div>
              ))}
            </div>
          </div>
        )}
        {podeAdiantar(d, i).length > 0 && (
          <>
            {livre > 0 && <p style={{ margin: "12px 0 0", fontSize: 13, color: COR.txt2, lineHeight: 1.5 }}>Deixando {fmtBRL(deixar)} na conta, dá pra adiantar até <b style={{ color: "#34d399" }}>{fmtBRL(livre)}</b>.</p>}
            <Botao tipo="leve" cor="#10b981" style={{ width: "100%", marginTop: 10 }} onClick={() => setAdiantar(true)}>Adiantar parcelas</Botao>
          </>
        )}
      </Bloco>

      <Bloco titulo={titulo("Entradas", m.entrou)} acao={mais("entrada", "entrada")}>
        <LinhaSobra m={m} />
        {!m.entradas.length && !m.sobraAuto && <Vazio>Salário, o que te pagam, bônus.</Vazio>}
        {m.entradas.filter((e) => ehSalario(e.nome, fin.regra.quinto)).map((e) => <SalarioDoMes key={e.id} s={lerSalario(e, fin.regra)} abrir={setReceber} onApagar={() => apagar("entrada", e, e.nome)} />)}
        {m.entradas.filter((e) => !ehSalario(e.nome, fin.regra.quinto)).map((e) => (
          <Linha key={e.id} nome={e.nome} valor={fmtBRL(e.valor)} onClick={() => editar("entrada", e)} onApagar={() => apagar("entrada", e, e.nome)} />
        ))}
      </Bloco>

      <Bloco titulo={titulo("Contas", soma(contas, valorConta))} acao={mais("conta", "conta")} dica={contas.length ? "Marque o quadradinho quando pagar." : null}>
        {!contas.length && <Vazio>Aluguel, luz, internet.</Vazio>}
        {contas.map(linhaConta)}
      </Bloco>

      <Bloco titulo={titulo("Gastos", soma(gastos, (g) => g.valor))} acao={mais("gasto", "gasto")}>
        {!gastos.length && <Vazio>Mercado, Uber, o que pagar fora das contas e do cartão.</Vazio>}
        {gastos.map((g) => (
          <Linha key={g.id} nome={g.nome} detalhe={g.categoria} valor={fmtBRL(g.valor)} onClick={() => editar("gasto", g)} onApagar={() => apagar("gasto", g, g.nome)} />
        ))}
      </Bloco>

      {receber && <Receber fin={fin} s={receber} onFechar={() => setReceber(null)} />}
      {adiantar && <Adiantar fin={fin} m={m} i={i} deixar={deixar} onFechar={() => setAdiantar(false)} />}
    </>
  );
}

// Tira a parcela das próximas faturas e soma na deste mês
function Adiantar({ fin, m, i, deixar, onFechar }) {
  const { d } = fin;
  const cartoes = podeAdiantar(d, i);
  const [cartao, setCartao] = useState(cartoes[0].id);
  const [parcela, setParcela] = useState("");
  const [vezes, setVezes] = useState("");
  const [minimo, setMinimo] = useState(paraCampo(deixar));
  const v = num(parcela);
  const n = Math.min(60, parseInt(vezes, 10) || 0);
  const p = v > 0 && n > 0 ? planoDeAdiantar(d, i, cartao, v, n) : null;
  const pronto = p && !p.parou;
  const sobra = pronto ? r2(m.livre - p.total) : m.livre;
  const min = num(minimo);
  const nome = cartoes.find((c) => c.id === cartao)?.nome;

  const [salvar, salvando] = useTravado(async () => {
    if (!pronto) return toast("Diga o valor da parcela e quantas faltam.", "error");
    // Primeiro a deste mês: se cair a internet no meio, nada some da conta
    const ok = p.atual
      ? await fin.atualizar("contas", p.atual.id, { planejado: r2(Number(p.atual.planejado) + p.total) })
      : await fin.inserir("contas", [{ ...deIdx(i), nome: `Fatura ${nome}`, planejado: p.total }]);
    if (!ok) return;
    const r = await Promise.all(p.meses.map((x) => (x.fica > 0 ? fin.atualizar("contas", x.conta.id, { planejado: x.fica }) : fin.apagar("contas", [x.conta.id]))));
    if (min !== deixar) await fin.salvarRegra({ ...fin.regra, deixar: min });
    if (r.every(Boolean)) toast(`Pronto: ${fmtBRL(p.total)} a mais agora, ${fmtBRL(v)} a menos por mês.`, "success");
    else toast(`${nomeMes(i)} mudou, mas nem todas as próximas faturas. Confira em Contas.`, "error");
    onFechar();
  });

  return (
    <Folha titulo="Adiantar parcelas" sub={`Pagar em ${nomeMes(i)} pra parar de vir depois`} onFechar={onFechar} rodape={<Botao style={{ flex: 1 }} disabled={salvando || !pronto} onClick={salvar}>{pronto ? `Mudar as faturas · ${fmtBRL(p.total)}` : "Mudar as faturas"}</Botao>}>
      <Campo nome="Cartão"><Chips opcoes={cartoes} valor={cartao} onChange={setCartao} /></Campo>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Campo nome="Valor da parcela"><Valor value={parcela} onChange={setParcela} /></Campo>
        <Campo nome="Quantas faltam"><input aria-label="Quantas faltam" inputMode="numeric" placeholder="Ex: 5" value={vezes} onChange={(e) => setVezes(e.target.value.replace(/\D/g, ""))} /></Campo>
      </div>
      <Campo nome="Quero que sobre na conta"><Valor value={minimo} onChange={setMinimo} /></Campo>
      <div style={{ background: COR.campo, borderRadius: 12, padding: "8px 14px", marginTop: 16 }}>
        <Par nome={`Sobra hoje em ${nomeMes(i)}`} valor={fmtBRL(m.livre)} />
        <Par nome="Vai adiantar" valor={pronto ? `− ${fmtBRL(p.total)}` : "−"} />
        <Par forte nome={<b style={{ color: COR.txt }}>Vai sobrar</b>} valor={fmtBRL(sobra)} cor={sobra >= min ? "#34d399" : COR.ruim} />
      </div>
      {p?.parou && <p style={{ fontSize: 13, color: COR.aviso, lineHeight: 1.5 }}>⚠ A fatura de {nomeMes(p.parou)} não tem essa parcela. Confira o valor ou quantas faltam.</p>}
      {pronto && sobra < min && <p style={{ fontSize: 13, color: COR.aviso, lineHeight: 1.5 }}>⚠ Passa em {fmtBRL(min - sobra)} do que você quer deixar.</p>}
      {pronto && <p style={{ fontSize: 13, color: COR.txt2, lineHeight: 1.5 }}>A fatura do {nome} fica {fmtBRL(v)} menor de {mesCurto(i + 1)} até {mesCurto(i + n)}. Peça o desconto no app do banco antes de pagar.</p>}
    </Folha>
  );
}
