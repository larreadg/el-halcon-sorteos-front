import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { Pc } from '../../../services/models';
import { PcService } from '../../../services/pc.service';

/** Mensaje del back (`{ message }` del envelope) o uno genérico si no respondió. */
function mensajeDeError(err: unknown, generico: string): string {
  if (err instanceof HttpErrorResponse && typeof err.error?.message === 'string' && err.status !== 0) {
    return err.error.message;
  }
  return generico;
}

/** Alta, edición y baja de las PCs que toman los turnos. */
@Component({
  selector: 'app-pcs',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    ConfirmDialogModule,
    DialogModule,
    InputTextModule,
    TableModule,
    TagModule,
    ToastModule,
    ToggleSwitchModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './pcs.component.html',
  styleUrl: './pcs.component.scss',
})
export class PcsComponent implements OnInit {
  private pcService = inject(PcService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);

  readonly pcs = signal<Pc[]>([]);
  readonly cargando = signal(false);
  readonly errorCarga = signal(false);

  // Formulario (alta y edición)
  readonly dialogoVisible = signal(false);
  readonly guardando = signal(false);
  readonly editando = signal<Pc | null>(null);
  nombre = '';
  activa = true;
  readonly errorForm = signal<string | null>(null);

  /** Ids con una operación en curso (cambio de estado o baja), para deshabilitar sus botones. */
  readonly ocupadas = signal<ReadonlySet<number>>(new Set());

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(false);
    this.pcService.listar().subscribe({
      next: (pcs) => {
        this.pcs.set(pcs);
        this.cargando.set(false);
      },
      error: () => {
        this.cargando.set(false);
        this.errorCarga.set(true);
      },
    });
  }

  nueva(): void {
    this.editando.set(null);
    this.nombre = '';
    this.activa = true;
    this.errorForm.set(null);
    this.dialogoVisible.set(true);
  }

  editar(pc: Pc): void {
    this.editando.set(pc);
    this.nombre = pc.nombre;
    this.activa = pc.activa;
    this.errorForm.set(null);
    this.dialogoVisible.set(true);
  }

  guardar(): void {
    const nombre = this.nombre.trim();
    if (!nombre) {
      this.errorForm.set('El nombre es requerido');
      return;
    }
    if (this.guardando()) return;
    this.guardando.set(true);
    this.errorForm.set(null);

    const pc = this.editando();
    const datos = { nombre, activa: this.activa };
    const pedido = pc ? this.pcService.actualizar(pc.id, datos) : this.pcService.crear(datos);

    pedido.subscribe({
      next: (guardada) => {
        this.guardando.set(false);
        this.dialogoVisible.set(false);
        this.reemplazar(guardada, !pc);
        this.avisar('success', pc ? 'PC actualizada' : 'PC creada', guardada.nombre);
      },
      error: (err) => {
        this.guardando.set(false);
        this.errorForm.set(mensajeDeError(err, 'No se pudo guardar la PC. Intentá nuevamente.'));
      },
    });
  }

  cambiarEstado(pc: Pc): void {
    this.marcarOcupada(pc.id, true);
    this.pcService.actualizar(pc.id, { nombre: pc.nombre, activa: !pc.activa }).subscribe({
      next: (guardada) => {
        this.marcarOcupada(pc.id, false);
        this.reemplazar(guardada, false);
        this.avisar('success', guardada.activa ? 'PC activada' : 'PC desactivada', guardada.nombre);
      },
      error: (err) => {
        this.marcarOcupada(pc.id, false);
        this.avisar('error', 'No se pudo cambiar el estado', mensajeDeError(err, 'Intentá nuevamente.'));
      },
    });
  }

  confirmarEliminar(pc: Pc): void {
    this.confirmationService.confirm({
      header: 'Eliminar PC',
      message: `¿Eliminar la PC <strong>${pc.nombre}</strong>? No se puede deshacer.`,
      icon: 'pi pi-trash',
      acceptLabel: 'Eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => this.eliminar(pc),
    });
  }

  estaOcupada(id: number): boolean {
    return this.ocupadas().has(id);
  }

  private eliminar(pc: Pc): void {
    this.marcarOcupada(pc.id, true);
    this.pcService.eliminar(pc.id).subscribe({
      next: () => {
        this.marcarOcupada(pc.id, false);
        this.pcs.update((lista) => lista.filter((p) => p.id !== pc.id));
        this.avisar('success', 'PC eliminada', pc.nombre);
      },
      error: (err) => {
        this.marcarOcupada(pc.id, false);
        this.avisar('error', 'No se pudo eliminar', mensajeDeError(err, 'Intentá nuevamente.'));
      },
    });
  }

  /** Inserta o reemplaza la PC y mantiene el orden por nombre (el mismo que devuelve el back). */
  private reemplazar(pc: Pc, nueva: boolean): void {
    this.pcs.update((lista) => {
      const resto = nueva ? lista : lista.filter((p) => p.id !== pc.id);
      return [...resto, pc].sort((a, b) => a.nombre.localeCompare(b.nombre));
    });
  }

  private marcarOcupada(id: number, ocupada: boolean): void {
    this.ocupadas.update((actual) => {
      const siguiente = new Set(actual);
      if (ocupada) siguiente.add(id);
      else siguiente.delete(id);
      return siguiente;
    });
  }

  private avisar(severity: 'success' | 'error', summary: string, detail: string): void {
    this.messageService.add({ severity, summary, detail, life: 3500 });
  }
}
