import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { ToastModule } from 'primeng/toast';
import { Subscription, catchError, of, switchMap, timer } from 'rxjs';
import { Pc, TurnoAtendido } from '../../../services/models';
import { PcService } from '../../../services/pc.service';
import { TurnoService } from '../../../services/turno.service';

/**
 * PC elegida. Cada pestaña recuerda la suya (sessionStorage: sobrevive a recargar la página); la
 * última elegida en el navegador (localStorage) es solo el valor inicial de una pestaña nueva. Así
 * dos pestañas del mismo navegador pueden atender como PCs distintas.
 */
const CLAVE_PC = 'turnos.pc_id';

function pcRecordada(): number {
  return Number(sessionStorage.getItem(CLAVE_PC) ?? localStorage.getItem(CLAVE_PC));
}

function recordarPc(id: number): void {
  sessionStorage.setItem(CLAVE_PC, String(id));
  localStorage.setItem(CLAVE_PC, String(id));
}

function olvidarPc(): void {
  sessionStorage.removeItem(CLAVE_PC);
  localStorage.removeItem(CLAVE_PC);
}
/** Cada cuánto se refresca la cantidad de pendientes. */
const REFRESCO_MS = 5000;
/** Después de llamar un turno, el botón queda bloqueado estos segundos: un doble toque no pasa dos turnos. */
const PAUSA_SEGUNDOS = 3;
/** Entre dos "Llamar nuevamente": la pantalla termina de anunciar antes de repetirlo. */
const PAUSA_NUEVAMENTE_MS = 4000;
/**
 * El botón de confirmar no responde hasta pasado este tiempo desde que se abre el diálogo: el segundo
 * clic de un doble clic sobre "Llamar siguiente" no lo confirma aunque caiga encima.
 */
const ARMADO_CONFIRMAR_MS = 700;

function mensajeDeError(err: unknown, generico: string): string {
  if (err instanceof HttpErrorResponse && err.status !== 0 && typeof err.error?.message === 'string') {
    return err.error.message;
  }
  return generico;
}

/** 404 (PC borrada) o 409 (PC inactiva): esta PC ya no puede atender. */
function pcInvalida(err: unknown): boolean {
  return err instanceof HttpErrorResponse && (err.status === 404 || err.status === 409);
}

/** Pantalla de la PC que atiende: llama al siguiente turno pendiente y muestra el actual. */
@Component({
  selector: 'app-atender',
  standalone: true,
  imports: [RouterLink, ButtonModule, DialogModule, ToastModule],
  providers: [MessageService],
  templateUrl: './atender.component.html',
  styleUrl: './atender.component.scss',
})
export class AtenderComponent implements OnInit, OnDestroy {
  private pcService = inject(PcService);
  private turnoService = inject(TurnoService);
  private messageService = inject(MessageService);

  readonly pcs = signal<Pc[]>([]);
  readonly cargandoPcs = signal(false);
  readonly errorPcs = signal(false);
  readonly pcsActivas = computed(() => this.pcs().filter((p) => p.activa));

  readonly pc = signal<Pc | null>(null);
  readonly actual = signal<TurnoAtendido | null>(null);
  readonly pendientes = signal<number | null>(null);
  readonly llamando = signal(false);
  /** Pedido de "Llamar nuevamente" en curso o en su pausa. */
  readonly rellamando = signal(false);
  readonly sinConexion = signal(false);

  /** Diálogo "¿Llamar al siguiente turno?" abierto. */
  readonly confirmando = signal(false);
  /** El botón de confirmar ya responde (ver ARMADO_CONFIRMAR_MS). */
  readonly confirmarArmado = signal(false);
  /** Segundos que faltan para poder volver a llamar; 0 = libre. */
  readonly pausa = signal(0);
  readonly puedeLlamarNuevamente = computed(
    () => !!this.pc() && !!this.actual() && !this.llamando() && !this.rellamando(),
  );
  readonly puedeLlamar = computed(
    () => !!this.pc() && !this.llamando() && this.pausa() === 0 && this.pendientes() !== 0,
  );

