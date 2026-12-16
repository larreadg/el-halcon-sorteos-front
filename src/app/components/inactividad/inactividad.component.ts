import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription, fromEvent, merge } from 'rxjs';
import { ClienteStateService } from '../../services/cliente-state.service';

/**
 * Prefijos de ruta que no se bloquean por inactividad: no son del cliente (personal y pantalla de
 * turnos, que nadie toca).
 */
const RUTAS_SIN_BLOQUEO = ['/turnos/', '/pantalla'];

/**
 * Pantalla de bloqueo del kiosco. Tras INACTIVIDAD_MS sin toques, en cualquier pantalla, tapa todo;
 * al tocarla descarta los datos del cliente en curso y vuelve al inicio. Las pantallas de
 * administración (RUTAS_SIN_BLOQUEO) no se bloquean.
 */
@Component({
  selector: 'app-inactividad',
  standalone: true,
  templateUrl: './inactividad.component.html',
  styleUrl: './inactividad.component.scss',
})
export class InactividadComponent implements OnInit, OnDestroy {
  readonly bloqueada = signal(false);

  private readonly INACTIVIDAD_MS = 60 * 1000;

  private router = inject(Router);
  private stateService = inject(ClienteStateService);

  private timer: ReturnType<typeof setTimeout> | null = null;
  private actividadSub?: Subscription;

  ngOnInit(): void {
    this.reiniciarTimer();
    this.actividadSub = merge(
      fromEvent(document, 'click'),
      fromEvent(document, 'touchstart'),
      fromEvent(document, 'keydown'),
    ).subscribe(() => {
      if (!this.bloqueada()) this.reiniciarTimer();
    });
  }

  ngOnDestroy(): void {
    this.limpiarTimer();
    this.actividadSub?.unsubscribe();
  }

  desbloquear(): void {
    this.bloqueada.set(false);
    this.stateService.cliente.set(null);
    this.router.navigate(['/']);
    this.reiniciarTimer();
  }

  private reiniciarTimer(): void {
    this.limpiarTimer();
    this.timer = setTimeout(() => {
      if (RUTAS_SIN_BLOQUEO.some((ruta) => this.router.url.startsWith(ruta))) this.reiniciarTimer();
      else this.bloqueada.set(true);
    }, this.INACTIVIDAD_MS);
  }

  private limpiarTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
