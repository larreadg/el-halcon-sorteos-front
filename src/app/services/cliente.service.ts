import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_URL } from './api';
import { ApiEnvelope, Ciudad, Cliente, CuponGenerado, ImpresionResultado } from './models';

const BASE = API_URL;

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

  generarCupones(id: number, montoCompra: number): Observable<CuponGenerado> {
    return this.http
      .post<ApiEnvelope<CuponGenerado>>(`${BASE}/clientes/${id}/cupones`, {
        monto_compra: montoCompra,
      })
      .pipe(map(r => r.data));
  }

  imprimirCupones(cuponId: number): Observable<ImpresionResultado> {
    return this.http
      .post<ApiEnvelope<ImpresionResultado>>(`${BASE}/cupones/${cuponId}/imprimir`, {})
      .pipe(map(r => r.data));
  }
}
