import React, { useMemo, useState } from "react";
import { AlertTriangle, ChevronRight, CreditCard, HandCoins, Receipt, TrendingUp } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "../lib/toast";
import { useTravado } from "../lib/useTravado";
import {
  CORES_CATEGORIA, GRUPOS, SEM_DETALHE, calcularMes, dataBR, deIdx, diaFechamentoDe, fmtBRL, idxMes, mesCurto, MESES, nomeMes, num, paraCampo, r2, soma,
} from "../lib/financas";
import { cartoesDoMes } from "../lib/adiantar";
import MesNaFolha from "./MesNaFolha";
import Repetidos from "./Repetidos";
import { Barra, Bloco, Botao, Campo, Chips, COR, Folha, Linha, Par, Ponto, Vazio } from "./ui";

const TIPO_NOME = { gasto: "Gasto", conta: "Conta", cartao: "Cartão" };

export default function VisaoGeral({ fin, m, i, idxHoje, pessoas, irPara, setI, lancar, editar, abrirRegra }) {
  const { d, regra } = fin;
  const [detalhe, setDetalhe] = useState(null); // { titulo, filtro, categoria? }
  const [acerto, setAcerto] = useState(null);
  const [mais, setMais] = useState(false);
  const hoje = new Date();
  const ehAtual = i === idxHoje;

  const historico = useMemo(
    () => Array.from({ length: 6 }, (_, k) => calcularMes(d, i - 5 + k, regra)),
    [d, i, regra],
  );
  // Média dos últimos 3 meses que têm lançamento, pra comparar
  const base = historico.slice(2, 5).filter((x) => x.totalMeu > 0);
  const media = (cat) => (base.length ? soma(base, (x) => x.categorias[cat]) / base.length : null);

  const { ano, mes } = deIdx(i);
  const diasNoMes = new Date(ano, mes + 1, 0).getDate();
  const diasRestantes = diasNoMes - hoje.getDate() + 1;
  const totalCartao = soma(cartoesDoMes(m), (c) => c.valor);
  const receberAgora = soma(pessoas, (p) => p.agora);

  const avisos = [];
  if (ehAtual) {
    const anterior = historico[4];
    if (anterior.faltaFatura > 0)
      avisos.push({
        icone: <CreditCard size={16} />, cor: COR.aviso, nome: `Fatura de ${nomeMes(i - 1)} sem pagamento`,
        detalhe: "Se já pagou, registre pra o saldo bater", valor: anterior.faltaFatura, ir: () => irPara("cartao", { i: i - 1 }),
      });
    d.cartoes.forEach((c) => {
      const f = m.faturas.find((x) => x.id === c.id);
      if (!f || f.aberto + f.previsto <= 0) return;
      const fecha = Math.min(diaFechamentoDe(c), diasNoMes) - hoje.getDate();
      if (fecha >= 0 && fecha <= 5)
        avisos.push({
          icone: <CreditCard size={16} />, cor: COR.aviso, nome: `${c.nome} fecha ${fecha === 0 ? "hoje" : `em ${fecha} dia${fecha > 1 ? "s" : ""}`}`,
          detalhe: f.outros > 0 ? `Sua parte: ${fmtBRL(f.meu)}` : "Compra depois do fechamento vai pra próxima", valor: f.total, ir: () => irPara("cartao"),
        });
    });
  }
  if (m.pendentes.length)
    avisos.push({
      icone: <Receipt size={16} />, cor: "#06b6d4", nome: `${m.pendentes.length} conta${m.pendentes.length > 1 ? "s" : ""} pra pagar`,
      detalhe: m.pendentes.slice(0, 3).map((c) => c.nome).join(", "), valor: m.totalPendente, ir: () => irPara("contas"),
    });
  if (ehAtual && receberAgora > 0)
    avisos.push({
      icone: <HandCoins size={16} />, cor: COR.outros, nome: "Pra cobrar agora",
      detalhe: pessoas.filter((p) => p.agora > 0).map((p) => p.nome).join(", "), valor: receberAgora, ir: () => irPara("pessoas"),
    });
  d.limites.forEach((l) => {
    const g = m.categorias[l.categoria] || 0;
    const lim = Number(l.valor_limite);
    if (lim > 0 && g >= lim * 0.8)
      avisos.push({
        icone: <AlertTriangle size={16} />, cor: g > lim ? "#ef4444" : COR.aviso,
        nome: g > lim ? `${l.categoria} passou do limite` : `${l.categoria} perto do limite`,
        detalhe: g > lim ? `${fmtBRL(g - lim)} acima de ${fmtBRL(lim)}` : `Restam ${fmtBRL(lim - g)} de ${fmtBRL(lim)}`,
        valor: g, ir: () => abrirCategoria(l.categoria),
      });
  });

  function abrirCategoria(cat) {
    setDetalhe({ titulo: cat, categoria: cat, filtro: (x) => x.categoria === cat });
  }

  const ranking = Object.entries(m.categorias).sort((a, b) => b[1] - a[1]);
  const maior = ranking[0]?.[1] || 1;
  const itensDetalhe = detalhe ? m.destinos.filter(detalhe.filtro).sort((a, b) => b.valor - a.valor) : [];

  const [salvarAcerto, salvando] = useTravado(async () => {
    const real = num(acerto); // aceita negativo
    if (acerto.trim() === "") return toast("Digite quanto tem na conta.", "error");
    if (await fin.salvarSaldo(i, r2(m.trazido + real - m.naConta))) {
      toast("Saldo acertado!", "success");
      setAcerto(null);
    }
  });

  return (
    <>
      {/* Os meses do ano, como abas de planilha */}
      <Chips
        style={{ display: "grid", gridTemplateColumns: "repeat(6, minmax(0, 1fr))" }} valor={i} onChange={setI}
        opcoes={MESES.map((n, k) => ({ id: idxMes(ano, k), nome: n.slice(0, 3) }))}
      />

      {/* Onde estou */}
      <Bloco style={{ borderColor: m.livre >= 0 ? "#10b98155" : "#ef444466", padding: 20 }}>
        <div style={{ fontSize: 13, color: COR.sub }}>
          {i < idxHoje ? `Como ${nomeMes(i)} fechou` : `Sobra em ${nomeMes(i)}`}
        </div>
        <div style={{ fontSize: 36, fontWeight: 800, letterSpacing: "-0.02em", color: m.livre >= 0 ? COR.txt : COR.ruim, marginTop: 4 }}>
          {fmtBRL(m.livre)}
        </div>
        <div style={{ fontSize: 13, color: COR.txt2, marginTop: 4, lineHeight: 1.45 }}>
          {m.livre < 0
            ? `Vai faltar ${fmtBRL(-m.livre)} depois de pagar tudo.`
            : ehAtual
              ? `Dá ${fmtBRL(m.livre / diasRestantes)} por dia, já com tudo que falta pagar separado.`
              : "Depois de pagar tudo que está lançado."}
        </div>
        <div style={{ marginTop: 12, borderTop: "1px solid #ffffff10", paddingTop: 6 }}>
          <Par nome="Já tinha antes" valor={fmtBRL(m.trazido)} />
          <Par nome="Entrou" valor={`+ ${fmtBRL(m.totalEntradas)}`} onClick={() => irPara("entradas")} />
          <Par nome={m.partes.length ? <>Cartão <span style={{ fontSize: 12, color: COR.sub }}>seu {fmtBRL(r2(totalCartao - soma(m.partes, (p) => p.valor)))}</span></> : "Cartão"} valor={`− ${fmtBRL(totalCartao)}`} />
          <Par nome="Contas e gastos" valor={`− ${fmtBRL(r2(m.saiu + m.aindaSai - totalCartao - m.totalInvest))}`} />
          {m.totalInvest > 0 && <Par nome="Investi" valor={`− ${fmtBRL(m.totalInvest)}`} onClick={() => irPara("investir")} />}
          <Par forte nome={<b style={{ color: COR.txt }}>{m.livre >= 0 ? "Sobra" : "Falta"}</b>} valor={fmtBRL(m.livre)} cor={m.livre >= 0 ? "#34d399" : COR.ruim} />
          {ehAtual && <Par nome="Na conta agora (estimado)" valor={fmtBRL(m.naConta)} />}
        </div>
        {ehAtual && receberAgora > 0 && (
          <div style={{ fontSize: 12, color: COR.sub, marginTop: 4 }}>
            Se te pagarem tudo, vira {fmtBRL(m.livre + receberAgora)}.
          </div>
        )}
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <Botao pequeno tipo="leve" onClick={() => setAcerto(m.naConta < 0 ? `-${paraCampo(-m.naConta)}` : paraCampo(m.naConta))}>Acertar saldo</Botao>
        </div>
      </Bloco>

      <MesNaFolha fin={fin} m={m} i={i} lancar={lancar} editar={editar} />

      <Repetidos fin={fin} />

      <Botao tipo="leve" aria-expanded={mais} onClick={() => setMais((v) => !v)}>{mais ? "Ver menos" : "Ver avisos, categorias, regra e gráfico"}</Botao>

      {mais && <>
      {avisos.length > 0 && (
        <Bloco titulo="Precisa de você">
          {avisos.map((a, k) => (
            <Linha key={k} icone={a.icone} cor={a.cor} nome={a.nome} detalhe={a.detalhe} valor={fmtBRL(a.valor)} onClick={a.ir} />
          ))}
        </Bloco>
      )}

      {/* Pra onde foi */}
      <Bloco
        titulo="Pra onde foi seu dinheiro"
        acao={m.totalMeu > 0 && <b style={{ color: COR.txt, fontSize: 15 }}>{fmtBRL(m.totalMeu)}</b>}
        dica={m.partes.length ? `Só o que é seu. ${fmtBRL(r2(m.outrosCartao + m.deOutros))} do cartão são de outras pessoas e ficaram de fora.` : null}
      >
        {ranking.length === 0 && <Vazio>Nada lançado em {nomeMes(i)}. Toque em Lançar pra começar.</Vazio>}
        {ranking.map(([cat, v]) => {
          const md = media(cat);
          const dif = md !== null ? v - md : null;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => abrirCategoria(cat)}
              style={{ width: "100%", background: "none", border: "none", padding: "8px 0", textAlign: "left", cursor: "pointer" }}
            >
              <span style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13, marginBottom: 5 }}>
                <span style={{ color: COR.txt, fontWeight: 600 }}>
                  {cat} <span style={{ color: COR.sub, fontWeight: 500 }}>{Math.round((v / m.totalMeu) * 100)}%</span>
                </span>
                <span style={{ color: COR.txt, fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}>
                  {fmtBRL(v)} <ChevronRight size={14} color={COR.sub} />
                </span>
              </span>
              <Barra altura={8} total={maior} partes={[{ v, cor: CORES_CATEGORIA[cat] || "#64748b", nome: cat }]} />
              {dif !== null && Math.abs(dif) >= 20 && cat !== SEM_DETALHE && (
                <span style={{ display: "block", fontSize: 12, color: COR.sub, marginTop: 4 }}>
                  {dif > 0 ? "▲" : "▼"} {fmtBRL(Math.abs(dif))} {dif > 0 ? "acima" : "abaixo"} da sua média
                </span>
              )}
            </button>
          );
        })}
      </Bloco>

      {/* Regra */}
      <Bloco
        titulo={`Regra ${regra.essenciais}/${regra.desejos}/${regra.futuro}`}
        acao={<Botao pequeno tipo="leve" onClick={abrirRegra}>Ajustar</Botao>}
      >
        {m.renda <= 0 ? (
          <Vazio>Lance sua renda do mês em Entradas pra eu comparar com a regra.</Vazio>
        ) : (
          GRUPOS.map((g) => {
            const meta = r2((m.renda * regra[g.id]) / 100);
            const usado = m.grupos[g.id];
            const pc = Math.round((usado / m.renda) * 100);
            const futuro = g.id === "futuro";
            const bom = futuro ? usado >= meta : usado <= meta;
            const resto = Math.abs(meta - usado);
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => (futuro ? irPara("investir") : setDetalhe({ titulo: g.nome, filtro: (x) => x.grupo === g.id }))}
                style={{ width: "100%", background: "none", border: "none", padding: "9px 0", textAlign: "left", cursor: "pointer" }}
              >
                <span style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: COR.txt, fontWeight: 600, marginBottom: 6, gap: 8 }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}><Ponto cor={g.cor} /> {g.nome}</span>
                  <span style={{ fontWeight: 700, whiteSpace: "nowrap" }}>{fmtBRL(usado)}</span>
                </span>
                <Barra altura={10} total={Math.max(meta, usado)} partes={[{ v: usado, cor: g.cor, nome: g.nome }]} />
                <span style={{ display: "block", fontSize: 12, color: COR.sub, marginTop: 5 }}>
                  {pc}% da renda, alvo {regra[g.id]}% ({fmtBRL(meta)}).{" "}
                  <b style={{ color: bom ? "#34d399" : futuro ? COR.aviso : COR.ruim }}>
                    {futuro
                      ? bom ? "✓ Meta batida" : `Falta guardar ${fmtBRL(resto)}`
                      : bom ? `✓ Ainda cabem ${fmtBRL(resto)}` : `⚠ Passou ${fmtBRL(resto)}`}
                  </b>
                </span>
              </button>
            );
          })
        )}
      </Bloco>

      {/* 6 meses */}
      {historico.filter((x) => x.temDados).length > 1 && (
        <Bloco titulo="Últimos 6 meses">
          <div style={{ display: "flex", gap: 16, fontSize: 12, color: COR.txt2, marginBottom: 8 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}><Ponto cor="#0d9f6e" /> Renda</span>
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}><Ponto cor="#d97706" /> Seus gastos</span>
          </div>
          <ResponsiveContainer width="100%" height={170}>
            <BarChart data={historico.map((x) => ({ nome: mesCurto(x.i), Renda: x.renda, "Seus gastos": x.totalMeu }))} barGap={2} margin={{ left: -14, right: 0, top: 4 }}>
              <CartesianGrid vertical={false} stroke="#ffffff0d" />
              <XAxis dataKey="nome" tick={{ fill: COR.sub, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: COR.sub, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}k` : v)} />
              <Tooltip
                cursor={{ fill: "#ffffff08" }}
                contentStyle={{ background: "#1f2533", border: "1px solid #ffffff1f", borderRadius: 10, fontSize: 12 }}
                labelStyle={{ color: COR.txt }} itemStyle={{ color: COR.txt2 }}
                formatter={(v) => fmtBRL(v)}
              />
              <Bar dataKey="Renda" fill="#0d9f6e" radius={[4, 4, 0, 0]} maxBarSize={18} />
              <Bar dataKey="Seus gastos" fill="#d97706" radius={[4, 4, 0, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </Bloco>
      )}

      </>}

      {detalhe && (
        <Folha titulo={detalhe.titulo} sub={`${fmtBRL(soma(itensDetalhe, (x) => x.valor))} em ${nomeMes(i)}`} onFechar={() => setDetalhe(null)}>
          {detalhe.categoria && (
            <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 104, margin: "4px 0 14px" }}>
              {historico.map((x) => {
                const v = x.categorias[detalhe.categoria] || 0;
                const mx = Math.max(1, ...historico.map((h) => h.categorias[detalhe.categoria] || 0));
                return (
                  <div key={x.i} style={{ flex: 1, textAlign: "center", fontSize: 11, color: COR.sub }}>
                    {v > 0 && <div style={{ marginBottom: 3, color: COR.txt2 }}>{Math.round(v).toLocaleString("pt-BR")}</div>}
                    <div style={{ height: Math.max(2, (v / mx) * 58), background: v ? CORES_CATEGORIA[detalhe.categoria] || "#64748b" : COR.trilho, opacity: x.i === i ? 1 : 0.5, borderRadius: "4px 4px 0 0", maxWidth: 30, margin: "0 auto" }} />
                    <div style={{ marginTop: 4 }}>{mesCurto(x.i).slice(0, 3)}</div>
                  </div>
                );
              })}
            </div>
          )}
          {itensDetalhe.length === 0 && <Vazio>Nenhum lançamento aqui em {nomeMes(i)}.</Vazio>}
          {itensDetalhe.map((x) => (
            <Linha
              key={`${x.tipo}-${x.id}`}
              icone={x.tipo === "cartao" ? <CreditCard size={16} /> : x.tipo === "conta" ? <Receipt size={16} /> : <TrendingUp size={16} />}
              cor={CORES_CATEGORIA[x.categoria]}
              nome={x.nome}
              detalhe={
                x.tipo === "fatura"
                  ? "A fatura foi maior que a soma das compras lançadas"
                  : [TIPO_NOME[x.tipo], !detalhe.categoria && x.categoria, x.data && dataBR(x.data), x.item?.total_parcelas > 1 && `${x.item.parcela_atual}/${x.item.total_parcelas}`, x.tipo === "cartao" && x.item.parte > 0 && "sua parte"].filter(Boolean).join(" · ")
              }
              valor={fmtBRL(x.valor)}
              onClick={x.item ? () => { setDetalhe(null); editar(x.tipo, x.item); } : undefined}
            />
          ))}
        </Folha>
      )}

      {acerto !== null && (
        <Folha
          titulo="Acertar saldo"
          onFechar={() => setAcerto(null)}
          rodape={<Botao style={{ flex: 1 }} disabled={salvando} onClick={salvarAcerto}>Salvar</Botao>}
        >
          <Campo
            nome={i === idxHoje ? "Quanto tem na sua conta agora?" : `Quanto tinha na conta em ${nomeMes(i)}, com o que está lançado?`}
            dica="Olhe no app do banco e digite aqui. Eu ajusto o ponto de partida do mês e sigo a conta daí. Se estiver no vermelho, coloque um menos na frente."
          >
            <input autoFocus inputMode="text" value={acerto} onChange={(e) => setAcerto(e.target.value.replace(/[^\d.,-]/g, ""))} style={{ fontSize: 24, fontWeight: 800, height: 58 }} />
          </Campo>
        </Folha>
      )}
    </>
  );
}
