/**
 * Prefijo de la API. Relativo al origen del front: el dev server (proxy.conf.json) lo reenvía al back
 * en la misma máquina. Así el front funciona igual desde el kiosco y desde las PCs de la red, por
 * HTTPS, sin CORS ni un segundo certificado.
 */
export const API_URL = '/api';
