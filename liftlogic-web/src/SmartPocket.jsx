import React, { useEffect, useMemo, useState } from "react";
import { Banknote, CalendarDays, CalendarRange, ChevronLeft, ChevronRight, CreditCard, House, Plus, Receipt, Repeat, Search, Target, TrendingUp, Users, Wallet } from "lucide-react";
import { agendarNotificacaoContasPendentes } from "./lib/notifications";
import { calcularMes, dataLocal, idxDaData, itensDePessoas, nomeMes, resumoPessoas } from "./lib/financas";
import { useFinancas } from "./financas/useFinancas";
import { Botao, COR, Vazio } from "./financas/ui";
import Lancar from "./financas/Lancar";
import ColarLista from "./financas/ColarLista";
import VisaoGeral from "./financas/VisaoGeral";
import Extrato from "./financas/Extrato";
import CartaoAba from "./financas/CartaoAba";
import Pessoas from "./financas/Pessoas";
import Investir from "./financas/Investir";
import Assinaturas from "./financas/Assinaturas";
import Planejar, { AjustarRegra } from "./financas/Planejar";
import PlanoAno from "./financas/PlanoAno";

// Uma aba pra cada coisa, com o nome dela. `lanca` = o que o botão Lançar abre
const ABAS = [
  { id: "inicio", nome: "Resumo", icone: House, lanca: "gasto" },
  { id: "gastos", nome: "Gastos", icone: Banknote, lanca: "gasto", botao: "Lançar gasto" },
  { id: "entradas", nome: "Entradas", icone: Wallet, lanca: "entrada", botao: "Lançar entrada" },
  { id: "contas", nome: "Contas", icone: Receipt, lanca: "conta", botao: "Lançar conta" },
  { id: "cartao", nome: "Cartão", icone: CreditCard, lanca: "cartao", botao: "Lançar compra" },
  { id: "pessoas", nome: "A receber", icone: Users, lanca: "entrada" },
  { id: "assinaturas", nome: "Assinaturas", icone: Repeat, lanca: "gasto" },
  { id: "investir", nome: "Investir", icone: TrendingUp, lanca: "investimento", botao: "Lançar aporte" },
  { id: "metas", nome: "Metas", icone: Target, lanca: "gasto" },
  { id: "ano", nome: "Ano", icone: CalendarRange, lanca: "gasto" },
];

