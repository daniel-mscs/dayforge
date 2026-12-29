import React, { useState } from "react";
import { Repeat, Trash2 } from "lucide-react";
import { toast } from "../lib/toast";
import { askConfirm } from "../lib/confirm";
import { useTravado } from "../lib/useTravado";
import { acharAssinaturas, agendaAssinaturas, futurosDe, resumoAssinaturas } from "../lib/assinaturas";
import { dataLocal, deIdx, fmtBRL, idxMes, mesCurto, nomeMes, num, paraCampo, soma } from "../lib/financas";
import { Bloco, Botao, Campo, Chips, COR, Folha, Linha, Valor, Vazio } from "./ui";

const FORA = "fora"; // Pix, débito ou boleto: entra como gasto
const COR_ASS = "#818cf8";

export default function Assinaturas({ fin, m, idxHoje }) {
  const { d } = fin;
  const [alvo, setAlvo] = useState(null);
  const { lista, mes, ano, pct } = resumoAssinaturas(d.recorrentes, m.renda);
  const achadas = acharAssinaturas(d, idxHoje, fin.regra.canceladas);
  const nomeCartao = (r) => d.cartoes.find((c) => c.id === r.cartao_id)?.nome || "Cartão";
  const dias = fin.regra.dias || {};
  const hoje = dataLocal();
  const agenda = agendaAssinaturas(lista, dias, d.cartoes, hoje);
  const semDia = lista.length - agenda.length;
  const onde = (r) => (r.tipo === "cartao" ? nomeCartao(r) : "Pix, débito ou boleto");
  const [juntar, juntando] = useTravado(async (quais) => {
    if (await fin.inserir("recorrentes", quais)) toast(quais.length > 1 ? `${quais.length} assinaturas adicionadas.` : `${quais[0].nome} adicionada.`, "success");
  });

  return (
    <>
      <Bloco>
        <div style={{ fontSize: 13, color: COR.sub }}>Assinaturas por mês</div>
        <div style={{ fontSize: 36, fontWeight: 800, color: COR.txt, letterSpacing: "-0.02em", marginTop: 4 }}>{fmtBRL(mes)}</div>
        <div style={{ fontSize: 13, color: COR.txt2, marginTop: 4, lineHeight: 1.45 }}>
          {mes > 0 ? <>Dá <b style={{ color: COR.txt }}>{fmtBRL(ano)}</b> por ano{pct ? ` e ${pct < 1 ? "menos de 1" : Math.round(pct)}% da sua renda do mês` : ""}.</> : "Cadastre uma vez e ela se lança sozinha todo mês."}
        </div>
      </Bloco>

      {achadas.length > 0 && (
        <Bloco titulo="Achei nos seus lançamentos" dica="Já estão lançadas no mês. Adicionar aqui não lança de novo.">
          {achadas.map((a) => (
            <div key={a.nome} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 52, borderTop: "1px solid #ffffff0a" }}>
              <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, color: COR.txt }}>{a.nome}</span>
              <span style={{ fontSize: 14, fontWeight: 700, color: COR.txt }}>{fmtBRL(a.valor)}</span>
              <Botao pequeno tipo="leve" aria-label={`Adicionar ${a.nome}`} disabled={juntando} onClick={() => juntar([a])}>Adicionar</Botao>
            </div>
          ))}
          {achadas.length > 1 && <Botao style={{ width: "100%", marginTop: 10 }} disabled={juntando} onClick={() => juntar(achadas)}>Adicionar as {achadas.length} · {fmtBRL(soma(achadas, (a) => a.valor))}</Botao>}
        </Bloco>
      )}

      {agenda.length > 0 && (
        <Bloco titulo="Próximas cobranças" dica={semDia ? `${semDia} ${semDia === 1 ? "assinatura está" : "assinaturas estão"} sem o dia. Toque nela pra colocar.` : null}>
          {agenda.map(({ r, data, cartao, fatura }) => (
            <Linha
              key={r.id} nome={r.nome} cor={COR_ASS}
              icone={<span style={{ textAlign: "center", lineHeight: 1.1, fontWeight: 800, fontSize: 14 }}>{Number(data.slice(8))}<span style={{ display: "block", fontSize: 9, fontWeight: 700 }}>{mesCurto(idxMes(data.slice(0, 4), data.slice(5, 7) - 1)).slice(0, 3)}</span></span>}
              detalhe={cartao ? `${cartao.nome} · fatura de ${nomeMes(fatura)}` : onde(r)}
              valor={fmtBRL(r.valor)} extra={data === hoje ? "é hoje" : null} onClick={() => setAlvo(r)}
            />
          ))}
        </Bloco>
      )}

      <Bloco titulo="Suas assinaturas" acao={<Botao pequeno tipo="leve" onClick={() => setAlvo({})}>+ Assinatura</Botao>} dica={lista.length ? "Toque pra mudar o preço, o dia ou o cartão, ou pra remover." : null}>
        {!lista.length && <Vazio>Netflix, Spotify, Claude, academia do celular: tudo num lugar só.</Vazio>}
        {lista.map((r) => (
          <Linha
            key={r.id} icone={<Repeat size={15} />} cor={COR_ASS} nome={r.nome} detalhe={[onde(r), dias[r.id] ? `dia ${dias[r.id]}` : "sem dia", r.pessoa && `de ${r.pessoa}`].filter(Boolean).join(" · ")}
            valor={fmtBRL(r.valor)} extra={`${fmtBRL(r.valor * 12)} no ano`} onClick={() => setAlvo(r)}
          />
        ))}
        {d.cartoes.length > 0 && lista.some((r) => r.tipo !== "cartao") && (
          <p style={{ margin: "10px 0 0", fontSize: 12, color: COR.aviso, lineHeight: 1.5 }}>
            ⚠ Se alguma cai no cartão, toque nela e escolha o cartão. Senão ela conta duas vezes: aqui e dentro da fatura.
          </p>
        )}
      </Bloco>

      {alvo && <Editar fin={fin} r={alvo} idxHoje={idxHoje} onFechar={() => setAlvo(null)} />}
    </>
  );
}

