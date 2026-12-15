import { Component, OnDestroy, OnInit, ViewEncapsulation, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { switchMap } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { ClienteStateService } from '../../../services/cliente-state.service';
import { ClienteService } from '../../../services/cliente.service';

@Component({
  selector: 'app-step4',
  standalone: true,
  imports: [ButtonModule, ToastModule, DialogModule],
  providers: [MessageService],
  templateUrl: './step-4.component.html',
  styleUrl: './step-4.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class Step4Component implements OnInit, OnDestroy {
  private router = inject(Router);
  private stateService = inject(ClienteStateService);
  private clienteService = inject(ClienteService);
  private messageService = inject(MessageService);
  private successTimer: ReturnType<typeof setTimeout> | null = null;

  monto = signal('');
  loading = signal(false);
  showConfirmModal = signal(false);
  showSuccessModal = signal(false);
  showMontoMinModal = signal(false);
  cantidadCuponesGenerados = signal(0);

  readonly numRows = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']];

  montoFormateado = computed(() => this.formatearMonto(this.monto()));
  canGenerate = computed(() => Number(this.monto()) > 0);
  resumenCupones = computed(() => {
    const cantidad = this.cantidadCuponesGenerados();
    return cantidad === 1
      ? '1 cupon para participar'
      : `${cantidad} cupones para participar`;
  });

  ngOnInit(): void {
    if (!this.stateService.cliente()) {
      this.router.navigate(['/sorteos/step-0']);
    }
  }

  pressKey(key: string): void {
    if (this.monto().length < 9) {
      if (this.monto() === '0') {
        this.monto.set(key);
        return;
      }

      this.monto.update((value) => value + key);
    }
  }

  backspace(): void {
    this.monto.update((value) => value.slice(0, -1));
  }

  generarCupones(): void {
    if (!this.canGenerate()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Monto requerido',
        detail: 'Ingresá el monto de compra para continuar.',
        life: 3000,
      });
      return;
    }

    if (this.loading()) {
      return;
    }

    const cliente = this.stateService.cliente();
    if (!cliente) {
      this.router.navigate(['/sorteos/step-0']);
      return;
    }

    this.showConfirmModal.set(true);
  }

  cancelarConfirmacion(): void {
    this.showConfirmModal.set(false);
  }

  confirmarGeneracion(): void {
    const cliente = this.stateService.cliente();
    if (!cliente || this.loading()) {
      this.showConfirmModal.set(false);
      this.router.navigate(['/sorteos/step-0']);
      return;
    }

    this.showConfirmModal.set(false);
    this.loading.set(true);

    this.clienteService.generarCupones(cliente.id, Number(this.monto())).pipe(
      switchMap((cuponGenerado) => {
        this.cantidadCuponesGenerados.set(cuponGenerado.cantidad_cupon);
        return this.clienteService.imprimirCupones(cuponGenerado.id);
      })
    ).subscribe({
      next: () => {
        this.loading.set(false);
        this.showSuccessModal.set(true);
        this.successTimer = setTimeout(() => this.cerrarModalResultado(), 15_000);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        if (this.cantidadCuponesGenerados() > 0) {
          // cupones generados pero impresión falló
          this.messageService.add({
            severity: 'warn',
            summary: 'Sin impresión',
            detail: 'Los cupones fueron registrados pero no se pudo imprimir el ticket.',
            life: 5000,
          });
          this.showSuccessModal.set(true);
          this.successTimer = setTimeout(() => this.cerrarModalResultado(), 15_000);
        } else if (error instanceof HttpErrorResponse && error.status === 400) {
          this.showMontoMinModal.set(true);
        } else {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'No se pudieron generar los cupones. Intente nuevamente.',
            life: 4000,
          });
        }
      },
    });
  }

  cerrarMontoMinModal(): void {
    this.showMontoMinModal.set(false);
    this.stateService.cliente.set(null);
    this.router.navigate(['/sorteos/step-0']);
  }

  volver(): void {
    this.router.navigate(['/sorteos/step-3']);
  }

  cerrarModalResultado(): void {
    this.clearSuccessTimer();
    this.showSuccessModal.set(false);
    this.cantidadCuponesGenerados.set(0);
    this.monto.set('');
    this.stateService.cliente.set(null);
    // Terminado el sorteo, el kiosco vuelve al inicio (Sacar turno / Sorteo).
    this.router.navigate(['/']);
  }

  ngOnDestroy(): void {
    this.clearSuccessTimer();
  }

  private clearSuccessTimer(): void {
    if (this.successTimer !== null) {
      clearTimeout(this.successTimer);
      this.successTimer = null;
    }
  }

  private formatearMonto(value: string): string {
    if (!value) return '';
    return value.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
}
