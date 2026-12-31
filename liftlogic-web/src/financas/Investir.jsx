import React, { useState } from "react";
import { TrendingUp } from "lucide-react";
import Carteira from "../Carteira";
import { toast } from "../lib/toast";
import { deIdx, fmtBRL, idxMes, mesCurto, nomeMes, num, paraCampo, projetar, soma } from "../lib/financas";
import { apagarLancamentos } from "./apagar";
import { Barra, Bloco, Botao, Campo, COR, Folha, Linha, Par, Valor, Vazio } from "./ui";

export default function Investir({ user, fin, m, i, lancar, editar }) {
  const { d } = fin;
  // Sem meta própria, vale o que o plano do ano manda guardar neste mês
  const metaPropria = Number(fin.config.meta_investimento_mensal) || 0;
  const { ano, mes } = deIdx(i);
  const meta = metaPropria || soma((fin.planos[ano]?.linhas || []).filter((l) => l.tipo === "futuro"), (l) => l.valores[mes]);
  const [novaMeta, setNovaMeta] = useState(null);
  const [carteira, setCarteira] = useState({ total: 0, tipos: [] });
  // A carteira já vale pelos aportes do mesmo tipo; dos outros, soma o que foi aportado
  const patrimonio = carteira.total + soma(d.investimentos.filter((a) => !carteira.tipos.includes(a.tipo)), (a) => a.valor);
  const meses = Array.from({ length: 12 }, (_, k) => i - 11 + k).map((x) => ({
    x, v: soma(d.investimentos.filter((a) => idxMes(a.ano, a.mes) === x), (a) => a.valor),
  }));
  const maior = Math.max(1, meta, ...meses.map((x) => x.v));
  const com = meses.filter((x) => x.v > 0);
  const media = com.length ? soma(com, (x) => x.v) / com.length : 0;
  const salvarMeta = async () => {
    if (await fin.salvarMetaInvest(num(novaMeta))) {
      toast("Meta salva!", "success");
      setNovaMeta(null);
    }
  };
  return (
    <>
      <Carteira user={user} onPatrimonio={setCarteira} registrarAporte={(tipo, valor, data) => {
        const [a, me] = data.split("-").map(Number);
        return fin.inserir("investimentos", [{ ano: a, mes: me - 1, tipo, valor }]);
      }} />

      <Bloco titulo="Aportes" acao={<Botao pequeno tipo="leve" onClick={() => setNovaMeta(paraCampo(meta || ""))}>{meta ? "Mudar meta" : "Criar meta"}</Botao>}>
        <Par nome={`Em ${nomeMes(i)}`} valor={meta ? `${fmtBRL(m.totalInvest)} de ${fmtBRL(meta)}` : fmtBRL(m.totalInvest)} forte />
        {meta > 0 && (
          <>
            <Barra total={Math.max(meta, m.totalInvest)} partes={[{ v: m.totalInvest, cor: "#0d9f6e", nome: "Aportado" }]} />
            <div style={{ fontSize: 12, color: COR.sub, marginTop: 5 }}>{m.totalInvest >= meta ? "✓ Meta do mês batida" : `Faltam ${fmtBRL(meta - m.totalInvest)} pra meta`}{!metaPropria && " · do plano do ano"}</div>
          </>
        )}
        <div style={{ position: "relative", display: "flex", alignItems: "flex-end", gap: 4, height: 120, margin: "18px 0 6px" }}>
          {meta > 0 && <div title={`Meta ${fmtBRL(meta)}`} style={{ position: "absolute", left: 0, right: 0, bottom: 20 + (meta / maior) * 84, borderTop: "1px dashed #ffffff40" }} />}
          {meses.map((x) => (
            <div key={x.x} title={`${nomeMes(x.x)}: ${fmtBRL(x.v)}`} style={{ flex: 1, textAlign: "center" }}>
              {x.v > 0 && (x.x === i || x.v === Math.max(...meses.map((y) => y.v))) && <div style={{ fontSize: 10, color: COR.txt2, marginBottom: 2 }}>{Math.round(x.v).toLocaleString("pt-BR")}</div>}
              <div style={{ height: Math.max(2, (x.v / maior) * 84), background: x.v ? "#0d9f6e" : COR.trilho, opacity: x.x === i ? 1 : 0.65, borderRadius: "4px 4px 0 0" }} />
              <div style={{ fontSize: 10, color: COR.sub, height: 16, marginTop: 4 }}>{mesCurto(x.x).slice(0, 3)}</div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 12, color: COR.sub }}>
          {com.length > 0 && `Em 12 meses: ${fmtBRL(soma(meses, (x) => x.v))}, média de ${fmtBRL(media)} nos meses com aporte.`}
          {meta > 0 && " A linha tracejada é a meta."}
        </div>
        <div style={{ marginTop: 12 }}>
          {m.investimentos.length === 0 && <Vazio>Nenhum aporte em {nomeMes(i)}.</Vazio>}
          {m.investimentos.map((a) => (
            <Linha key={a.id} icone={<TrendingUp size={16} />} cor="#10b981" nome={a.tipo} detalhe={a.deFora && "Freela ou extra, não sai da sobra"} valor={fmtBRL(a.valor)} onClick={() => editar("investimento", a)} onApagar={() => apagarLancamentos(fin, [{ tipo: "investimento", x: a }], `Apagar o aporte de ${fmtBRL(a.valor)}?`)} />
          ))}
        </div>
        <Par nome={`Sobra em ${nomeMes(i)} pra aportar`} valor={fmtBRL(Math.max(0, m.livre))} cor={m.livre > 0 ? "#34d399" : undefined} />
        <Botao tipo="leve" cor="#10b981" style={{ width: "100%", marginTop: 10 }} onClick={() => lancar({ tipo: "investimento" })}>+ Registrar aporte</Botao>
      </Bloco>

      <Simulador key={`${Math.round(patrimonio)}-${Math.round(meta || media)}`} inicial={patrimonio} aporteInicial={meta || media} />

      {novaMeta !== null && (
        <Folha titulo="Meta de aporte por mês" onFechar={() => setNovaMeta(null)} rodape={<Botao style={{ flex: 1 }} onClick={salvarMeta}>Salvar</Botao>}>
          <Valor grande autoFocus value={novaMeta} onChange={setNovaMeta} onEnter={salvarMeta} />
          {m.renda > 0 && <div style={{ fontSize: 12, color: COR.sub, marginTop: 10 }}>Pela sua regra, {fin.regra.futuro}% da renda de {nomeMes(i)} dá {fmtBRL((m.renda * fin.regra.futuro) / 100)}.</div>}
        </Folha>
      )}
    </>
  );
}

function Simulador({ inicial, aporteInicial }) {
  const [tem, setTem] = useState(paraCampo(inicial));
  const [aporte, setAporte] = useState(paraCampo(aporteInicial));
  const [taxa, setTaxa] = useState("6");
  const anos = [1, 5, 10, 20].map((a) => {
    const total = projetar(num(tem), num(aporte), num(taxa), a * 12);
    return { a, total, colocado: num(tem) + num(aporte) * a * 12 };
  });
  const maior = Math.max(1, ...anos.map((x) => x.total));
  return (
    <Bloco titulo="Se eu continuar assim" dica="Simulação com juros compostos, não é garantia. Com 6% ao ano acima da inflação, o resultado sai em dinheiro de hoje.">
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Campo nome="Já tenho" dica="Vem dos seus aportes e da carteira. Dá pra mudar."><Valor value={tem} onChange={setTem} /></Campo>
        <Campo nome="Aporte por mês"><Valor value={aporte} onChange={setAporte} /></Campo>
      </div>
      <Campo nome="Rendimento ao ano (%)"><input inputMode="decimal" value={taxa} onChange={(e) => setTaxa(e.target.value.replace(/[^\d.,]/g, ""))} /></Campo>
      <div style={{ marginTop: 14 }}>
        {anos.map((x) => (
          <div key={x.a} style={{ padding: "8px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 5 }}>
              <span style={{ color: COR.txt2 }}>Em {x.a} ano{x.a > 1 ? "s" : ""}</span>
              <b style={{ color: COR.txt }}>{fmtBRL(x.total)}</b>
            </div>
            <Barra altura={8} total={maior} partes={[{ v: x.colocado, cor: COR.meu, nome: "Colocado por você" }, { v: x.total - x.colocado, cor: "#0d9f6e", nome: "Rendimento" }]} />
            <div style={{ fontSize: 12, color: COR.sub, marginTop: 4 }}>{fmtBRL(x.colocado)} seus + {fmtBRL(x.total - x.colocado)} de rendimento</div>
          </div>
        ))}
      </div>
    </Bloco>
  );
}
