import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { fmtBRL } from "../lib/financas";
import { ligarItens, ritmoDoPlano, temValor } from "../lib/planoLigado";
import { Barra, Bloco, COR, Par } from "./ui";

// Os itens de dinheiro da tela Planos, com o valor que vem das Finanças
export default function PlanosNasMetas({ user, fin }) {
  const [dados, setDados] = useState(null);
  useEffect(() => {
    let vivo = true;
    Promise.all([
      supabase.from("planos").select("*").eq("user_id", user.id).order("created_at"),
      supabase.from("plano_itens").select("*").eq("user_id", user.id).order("ordem"),
    ]).then(([p, i]) => vivo && !p.error && !i.error && setDados({ planos: p.data || [], itens: i.data || [] }));
    return () => { vivo = false; };
  }, [user.id]);
  if (!dados) return null;
  const { itens } = ligarItens(dados.itens, [], { ...fin.d, ligas: fin.regra.ligas });
  return dados.planos.map((p) => {
    const lista = itens.filter((i) => i.plano_id === p.id && temValor(i));
    const r = ritmoDoPlano(lista, p.prazo);
    if (!lista.length || r.alvo <= 0) return null;
    const soltos = lista.filter((i) => !i.fonte).length;
    return (
      <Bloco key={p.id} titulo={`${p.emoji || "🧭"} ${p.titulo}`} dica="Da tela Planos">
        <Par nome="Juntado" valor={`${fmtBRL(r.tem)} de ${fmtBRL(r.alvo)}`} forte />
        <Barra altura={8} total={r.alvo} partes={[{ v: r.tem, cor: "#0d9f6e", nome: "Juntado" }]} />
        <div style={{ fontSize: 13, color: COR.txt2, lineHeight: 1.5, margin: "8px 0" }}>
          {r.falta === 0 ? "✓ Meta do plano batida" : r.porMes ? <>Faltam {fmtBRL(r.falta)}: <b style={{ color: "#34d399" }}>{fmtBRL(r.porMes)}</b> por mês, em {r.meses} {r.meses === 1 ? "mês" : "meses"}</> : `Faltam ${fmtBRL(r.falta)}`}
        </div>
        {lista.map((i) => (
          <div key={i.id} style={{ borderTop: "1px solid #ffffff0a", padding: "9px 0", fontSize: 13, color: COR.txt }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
              <span style={{ minWidth: 0 }}>{i.texto}</span>
              <b style={{ whiteSpace: "nowrap" }}>{fmtBRL(i.valor_atual)}</b>
            </div>
            <div style={{ fontSize: 12, color: COR.sub, marginTop: 2 }}>
              {[Number(i.valor_alvo) > 0 && `meta ${fmtBRL(i.valor_alvo)}`, i.fonte ? `vem de ${i.fonte}` : "anotado à mão"].filter(Boolean).join(" · ")}
            </div>
          </div>
        ))}
        {soltos > 0 && <div style={{ fontSize: 12, color: COR.sub, marginTop: 6 }}>Pra ligar um item: Planos, lápis do item, "De onde vem o dinheiro".</div>}
      </Bloco>
    );
  });
}
