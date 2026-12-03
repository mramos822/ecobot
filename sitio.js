// Cambio de idioma (todas las paginas) y envio del formulario de contacto.
function ponerIdioma(l) {
  document.documentElement.lang = l;
  const secciones = document.querySelectorAll("main > section");
  secciones.forEach(s => {
    s.hidden = s.lang !== l;
    if (!s.hidden) document.title = s.dataset.titulo;
  });
  document.querySelectorAll(".idiomas button").forEach(
    b => b.setAttribute("aria-pressed", b.dataset.l === l));
}

let guardado;
try { guardado = localStorage.getItem("lang"); } catch (e) {}
const pedido = new URLSearchParams(location.search).get("lang");
ponerIdioma([pedido, guardado].find(v => v === "es" || v === "en")
  || (navigator.language.startsWith("es") ? "es" : "en"));

document.querySelectorAll(".idiomas button").forEach(b => {
  b.onclick = () => {
    ponerIdioma(b.dataset.l);
    try { localStorage.setItem("lang", b.dataset.l); } catch (e) {}
  };
});

document.querySelectorAll("form").forEach(f => {
  f.onsubmit = async e => {
    e.preventDefault();
    const b = f.querySelector("button"), s = f.querySelector("[role=status]");
    b.disabled = true;
    s.textContent = f.dataset.wait;
    try {
      const r = await fetch("https://150-136-153-186.sslip.io/reporte", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(f)))
      });
      if (r.ok) { f.reset(); s.textContent = f.dataset.ok; }
      else s.textContent = r.status === 429 ? f.dataset.many : f.dataset.err;
    } catch (x) { s.textContent = f.dataset.err; }
    b.disabled = false;
  };
});

// Audio preview: click a voice card to hear a sample
let _audio = null;
function playVoiceSample(voz, btn) {
  if (_audio) { _audio.pause(); _audio = null; }
  document.querySelectorAll("[data-voz] [data-copiar]").forEach(
    b => b.classList.remove("sonando"));
  const src = "muestras/" + voz + ".mp3";
  _audio = new Audio(src);
  btn.classList.add("sonando");
  _audio.onended = () => { btn.classList.remove("sonando"); _audio = null; };
  _audio.onerror = () => { btn.classList.remove("sonando"); _audio = null; };
  _audio.play().catch(() => { btn.classList.remove("sonando"); _audio = null; });
}

// Biblioteca de voces: buscador y copiar el comando
document.querySelectorAll(".biblioteca").forEach(caja => {
  const estado = caja.querySelector(".estado");
  caja.querySelector(".buscar").oninput = e => {
    const q = e.target.value.trim().toLowerCase().replace(/^!/, "");
    let visibles = 0;
    caja.querySelectorAll("[data-voz]").forEach(li => {
      li.hidden = !li.dataset.voz.includes(q);
      if (!li.hidden) visibles++;
    });
    caja.querySelector(".vacio").hidden = visibles > 0;
  };
  caja.querySelectorAll("[data-copiar]").forEach(b => {
    b.onclick = async () => {
      const voz = b.closest("[data-voz]")?.dataset.voz;
      if (voz) playVoiceSample(voz, b);
      const comando = b.dataset.copiar;
      try {
        await navigator.clipboard.writeText(comando);
        estado.textContent = b.dataset.aviso + " " + comando.trim();
      } catch (e) {
        estado.textContent = comando.trim();
      }
    };
  });
});

// Llamada de ejemplo: alguien escribe, el mensaje aparece y EcoBot "habla".
// Sin JavaScript o con movimiento reducido se ve el chat completo y quieto.
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.querySelectorAll(".discord").forEach(demo => {
    const mensajes = [...demo.querySelectorAll(".msg")];
    const caja = demo.querySelector(".escribir");
    const subtitulo = demo.querySelector(".subtitulo");
    let paso = 0;

    const activar = nombres => demo.querySelectorAll("[data-persona]").forEach(
      p => p.classList.toggle("activo", nombres.includes(p.dataset.persona)));

    // espera sin avanzar mientras se ve el otro idioma
    const esperar = ms => new Promise(listo => {
      let resta = ms;
      const tic = () => {
        if (demo.offsetParent !== null) resta -= 50;
        if (resta <= 0) listo(); else setTimeout(tic, 50);
      };
      tic();
    });

    async function escena(m) {
      const quien = m.dataset.quien;
      if (quien !== "EcoBot") {
        const texto = m.querySelector("div > p:last-child").textContent;
        caja.classList.add("tecleando");
        for (let i = 1; i <= texto.length; i++) {
          caja.textContent = texto.slice(0, i);
          await esperar(45);
        }
        await esperar(250);
        caja.classList.remove("tecleando");
        caja.textContent = caja.dataset.reposo;
      }
      m.hidden = false;
      m.classList.add("nuevo");
      const voz = m.dataset.vozDemo;
      if (!voz) { await esperar(1400); return; }
      await esperar(700);
      activar(["EcoBot"]);
      subtitulo.textContent = "EcoBot " + demo.dataset.como + " " + voz + ": «" + m.dataset.dicho + "»";
      subtitulo.hidden = false;
      await esperar(2300);
      activar([]);
      subtitulo.hidden = true;
    }

    (async () => {
      mensajes.forEach(m => m.hidden = true);
      for (;;) {
        await escena(mensajes[paso]);
        paso = (paso + 1) % mensajes.length;
        if (paso === 0) { await esperar(2500); mensajes.forEach(m => m.hidden = true); }
      }
    })();
  });
}

// Numero de servidores en vivo (lo publica el propio bot). Si no responde, queda "—".
async function contarServidores() {
  try {
    const r = await fetch("https://150-136-153-186.sslip.io/estado");
    if (!r.ok) return;
    const { servidores } = await r.json();
    if (Number.isInteger(servidores))
      document.querySelectorAll("[data-servidores]").forEach(e => e.textContent = servidores);
  } catch (e) {}
}
if (document.querySelector("[data-servidores]")) {
  contarServidores();
  setInterval(contarServidores, 60000);
}
