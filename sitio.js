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

// el idioma elegido se guarda en una cookie de todo ecobotvoice.xyz: la web y el
// panel (panel.ecobotvoice.xyz) leen la misma
const idiomaCompartido = () => document.cookie.match(/(?:^|; )ecobot_lang=(es|en)(?:;|$)/)?.[1];
function compartirIdioma(l) {
  const dominio = /(^|\.)ecobotvoice\.xyz$/.test(location.hostname) ? "; Domain=ecobotvoice.xyz; Secure" : "";
  document.cookie = `ecobot_lang=${l}; Path=/; Max-Age=31536000; SameSite=Lax${dominio}`;
}
// un ?lang= ya cumplido no debe ganarle despues a lo que se elija con el boton
function quitarLangDeLaDireccion() {
  const url = new URL(location.href);
  if (!url.searchParams.has("lang")) return;
  url.searchParams.delete("lang");
  history.replaceState(null, "", url);
}

let guardado;
try { guardado = localStorage.getItem("lang"); } catch (e) {}
const pedido = new URLSearchParams(location.search).get("lang");
const elegido = [pedido, idiomaCompartido(), guardado].find(v => v === "es" || v === "en");
if (elegido) compartirIdioma(elegido);
ponerIdioma(elegido || (navigator.language.startsWith("es") ? "es" : "en"));
// se cambio en el panel mientras esta pestaña estaba abierta
document.addEventListener("visibilitychange", () => {
  const ahora = idiomaCompartido();
  if (!document.hidden && ahora && ahora !== document.documentElement.lang) ponerIdioma(ahora);
});

