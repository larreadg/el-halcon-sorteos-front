import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_URL } from './api';
import { ApiEnvelope, Pc, PcInput } from './models';

const BASE = `${API_URL}/turnos/pcs`;

@Injectable({ providedIn: 'root' })
export class PcService {
  private http = inject(HttpClient);

  listar(): Observable<Pc[]> {
    return this.http.get<ApiEnvelope<Pc[]>>(BASE).pipe(map(r => r.data));
  }

  crear(datos: PcInput): Observable<Pc> {
    return this.http.post<ApiEnvelope<Pc>>(BASE, datos).pipe(map(r => r.data));
  }

  actualizar(id: number, datos: PcInput): Observable<Pc> {
    return this.http.put<ApiEnvelope<Pc>>(`${BASE}/${id}`, datos).pipe(map(r => r.data));
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<ApiEnvelope<null>>(`${BASE}/${id}`).pipe(map(() => undefined));
  }
}
