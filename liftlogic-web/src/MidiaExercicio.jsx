// Mostra a animação do exercício: os modelos 3D da biblioteca são .mp4
// (leves, em loop, com capa .webp); os GIFs antigos do banco são imagem.
//
// Tudo fica dentro de uma caixa quadrada com tamanho garantido: no WebView
// do Android o <video> sem altura definida nasce com 300x150 e a capa
// (poster) aparecia pequena no canto. Aqui a capa vira o fundo da caixa e o
// vídeo ocupa a caixa inteira, então o tamanho é o mesmo antes e depois de
// carregar.
export default function MidiaExercicio({ url, alt = "", style = {}, onClick }) {
  if (!url) return null;
  const {
    width = "100%",
    height,
    maxHeight,
    borderRadius = 10,
    background = "#fff",
    margin,
    marginBottom,
    marginTop,
    cursor,
    aspectRatio,
  } = style;
  const ehVideo = /\.mp4(\?|$)/i.test(url);
  const capa = ehVideo ? url.replace(/\.mp4(\?|$)/i, ".webp$1") : null;

  const caixa = {
    position: "relative",
    display: "block",
    width,
    height,
    aspectRatio: aspectRatio ?? (height ? undefined : "1 / 1"),
    // Quadrada: se a altura for limitada, a largura acompanha
    maxWidth: style.maxWidth || maxHeight || "100%",
    maxHeight,
    margin: margin ?? "0 auto",
    marginBottom,
    marginTop,
    borderRadius,
    overflow: "hidden",
    flexShrink: 0,
    backgroundColor: background,
    backgroundImage: capa ? `url("${capa}")` : undefined,
    backgroundSize: "contain",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    cursor: cursor || (onClick ? "pointer" : undefined),
  };
  const midia = {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: "contain",
    display: "block",
    background: "transparent",
  };

  return (
    <div
      style={caixa}
      onClick={onClick}
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
    >
      {ehVideo ? (
        <video
          key={url}
          src={url}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          style={midia}
        />
      ) : (
        <img src={url} alt={alt} loading="lazy" style={midia} />
      )}
    </div>
  );
}
