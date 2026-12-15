import { Component, OnInit, ViewEncapsulation, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { ClienteStateService } from '../../../services/cliente-state.service';
import { ClienteService } from '../../../services/cliente.service';
import { Cliente } from '../../../services/models';

type EditableField = 'nombres' | 'apellidos';

@Component({
  selector: 'app-step1',
  standalone: true,
  imports: [ButtonModule, ToastModule],
  providers: [MessageService],
  templateUrl: './step-1.component.html',
  styleUrl: './step-1.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class Step1Component implements OnInit {
  private router = inject(Router);
  private stateService = inject(ClienteStateService);
  private clienteService = inject(ClienteService);
  private messageService = inject(MessageService);

  nombres = signal('');
  apellidos = signal('');
  activeField = signal<EditableField>('nombres');
  shiftOn = signal(true);
  loading = signal(false);

  readonly qwertyRows = [
    ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
    ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
  ];

  activeValue = computed(() =>
    this.activeField() === 'nombres' ? this.nombres() : this.apellidos()
  );

  ngOnInit(): void {
    const cliente = this.stateService.cliente();
    if (!cliente) { this.router.navigate(['/sorteos/step-0']); return; }
    this.nombres.set(cliente.nombres ?? '');
    this.apellidos.set(cliente.apellidos ?? '');
  }

  setActiveField(field: EditableField): void {
    this.activeField.set(field);
  }

  pressKey(key: string): void {
    const char = this.shiftOn() ? key.toUpperCase() : key.toLowerCase();
    if (this.activeField() === 'nombres'   && this.nombres().length   < 60) this.nombres.update(v => v + char);
    if (this.activeField() === 'apellidos' && this.apellidos().length < 60) this.apellidos.update(v => v + char);
  }

  pressSpace(): void {
    if (this.activeField() === 'nombres'   && this.nombres().length   < 60) this.nombres.update(v => v + ' ');
    if (this.activeField() === 'apellidos' && this.apellidos().length < 60) this.apellidos.update(v => v + ' ');
  }

  backspace(): void {
    if (this.activeField() === 'nombres')   this.nombres.update(v => v.slice(0, -1));
    if (this.activeField() === 'apellidos') this.apellidos.update(v => v.slice(0, -1));
  }

  toggleShift(): void {
    this.shiftOn.update(v => !v);
  }

  canNext = computed(() => this.nombres().trim().length > 0 && this.apellidos().trim().length > 0);

  siguiente(): void {
    if (!this.canNext() || this.loading()) return;

    const current = this.stateService.cliente()!;
    const nextCliente: Cliente = {
      ...current,
      nombres: this.nombres().trim(),
      apellidos: this.apellidos().trim(),
    };

    if (
      current.nombres === nextCliente.nombres &&
      current.apellidos === nextCliente.apellidos
    ) {
      this.stateService.cliente.set(nextCliente);
      this.router.navigate(['/sorteos/step-2']);
      return;
    }

    this.loading.set(true);
    this.clienteService.updateCliente(current.id, {
      nombres: nextCliente.nombres,
      apellidos: nextCliente.apellidos,
      telefono: current.telefono,
      ciudad: current.ciudad,
    }).subscribe({
      next: (updated) => {
        this.loading.set(false);
        this.stateService.cliente.set(updated);
        this.router.navigate(['/sorteos/step-2']);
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
    this.router.navigate(['/sorteos/step-0']);
  }
}
