import { Component, OnDestroy, OnInit, ViewEncapsulation, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription, fromEvent, merge } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ToastModule } from 'primeng/toast';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';
import { ClienteService } from '../../services/cliente.service';
import { ClienteStateService } from '../../services/cliente-state.service';

@Component({
  selector: 'app-step0',
  standalone: true,
  imports: [ButtonModule, InputTextModule, ToastModule, DialogModule],
  providers: [MessageService],
  templateUrl: './step-0.component.html',
  styleUrl: './step-0.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class Step0Component implements OnInit, OnDestroy {
  documento = signal('');
  loading = signal(false);
  showConfirm = signal(false);
  showLockScreen = signal(false);

  readonly MAX_LENGTH = 12;
  readonly MIN_LENGTH = 6;
  readonly numKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  private readonly INACTIVITY_MS = 1 * 60 * 1000;

  canConfirm = computed(() => this.documento().length >= this.MIN_LENGTH);

  private router = inject(Router);
  private clienteService = inject(ClienteService);
  private stateService = inject(ClienteStateService);
  private messageService = inject(MessageService);

  private inactivityTimer: ReturnType<typeof setTimeout> | null = null;
  private activitySub?: Subscription;

  cliente = this.stateService.cliente;

  ngOnInit(): void {
    this.startInactivityTimer();
    this.activitySub = merge(
      fromEvent(document, 'click'),
      fromEvent(document, 'touchstart'),
    ).subscribe(() => {
      if (!this.showLockScreen()) {
        this.startInactivityTimer();
      }
    });
  }

  ngOnDestroy(): void {
    this.clearInactivityTimer();
    this.activitySub?.unsubscribe();
  }

  pressKey(key: string): void {
    if (this.documento().length < this.MAX_LENGTH) {
      this.documento.update(v => v + key);
    }
  }

  backspace(): void {
    this.documento.update(v => v.slice(0, -1));
  }

  confirmar(): void {
    if (!this.canConfirm() || this.loading()) return;
    this.loading.set(true);

    this.clienteService.getByDocumento(this.documento()).subscribe({
      next: (cliente) => {
        this.loading.set(false);
        this.stateService.cliente.set(cliente);
        if (cliente.nombres && cliente.apellidos && cliente.telefono && cliente.ciudad) {
          this.showConfirm.set(true);
        } else {
          this.router.navigate(['/step-1']);
        }
      },
      error: (err) => {
        this.loading.set(false);
        if (err.status === 404) {
          this.messageService.add({
            severity: 'warn',
            summary: 'No encontrado',
            detail: 'No se encontró ningún cliente con ese número de documento.',
            life: 4000,
          });
        } else {
          this.messageService.add({
            severity: 'error',
            summary: 'Error de conexión',
            detail: 'No se pudo conectar con el servidor. Intente nuevamente.',
            life: 4000,
          });
        }
      },
    });
  }

  editarDatos(): void {
    this.showConfirm.set(false);
    this.router.navigate(['/step-1']);
  }

  continuar(): void {
    this.router.navigate(['/step-4']);
  }

  desbloquear(): void {
    this.showLockScreen.set(false);
    this.documento.set('');
    this.showConfirm.set(false);
    this.stateService.cliente.set(null);
    this.startInactivityTimer();
  }

  private startInactivityTimer(): void {
    this.clearInactivityTimer();
    this.inactivityTimer = setTimeout(() => {
      this.showLockScreen.set(true);
    }, this.INACTIVITY_MS);
  }

  private clearInactivityTimer(): void {
    if (this.inactivityTimer !== null) {
      clearTimeout(this.inactivityTimer);
      this.inactivityTimer = null;
    }
  }
}
