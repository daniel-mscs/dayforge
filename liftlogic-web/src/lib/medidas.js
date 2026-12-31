export const CAMPOS_MEDIDA = [
  { id: "biceps", label: "Bíceps", cor: "#f59e0b", dica: "Braço flexionado, parte mais grossa" },
  { id: "peito", label: "Peito", cor: "#818cf8", dica: "Na altura dos mamilos, braços relaxados" },
  { id: "cintura", label: "Cintura", cor: "#10b981", dica: "Parte mais estreita do abdômen" },
  { id: "quadril", label: "Quadril", cor: "#ec4899", dica: "Parte mais larga do quadril/glúteo" },
  { id: "coxa", label: "Coxa", cor: "#f97316", dica: "Parte mais grossa da coxa" },
  { id: "panturrilha", label: "Panturrilha", cor: "#38bdf8", dica: "Parte mais grossa da panturrilha" },
];
export const fmtCm = (v) => Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
export const fmtDia = (iso, ano = true) =>
  new Date(iso + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", ...(ano ? { year: "numeric" } : {}) });

// O que valia num dia: a última vez que cada parte foi medida até ali, porque
// nem toda medição preenche tudo. `lista` vem da mais nova pra mais antiga
export const medidasEm = (lista, dia) =>
  Object.fromEntries(CAMPOS_MEDIDA.map((c) => [c.id, lista.find((m) => m.data <= dia && Number(m[c.id]) > 0)?.[c.id] ?? null]));
