export async function extrairTextoImagem(file, onProgresso) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("por", 1, {
    logger: (m) => {
      if (m.status === "recognizing text" && onProgresso) {
        onProgresso(Math.round(m.progress * 100));
      }
    },
  });
  try {
    const {
      data: { text },
    } = await worker.recognize(file);
    return text;
  } finally {
    await worker.terminate();
  }
}

export async function extrairTextoPDF(file) {
  const pdfjsLib = await import("pdfjs-dist");
  const pdfjsWorker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker.default;

  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  let textoCompleto = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const linhasPagina = {};
    content.items.forEach((item) => {
      // Agrupa por posição vertical aproximada, pra reconstituir linhas
      const y = Math.round(item.transform[5]);
      if (!linhasPagina[y]) linhasPagina[y] = [];
      linhasPagina[y].push(item.str);
    });
    const ys = Object.keys(linhasPagina)
      .map(Number)
      .sort((a, b) => b - a);
    ys.forEach((y) => {
      textoCompleto += linhasPagina[y].join(" ") + "\n";
    });
    textoCompleto += "\n";
  }
  return textoCompleto;
}

// Cabeçalho de dia: "TREINO A", "Treino B - Costas", "Dia 2", "Ficha C: Pernas"
const REGEX_DIA =
  /\b(?:treino|dia|ficha)\s*[-:]?\s*([A-E]|[1-5])\b(?:\s*[-–—:(|]\s*(.+?)\)?\s*$)?/i;
// "4x12", "4 x 10-12", "3X15"
const REGEX_SERIES_REPS = /(\d+)\s*[xX×]\s*(\d+)(?:\s*[-–a]\s*\d+)?/;
// "3 séries de 12", "4 series x 10 repetições"
const REGEX_SERIES_DE =
  /(\d+)\s*s[ée]ries?\s*(?:de|x|com)?\s*(\d+)(?:\s*[-–a]\s*\d+)?\s*(?:repeti[çc][õo]es|reps?)?/i;
// "3 séries + 1 dropset | 10-15 repetições" (séries e reps separados por texto)
const REGEX_SERIES_REPS_SEPARADOS =
  /(\d+)\s*s[ée]ries?\b.*?(\d+)(?:\s*[-–a]\s*\d+)?\s*(?:repeti[çc][õo]es|reps?)\b/i;
// só "3 séries" (ex: "até a falha")
const REGEX_SO_SERIES = /(\d+)\s*s[ée]ries?\b/i;
const REGEX_CARGA = /(\d+(?:[.,]\d+)?)\s*kg/i;
// linhas de instrução que não são exercício nem grupo
const REGEX_IGNORAR =
  /^\W*(?:descanso|alternar|instru[çc][ãa]o|obs(?:erva[çc][ãa]o)?|bi-?set|tri-?set|giant-?set|circuito|aquecimento)\b/i;
// pedaços que não fazem parte do nome
const REGEX_LIXO_NOME =
  /\b(?:carga n[ãa]o informada|peso corporal|at[ée] a falha|\+\s*\d+\s*drop-?sets?|drop-?sets?)\b/gi;
// "60s", "90 seg", "descanso 60 segundos" (sem confundir com "3 séries")
const REGEX_DESCANSO =
  /(?:descanso\s*[:-]?\s*)?(\d+)\s*(?:segundos|seg|s)(?![\p{L}])/iu;
const LETRAS = ["A", "B", "C", "D", "E"];
// "Segunda - Peito", "Terça-feira: Costas", "SÁBADO (Pernas)"
const REGEX_DIA_SEMANA =
  /^[\W\d]*(segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo)(?:[\s-]*feira)?\b\s*[-–—:(]?\s*(.*?)\)?\s*$/i;

