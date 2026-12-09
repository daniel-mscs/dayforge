// Intensidade do treino → MET (equivalente metabólico) da musculação.
// kcal = MET × peso (kg) × horas. Quanto mais intenso, mais kcal.
export const INTENSIDADES = [
  {
    id: "leve",
    emoji: "😌",
    nome: "Leve",
    sub: "Tranquilo, sobrou energia",
    met: 3.5,
    cor: "#10b981",
  },
  {
    id: "moderado",
    emoji: "💪",
    nome: "Moderado",
    sub: "Puxado na medida",
    met: 5.0,
    cor: "#6366f1",
  },
  {
    id: "intenso",
    emoji: "🔥",
    nome: "Intenso",
    sub: "Saí destruído",
    met: 6.0,
    cor: "#ef4444",
  },
];

export function kcalDoTreino(met, pesoKg, segundos) {
  if (!pesoKg || !segundos) return 0;
  return Math.round(met * Number(pesoKg) * (segundos / 3600));
}
