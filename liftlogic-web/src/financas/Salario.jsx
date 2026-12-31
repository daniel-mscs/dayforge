import React, { useState } from "react";
import { CalendarCheck } from "lucide-react";
import { toast } from "../lib/toast";
import { useTravado } from "../lib/useTravado";
import { diaDaSemana, diasAte, quintoDiaUtil } from "../lib/diaUtil";
import { salariosDe } from "../lib/salario";
import { dataLocal, deIdx, fmtBRL, idxMes, mesCurto, nomeMes, num, paraCampo, r2 } from "../lib/financas";
import { Bloco, Botao, Campo, COR, Folha, Lixeira, Marcar, Valor } from "./ui";

const dm = (data) => `${data.slice(8)}/${data.slice(5, 7)}`;
const Dif = ({ s }) => {
  const v = r2(s.recebido - s.planejado);
  return <span style={{ color: v < 0 ? COR.ruim : "#34d399", fontWeight: 700 }}>{v === 0 ? "igual ao planejado" : v > 0 ? `${fmtBRL(v)} a mais` : `${fmtBRL(-v)} a menos`}</span>;
};
// Quando cai, dito do jeito que a pessoa pergunta
function quando(s) {
  if (s.recebido !== null) return { txt: s.em ? `Caiu em ${dm(s.em)}` : "Recebido", cor: "#34d399" };
  const n = diasAte(s.dia, dataLocal());
  const dia = `${diaDaSemana(s.dia)}, ${dm(s.dia)}`;
  if (n === 0) return { txt: `É hoje: 5º dia útil, ${dm(s.dia)}`, cor: "#34d399" };
  if (n === 1) return { txt: `Cai amanhã, ${dia}`, cor: "#34d399" };
  if (n > 1) return { txt: `Cai ${dia}${n <= 31 ? `, faltam ${n} dias` : ""}`, cor: COR.txt2 };
  return { txt: n >= -31 ? `Era pra cair em ${dm(s.dia)}. Já caiu?` : `5º dia útil: ${dm(s.dia)}`, cor: n >= -31 ? COR.aviso : COR.sub };
}

// O salário do mês: quando cai, quanto era pra cair e quanto caiu
export function SalarioDoMes({ s, abrir, onApagar }) {
  const q = quando(s);
  const caixa = { background: COR.campo, borderRadius: 10, padding: "9px 12px", minWidth: 0 };
  return (
    <div style={{ border: "1px solid #ffffff14", borderRadius: 14, padding: 12, margin: "8px 0" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <CalendarCheck size={18} color={q.cor} style={{ flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <b style={{ fontSize: 14, color: COR.txt }}>{s.nome}</b>
          <div style={{ fontSize: 13, color: q.cor, marginTop: 1 }}>{q.txt}</div>
        </div>
        {onApagar && <Lixeira nome={s.nome} onClick={onApagar} />}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, margin: "10px 0" }}>
        <div style={caixa}><span style={{ fontSize: 12, color: COR.sub }}>Planejado</span><b style={{ display: "block", fontSize: 17, color: COR.txt }}>{fmtBRL(s.planejado)}</b></div>
        <div style={caixa}><span style={{ fontSize: 12, color: COR.sub }}>Recebido</span><b style={{ display: "block", fontSize: 17, color: s.recebido === null ? COR.sub : "#34d399" }}>{s.recebido === null ? "—" : fmtBRL(s.recebido)}</b></div>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, fontSize: 13 }}>
        {s.recebido === null ? <span /> : <Dif s={s} />}
        <Botao pequeno tipo={s.recebido === null ? "cheio" : "leve"} onClick={() => abrir(s)}>{s.recebido === null ? "Já recebi" : "Mudar"}</Botao>
      </div>
    </div>
  );
}

