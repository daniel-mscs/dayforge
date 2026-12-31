// Feriados nacionais e o 5º dia útil, que é o prazo do salário
import { deIdx } from "./financas";

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const FERIADOS_FIXOS = [
  { mes: 1, dia: 1, nome: "Ano Novo" },
  { mes: 4, dia: 21, nome: "Tiradentes" },
  { mes: 5, dia: 1, nome: "Dia do Trabalho" },
  { mes: 9, dia: 7, nome: "Independência" },
  { mes: 10, dia: 12, nome: "N. Sra. Aparecida" },
  { mes: 11, dia: 2, nome: "Finados" },
  { mes: 11, dia: 15, nome: "Proclamação da República" },
  { mes: 11, dia: 20, nome: "Consciência Negra" },
  { mes: 12, dia: 25, nome: "Natal" },
];

// Algoritmo de Gauss/Anônimo pra calcular o domingo de Páscoa
function calcularPascoa(ano) {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}

function feriadosMoveis(ano) {
  const pascoa = calcularPascoa(ano);
  const somarDias = (data, dias) => {
    const d = new Date(data);
    d.setDate(d.getDate() + dias);
    return d;
  };
  return [
    { data: somarDias(pascoa, -47), nome: "Carnaval" },
    { data: somarDias(pascoa, -2), nome: "Sexta-feira Santa" },
    { data: pascoa, nome: "Páscoa" },
    { data: somarDias(pascoa, 60), nome: "Corpus Christi" },
  ];
}

export function getFeriado(dataStr) {
  const d = new Date(dataStr + "T00:00:00");
  const fixo = FERIADOS_FIXOS.find(
    (f) => f.mes === d.getMonth() + 1 && f.dia === d.getDate(),
  );
  if (fixo) return fixo.nome;
  const moveis = feriadosMoveis(d.getFullYear());
  const movel = moveis.find((f) => iso(f.data) === dataStr);
  return movel ? movel.nome : null;
}

// Carnaval e Corpus Christi são ponto facultativo: na lei contam como dia útil
const FACULTATIVOS = ["Carnaval", "Corpus Christi"];

// Na lei o sábado conta como dia útil pro salário. Se o 5º cair nele, o depósito
// tem que vir antes, no último dia com banco. `sabado` false = só segunda a sexta
export function quintoDiaUtil(i, sabado = true) {
  const { ano, mes } = deIdx(i);
  const folga = (d) => {
    const f = getFeriado(iso(d));
    return d.getDay() === 0 || (f && !FACULTATIVOS.includes(f));
  };
  const d = new Date(ano, mes, 1);
  for (let n = 0; ; d.setDate(d.getDate() + 1)) {
    if (!folga(d) && (sabado || d.getDay() !== 6)) n++;
    if (n === 5) break;
  }
  while (d.getDay() === 6 || folga(d)) d.setDate(d.getDate() - 1);
  return iso(d);
}

export const diaDaSemana = (data) => new Date(data + "T00:00:00").toLocaleDateString("pt-BR", { weekday: "long" });
export const diasAte = (data, hoje) => Math.round((new Date(data + "T00:00:00") - new Date(hoje + "T00:00:00")) / 86400000);
