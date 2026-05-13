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
