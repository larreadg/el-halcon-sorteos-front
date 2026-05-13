import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { ApiEnvelope, Ciudad, Cliente } from './models';

const BASE = 'http://localhost:8080';

@Injectable({ providedIn: 'root' })
export class ClienteService {
  private http = inject(HttpClient);

  getByDocumento(documento: string): Observable<Cliente> {
    return this.http
      .get<ApiEnvelope<Cliente>>(`${BASE}/clientes/documento/${documento}`)
      .pipe(map(r => r.data));
  }

  getCiudades(): Observable<Ciudad[]> {
    return this.http
      .get<ApiEnvelope<Ciudad[]>>(`${BASE}/ciudades`)
      .pipe(map(r => r.data));
  }

  updateCliente(id: number, data: Pick<Cliente, 'nombres' | 'apellidos' | 'telefono' | 'ciudad'>): Observable<Cliente> {
    return this.http
      .put<ApiEnvelope<Cliente>>(`${BASE}/clientes/${id}`, data)
      .pipe(map(r => r.data));
  }
}
