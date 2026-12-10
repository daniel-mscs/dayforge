// Metas do ano (resoluções). Ficam na mesma tabela metas_pessoais, com
// tipo "ano:<algo>", data_inicio = 1º de janeiro e data_prazo = 31 de dezembro.
// As automáticas puxam os dados que o app já registra no ano.
export const TIPOS_ANO = {
  "ano:treinos": { nome: "Treinos no ano", unidade: "treinos", auto: true, emoji: "🏋️" },
  "ano:cardio": { nome: "Horas de cardio", unidade: "h", auto: true, emoji: "🏃" },
  "ano:estudo": { nome: "Horas de estudo (Foco)", unidade: "h", auto: true, emoji: "📖" },
  "ano:invest": { nome: "Investir no ano (Finanças)", unidade: "R$", auto: true, emoji: "💰" },
  "ano:peso": { nome: "Chegar no peso", unidade: "kg", auto: true, emoji: "⚖️" },
  "ano:contador": { nome: "Contador (eu marco)", unidade: "", auto: false, emoji: "📚" },
  "ano:check": { nome: "Conquista (sim/não)", unidade: "", auto: false, emoji: "🏆" },
};

export const ehMetaAno = (m) => String(m?.tipo || "").startsWith("ano:");

// Progresso de 0 a 100. Peso pode ser pra baixo ou pra cima.
export function progressoMeta(m, atual) {
  if (m.tipo === "ano:check") return Number(atual) >= 1 ? 100 : 0;
  const ini = Number(m.valor_inicial) || 0;
  const alvo = Number(m.valor_alvo) || 0;
  const total = alvo - ini;
  if (total === 0) return Number(atual) === alvo ? 100 : 0;
  return Math.min(100, Math.max(0, ((Number(atual) - ini) / total) * 100));
}
