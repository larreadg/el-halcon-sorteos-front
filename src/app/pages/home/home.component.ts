import { Component, OnDestroy, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TurnoGenerado } from '../../services/models';
import { TurnoService } from '../../services/turno.service';

/** Cuánto queda en pantalla el número del turno (o el aviso de error) antes de cerrarse solo. */
const DURACION_TURNO_MS = 8000;
const DURACION_ERROR_MS = 5000;

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent implements OnDestroy {
  private turnoService = inject(TurnoService);

  readonly sacando = signal(false);
  readonly turno = signal<TurnoGenerado | null>(null);
  readonly error = signal(false);

  private cierre: ReturnType<typeof setTimeout> | null = null;

  sacarTurno(): void {
    // Un toque a la vez: evita imprimir dos turnos por un doble toque.
    if (this.sacando() || this.turno() || this.error()) return;
    this.sacando.set(true);

    this.turnoService.sacarTurno().subscribe({
      next: (turno) => {
        this.sacando.set(false);
        this.turno.set(turno);
        this.programarCierre(DURACION_TURNO_MS);
      },
      error: () => {
        this.sacando.set(false);
        this.error.set(true);
        this.programarCierre(DURACION_ERROR_MS);
      },
    });
  }

  cerrar(): void {
    this.limpiarCierre();
    this.turno.set(null);
    this.error.set(false);
  }

  ngOnDestroy(): void {
    this.limpiarCierre();
  }

  private programarCierre(ms: number): void {
    this.limpiarCierre();
    this.cierre = setTimeout(() => this.cerrar(), ms);
  }

  private limpiarCierre(): void {
    if (this.cierre !== null) {
      clearTimeout(this.cierre);
      this.cierre = null;
    }
  }
}
