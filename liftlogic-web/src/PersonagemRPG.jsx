import { useEffect, useRef, useState } from "react";

// Personagem do RPG: evolui com o rank. Vídeo em loop quando tem; senão a
// imagem com respiração. Inclina com o celular (giroscópio) ou com o mouse.
// Arquivos em public/rpg/<visual>/n<nivel>.(mp4|webp)
const VISUAIS = {
  f1: { videos: [3, 5, 6] },
};
const VISUAL_PADRAO = "f1";

function midia(visual, nivel) {
  const v = VISUAIS[visual] || VISUAIS[VISUAL_PADRAO];
  const pasta = `/rpg/${VISUAIS[visual] ? visual : VISUAL_PADRAO}`;
  return {
    capa: `${pasta}/n${nivel}.webp`,
    video: v.videos.includes(nivel) ? `${pasta}/n${nivel}.mp4` : null,
  };
}

export default function PersonagemRPG({
  nivel,
  proximo,
  xpFalta,
  pct,
  visual = VISUAL_PADRAO,
}) {
  const caixa = useRef(null);
  const [incl, setIncl] = useState({ x: 0, y: 0 });
  const { capa, video } = midia(visual, nivel.nivel);
  const prox = proximo ? midia(visual, proximo.nivel) : null;

  // Giroscópio (celular): inclina até ~8°
  useEffect(() => {
    const aoMexer = (e) => {
      if (e.beta == null || e.gamma == null) return;
      const y = Math.max(-8, Math.min(8, e.gamma / 4));
      const x = Math.max(-8, Math.min(8, (e.beta - 45) / 6));
      setIncl({ x: -x, y });
    };
    window.addEventListener("deviceorientation", aoMexer);
    return () => window.removeEventListener("deviceorientation", aoMexer);
  }, []);

  const aoMouse = (e) => {
    const r = caixa.current?.getBoundingClientRect();
    if (!r) return;
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    setIncl({ x: -py * 12, y: px * 12 });
  };

  return (
    <div
      className="pr-palco"
      style={{ "--pr-cor": nivel.cor }}
      onMouseMove={aoMouse}
      onMouseLeave={() => setIncl({ x: 0, y: 0 })}
    >
      <div className="pr-aura" />
      <div
        ref={caixa}
        className="pr-boneco"
        style={{
          transform: `rotateX(${incl.x}deg) rotateY(${incl.y}deg)`,
        }}
      >
        {video ? (
          <video
            key={video}
            src={video}
            poster={capa}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            aria-label={`Personagem rank ${nivel.letra}`}
          />
        ) : (
          <img
            src={capa}
            alt={`Personagem rank ${nivel.letra}`}
            className="pr-respira"
          />
        )}
      </div>
      <div className="pr-rank">
        <span className="pr-letra">{nivel.letra}</span>
        <span className="pr-nome">{nivel.nome}</span>
      </div>
      {prox && (
        <div className="pr-proximo" style={{ "--pr-cor2": proximo.cor }}>
          <div className="pr-prox-img">
            <img src={prox.capa} alt="" />
            <span>🔒</span>
          </div>
          <div>
            <div className="pr-prox-titulo">
              Próximo: Rank {proximo.letra} · {proximo.nome}
            </div>
            <div className="pr-prox-barra">
              <span style={{ width: `${pct}%` }} />
            </div>
            <div className="pr-prox-xp">faltam {xpFalta} XP</div>
          </div>
        </div>
      )}
    </div>
  );
}
