import { useMemo, useState } from "react";
import { X, Search } from "lucide-react";
import MidiaExercicio from "./MidiaExercicio";
import { normalizar, rankearGifs, capaDoGif } from "./lib/gifs";
import { GRUPOS_GIF } from "./lib/catalogoGifs";

// Biblioteca de exercícios (modelos animados). Ordem: os que você já usa,
// depois os principais da academia, depois todos por grupo. Com busca.
//   gifs: [{ url, capa?, nome, grupo, principal? }]
//   usados: Map(url -> quantas vezes aparece nos seus treinos)
//   nomeSugestao: nome do exercício (mostra os parecidos primeiro)
//   onEscolher(gif)
export default function BibliotecaGifs({
  gifs,
  usados,
  nomeSugestao = "",
  selecionado = null,
  titulo = "Biblioteca de exercícios",
  textoBotao = "Usar este exercício",
  onEscolher,
  onFechar,
}) {
  const [busca, setBusca] = useState("");
  const [grupo, setGrupo] = useState("Todos");
  const [preview, setPreview] = useState(null);

  const grupos = useMemo(() => {
    const tem = new Set(gifs.map((g) => g.grupo));
    const ordem = [...GRUPOS_GIF.filter((g) => tem.has(g))];
    tem.forEach((g) => g && !ordem.includes(g) && ordem.push(g));
    return ["Todos", ...ordem];
  }, [gifs]);

  const doGrupo = (g) => grupo === "Todos" || g.grupo === grupo;

  // Mais usados: os seus (por contagem) + parecidos com o nome + principais
  const maisUsados = useMemo(() => {
    const vistos = new Set();
    const lista = [];
    const por = new Map(gifs.map((g) => [g.url, g]));
    const add = (g) => {
      if (g && !vistos.has(g.url)) {
        vistos.add(g.url);
        lista.push(g);
      }
    };
    if (nomeSugestao.trim())
      rankearGifs(nomeSugestao, gifs)
        .slice(0, 4)
        .forEach((r) => add(r.gif));
    [...(usados || new Map()).entries()]
      .sort((a, b) => b[1] - a[1])
      .forEach(([url]) => add(por.get(url)));
    gifs.filter((g) => g.principal).forEach(add);
    return lista;
  }, [gifs, usados, nomeSugestao]);

  const resultados = useMemo(() => {
    const termos = normalizar(busca).split(" ").filter(Boolean);
    if (termos.length === 0) return null;
    return gifs
      .map((g) => {
        const n = normalizar(g.nome);
        const palavras = n.split(" ");
        const ok = termos.every((t) =>
          palavras.some(
            (p) => p.startsWith(t) || (t.length > 3 && p.includes(t)),
          ),
        );
        if (!ok) return null;
        const usos = usados?.get(g.url) || 0;
        const comeca = n.startsWith(termos[0]) ? 1 : 0;
        return { g, peso: usos * 10 + comeca * 5 + (g.principal ? 3 : 0) };
      })
      .filter(Boolean)
      .sort(
        (a, b) =>
          b.peso - a.peso ||
          a.g.nome.length - b.g.nome.length ||
          a.g.nome.localeCompare(b.g.nome),
      )
      .map((r) => r.g)
      .filter(doGrupo);
    // doGrupo depende só de `grupo`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca, gifs, usados, grupo]);

  const porGrupo = useMemo(() => {
    const m = new Map();
    [...gifs]
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      .forEach((g) => {
        if (!m.has(g.grupo)) m.set(g.grupo, []);
        m.get(g.grupo).push(g);
      });
    return grupos
      .filter((g) => g !== "Todos" && m.has(g))
      .map((g) => [g, m.get(g)]);
  }, [gifs, grupos]);

  const cartao = (g) => {
    const usos = usados?.get(g.url) || 0;
    const ativo = selecionado && selecionado === g.url;
    return (
      <button
        key={g.url}
        type="button"
        className="bib-card"
        onClick={() => setPreview(g)}
        style={ativo ? { borderColor: "#6366f1" } : undefined}
      >
        <img src={capaDoGif(g)} alt="" loading="lazy" />
        <span className="bib-nome">{g.nome}</span>
        {usos > 0 && <span className="bib-uso">{usos}× nos seus treinos</span>}
      </button>
    );
  };

  const grade = (lista) => (
    <div className="bib-grade">{lista.map((g) => cartao(g))}</div>
  );

  const maisUsadosFiltrados = maisUsados.filter(doGrupo).slice(0, 18);

  return (
    <div className="bib-fundo" onClick={onFechar}>
      <div
        className="bib-caixa"
        role="dialog"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bib-topo">
          <div>
            <div className="bib-titulo">📚 {titulo}</div>
            <div className="bib-sub">{gifs.length} exercícios animados</div>
          </div>
          <button
            type="button"
            className="bib-fechar"
            onClick={onFechar}
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        <div className="bib-busca">
          <Search size={16} />
          <input
            type="search"
            placeholder="Pesquisar exercício (ex: supino, rosca, agachamento)"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <div className="bib-grupos">
          {grupos.map((g) => (
            <button
              type="button"
              key={g}
              className={g === grupo ? "bib-chip ativo" : "bib-chip"}
              onClick={() => setGrupo(g)}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="bib-lista">
          {resultados ? (
            resultados.length ? (
              <>
                <div className="bib-secao">
                  {resultados.length} resultado
                  {resultados.length > 1 ? "s" : ""}
                </div>
                {grade(resultados)}
              </>
            ) : (
              <div className="bib-vazio">
                Nada com “{busca}”. Tenta outra palavra (ex: “halter”, “polia”).
              </div>
            )
          ) : (
            <>
              {maisUsadosFiltrados.length > 0 && (
                <>
                  <div className="bib-secao">⭐ Mais usados</div>
                  {grade(maisUsadosFiltrados)}
                </>
              )}
              {porGrupo
                .filter(([g]) => grupo === "Todos" || g === grupo)
                .map(([g, lista]) => (
                  <div key={g}>
                    <div className="bib-secao">
                      {g} <span>· {lista.length}</span>
                    </div>
                    {grade(lista)}
                  </div>
                ))}
            </>
          )}
        </div>

        {preview && (
          <div className="bib-preview" onClick={() => setPreview(null)}>
            <div
              className="bib-preview-caixa"
              onClick={(e) => e.stopPropagation()}
            >
              <MidiaExercicio
                url={preview.url}
                alt={preview.nome}
                style={{
                  width: "100%",
                  maxHeight: "48vh",
                  objectFit: "contain",
                  borderRadius: 12,
                }}
              />
              <div className="bib-preview-nome">{preview.nome}</div>
              <div className="bib-sub">{preview.grupo}</div>
              <div className="bib-preview-botoes">
                <button
                  type="button"
                  className="bib-voltar"
                  onClick={() => setPreview(null)}
                >
                  Voltar
                </button>
                <button
                  type="button"
                  className="bib-usar"
                  onClick={() => {
                    onEscolher(preview);
                    setPreview(null);
                  }}
                >
                  ✓ {textoBotao}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
