// Lê uma lista de compras escrita do jeito que a pessoa anota:
//   "mãe sofá = 1200 = 12x de 100 6/12"  →  1200 em 12x, está na 6ª
// Funções puras. O que ficar estranho volta com `aviso` pra pessoa conferir.
import { adivinharCategoria, chavePessoa, deIdx, dividirParcelas, idxDaData, idxMes, num, r2 } from "./financas.js";

const NUMERO = /(?:R\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?![\d.,]*\w)/g;
const parecido = (a, b) => Math.abs(a - b) <= Math.max(1, b * 0.02);
// Quem anota costuma arredondar a parcela: 50 em 4x vira 13 (e não 12,50)
const fecha = (total, n, parcela) => Math.abs(total / n - parcela) <= Math.max(0.6, parcela * 0.02);

// Quem aparece no começo ou no meio das linhas ("mãe tênis", "óculos mae")
export function donoDaLista(texto, conhecidos = []) {
  const palavras = chavePessoa(texto).split(/[^a-z0-9]+/);
  const nomes = [...conhecidos, "Mãe", "Pai"];
  const vezes = (n) => palavras.filter((p) => p === chavePessoa(n)).length;
  return nomes.filter((n) => vezes(n) >= 2).sort((a, b) => vezes(b) - vezes(a))[0] || "";
}

function lerLinha(linha, dono) {
  let t = linha.replace(/\s+/g, " ").trim();
  let atual = null;
  let vezes = null;
  t = t.replace(/(\d{1,2})\s*\/\s*(\d{1,2})(?![\d/])/, (tudo, a, b) => {
    if (+b < 2 || +a < 1 || +a > +b) return tudo;
    atual = +a;
    vezes = +b;
    return " ";
  });
  let emVezes = null;
  let valorDepois = false; // "12x de 62": o número seguinte é o da parcela
  t = t.replace(/(\d{1,2})\s*x(?![a-zà-ú])\s*(de\s*)?/i, (tudo, n, de, pos, inteiro) => {
    if (+n < 2) return tudo;
    emVezes = +n;
    valorDepois = !!de || /^\s*(R\$\s*)?\d/.test(inteiro.slice(pos + tudo.length));
    return " ";
  });
  const numeros = [];
  let resto = t.replace(NUMERO, (tudo, n) => {
    numeros.push({ v: num(n), txt: tudo, centavos: /,\d{1,2}$/.test(n) });
    return " § ";
  });
  if (!numeros.length || !numeros.some((n) => n.v > 0)) return null;

  const n = vezes || emVezes || 1;
  let total;
  let parcela = null;
  let aviso = null;
  let sobra = [];
  if (n > 1) {
    const vs = numeros.map((x) => x.v);
    if (vs.length === 1) {
      if (valorDepois) parcela = vs[0];
      else total = vs[0];
    } else {
      // O par que fecha (total ÷ vezes = parcela); senão, maior e último
      for (const a of vs) for (const b of vs) if (!total && a > b && fecha(a, n, b)) [total, parcela] = [a, b];
      if (!total) {
        total = Math.max(...vs);
        parcela = vs[vs.length - 1] === total ? Math.min(...vs) : vs[vs.length - 1];
      }
    }
  } else {
    // "99 aeroporto 45,90": sem parcela, vale o que tem centavos ou o último
    const escolhido = numeros.length === 1 ? numeros[0] : numeros.find((x) => x.centavos) || numeros[numeros.length - 1];
    total = escolhido.v;
    sobra = numeros.filter((x) => x !== escolhido);
    resto = numeros.reduce((s, x) => s.replace("§", x === escolhido ? " " : x.txt), resto);
  }

  let m = n;
  let k = atual;
  if (total && parcela && !fecha(total, n, parcela)) {
    const outro = Math.round(total / parcela);
    if (!atual && outro > n && outro <= 48 && fecha(total, outro, parcela)) {
      // "900 em 5x 100": 100 só fecha em 9x, então o 5 deve ser a parcela atual
      k = n;
      m = outro;
      aviso = `${n}x de ${parcela} não dá ${total}. Seria a ${n}ª de ${outro}?`;
    } else aviso = `${n}x de ${parcela} não dá ${total}. Confira o valor.`;
  } else if (vezes && emVezes && vezes !== emVezes) aviso = `Aparece ${emVezes}x e também ${atual}/${vezes}. Confira.`;
  else if (n > 1 && !atual) aviso = "Não diz em qual parcela está. Confira.";
  else if (sobra.length) aviso = `Usei ${total} como valor. Confira.`;

  const chaveDono = chavePessoa(dono);
  const nome = resto
    .replace(/§/g, " ")
    .replace(/[=:;|•*]+|R\$/g, " ")
    .split(/\s+/)
    .filter((p) => p && !/^[-–—,.]+$/.test(p) && (!chaveDono || chavePessoa(p) !== chaveDono))
    .join(" ")
    .replace(/^((de|do|da|em|total)(\s+|$))+/i, "")
    .replace(/(\s+(de|do|da|em|total))+$/i, "")
    .trim();
  return {
    nome: nome ? nome[0].toUpperCase() + nome.slice(1) : "Compra sem nome",
    total: total ? r2(total) : r2(parcela * m),
    vezes: m, atual: m > 1 ? k || 1 : 1, aviso, original: linha.trim(),
  };
}

