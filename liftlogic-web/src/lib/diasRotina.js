// Datas ("YYYY-MM-DD") que ainda não existem na rotina e precisam ser criadas.
// Vai de hoje (ou do dia seguinte ao último, se ficou pra trás) até 31/12.
// Se já houver dias no ano que vem (a importação cria só as datas do texto),
// completa também até o fim do mês do último, pra não sobrar dia bloqueado.
const iso = (d) => d.toISOString().slice(0, 10);

function somarDias(data, n) {
  const d = new Date(data + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}

export function diasFaltando(existentes, hoje) {
  const ano = Number(hoje.slice(0, 4));
  // Ignora datas distantes (ano digitado errado) pra não criar anos inteiros
  const datas = existentes.filter((d) => d <= `${ano + 1}-12-31`).sort();
  const ultimo = datas[datas.length - 1];

  let inicio = hoje;
  if (ultimo && ultimo < hoje) inicio = somarDias(ultimo, 1);

  let fim = `${ano}-12-31`;
  if (ultimo > fim) {
    const [a, m] = ultimo.split("-").map(Number);
    fim = iso(new Date(Date.UTC(a, m, 0)));
  }

  const tem = new Set(existentes);
  const faltam = [];
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) if (!tem.has(d)) faltam.push(d);
  return faltam;
}
