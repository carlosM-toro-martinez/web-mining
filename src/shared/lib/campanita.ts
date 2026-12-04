// Sonido de campanita sintetizado con Web Audio (no necesita archivos).
// Los navegadores bloquean el audio hasta que la persona toca la página; si el aviso llega antes,
// queda pendiente y suena en cuanto haga el primer clic, toque o tecla.

const CLAVE_SILENCIO = "ui:campanita-silencio";
let contexto: AudioContext | null = null;
let pendiente = false;

export const campanitaSilenciada = () => window.localStorage.getItem(CLAVE_SILENCIO) === "true";
export const silenciarCampanita = (silencio: boolean) => window.localStorage.setItem(CLAVE_SILENCIO, silencio ? "true" : "false");

function golpe(ctx: AudioContext, inicio: number, base: number, volumen: number) {
  // Campana: fundamental + parciales inarmónicos que decaen a distinta velocidad
  const parciales: Array<[number, number, number]> = [
    [1, 1, 1.6],
    [2.76, 0.45, 1.0],
    [5.4, 0.22, 0.6],
    [8.93, 0.1, 0.35]
  ];
  for (const [ratio, amp, dur] of parciales) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = base * ratio;
    gain.gain.setValueAtTime(0.0001, inicio);
    gain.gain.exponentialRampToValueAtTime(volumen * amp, inicio + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(inicio);
    osc.stop(inicio + dur + 0.05);
  }
}

function tocar(ctx: AudioContext) {
  const t = ctx.currentTime + 0.02;
  // «ding-dong» brillante: Mi6 y luego La6
  golpe(ctx, t, 1318.5, 0.22);
  golpe(ctx, t + 0.28, 1760, 0.2);
}

// Toca el aviso pendiente una sola vez, en cuanto el navegador permita el audio.
function reproducirPendiente() {
  const ctx = contexto;
  if (!pendiente || !ctx) return;
  void ctx.resume().then(() => {
    if (pendiente && ctx.state === "running") {
      pendiente = false;
      tocar(ctx);
    }
  });
}

function esperarGesto() {
  if (pendiente) return;
  pendiente = true;
  const lanzar = () => {
    window.removeEventListener("pointerdown", lanzar);
    window.removeEventListener("keydown", lanzar);
    window.removeEventListener("touchstart", lanzar);
    reproducirPendiente();
  };
  window.addEventListener("pointerdown", lanzar, { once: true });
  window.addEventListener("keydown", lanzar, { once: true });
  window.addEventListener("touchstart", lanzar, { once: true });
}

// Suena ya si el navegador lo permite; si no, al primer gesto de la persona.
export function sonarCampanita(forzar = false) {
  if (!forzar && campanitaSilenciada()) return;
  try {
    contexto ??= new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  } catch {
    return;
  }
  if (contexto.state === "running") {
    tocar(contexto);
  } else {
    esperarGesto();
    // Puede que la persona ya haya interactuado antes (p. ej. acaba de iniciar sesión)
    reproducirPendiente();
  }
}
