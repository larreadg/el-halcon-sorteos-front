import { Component, OnInit, ViewEncapsulation, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { ClienteStateService } from '../../../services/cliente-state.service';
import { ClienteService } from '../../../services/cliente.service';
import { Cliente } from '../../../services/models';

@Component({
  selector: 'app-step2',
  standalone: true,
  imports: [ButtonModule, ToastModule],
  providers: [MessageService],
  templateUrl: './step-2.component.html',
  styleUrl: './step-2.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class Step2Component implements OnInit {
  private router = inject(Router);
  private stateService = inject(ClienteStateService);
  private clienteService = inject(ClienteService);
  private messageService = inject(MessageService);

  telefono = signal('');
  loading = signal(false);

  readonly numRows = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']];

  canNext = computed(() => /^09\d{8}$/.test(this.telefono()));

  ngOnInit(): void {
    const cliente = this.stateService.cliente();
    if (!cliente) { this.router.navigate(['/sorteos/step-0']); return; }
    this.telefono.set(cliente.telefono ?? '09');
    if (!this.telefono()) this.telefono.set('09');
  }

  pressKey(key: string): void {
    if (this.telefono().length < 10) this.telefono.update(v => v + key);
  }

  backspace(): void {
    this.telefono.update(v => v.slice(0, -1));
  }

  siguiente(): void {
    if (this.loading()) return;

    if (!this.canNext()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Teléfono inválido',
        detail: 'El teléfono debe tener el formato 09XXXXXXXX (10 dígitos).',
        life: 4000,
      });
      return;
    }

    const current = this.stateService.cliente()!;
    const nextCliente: Cliente = { ...current, telefono: this.telefono() };

    if (current.telefono === nextCliente.telefono) {
      this.stateService.cliente.set(nextCliente);
      this.router.navigate(['/sorteos/step-3']);
      return;
    }

    this.loading.set(true);
    this.clienteService.updateCliente(current.id, {
      nombres: current.nombres,
      apellidos: current.apellidos,
      telefono: nextCliente.telefono,
      ciudad: current.ciudad,
    }).subscribe({
      next: (updated) => {
        this.loading.set(false);
        this.stateService.cliente.set(updated);
        this.router.navigate(['/sorteos/step-3']);
      },
      error: () => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudieron guardar los datos. Intente nuevamente.',
          life: 4000,
        });
      },
    });
  }

  volver(): void {
    this.router.navigate(['/sorteos/step-1']);
  }
}
