import { Component, OnInit, ViewEncapsulation, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { Ciudad, Cliente } from '../../../services/models';
import { ClienteStateService } from '../../../services/cliente-state.service';
import { ClienteService } from '../../../services/cliente.service';

interface CiudadOption {
  label: string;
  value: string;
  ciudad: string;
  departamento: string;
}

interface CiudadGroup {
  label: string;
  items: CiudadOption[];
}

@Component({
  selector: 'app-step3',
  standalone: true,
  imports: [ButtonModule, ToastModule],
  providers: [MessageService],
  templateUrl: './step-3.component.html',
  styleUrl: './step-3.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class Step3Component implements OnInit {
  private router = inject(Router);
  private stateService = inject(ClienteStateService);
  private clienteService = inject(ClienteService);
  private messageService = inject(MessageService);

  private readonly ciudadesCercanas = [
    'AREGUA',
    'LUQUE',
    'CAPIATA',
    'ITA',
    'ITAUGUA',
    'SAN LORENZO',
    'ASUNCION',
    'YPACARAI',
  ];

  ciudad = signal('');
  loading = signal(false);
  loadingCiudades = signal(false);
  ciudades = signal<Ciudad[]>([]);

  ciudadGroups = computed<CiudadGroup[]>(() => {
    const ciudades = [...this.ciudades()].sort((a, b) =>
      a.ciudad.localeCompare(b.ciudad, 'es', { sensitivity: 'base' })
    );

    const ciudadesPorClave = new Map(
      ciudades.map((item) => [this.normalizarCiudad(item.ciudad), item] as const)
    );

    const clavesCercanas = new Set(this.ciudadesCercanas.map((item) => this.normalizarCiudad(item)));

    const cercanas = this.ciudadesCercanas.map((item) => ({
      label: this.formatearCiudadLabel(ciudadesPorClave.get(this.normalizarCiudad(item))?.ciudad ?? item, ciudadesPorClave.get(this.normalizarCiudad(item))?.departamento ?? ''),
      value: ciudadesPorClave.get(this.normalizarCiudad(item))?.ciudad ?? item,
      ciudad: ciudadesPorClave.get(this.normalizarCiudad(item))?.ciudad ?? item,
      departamento: ciudadesPorClave.get(this.normalizarCiudad(item))?.departamento ?? '',
    }));

    const todas = ciudades
      .filter((item) => !clavesCercanas.has(this.normalizarCiudad(item.ciudad)))
      .map((item) => ({
        label: this.formatearCiudadLabel(item.ciudad, item.departamento),
        value: item.ciudad,
        ciudad: item.ciudad,
        departamento: item.departamento,
      }));

    return [
      { label: 'Ciudades cercanas', items: cercanas },
      { label: 'Todas las ciudades', items: todas },
    ];
  });

  ngOnInit(): void {
    const cliente = this.stateService.cliente();
    if (!cliente) { this.router.navigate(['/sorteos/step-0']); return; }
    this.ciudad.set(cliente.ciudad ?? '');

    this.loadingCiudades.set(true);
    this.clienteService.getCiudades().subscribe({
      next: (list) => {
        this.loadingCiudades.set(false);
        this.ciudades.set(list);
      },
      error: () => {
        this.loadingCiudades.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudieron cargar las ciudades. Intente nuevamente.',
          life: 4000,
        });
      },
    });
  }

  private normalizarCiudad(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toUpperCase();
  }

  private formatearCiudadLabel(ciudad: string, departamento: string): string {
    return departamento ? `${ciudad} - ${departamento}` : ciudad;
  }

  esCiudadSeleccionada(value: string): boolean {
    return this.normalizarCiudad(this.ciudad()) === this.normalizarCiudad(value);
  }

  selectCiudad(nombre: string): void {
    this.ciudad.set(nombre);
  }

  generarCupones(): void {
    if (!this.ciudad().trim()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Ciudad requerida',
        detail: 'Seleccioná tu ciudad para continuar.',
        life: 3000,
      });
      return;
    }
    if (this.loading()) return;
    this.loading.set(true);

    const cliente = this.stateService.cliente()!;
    const ciudad = this.ciudad().trim();
    const nextCliente: Cliente = { ...cliente, ciudad };

    if (cliente.ciudad === ciudad) {
      this.loading.set(false);
      this.stateService.cliente.set(nextCliente);
      this.router.navigate(['/sorteos/step-4']);
      return;
    }

    this.clienteService.updateCliente(cliente.id, {
      nombres: cliente.nombres,
      apellidos: cliente.apellidos,
      telefono: cliente.telefono,
      ciudad,
    }).subscribe({
      next: (updated: Cliente) => {
        this.loading.set(false);
        this.stateService.cliente.set(updated);
        this.router.navigate(['/sorteos/step-4']);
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
    this.router.navigate(['/sorteos/step-2']);
  }
}
