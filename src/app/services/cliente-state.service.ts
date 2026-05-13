import { Injectable, signal } from '@angular/core';
import { Cliente } from './models';

@Injectable({ providedIn: 'root' })
export class ClienteStateService {
  readonly cliente = signal<Cliente | null>(null);
}
