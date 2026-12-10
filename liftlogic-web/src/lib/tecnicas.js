// Técnicas avançadas de treino (mesmas do site do personal) e o que fazer.
// quando: "ultima" = só na última série; "todas" = em todas as séries.
export const TECNICAS = {
  drop: {
    nome: "Drop-set",
    emoji: "🔻",
    quando: "ultima",
    cor: "#f87171",
    dica: "Ao falhar, tire 20 a 30% da carga e continue sem descanso.",
  },
  restpause: {
    nome: "Rest-pause",
    emoji: "⏸️",
    quando: "ultima",
    cor: "#fb923c",
    dica: "Ao falhar, descanse 10 a 15 s e faça mais repetições com a mesma carga.",
    pausa: 15,
  },
  piramideC: {
    nome: "Pirâmide crescente",
    emoji: "📈",
    quando: "todas",
    cor: "#34d399",
    dica: "Aumente a carga a cada série e diminua as repetições.",
  },
  piramideD: {
    nome: "Pirâmide decrescente",
    emoji: "📉",
    quando: "todas",
    cor: "#38bdf8",
    dica: "Comece pesado e diminua a carga a cada série.",
  },
  cluster: {
    nome: "Cluster",
    emoji: "🧩",
    quando: "todas",
    cor: "#a78bfa",
    dica: "Divida a série em blocos curtos com 10 a 20 s de pausa entre eles.",
    pausa: 15,
  },
  fst7: {
    nome: "FST-7",
    emoji: "💥",
    quando: "todas",
    cor: "#f472b6",
    dica: "7 séries com descanso curto (30 a 45 s), buscando o máximo de pump.",
  },
  isometria: {
    nome: "Isometria",
    emoji: "🧱",
    quando: "todas",
    cor: "#facc15",
    dica: "Segure parado na posição mais difícil pelo tempo indicado.",
  },
  negativa: {
    nome: "Negativa",
    emoji: "🐢",
    quando: "todas",
    cor: "#60a5fa",
    dica: "Desça devagar, contando 3 a 4 segundos na volta.",
  },
  parcial: {
    nome: "Parciais",
    emoji: "✂️",
    quando: "ultima",
    cor: "#fbbf24",
    dica: "Ao falhar, faça repetições curtas na parte mais forte do movimento.",
  },
};

export const OPCOES_TECNICA = [
  ["", "Normal"],
  ...Object.entries(TECNICAS).map(([id, t]) => [id, t.nome]),
];

// Reconhece a técnica escrita na observação (treinos importados ou salvos
// antes da coluna "tecnica" existir).
const NA_OBS = [
  ["drop", /drop-?\s?sets?/i],
  ["restpause", /rest-?\s?pause/i],
  ["piramideC", /pir[âa]mide\s+crescente/i],
  ["piramideD", /pir[âa]mide\s+decrescente/i],
  ["cluster", /\bcluster\b/i],
  ["fst7", /fst-?\s?7/i],
  ["isometria", /isometria/i],
  ["negativa", /\bnegativas?\b|exc[êe]ntric/i],
  ["parcial", /\bparcia(l|is)\b/i],
];

export function tecnicaDoExercicio(ex) {
  if (ex?.tecnica && TECNICAS[ex.tecnica]) return ex.tecnica;
  const obs = String(ex?.observacao || "");
  const achou = NA_OBS.find(([, re]) => re.test(obs));
  return achou ? achou[0] : "";
}

// Tira da observação o texto que só repete a técnica ("Drop-set", "+1 dropset")
export function observacaoSemTecnica(observacao) {
  return String(observacao || "")
    .split("·")
    .map((t) => t.trim())
    .filter((t) => t && !NA_OBS.some(([, re]) => re.test(t)))
    .join(" · ");
}

// Grava no banco usando a coluna "tecnica"; se ela ainda não existir
// (SQL não rodado), põe o nome da técnica na observação.
export async function gravarComTecnica(fazer, dados) {
  const lista = Array.isArray(dados) ? dados : [dados];
  const r = await fazer(Array.isArray(dados) ? lista : lista[0]);
  if (!r.error || !/tecnica/i.test(r.error.message || "")) return r;
  const semColuna = lista.map(({ tecnica, ...resto }) => {
    const t = TECNICAS[tecnica];
    if (!t) return resto;
    const obs = observacaoSemTecnica(resto.observacao);
    return { ...resto, observacao: obs ? `${t.nome} · ${obs}` : t.nome };
  });
  return fazer(Array.isArray(dados) ? semColuna : semColuna[0]);
}