// Todos os meses do ano, com o 5º dia útil de cada um
export function SalarioDoAno({ fin, i, abrir }) {
  const { ano } = deIdx(i);
  const { regra } = fin;
  const hoje = dataLocal();
  const linhas = Array.from({ length: 12 }, (_, mes) => idxMes(ano, mes)).flatMap((x) => {
    const l = salariosDe(fin.d, x, regra);
    return l.length ? l : [{ i: x, dia: quintoDiaUtil(x, !regra.semSabado), nome: "Salário", planejado: 0, recebido: null, vazio: true }];
  });
  const proximo = linhas.find((s) => s.recebido === null && s.dia >= hoje);
  const grade = { display: "grid", gridTemplateColumns: "minmax(74px, 1.1fr) 1fr 1fr", gap: 8, alignItems: "center", width: "100%", textAlign: "right" };
  return (
    <Bloco titulo={`Salário em ${ano}`} dica="Toque no mês pra dizer quanto era pra cair e quanto caiu.">
      <div style={{ ...grade, fontSize: 12, color: COR.sub, padding: "4px 8px" }}><span style={{ textAlign: "left" }}>5º dia útil</span><span>Planejado</span><span>Recebido</span></div>
      {linhas.map((s) => (
        <button
          key={s.entrada?.id || s.i} type="button" aria-label={`Salário de ${nomeMes(s.i)}`} onClick={() => abrir(s)}
          style={{ ...grade, minHeight: 48, padding: "6px 8px", border: "none", borderTop: "1px solid #ffffff0d", borderRadius: s === proximo ? 10 : 0, background: s === proximo ? "#6366f126" : "none", color: COR.txt, fontSize: 13, cursor: "pointer" }}
        >
          <span style={{ textAlign: "left" }}>
            <b>{mesCurto(s.i)}</b>
            <span style={{ display: "block", fontSize: 12, color: s === proximo ? "#a5b4fc" : COR.sub }}>{diaDaSemana(s.dia).slice(0, 3)}, dia {Number(s.dia.slice(8))}</span>
          </span>
          <span style={{ color: s.vazio ? COR.sub : COR.txt }}>{s.vazio ? "—" : fmtBRL(s.planejado)}</span>
          <span style={{ fontWeight: 700, color: s.recebido === null ? COR.sub : s.recebido < s.planejado ? COR.aviso : "#34d399" }}>{s.recebido === null ? "—" : fmtBRL(s.recebido)}</span>
        </button>
      ))}
      <Marcar checked={!!regra.semSabado} onChange={(v) => fin.salvarRegra({ ...regra, semSabado: v })}>Minha empresa não conta sábado como dia útil</Marcar>
    </Bloco>
  );
}

export function Receber({ fin, s, onFechar }) {
  const hoje = dataLocal();
  const [f, setF] = useState({
    planejado: s.planejado ? paraCampo(s.planejado) : "",
    recebido: s.recebido !== null ? paraCampo(s.recebido) : "",
    em: s.em || (s.dia < hoje ? s.dia : hoje),
  });
  const plano = num(f.planejado), caiu = num(f.recebido);
  const [salvar, salvando] = useTravado(async () => {
    if (plano <= 0 && caiu <= 0) return toast("Informe o valor!", "error");
    const valor = caiu > 0 ? caiu : plano;
    let id = s.entrada?.id;
    if (id) {
      // Se a segunda gravação falhar, volta a primeira: o planejado não pode se perder
      const antes = fin.regra.recebidos?.[id] || null;
      if (!(await fin.salvarRecebido(id, caiu > 0 ? { planejado: plano || caiu, em: f.em } : null))) return;
      if (!(await fin.atualizar("entradas", id, { valor }))) return void (await fin.salvarRecebido(id, antes));
    } else {
      const novas = await fin.inserir("entradas", [{ ...deIdx(s.i), nome: s.nome, valor }]);
      if (!novas) return;
      id = novas[0]?.id;
      if (caiu > 0 && id && !(await fin.salvarRecebido(id, { planejado: plano || caiu, em: f.em }))) return;
    }
    toast(caiu > 0 ? "Recebimento salvo!" : "Planejado salvo!", "success");
    onFechar();
  });
  return (
    <Folha titulo={`${s.nome} de ${nomeMes(s.i)}`} sub={`5º dia útil: ${diaDaSemana(s.dia)}, ${dm(s.dia)}`} onFechar={onFechar} rodape={<Botao style={{ flex: 1 }} disabled={salvando} onClick={salvar}>{salvando ? "Salvando..." : "Salvar"}</Botao>}>
      <Campo nome="Planejado: quanto era pra cair"><Valor value={f.planejado} onChange={(planejado) => setF({ ...f, planejado })} /></Campo>
      <Campo nome="Recebido: quanto caiu" dica="Deixe vazio se ainda não caiu."><Valor value={f.recebido} onChange={(recebido) => setF({ ...f, recebido })} /></Campo>
      {caiu <= 0 && plano > 0 && <Botao pequeno tipo="leve" style={{ marginTop: 8 }} onClick={() => setF({ ...f, recebido: f.planejado })}>Caiu certinho o planejado</Botao>}
      {caiu > 0 && <Campo nome="Que dia caiu"><input type="date" aria-label="Que dia caiu" value={f.em} max={hoje} onChange={(e) => setF({ ...f, em: e.target.value || hoje })} /></Campo>}
      {caiu > 0 && plano > 0 && <p style={{ fontSize: 14, marginTop: 14 }}><Dif s={{ planejado: plano, recebido: caiu }} /></p>}
      <p style={{ fontSize: 13, color: COR.sub, lineHeight: 1.5, marginTop: 14 }}>Enquanto não cai, o mês conta com o planejado. Depois, com o que caiu de verdade.</p>
    </Folha>
  );
}
