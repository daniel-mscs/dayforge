import { chavePessoa, idxMes } from "./financas";
import { quintoDiaUtil } from "./diaUtil";

// Entradas que caem no 5º dia útil: as com nome de salário ou marcadas pela
// pessoa (regra.quinto: nome → "sim" ou "nao")
export const ehSalario = (nome, quinto) => {
  const k = chavePessoa(nome);
  const marcado = quinto?.[k];
  return marcado ? marcado === "sim" : /^(salario|pagamento$|ordenado|holerite)/.test(k) && !/13|decimo|adiant/.test(k);
};

// Antes de cair, o valor da entrada é o planejado. Quando a pessoa diz quanto
// caiu, ele vira o recebido e o planejado fica em regra.recebidos (id → { planejado, em })
export function lerSalario(e, regra) {
  const r = regra.recebidos?.[e.id];
  const valor = Number(e.valor) || 0;
  return {
    entrada: e, i: idxMes(e.ano, e.mes), nome: e.nome,
    planejado: r ? Number(r.planejado) || 0 : valor,
    recebido: r ? valor : null, em: r?.em || null,
    dia: quintoDiaUtil(idxMes(e.ano, e.mes), !regra.semSabado),
  };
}
export const salariosDe = (d, i, regra) =>
  d.entradas.filter((e) => idxMes(e.ano, e.mes) === i && ehSalario(e.nome, regra.quinto)).map((e) => lerSalario(e, regra));
