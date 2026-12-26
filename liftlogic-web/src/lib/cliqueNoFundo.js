// Janelas fecham com um clique no fundo. Mas ao selecionar um texto e soltar o
// mouse fora da janela, o navegador também manda um "click" pro fundo, e ela
// fechava sem querer. Aqui esse clique é ignorado, em todas as janelas: só vale
// se apertou E soltou no próprio fundo.
export function ignorarArrasteProFundo() {
  let apertou = null;
  let soltou = null;
  window.addEventListener("mousedown", (e) => { apertou = e.target; soltou = null; }, true);
  window.addEventListener("mouseup", (e) => { soltou = e.target; }, true);
  window.addEventListener(
    "click",
    (e) => {
      const t = e.target;
      // detail 0 = clique por teclado ou por código, sem mouse
      if (!e.detail || !(t instanceof Element) || (apertou === t && soltou === t)) return;
      if (!apertou || t.closest("button, a, label, input, select, textarea")) return;
      if (getComputedStyle(t).position === "fixed") e.stopPropagation();
    },
    true,
  );
}
