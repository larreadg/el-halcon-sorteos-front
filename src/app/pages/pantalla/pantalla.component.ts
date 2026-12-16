import { Component, ElementRef, OnDestroy, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { Subscription, catchError, of, switchMap, timer } from 'rxjs';
import { PantallaTurnos, Promocion, TurnoPantalla } from '../../services/models';
import { TurnoService, URL_TIMBRE, urlAudioTurno, urlEventosPantalla, urlPromocion } from '../../services/turno.service';

/**
 * Sin datos ni latido del canal en vivo por este tiempo (el server manda uno cada 20 s), la conexión
 * se da por muerta y se abre otra. Cubre los cortes que el navegador no detecta solo.
 */
const SIN_LATIDO_MS = 60_000;
/**
 * Solo se anuncian los llamados de hace menos de esto (según el reloj del local, `ahora`): al volver
 * de un corte de internet la pantalla se pone al día, pero no anuncia turnos de hace rato.
 */
const VENTANA_ANUNCIO_MS = 60_000;
/** Cada cuánto se relee la carpeta de promociones (se cambian copiando archivos, sin desplegar). */
const REFRESCO_PROMOS_MS = 5 * 60 * 1000;
/** Cuánto queda cada foto del carrusel; los videos duran lo que duran. */
const DURACION_FOTO_MS = 10_000;
/** Silencio entre dos anuncios seguidos. */
const PAUSA_ENTRE_ANUNCIOS_MS = 1200;
/** Cuánto parpadea el turno recién llamado. */
const RESALTADO_MS = 6000;

/**
 * Pantalla de turnos (TV del local, o la pública del relay): el turno que se está llamando, los
 * anteriores (en vivo, ver conectar) y un carrusel de
 * promociones. Anuncia cada turno nuevo, o llamado nuevamente, con el timbre y su audio grabado
 * (t_<n>.mp3); si falta el audio, con la voz del navegador.
 */
@Component({
  selector: 'app-pantalla',
  standalone: true,
  templateUrl: './pantalla.component.html',
  styleUrl: './pantalla.component.scss',
})
export class PantallaComponent implements OnInit, OnDestroy {
  private turnoService = inject(TurnoService);

  readonly turnos = signal<TurnoPantalla[]>([]);
  readonly actual = computed(() => this.turnos()[0] ?? null);
  readonly anteriores = computed(() => this.turnos().slice(1));
  readonly sinConexion = signal(false);
  readonly resaltado = signal(false);
  /** El navegador no deja reproducir sonido hasta que alguien toque la pantalla. */
  readonly sonidoBloqueado = signal(false);

  readonly promociones = signal<Promocion[]>([]);
  readonly indicePromo = signal(0);
  readonly promo = computed(() => {
    const lista = this.promociones();
    return lista.length ? lista[this.indicePromo() % lista.length] : null;
  });
  readonly urlPromo = computed(() => {
    const p = this.promo();
    return p ? urlPromocion(p.archivo) : null;
  });

  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');

  /** Marca del último anuncio ya hecho; `null` hasta la primera consulta (que no anuncia nada). */
  private ultimoAnuncio: number | null = null;
  private cola: TurnoPantalla[] = [];
  private anunciando = false;
  private audio?: HTMLAudioElement;

  private fuente?: EventSource;
  private ultimoMensaje = 0;
  private vigia?: ReturnType<typeof setInterval>;
  private refrescoPromos?: Subscription;
  private timerFoto?: ReturnType<typeof setTimeout>;
  private timerResaltado?: ReturnType<typeof setTimeout>;

  constructor() {
    // Fotos: pasan solas a los DURACION_FOTO_MS. Videos: al terminar (ver videoTerminado).
    effect(() => {
      const p = this.promo();
      clearTimeout(this.timerFoto);
      if (p?.tipo === 'imagen' && this.promociones().length > 1) {
        this.timerFoto = setTimeout(() => this.siguientePromo(), DURACION_FOTO_MS);
      }
    });
  }

  ngOnInit(): void {
    this.conectar();
    this.vigia = setInterval(() => {
      if (Date.now() - this.ultimoMensaje > SIN_LATIDO_MS) {
        this.sinConexion.set(true);
        this.conectar();
      }
    }, 10_000);

    this.refrescoPromos = timer(0, REFRESCO_PROMOS_MS)
      .pipe(switchMap(() => this.turnoService.promociones().pipe(catchError(() => of(null)))))
      .subscribe((lista) => {
        if (!lista) return;
        const antes = this.promociones().map((p) => p.archivo).join('|');
        if (lista.map((p) => p.archivo).join('|') !== antes) {
          this.promociones.set(lista);
          this.indicePromo.set(0);
        }
      });
  }

  ngOnDestroy(): void {
    this.fuente?.close();
    clearInterval(this.vigia);
    this.refrescoPromos?.unsubscribe();
    clearTimeout(this.timerFoto);
    clearTimeout(this.timerResaltado);
    this.audio?.pause();
    window.speechSynthesis?.cancel();
  }

  siguientePromo(): void {
    const n = this.promociones().length;
    if (n === 0) return;
    if (n === 1) {
      // Un solo video: vuelve a empezar.
      const v = this.video()?.nativeElement;
      if (v) {
        v.currentTime = 0;
        void v.play().catch(() => undefined);
      }
      return;
    }
    this.indicePromo.update((i) => (i + 1) % n);
  }

  videoTerminado(): void {
    this.siguientePromo();
  }

  /** Toque en el aviso de sonido: desde ahí el navegador deja reproducir. */
  activarSonido(): void {
    this.sonidoBloqueado.set(false);
    this.anunciando = false;
    void this.anunciarSiguiente();
  }

  /**
   * Canal en vivo: el estado llega al conectarse y en cada llamado, sin consultar. Si se corta, el
   * navegador reintenta solo; si queda colgado, lo reabre la vigía (SIN_LATIDO_MS).
   */
  private conectar(): void {
    this.fuente?.close();
    this.ultimoMensaje = Date.now();
    const fuente = new EventSource(urlEventosPantalla());
    const vivo = () => {
      this.ultimoMensaje = Date.now();
      this.sinConexion.set(false);
    };
    fuente.onmessage = (e: MessageEvent<string>) => {
      vivo();
      const estado = JSON.parse(e.data) as PantallaTurnos;
      this.turnos.set(estado.turnos);
      this.encolarNuevos(estado);
    };
    fuente.addEventListener('latido', vivo);
    fuente.onerror = () => this.sinConexion.set(true);
    this.fuente = fuente;
  }

  /** Encola los turnos con un anuncio posterior al último hecho, del más viejo al más nuevo. */
  private encolarNuevos({ turnos, ahora }: PantallaTurnos): void {
    const maximo = Math.max(0, ...turnos.map((t) => t.anuncio));
    if (this.ultimoAnuncio === null) {
      // Primera consulta (pantalla recién abierta): lo ya llamado no se vuelve a anunciar.
      this.ultimoAnuncio = maximo;
      return;
    }
    const desde = this.ultimoAnuncio;
    this.ultimoAnuncio = Math.max(desde, maximo);
    const nuevos = turnos
      .filter((t) => t.anuncio > desde && ahora - t.anuncio <= VENTANA_ANUNCIO_MS)
      .sort((a, b) => a.anuncio - b.anuncio);
    if (!nuevos.length) return;
    this.cola.push(...nuevos);
    this.resaltar();
    void this.anunciarSiguiente();
  }

  private resaltar(): void {
    this.resaltado.set(false);
    clearTimeout(this.timerResaltado);
    // Un tick sin la clase para que la animación vuelva a empezar.
    setTimeout(() => this.resaltado.set(true));
    this.timerResaltado = setTimeout(() => this.resaltado.set(false), RESALTADO_MS);
  }

  private async anunciarSiguiente(): Promise<void> {
    if (this.anunciando || this.sonidoBloqueado()) return;
    const turno = this.cola[0];
    if (!turno) return;
    this.anunciando = true;
    try {
      await this.reproducir(URL_TIMBRE);
    } catch (err) {
      if (esBloqueo(err)) {
        // Queda en la cola: se anuncia (timbre incluido) cuando alguien toque la pantalla.
        this.sonidoBloqueado.set(true);
        return;
      }
      // Sin timbre (no se pudo cargar): igual se anuncia el turno.
    }
    try {
      await this.reproducir(urlAudioTurno(turno.numero));
    } catch (err) {
      if (esBloqueo(err)) {
        this.sonidoBloqueado.set(true);
        return;
      }
      await this.decirConVoz(turno);
    }
    this.cola.shift();
    await new Promise((r) => setTimeout(r, PAUSA_ENTRE_ANUNCIOS_MS));
    this.anunciando = false;
    void this.anunciarSiguiente();
  }

  /** Reproduce un audio hasta el final. Rechaza si el navegador lo bloquea o el audio no existe. */
  private reproducir(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const audio = new Audio(url);
      this.audio = audio;
      audio.addEventListener('ended', () => resolve(), { once: true });
      audio.addEventListener('error', () => reject(new Error('audio no disponible')), { once: true });
      audio.play().catch(reject);
    });
  }

  /** Sin audio grabado (número fuera de los generados): lo dice la voz del navegador. */
  private decirConVoz(turno: TurnoPantalla): Promise<void> {
    const voz = window.speechSynthesis;
    if (!voz) return Promise.resolve();
    return new Promise((resolve) => {
      const frase = new SpeechSynthesisUtterance(`A ${turno.numero}`);
      frase.lang = 'es-PY';
      frase.rate = 0.9;
      frase.onend = () => resolve();
      frase.onerror = () => resolve();
      voz.speak(frase);
    });
  }
}

/** El navegador no deja reproducir sonido hasta que alguien toque la pantalla. */
function esBloqueo(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'NotAllowedError';
}
