import React from "react";
import { idxMes, mesCurto } from "../lib/financas";
import { apagarLancamentos } from "./apagar";
import { Bloco, Botao, COR } from "./ui";

// Gastos que também estão em Contas no mesmo mês
export default function Repetidos({ fin }) {
  const lista = fin.d.gastos.filter((g) => g.repetido);
  if (!lista.length) return null;
  const meses = lista.map((g) => idxMes(g.ano, g.mes));
  const [de, ate] = [Math.min(...meses), Math.max(...meses)];
  const n = lista.length;
  return (
    <Bloco titulo={n > 1 ? `${n} gastos repetidos` : "1 gasto repetido"} dica="Estão em Gastos e também em Contas do mesmo mês. Já não somo duas vezes.">
      <div style={{ fontSize: 13, color: COR.txt2, lineHeight: 1.5, marginBottom: 10 }}>
        {[...new Set(lista.map((g) => g.nome.trim()))].join(", ")} · {de === ate ? mesCurto(de) : `de ${mesCurto(de)} a ${mesCurto(ate)}`}
      </div>
      <Botao tipo="leve" cor="#ef4444" onClick={() => apagarLancamentos(fin, lista.map((x) => ({ tipo: "gasto", x })), `Apagar ${n > 1 ? `os ${n} gastos repetidos` : "o gasto repetido"}? As contas continuam.`)}>Apagar os repetidos</Botao>
    </Bloco>
  );
}
