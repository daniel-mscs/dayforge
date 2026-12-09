// Mostra a animação do exercício: os modelos 3D da biblioteca são .mp4
// (leves, em loop, com capa .webp); os GIFs antigos do banco são imagem.
export default function MidiaExercicio({ url, alt = "", style }) {
  if (!url) return null;
  const base = { background: "#fff", display: "block", ...style };
  if (/\.mp4(\?|$)/i.test(url)) {
    return (
      <video
        key={url}
        src={url}
        poster={url.replace(/\.mp4(\?|$)/i, ".webp$1")}
        autoPlay
        loop
        muted
        playsInline
        preload="metadata"
        aria-label={alt}
        style={base}
      />
    );
  }
  return <img src={url} alt={alt} loading="lazy" style={base} />;
}