function limparTexto(t) {
  return t
    .replace(/^\s*(?:\d+\s*[.)º°-]|[-–—•*]+)\s*/, "")
    .replace(/[*_#]/g, "")
    .replace(/[\s:;,.]+$/, "")
    .trim();
}

function letraDoDia(valor) {
  const v = valor.toUpperCase();
  return /[1-5]/.test(v) ? LETRAS[Number(v) - 1] : v;
}

function acharSeriesReps(linha) {
  const m =
    linha.match(REGEX_SERIES_REPS) ||
    linha.match(REGEX_SERIES_REPS_SEPARADOS) ||
    linha.match(REGEX_SERIES_DE);
  if (m) return m;
  const so = linha.match(REGEX_SO_SERIES);
  return so ? Object.assign([so[0], so[1], "12"], { index: so.index }) : null;
}

export function parsearTreinoTexto(texto) {
  const linhas = texto
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const dias = {};
  let letraAtual = null;
  let grupoAtual = "";
  // Linha de texto sem séries/reps: pode ser o nome do exercício da linha de
  // baixo ("Supino reto" / "4 séries de 10") ou um cabeçalho de grupo.
  let pendente = null;
  // Bi-set / tri-set: exercícios "A:", "B:", "C:" dentro do mesmo bloco
  // ganham a mesma chave e viram um superset no app
  let superset = null;
  let contadorSuperset = 0;
  const fecharSuperset = () => {
    if (superset) {
      const membros = Object.values(dias)
        .flat()
        .filter((e) => e.superset === superset);
      const explicito = membros.find((e) => e._descansoExplicito);
      if (explicito)
        membros.forEach(
          (e) => (e.descanso_segundos = explicito.descanso_segundos),
        );
    }
    superset = null;
  };

  // "PEITO E TRÍCEPS" → "Peito e Tríceps"
  const formatarGrupo = (g) =>
    g && g === g.toUpperCase()
      ? g
          .toLowerCase()
          .replace(/(^|\s)(\p{L})/gu, (m, esp, l) => esp + l.toUpperCase())
          .replace(/\s(E|De|Do|Da|Dos|Das)\s/g, (m) => m.toLowerCase())
      : g;
  const novoDia = (letra, grupo) => {
    fecharSuperset();
    letraAtual = letra;
    grupoAtual = formatarGrupo(grupo);
    if (!dias[letraAtual]) dias[letraAtual] = [];
  };
  const proximaLetra = () => LETRAS.find((l) => !dias[l]) || "E";
  // Texto pendente que não virou nome de exercício → era um cabeçalho de grupo
  const descartarPendente = () => {
    if (pendente && pendente.length <= 40) {
      if (!letraAtual) novoDia("A", pendente);
      else if (dias[letraAtual].length === 0 || !grupoAtual)
        grupoAtual = formatarGrupo(pendente);
      else novoDia(proximaLetra(), pendente);
    }
    pendente = null;
  };

  linhas.forEach((linha) => {
    const matchSeriesReps = acharSeriesReps(linha);
    const matchDia = linha.match(REGEX_DIA);
    const ehDetalhe = /^\s*[*•·-]\s/.test(linha); // linha de detalhe ("* 4x10 | 55 kg")
    const matchSemana = !matchSeriesReps && linha.match(REGEX_DIA_SEMANA);

    // Linha que anuncia o dia (sem séries/reps), ex: "TREINO A - Peito e Tríceps"
    if (matchDia && !matchSeriesReps) {
      pendente = null;
      novoDia(letraDoDia(matchDia[1]), limparTexto(matchDia[2] || ""));
      return;
    }
    // "Segunda - Peito": cada dia da semana vira a próxima letra
    if (matchSemana) {
      pendente = null;
      novoDia(proximaLetra(), limparTexto(matchSemana[2] || ""));
      return;
    }

    if (!matchSeriesReps && REGEX_IGNORAR.test(limparTexto(linha))) {
      const texto = limparTexto(linha);
      const lista = letraAtual && dias[letraAtual];
      const ultimo = lista?.length ? lista[lista.length - 1] : null;
      // "BI-SET 1: A/B/C" abre um bloco; "Alternar os exercícios..." fecha
      if (/^(?:bi|tri|giant)-?set|^circuito/i.test(texto)) {
        fecharSuperset();
        superset = `ss${++contadorSuperset}`;
        pendente = null;
        return;
      }
      if (/^alternar/i.test(texto)) {
        fecharSuperset();
        return;
      }
      // "Instrução: ..." / "Obs: ..." vira observação do exercício anterior
      const instrucao = texto.match(
        /^(?:instru[çc][ãa]o|obs(?:erva[çc][ãa]o)?)\s*[:-]?\s*(.+)$/i,
      );
      if (instrucao && ultimo) {
        ultimo.observacao = [ultimo.observacao, instrucao[1]]
          .filter(Boolean)
          .join(" · ");
        return;
      }
      // "Descanso: 90s" solto vale para o exercício anterior (e todo o bi-set)
      const d = linha.match(REGEX_DESCANSO);
      if (d && ultimo) {
        ultimo.descanso_segundos = Number(d[1]);
        ultimo._descansoExplicito = true;
        if (ultimo.superset)
          lista
            .filter((e) => e.superset === ultimo.superset)
            .forEach((e) => (e.descanso_segundos = Number(d[1])));
      }
      return;
    }

    if (!matchSeriesReps) {
      // Texto solto: guarda; se a próxima linha for só séries/reps, vira o nome
      const texto = limparTexto(linha);
      if (/\p{L}{2,}/u.test(texto)) {
        if (pendente) descartarPendente();
        pendente = texto;
      }
      return;
    }

    if (!letraAtual) {
      letraAtual = "A";
      if (!dias[letraAtual]) dias[letraAtual] = [];
    }

    const matchCarga = linha.match(REGEX_CARGA);
    const matchDescanso = linha.match(REGEX_DESCANSO);

    // Nome = a linha inteira, tirando numeração e os números já capturados
    const temDropset = /drop-?set/i.test(linha);
    const dropset = linha.match(/\+\s*(\d+)\s*drop-?sets?/i);
    const ateFalha = /at[ée] a falha/i.test(linha);
    let nome = linha
      .replace(/^\s*(?:\d+\s*[.)º°-]|[-–—•*]+)\s*/, "")
      .replace(/^[A-E]\s*[:)]\s*/, "")
      .replace(REGEX_LIXO_NOME, "")
      .replace(REGEX_SERIES_REPS_SEPARADOS, "")
      .replace(REGEX_SERIES_REPS, "")
      .replace(REGEX_SERIES_DE, "")
      .replace(REGEX_SO_SERIES, "")
      .replace(REGEX_CARGA, "")
      .replace(matchDescanso ? REGEX_DESCANSO : "", "")
      .replace(/\b(?:repeti[çc][õo]es|reps?|carga|descanso)\b/gi, "")
      .replace(/[*_#()[\]]/g, "")
      .replace(/[-–—:•|]/g, " ")
      .replace(/\s+/g, " ")
      .replace(/[\s,;.]+$/, "")
      .trim();

    // Linha de detalhe ("* 4x10 | 55 kg") abaixo do nome: o nome é a linha de cima
    if (pendente && (!nome || ehDetalhe)) {
      nome = pendente;
      pendente = null;
    } else if (pendente) {
      descartarPendente();
    }
    // Letra de bi-set ("A:", "B:") na linha ou no nome de cima → faz parte do bloco
    const temLetraBiset =
      /^\s*(?:\d+\s*[.)º°-]|[-–—•*]+)?\s*[A-E]\s*[:)]/.test(linha) ||
      /^[A-E]\s*[:)]/.test(nome);
    if (superset && !temLetraBiset) fecharSuperset(); // exercício comum encerra o bloco
    nome = nome.replace(/^[A-E]\s*[:)]\s*/, "").trim();
    if (!nome) nome = "Exercício sem nome";
    const observacoes = [];
    if (temDropset)
      observacoes.push(dropset ? `+${dropset[1]} dropset` : "dropset");
    if (ateFalha) observacoes.push("até a falha");

    dias[letraAtual].push({
      nome,
      grupo_muscular: grupoAtual,
      series: Number(matchSeriesReps[1]) || 3,
      repeticoes: Number(matchSeriesReps[2]) || 10,
      carga: matchCarga ? Number(matchCarga[1].replace(",", ".")) : 0,
      descanso_segundos: matchDescanso ? Number(matchDescanso[1]) : 90,
      equipamento: "maquina",
      observacao: observacoes.join(" · "),
      superset: superset && temLetraBiset ? superset : null,
      _descansoExplicito: !!matchDescanso,
    });
  });
  fecharSuperset();
  Object.values(dias)
    .flat()
    .forEach((e) => delete e._descansoExplicito);

  return dias;
}
