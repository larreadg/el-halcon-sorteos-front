import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_URL } from './api';
import { ApiEnvelope, Promocion, TurnoAtencion, TurnoGenerado, TurnoLlamado } from './models';

@Injectable({ providedIn: 'root' })
export class TurnoService {
  private http = inject(HttpClient);

  /** Entrega el siguiente turno del día y lo manda a imprimir. */
  sacarTurno(): Observable<TurnoGenerado> {
    return this.http
      .post<ApiEnvelope<TurnoGenerado>>(`${API_URL}/turnos`, {})
      .pipe(map(r => r.data));
  }

  /** La PC llama al siguiente turno pendiente del día, que pasa a atendido. */
  llamarSiguiente(pcId: number): Observable<TurnoLlamado> {
    return this.http
      .post<ApiEnvelope<TurnoLlamado>>(`${API_URL}/turnos/siguiente`, { pc_id: pcId })
      .pipe(map(r => r.data));
  }

  /** Último turno que llamó la PC hoy y cuántos quedan pendientes. */
  atencion(pcId: number): Observable<TurnoAtencion> {
    return this.http
      .get<ApiEnvelope<TurnoAtencion>>(`${API_URL}/turnos/atencion`, { params: { pc_id: pcId } })
      .pipe(map(r => r.data));
  }

  /** La PC vuelve a anunciar en la pantalla su último turno (no toma uno nuevo). */
  llamarNuevamente(pcId: number): Observable<Pick<TurnoLlamado, 'turno'>> {
    return this.http
      .post<ApiEnvelope<Pick<TurnoLlamado, 'turno'>>>(`${API_URL}/turnos/nuevamente`, { pc_id: pcId })
      .pipe(map(r => r.data));
  }

  /** Fotos y videos del carrusel de la pantalla. */
  promociones(): Observable<Promocion[]> {
    return this.http
      .get<ApiEnvelope<Promocion[]>>(`${API_URL}/medios/promociones`)
      .pipe(map(r => r.data));
  }
}

/**
 * Canal en vivo de la pantalla (Server-Sent Events): manda los últimos turnos anunciados hoy
 * (`PantallaTurnos`) al conectarse y en cada llamado, y un evento `latido` cada 20 s. Lo atienden el
 * back del local y el relay público (turnos.el-halcon.com.py) con la misma ruta.
 */
export function urlEventosPantalla(): string {
  return `${API_URL}/turnos/pantalla/eventos`;
}

/** URL de una foto o video del carrusel. */
export function urlPromocion(archivo: string): string {
  return `${API_URL}/medios/promociones/${encodeURIComponent(archivo)}`;
}

/** Timbre que suena antes de cada anuncio (el del sistema anterior). */
export const URL_TIMBRE = `${API_URL}/medios/audios/efectos/timbre.mp3`;

/** URL del audio grabado del turno A<numero>. */
export function urlAudioTurno(numero: number): string {
  return `${API_URL}/medios/audios/tickets/t_${numero}.mp3`;
}