function Editar({ fin, r, idxHoje, onFechar }) {
  const { d } = fin;
  const editando = !!r.id;
  const [f, setF] = useState({ nome: r.nome || "", valor: editando ? paraCampo(r.valor) : "", dia: String(fin.regra.dias?.[r.id] || ""), onde: r.tipo === "cartao" ? r.cartao_id : editando || !d.cartoes.length ? FORA : d.cartoes[0].id });
  const set = (x) => setF((p) => ({ ...p, ...x }));
  const futuros = editando ? futurosDe(d, r.nome, idxHoje) : [];
  const v = num(f.valor);

  const [salvar, salvando] = useTravado(async () => {
    const nome = f.nome.trim();
    if (!nome || v <= 0) return toast("Preencha nome e valor!", "error");
    const dia = parseInt(f.dia, 10) || null;
    if (f.dia && !(dia >= 1 && dia <= 31)) return toast("O dia vai de 1 a 31.", "error");
    const noCartao = f.onde !== FORA;
    const campos = { valor: v, tipo: noCartao ? "cartao" : "gasto", cartao_id: noCartao ? f.onde : null, categoria: "Assinaturas" };
    if (!editando) {
      if (d.recorrentes.some((x) => x.nome.toLowerCase() === nome.toLowerCase())) return toast("Já tem uma com esse nome.", "error");
      const nova = await fin.inserir("recorrentes", [{ nome, ...campos, invest_tipo: null, pessoa: null }]);
      if (!nova) return;
      if (await fin.salvarDia(nova[0].id, dia)) toast("Vai se lançar todo mês.", "success");
      onFechar();
      return;
    }
    if (!(await fin.salvarDia(r.id, dia))) return;
    // Só mexeu no dia: os lançamentos não mudam
    if (v === Number(r.valor) && campos.tipo === (r.tipo || "gasto") && campos.cartao_id === (r.cartao_id || null)) {
      toast("Salvo.", "success");
      onFechar();
      return;
    }
    if (!(await fin.atualizar("recorrentes", r.id, campos))) return;
    // Acerta o que já estava lançado pra frente
    const k = noCartao ? "cartao" : "gastos";
    const ficam = futuros.filter((l) => l.k === k);
    const mudam = futuros.filter((l) => l.k !== k);
    let ok = (
      await Promise.all(ficam.map(({ x }) => (noCartao ? fin.atualizarCompra(x, { extra: { valor: v, cartao_id: f.onde } }) : fin.atualizar("gastos", x.id, { valor: v }))))
    ).every(Boolean);
    if (mudam.length) {
      // Primeiro cria do jeito novo, depois tira o antigo: se cair a internet, nada some
      const novos = mudam.map(({ x }) => ({ ...deIdx(idxMes(x.ano, x.mes)), nome: r.nome, valor: v, categoria: "Assinaturas", ...(noCartao ? { cartao_id: f.onde, pessoa: r.pessoa || null } : {}) }));
      ok = !!(await fin.inserir(k, novos)) && (await fin.apagar(noCartao ? "gastos" : "cartao", mudam.map(({ x }) => x.id))) && ok;
    }
    toast(ok ? "Pronto. Vale do mês que vem em diante." : "Salvei a assinatura, mas nem todos os meses mudaram. Confira o Extrato.", ok ? "success" : "error");
    onFechar();
  });
  const cancelar = async () => {
    const n = futuros.length;
    if (!(await askConfirm(`Remover "${r.nome}"?${n ? ` Tiro também ${n === 1 ? "o lançamento" : `os ${n} lançamentos`} do mês que vem em diante.` : ""} O que já passou continua. Lembre de cancelar também no serviço.`, { textoConfirmar: "Remover", textoCancelar: "Voltar" }))) return;
    if (!(await fin.apagar("recorrentes", [r.id]))) return;
    let ok = await fin.marcarCancelada(r.nome);
    for (const k of ["gastos", "cartao"]) {
      const ids = futuros.filter((l) => l.k === k).map((l) => l.x.id);
      if (ids.length) ok = (await fin.apagar(k, ids)) && ok;
    }
    toast(ok ? `Menos ${fmtBRL(r.valor)} por mês.` : "Tirei a assinatura, mas sobraram lançamentos pra frente. Confira o Extrato.", ok ? "success" : "error");
    onFechar();
  };

  return (
    <Folha
      titulo={editando ? r.nome : "Nova assinatura"} sub={v > 0 ? `${fmtBRL(v * 12)} por ano` : null} onFechar={onFechar}
      rodape={
        <>
          {editando && <Botao tipo="leve" cor="#ef4444" onClick={cancelar}><Trash2 size={16} /> Remover</Botao>}
          <Botao style={{ flex: 1 }} disabled={salvando} onClick={salvar}>{salvando ? "Salvando..." : "Salvar"}</Botao>
        </>
      }
    >
      <Valor grande value={f.valor} onChange={(valor) => set({ valor })} />
      {!editando && <Campo nome="Nome"><input placeholder="Ex: Netflix" value={f.nome} onChange={(e) => set({ nome: e.target.value })} /></Campo>}
      <Campo nome="Dia da cobrança"><input inputMode="numeric" maxLength={2} placeholder="Ex: 12" value={f.dia} onChange={(e) => set({ dia: e.target.value.replace(/\D/g, "") })} /></Campo>
      <Campo nome="Onde é cobrada" dica={editando ? "Preço e cartão valem do mês que vem em diante. Este mês fica como está." : "Entra neste mês e nos próximos."}>
        <Chips opcoes={[...d.cartoes.map((c) => ({ id: c.id, nome: c.nome })), { id: FORA, nome: "Pix, débito ou boleto" }]} valor={f.onde} onChange={(onde) => set({ onde })} />
      </Campo>
    </Folha>
  );
}
