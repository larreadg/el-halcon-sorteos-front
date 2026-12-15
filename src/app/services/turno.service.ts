import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_URL } from './api';
import { ApiEnvelope, TurnoAtencion, TurnoGenerado, TurnoLlamado } from './models';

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
}