  private refresco?: Subscription;
  private armado?: ReturnType<typeof setTimeout>;
  private finRellamado?: ReturnType<typeof setTimeout>;
  private cuentaRegresiva?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    this.cargarPcs();
  }

  ngOnDestroy(): void {
    this.refresco?.unsubscribe();
    clearTimeout(this.armado);
    clearTimeout(this.finRellamado);
    clearInterval(this.cuentaRegresiva);
  }

  cargarPcs(): void {
    this.cargandoPcs.set(true);
    this.errorPcs.set(false);
    this.pcService.listar().subscribe({
      next: (pcs) => {
        this.pcs.set(pcs);
        this.cargandoPcs.set(false);
        // Retoma la PC elegida antes en este navegador, si sigue activa.
        const guardada = pcRecordada();
        const pc = pcs.find((p) => p.id === guardada && p.activa);
        if (pc) this.elegir(pc);
        else olvidarPc();
      },
      error: () => {
        this.cargandoPcs.set(false);
        this.errorPcs.set(true);
      },
    });
  }

  elegir(pc: Pc): void {
    recordarPc(pc.id);
    this.pc.set(pc);
    this.actual.set(null);
    this.pendientes.set(null);
    this.iniciarRefresco(pc.id);
  }

  cambiarPc(): void {
    this.refresco?.unsubscribe();
    this.cancelarLlamado();
    olvidarPc();
    this.pc.set(null);
    this.cargarPcs();
  }

  /** Toque en "Llamar siguiente": primero pide confirmación. */
  pedirConfirmacion(): void {
    // Sin foco en el botón: un Enter o espacio suelto no vuelve a abrir el diálogo.
    (document.activeElement as HTMLElement | null)?.blur();
    if (!this.puedeLlamar() || this.confirmando()) return;
    this.confirmarArmado.set(false);
    this.confirmando.set(true);
    clearTimeout(this.armado);
    this.armado = setTimeout(() => this.confirmarArmado.set(true), ARMADO_CONFIRMAR_MS);
  }

  cancelarLlamado(): void {
    clearTimeout(this.armado);
    this.confirmando.set(false);
  }

  confirmarLlamado(): void {
    if (!this.confirmando() || !this.confirmarArmado()) return;
    this.cancelarLlamado();
    this.llamarSiguiente();
  }

  /** Vuelve a anunciar en la pantalla el turno actual (el cliente no se acercó). Sin confirmación: no pasa turnos. */
  llamarNuevamente(): void {
    (document.activeElement as HTMLElement | null)?.blur();
    const pc = this.pc();
    if (!pc || !this.puedeLlamarNuevamente()) return;
    this.rellamando.set(true);
    this.turnoService.llamarNuevamente(pc.id).subscribe({
      next: ({ turno }) => {
        if (turno) {
          this.actual.set(turno);
          this.avisar('info', 'Llamado nuevamente', `Se volvió a anunciar el turno ${turno.codigo}.`);
        }
        clearTimeout(this.finRellamado);
        this.finRellamado = setTimeout(() => this.rellamando.set(false), PAUSA_NUEVAMENTE_MS);
      },
      error: (err) => {
        this.rellamando.set(false);
        this.avisar('error', 'No se pudo llamar', mensajeDeError(err, 'Intentá nuevamente.'));
        if (pcInvalida(err)) this.cambiarPc();
      },
    });
  }

  private llamarSiguiente(): void {
    const pc = this.pc();
    if (!pc || this.llamando() || this.pausa() > 0) return;
    this.llamando.set(true);
    this.turnoService.llamarSiguiente(pc.id).subscribe({
      next: ({ turno, pendientes }) => {
        this.llamando.set(false);
        this.pendientes.set(pendientes);
        if (turno) {
          this.actual.set(turno);
          this.iniciarPausa();
        } else {
          this.avisar('info', 'Sin turnos', 'No hay turnos pendientes.');
        }
      },
      error: (err) => {
        this.llamando.set(false);
        this.avisar('error', 'No se pudo llamar', mensajeDeError(err, 'Intentá nuevamente.'));
        if (pcInvalida(err)) this.cambiarPc();
      },
    });
  }

  private iniciarPausa(): void {
    clearInterval(this.cuentaRegresiva);
    this.pausa.set(PAUSA_SEGUNDOS);
    this.cuentaRegresiva = setInterval(() => {
      this.pausa.update((s) => s - 1);
      if (this.pausa() <= 0) {
        this.pausa.set(0);
        clearInterval(this.cuentaRegresiva);
      }
    }, 1000);
  }

  private iniciarRefresco(pcId: number): void {
    this.refresco?.unsubscribe();
    this.refresco = timer(0, REFRESCO_MS)
      .pipe(
        switchMap(() =>
          this.turnoService.atencion(pcId).pipe(
            catchError((err: unknown) => {
              if (pcInvalida(err)) {
                this.avisar('error', 'PC no disponible', mensajeDeError(err, 'Elegí otra PC.'));
                this.cambiarPc();
              } else {
                this.sinConexion.set(true);
              }
              return of(null);
            }),
          ),
        ),
      )
      .subscribe((estado) => {
        if (!estado) return;
        this.sinConexion.set(false);
        this.pendientes.set(estado.pendientes);
        // Mientras se llama, la respuesta del llamado manda.
        if (!this.llamando()) this.actual.set(estado.actual);
      });
  }

  private avisar(severity: 'info' | 'error', summary: string, detail: string): void {
    this.messageService.add({ severity, summary, detail, life: 3500 });
  }
}
