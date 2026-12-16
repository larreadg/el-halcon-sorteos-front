export interface ApiEnvelope<T> {
  code: number;
  status: string;
  message: string;
  data: T;
}

export interface Cliente {
  id: number;
  nombres: string;
  apellidos: string;
  documento: string;
  telefono: string | null;
  ciudad: string | null;
  fecha_creacion: string;
  fecha_actualizacion: string;
}

export interface Ciudad {
  id: number;
  ciudad: string;
  departamento: string;
}

export interface CuponGenerado {
  id: number;
  cliente_id: number;
  monto_compra: number;
  cantidad_cupon: number;
  fecha_creacion: string;
}

export interface ImpresionResultado {
  cupon_id: number;
  cantidad_cupon: number;
}

export interface TurnoGenerado {
  id: number;
  /** A1, A2, ... (la numeración vuelve a 1 cada día). */
  codigo: string;
  numero: number;
  fecha: string;
  fecha_creacion: string;
  /** false: el turno se entregó pero la impresora falló; mostrarlo en pantalla. */
  impreso: boolean;
}

/** Puesto de atención que toma los turnos. */
export interface Pc {
  id: number;
  nombre: string;
  /** Solo las activas toman turnos; una PC que ya atendió turnos no se borra, se desactiva. */
  activa: boolean;
  fecha_creacion: string;
  fecha_actualizacion: string;
}

export type PcInput = Pick<Pc, 'nombre' | 'activa'>;

/** Turno ya llamado por una PC (estado atendido). */
export interface TurnoAtendido {
  id: number;
  codigo: string;
  numero: number;
  fecha: string;
  pc_id: number | null;
  pc_nombre: string | null;
  fecha_atencion: string | null;
}

/** Resultado de llamar al siguiente: `turno` null si no había pendientes. */
export interface TurnoLlamado {
  turno: TurnoAtendido | null;
  pendientes: number;
}

/** Lo que ve una PC: el último turno que llamó hoy y cuántos quedan. */
export interface TurnoAtencion {
  actual: TurnoAtendido | null;
  pendientes: number;
}

/** Turno en la pantalla de turnos. */
export interface TurnoPantalla {
  id: number;
  codigo: string;
  numero: number;
  pc_nombre: string | null;
  /** Marca (ms) del último anuncio: sube al llamarlo y cada vez que la PC lo llama nuevamente. */
  anuncio: number;
}

/** Últimos turnos anunciados hoy; el primero es el que se está llamando. */
export interface PantallaTurnos {
  turnos: TurnoPantalla[];
  /** Cuándo armó el estado el back del local (ms). */
  ahora: number;
}

/** Foto o video del carrusel de la pantalla de turnos. */
export interface Promocion {
  archivo: string;
  tipo: 'imagen' | 'video';
}
