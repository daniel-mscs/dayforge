import "@fontsource/unbounded/latin-800.css";

// Assinatura padrão da Nukze (igual ao rodapé dos sites): "nukze." com o
// degradê oficial correndo nas letras e o ponto fixo em verde-água.
export default function PoweredNukze({ className = "", style }) {
  return (
    <a
      className={`pnk ${className}`}
      style={style}
      href="https://nukze.com.br"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Feito pela Nukze"
    >
      <span>powered by</span>
      <b>
        nukze<i>.</i>
      </b>
    </a>
  );
}