export function lerLista(texto, dono) {
  const itens = [];
  const ignoradas = [];
  String(texto || "").split(/\n/).forEach((l) => {
    if (!l.trim()) return;
    const x = lerLinha(l, dono);
    if (x) itens.push(x);
    else ignoradas.push(l.trim());
  });
  return { itens, ignoradas };
}

// Valor que cai no mês da lista
export const valorNoMes = (x) => dividirParcelas(x.total, x.vezes)[x.atual - 1] || 0;

// Já existe algo igual no mês? Mesmo valor (centavos de arredondamento) e
// mesma parcela, ou mesmo nome e valor parecido.
export function jaLancado(x, d, i) {
  const v = valorNoMes(x);
  const igual = (nome, valor, p, n) => {
    const mesmaParcela = (n || 1) === x.vezes && (x.vezes === 1 || p === x.atual);
    if (!mesmaParcela) return false;
    const mesmoNome = x.nome && chavePessoa(nome) === chavePessoa(x.nome);
    return Math.abs(valor - v) < (x.vezes > 1 ? 0.6 : 0.01) || (mesmoNome && parecido(valor, v));
  };
  const c = d.cartao.find((c) => idxMes(c.ano, c.mes) === i && igual(c.item, c.valor, c.parcela_atual, c.total_parcelas));
  if (c) return { nome: c.item, pessoa: c.pessoa };
  const e = d.dividas.find((e) => e.data && idxDaData(e.data) === i && igual(e.descricao, Number(e.valor), e.parcela_atual, e.total_parcelas));
  return e ? { nome: e.descricao || "Empréstimo", pessoa: e.pessoa } : null;
}

// Linhas prontas pro banco: da parcela atual (no mês `i`) até a última.
// destino = id do cartão, ou "dinheiro" (vira empréstimo pra pessoa)
export function montarLista(itens, { i, pessoa, destino, novoId }) {
  const cartao = [];
  const dividas = [];
  itens.forEach((x) => {
    const grupo = x.vezes > 1 ? novoId() : null;
    dividirParcelas(x.total, x.vezes).slice(x.atual - 1).forEach((valor, k) => {
      const { ano, mes } = deIdx(i + k);
      const parcelas = {
        parcela_atual: x.vezes > 1 ? x.atual + k : null,
        total_parcelas: x.vezes > 1 ? x.vezes : null,
        grupo_parcela_id: grupo,
      };
      if (destino === "dinheiro")
        dividas.push({ pessoa, descricao: x.nome, valor, data: `${ano}-${String(mes + 1).padStart(2, "0")}-10`, ...parcelas });
      else
        cartao.push({ ano, mes, nome: x.nome, valor, categoria: adivinharCategoria(x.nome) || "Outros", cartao_id: destino, pessoa: pessoa || null, valor_pessoa: null, ...parcelas });
    });
  });
  return { cartao, dividas };
}
