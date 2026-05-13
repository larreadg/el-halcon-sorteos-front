import { Component, OnInit, ViewEncapsulation, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { ClienteStateService } from '../../services/cliente-state.service';

@Component({
  selector: 'app-step4',
  standalone: true,
  imports: [ButtonModule, ToastModule],
  providers: [MessageService],
  templateUrl: './step-4.component.html',
  styleUrl: './step-4.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class Step4Component implements OnInit {
  private router = inject(Router);
  private stateService = inject(ClienteStateService);
  private messageService = inject(MessageService);

  monto = signal('');

  readonly numRows = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']];

  montoFormateado = computed(() => this.formatearMonto(this.monto()));
  canGenerate = computed(() => Number(this.monto()) > 0);

  ngOnInit(): void {
    if (!this.stateService.cliente()) {
      this.router.navigate(['/step-0']);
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

    this.messageService.add({
      severity: 'success',
      summary: 'Monto registrado',
      detail: `Monto de compra: Gs. ${this.montoFormateado()}.`,
      life: 3500,
    });
  }

  volver(): void {
    this.router.navigate(['/step-3']);
  }

  private formatearMonto(value: string): string {
    if (!value) return '';
    return value.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
}