document.querySelectorAll(".idiomas button").forEach(b => {
  b.onclick = () => {
    ponerIdioma(b.dataset.l);
    try { localStorage.setItem("lang", b.dataset.l); } catch (e) {}
    compartirIdioma(b.dataset.l);
    quitarLangDeLaDireccion();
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
const SOLO_INGLES = ["joe", "kris", "trump"];
function playVoiceSample(voz, btn) {
  if (_audio) { _audio.pause(); _audio = null; }
  document.querySelectorAll("[data-voz] [data-copiar]").forEach(
    b => b.classList.remove("sonando"));
  // las voces del panel traen su propia direccion; el resto vive en muestras/
  // en español, la muestra en español (las voces que hablan ingles no tienen otra)
  const enEspanol = document.documentElement.lang === "es" && !SOLO_INGLES.includes(voz);
  const delPanel = (document.documentElement.lang !== "es" && btn.dataset.muestraEn) || btn.dataset.muestra;
  const src = delPanel || "muestras/" + (enEspanol ? "es/" : "") + voz + ".mp3";
  _audio = new Audio(src);
  btn.classList.add("sonando");
  _audio.onended = () => { btn.classList.remove("sonando"); _audio = null; };
  _audio.onerror = () => { btn.classList.remove("sonando"); _audio = null; };
  _audio.play().catch(() => { btn.classList.remove("sonando"); _audio = null; });
}

// Biblioteca de voces: buscador y escuchar una muestra
document.querySelectorAll(".biblioteca").forEach(caja => {
  // de 10 en 10, para que un catalogo enorme no se pinte de golpe. En pantalla
  // ancha (4 columnas, mismo corte que .voces en estilos.css) se empieza con 20
  const PASO = 10;
  const media = matchMedia("(max-width: 60rem)");
  const buscar = caja.querySelector(".buscar");
  const mas = caja.querySelector(".ver-todas");
  let filtro = "todas", extra = 0;   // voces pedidas ademas de las primeras
  const pintar = () => {
    const q = buscar.value.trim().toLowerCase().replace(/^!/, "");
    const primeras = media.matches ? PASO : 2 * PASO, tope = primeras + extra;
    const voces = [...caja.querySelectorAll("[data-voz]")];
    let coinciden = 0;
    voces.forEach(li => {
      const clasica = li.querySelector(".clasica") !== null;
      const entra = li.textContent.toLowerCase().includes(q) &&
        (filtro === "todas" || clasica === (filtro === "clasica"));
      if (entra) coinciden++;
      li.hidden = !entra || coinciden > tope;
    });
    caja.querySelector(".vacio").hidden = coinciden > 0;
    const faltan = Math.max(0, coinciden - tope);
    mas.hidden = coinciden <= primeras;
    mas.textContent = faltan ? mas.dataset.mas.replace("{}", Math.min(PASO, faltan)) : mas.dataset.menos;
    mas.setAttribute("aria-expanded", extra > 0);
  };
  // solo lo que escribe la persona vuelve al principio (los usos repintan con el mismo evento)
  buscar.oninput = e => { if (e.isTrusted) extra = 0; pintar(); };
  mas.onclick = () => {
    const quedan = mas.textContent !== mas.dataset.menos;
    extra = quedan ? extra + PASO : 0;
    pintar();
    if (!quedan) caja.scrollIntoView({ block: "start" });   // "Ver menos": volver arriba
  };
  caja.querySelectorAll("[data-filtro]").forEach(b => {
    b.onclick = () => {
      filtro = b.dataset.filtro;
      extra = 0;
      caja.querySelectorAll("[data-filtro]").forEach(o => o.setAttribute("aria-pressed", o === b));
      pintar();
    };
  });
  media.onchange = pintar;
  pintar();
  caja.querySelectorAll("[data-copiar]").forEach(b => {
    b.onclick = () => {
      const voz = b.closest("[data-voz]")?.dataset.voz;
      if (voz) playVoiceSample(voz, b);
    };
  });
});

// Portada: el titular dice quien habla; las caras van pasando hasta que tocas una
document.querySelectorAll(".elenco").forEach(elenco => {
  const portada = elenco.closest(".titular");
  const caras = [...elenco.querySelectorAll("[data-cara]")];
  let turno = 0, reloj = null;
  const poner = i => {
    turno = i;
    const cara = caras[i];
    caras.forEach(c => c.classList.toggle("elegida", c === cara));
    const nombre = portada.querySelector(".turno");
    descifrar(nombre, cara.dataset.nombre);
  };
  // un instante de interferencia: letras al azar que se van fijando, y los cortes del glitch
  let cuadro = 0;
  const descifrar = (nombre, final) => {
    const escribir = texto => nombre.textContent = nombre.dataset.texto = texto;
    cancelAnimationFrame(cuadro);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return escribir(final);
    nombre.classList.remove("glitch");
    void nombre.offsetWidth;   // reinicia la animacion
    nombre.classList.add("glitch");
    const inicio = performance.now(), signos = "#%&$/<>_01XZ";
    const paso = ahora => {
      const fijas = Math.floor(Math.max(0, ahora - inicio) / 400 * final.length);
      escribir([...final].map((l, i) => i < fijas || l === " " ? l : signos[Math.random() * signos.length | 0]).join(""));
      if (fijas < final.length) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
  };
  caras.forEach((cara, i) => cara.onclick = () => {
    clearInterval(reloj);
    caras.forEach(c => c.classList.remove("sonando"));
    poner(i);
    playVoiceSample(cara.dataset.cara, cara);
  });
  poner(0);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    reloj = setInterval(() => { if (!document.hidden) poner((turno + 1) % caras.length); }, 2600);
});

// Comandos: toda la tarjeta copia un ejemplo listo para pegar en Discord
document.querySelectorAll(".tec-comandos .comandos > div").forEach(tarjeta => {
  const en = tarjeta.closest("[lang]").lang === "en";
  const ejemplo = tarjeta.querySelector("code").textContent
    .replace(/(nombre|name)/, "homero").replace(/(texto|text)/, en ? "hello" : "hola");
  const boton = document.createElement("button");
  boton.type = "button";
  boton.textContent = en ? "Copy" : "Copiar";
  boton.setAttribute("aria-label", boton.textContent + " " + ejemplo);
  boton.onclick = () => navigator.clipboard.writeText(ejemplo).then(() => {
    boton.textContent = en ? "Copied ✓" : "Copiado ✓";
    setTimeout(() => boton.textContent = en ? "Copy" : "Copiar", 1500);
  });
  tarjeta.append(boton);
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

// Servidores y frases por voz en vivo (los publica el propio bot). Si no responde, queda "—".
// 999 -> "999", 1000 -> "1K", 5600 -> "5.6K", 5600000 -> "5.6M"
// se trunca a un decimal: asi 999999 es "999.9K" y no "1000K"
function abreviar(n) {
  if (n < 1000) return String(n);
  const [base, letra] = n < 1e6 ? [1e3, "K"] : [1e6, "M"];
  return Math.floor(n / (base / 10)) / 10 + letra;
}
function mostrarUsos(usos) {
  document.querySelectorAll("[data-voz]").forEach(li => {
    const n = usos[li.dataset.voz];
    if (!Number.isInteger(n)) return;
    const en = li.closest("[lang]").lang === "en";
    let marca = li.querySelector(".usos");
    if (!marca) {
      marca = document.createElement("span");
      marca.className = "usos";
      li.querySelector("button").append(marca);
    }
    const unidad = en ? (n === 1 ? "phrase" : "phrases") : (n === 1 ? "frase" : "frases");
    marca.textContent = (en ? "Uses: " : "Usos: ") + abreviar(n);
    marca.title = n + " " + unidad;
    marca.setAttribute("aria-label", marca.title);
  });
  // las mas usadas primero; en empate se respeta el orden de la pagina
  document.querySelectorAll(".biblioteca").forEach(caja => {
    const lista = caja.querySelector(".voces");
    const voces = [...lista.children];
    voces.forEach((li, i) => li.dataset.orden ??= i);
    voces.sort((x, y) => (usos[y.dataset.voz] || 0) - (usos[x.dataset.voz] || 0) ||
      x.dataset.orden - y.dataset.orden);
    lista.append(...voces);
    caja.querySelector(".buscar").dispatchEvent(new Event("input"));  // repinta las visibles
  });
}
// Voces subidas desde el panel: la web les crea la tarjeta (en los dos idiomas)
function ponerVocesNuevas(nuevas, base) {
  const nombres = new Set(nuevas.map(v => v.nombre));
  document.querySelectorAll("[data-nueva]").forEach(li => {
    if (!nombres.has(li.dataset.voz)) li.remove();   // se elimino en el panel
  });
  document.querySelectorAll(".biblioteca .voces").forEach(lista => {
    for (const v of nuevas) {
      if (!/^[a-z0-9_]{2,20}$/.test(v.nombre) || lista.querySelector('[data-voz="' + v.nombre + '"]')) continue;
      const li = document.createElement("li");
      li.dataset.voz = v.nombre;
      li.dataset.nueva = "";
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "voz";
      boton.dataset.copiar = "!" + v.nombre + " ";
      if (v.muestra) boton.dataset.muestra = new URL(v.muestra, base).href;
      if (v.muestra_en) boton.dataset.muestraEn = new URL(v.muestra_en, base).href;
      boton.onclick = () => playVoiceSample(v.nombre, boton);
      const icono = document.createElement(v.imagen ? "img" : "span");
      icono.className = v.imagen ? "inicial foto" : "inicial";
      if (v.imagen) {
        icono.src = new URL(v.imagen, base).href;
        icono.alt = "";
        icono.width = icono.height = 40;
        icono.loading = "lazy";
      } else {
        icono.textContent = v.titulo.slice(0, 1).toUpperCase();
      }
      const texto = document.createElement("span");
      const titulo = document.createElement("strong");
      const comando = document.createElement("small");
      titulo.textContent = v.titulo;
      comando.textContent = "!" + v.nombre;
      texto.append(titulo, comando);
      boton.append(icono, texto);
      li.append(boton);
      lista.append(li);
    }
  });
  document.querySelectorAll(".biblioteca .buscar").forEach(
    b => b.dispatchEvent(new Event("input")));
}

const API = "https://150-136-153-186.sslip.io";
async function pedirEstado(base) {
  try {
    const r = await fetch(base + "/estado");
    return r.ok ? await r.json() : null;
  } catch (e) { return null; }
}
async function contarServidores() {
  const estado = await pedirEstado(API);
  if (Array.isArray(estado?.nuevas)) ponerVocesNuevas(estado.nuevas, API);
  // voces de fabrica con otra foto puesta desde el panel
  for (const [voz, version] of Object.entries(estado?.fotos || {})) {
    if (!/^[a-z0-9_]{2,20}$/.test(voz) || !Number.isInteger(version)) continue;
    const nueva = API + "/estado/imagen/" + voz + ".webp?v=" + version;
    document.querySelectorAll('[data-voz="' + voz + '"] img.foto, [data-cara="' + voz + '"] img').forEach((img) => {
      if (img.src !== nueva) img.src = nueva;
    });
  }
  // y las que tienen otro nombre
  for (const [voz, nombre] of Object.entries(estado?.titulos || {})) {
    if (!/^[a-z0-9_]{2,20}$/.test(voz)) continue;
    document.querySelectorAll('[data-voz="' + voz + '"] strong').forEach((e) => { e.textContent = nombre; });
    document.querySelectorAll('[data-cara="' + voz + '"]').forEach((e) => { e.dataset.nombre = nombre; });
  }
  // las que se retiraron del catalogo no se muestran
  for (const voz of Array.isArray(estado?.retiradas) ? estado.retiradas : []) {
    if (/^[a-z0-9_]{2,20}$/.test(voz)) document.querySelectorAll('[data-voz="' + voz + '"]').forEach((li) => li.remove());
  }
  if (!estado) return;
  const { servidores, usos } = estado;
  if (usos) mostrarUsos(usos);
  if (Number.isInteger(servidores))
    document.querySelectorAll("[data-servidores]").forEach(e => e.textContent = servidores);
}
if (document.querySelector("[data-servidores]")) {
  contarServidores();
  setInterval(contarServidores, 60000);
}

// Las fotos no se arrastran (tampoco el enlace que las envuelve).
document.addEventListener("dragstart", (e) => {
  if (e.target.closest?.("img, svg") || e.target.querySelector?.("img, svg")) e.preventDefault();
});
