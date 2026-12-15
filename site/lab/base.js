// Praxis CK Lab: revelar ao rolar e escrever código no ritmo de quem digita.
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visivel"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
document.querySelectorAll(".revela").forEach((el) => io.observe(el));

const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Digita o texto de data-digita dentro do elemento, linha a linha (só quando aparece). */
export function digitar(el, { vel = 28, aoTerminar } = {}) {
  const texto = el.dataset.digita.replace(/\\n/g, "\n");
  if (calmo) { el.textContent = texto; aoTerminar?.(); return; }
  el.textContent = "";
  let i = 0;
  const passo = () => {
    el.textContent = texto.slice(0, ++i);
    if (i < texto.length) setTimeout(passo, texto[i - 1] === "\n" ? vel * 6 : vel + Math.random() * vel);
    else aoTerminar?.();
  };
  const ob = new IntersectionObserver(([e]) => { if (e.isIntersecting) { ob.disconnect(); passo(); } });
  ob.observe(el);
}
export { calmo };