export default function SmartPocket({ user }) {
  const hojeStr = dataLocal();
  const idxHoje = idxDaData(hojeStr);
  const fin = useFinancas(user);
  const { d, regra, estado, atualizado } = fin;
  const [i, setI] = useState(idxHoje);
  const [aba, setAba] = useState("inicio");
  const [qualCartao, setQualCartao] = useState("todos");
  const [alvo, setAlvo] = useState(null); // o que está sendo lançado/editado
  const [ajustarRegra, setAjustarRegra] = useState(false);

  const m = useMemo(() => calcularMes(d, i, regra), [d, i, regra]);
  const pessoas = useMemo(() => resumoPessoas(itensDePessoas(d, idxHoje, hojeStr)), [d, idxHoje, hojeStr]);
  // Nomes pra sugerir, inclusive de quem só aparece em recorrente
  const nomes = useMemo(() => {
    const mapa = new Map(pessoas.map((p) => [p.chave, p.nome]));
    d.recorrentes.forEach((r) => r.pessoa && !mapa.has(r.pessoa.toLowerCase()) && ![...mapa.values()].includes(r.pessoa) && mapa.set(r.pessoa.toLowerCase(), r.pessoa));
    return [...mapa.values()];
  }, [pessoas, d.recorrentes]);

  useEffect(() => {
    fin.aplicarRecorrentes(i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, fin.atualizado, d.recorrentes]);

  // Lembrete das contas pendentes: sempre do mês atual de verdade
  const pendenteHoje = useMemo(() => calcularMes(d, idxHoje, regra).totalPendente, [d, idxHoje, regra]);
  useEffect(() => {
    if (estado === "pronto") agendarNotificacaoContasPendentes(pendenteHoje);
  }, [estado, pendenteHoje]);

  const irPara = (destino, { i: mes } = {}) => {
    if (mes !== undefined) setI(mes);
    setAba(destino);
    window.scrollTo({ top: 0 });
  };
  const editar = (tipo, item) => setAlvo({ tipo, item });

  if (estado === "carregando") return <Vazio>Carregando suas finanças...</Vazio>;
  if (estado === "erro")
    return (
      <div style={{ textAlign: "center" }}>
        <Vazio>Não consegui carregar suas finanças. Confira a internet.</Vazio>
        <Botao onClick={() => fin.carregar()}>Tentar de novo</Botao>
      </div>
    );

  const seta = { width: 40, height: 40, background: "none", border: "none", color: "#a5b4fc", display: "grid", placeItems: "center", cursor: "pointer" };
  const noAno = aba === "ano";
  const achando = aba === "achar";
  const atual = ABAS.find((a) => a.id === aba) || ABAS[0]; // o plano do ano tem o próprio seletor
  const comum = { fin, m, i, idxHoje, editar, lancar: setAlvo };

  return (
    <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, minHeight: 46 }}>
        <h2 className="title-divisao" style={{ margin: 0, fontSize: "1.2rem", display: "flex", alignItems: "center", gap: 8 }}>
          <Wallet size={20} color="#818cf8" /> Finanças
        </h2>
        {noAno && <Botao pequeno tipo="leve" onClick={() => irPara("inicio")}><CalendarDays size={15} /> Ver por mês</Botao>}
        <div style={{ display: noAno ? "none" : "flex", alignItems: "center", background: "#181d28", border: "1px solid #ffffff10", borderRadius: 12 }}>
          <button type="button" aria-label="Mês anterior" style={seta} onClick={() => setI(i - 1)}><ChevronLeft size={18} /></button>
          <button type="button" title="Voltar pro mês atual" onClick={() => setI(idxHoje)} style={{ background: "none", border: "none", color: COR.txt, fontSize: 13, fontWeight: 700, minWidth: 116, height: 44, padding: 0, lineHeight: 1.3, cursor: "pointer" }}>
            {nomeMes(i).replace("/", " ")}
            {i !== idxHoje && <span style={{ display: "block", fontSize: 11, color: "#a5b4fc", fontWeight: 600 }}>voltar pra hoje</span>}
          </button>
          <button type="button" aria-label="Próximo mês" style={seta} onClick={() => setI(i + 1)}><ChevronRight size={18} /></button>
        </div>
      </div>

      {atualizado === "falhou" && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, fontSize: 12, color: COR.aviso }}>
          <span>Sem conexão. Estes são os últimos dados salvos.</span>
          <Botao pequeno tipo="leve" onClick={() => fin.carregar()}>Atualizar</Botao>
        </div>
      )}

      <nav aria-label="Seções de Finanças" style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 2, background: "#141924", border: "1px solid #ffffff10", borderRadius: 14, padding: 4 }}>
        {ABAS.map((a) => {
          const on = aba === a.id;
          return (
            <button key={a.id} type="button" aria-current={on ? "page" : undefined} onClick={() => irPara(a.id)} style={{ minWidth: 0, minHeight: 52, border: "none", borderRadius: 10, background: on ? "#6366f1" : "transparent", color: on ? "#fff" : COR.sub, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, fontSize: "clamp(9.5px, 2.9vw, 11px)", letterSpacing: "-0.02em", fontWeight: 700, cursor: "pointer", padding: 0 }}>
              <a.icone size={18} />
              {a.nome}
            </button>
          );
        })}
      </nav>

      <div style={{ display: "flex", gap: 8 }}>
        <Botao style={{ flex: 1 }} onClick={() => setAlvo({ tipo: atual.lanca })}>
          <Plus size={18} /> {(!achando && atual.botao) || "Lançar"}
        </Botao>
        <Botao tipo={achando ? "cheio" : "leve"} aria-pressed={achando} onClick={() => irPara(achando ? "inicio" : "achar")}>
          <Search size={17} /> Achar
        </Botao>
      </div>

      {aba === "inicio" && <VisaoGeral {...comum} setI={setI} pessoas={pessoas} irPara={irPara} abrirRegra={() => setAjustarRegra(true)} />}
      {achando && <Extrato key="tudo" {...comum} />}
      {aba === "gastos" && <Extrato key="gastos" so="gasto" {...comum} />}
      {aba === "gastos" && <Planejar {...comum} mostra="limites" pessoas={nomes} />}
      {aba === "entradas" && <Extrato key="entradas" so="entrada" {...comum} />}
      {(aba === "contas" || aba === "metas") && <Planejar key={aba} {...comum} mostra={aba} pessoas={nomes} />}
      {aba === "cartao" && <CartaoAba {...comum} key={i} qual={qualCartao} setQual={setQualCartao} setI={setI} pessoas={nomes} />}
      {aba === "pessoas" && <Pessoas {...comum} pessoas={pessoas} />}
      {aba === "investir" && <Investir {...comum} user={user} />}
      {aba === "assinaturas" && <Assinaturas {...comum} />}
      {noAno && atualizado === "nao" && <Vazio>Atualizando o plano...</Vazio>}
      {noAno && atualizado !== "nao" && <PlanoAno fin={fin} idxHoje={idxHoje} editar={editar} abrirMes={(mes) => irPara("inicio", { i: mes })} />}

      {alvo?.tipo === "lista" && <ColarLista fin={fin} i={i} idxHoje={idxHoje} alvo={alvo} pessoas={nomes} onFechar={() => setAlvo(null)} />}
      {alvo && alvo.tipo !== "lista" && <Lancar fin={fin} i={i} alvo={alvo} pessoas={nomes} onFechar={() => setAlvo(null)} />}
      {ajustarRegra && <AjustarRegra fin={fin} renda={m.renda} onFechar={() => setAjustarRegra(false)} />}
    </div>
  );
}
