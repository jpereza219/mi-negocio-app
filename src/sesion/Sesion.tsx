import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { repo, useConsulta } from '../datos';
import type { Id, Negocio, Punto, Usuario } from '../dominio/tipos';
import { aplicarGiro } from '../ui/giro';

export interface Sesion {
  negocio: Negocio;
  usuario: Usuario;
  esDueno: boolean;
  /** Puntos activos que el usuario puede usar: todos para el dueño, el asignado para el vendedor. */
  puntos: Punto[];
  /** Punto en el que se está vendiendo. */
  punto?: Punto;
  elegirPunto: (id: Id) => void;
  salir: () => void;
}

const Contexto = createContext<Sesion | null>(null);
const CLAVE = 'mi-negocio.usuario';
const CLAVE_PUNTO = 'mi-negocio.punto';

export function useSesion(): Sesion {
  const s = useContext(Contexto);
  if (!s) throw new Error('No hay sesión');
  return s;
}

/** Guarda quién está usando la app. Se pide el PIN de nuevo al cerrar la app. */
export function ProveedorDeSesion({ entrada, children }: { entrada: (entrar: (u: Usuario) => void) => ReactNode; children: ReactNode }) {
  const [usuarioId, setUsuarioId] = useState<string | null>(() => sessionStorage.getItem(CLAVE));
  const [puntoId, setPuntoId] = useState<string | null>(() => localStorage.getItem(CLAVE_PUNTO));

  const datos = useConsulta(async () => {
    if (!usuarioId) return null;
    const usuario = await repo.obtener('usuarios', usuarioId);
    if (!usuario || !usuario.activo) return null;
    const negocio = await repo.obtener('negocios', usuario.negocioId);
    if (!negocio) return null;
    const puntos = (await repo.listar('puntos', { negocioId: negocio.id })).filter((p) => p.activo)
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
    return { usuario, negocio, puntos };
  }, [usuarioId]);

  const salir = () => { sessionStorage.removeItem(CLAVE); setUsuarioId(null); };
  const entrar = (u: Usuario) => { sessionStorage.setItem(CLAVE, u.id); setUsuarioId(u.id); };

  const sesion = useMemo<Sesion | null>(() => {
    if (!datos) return null;
    const esDueno = datos.usuario.rol === 'dueno';
    const puntos = esDueno ? datos.puntos : datos.puntos.filter((p) => p.id === datos.usuario.puntoId);
    const punto = puntos.find((p) => p.id === puntoId) ?? puntos[0];
    return {
      ...datos, esDueno, puntos, punto, salir,
      elegirPunto: (id) => { localStorage.setItem(CLAVE_PUNTO, id); setPuntoId(id); },
    };
  }, [datos, puntoId]);

  if (usuarioId && datos === undefined) return null; // cargando
  // Palabras y color del negocio: se fijan antes de dibujar las pantallas.
  aplicarGiro(sesion?.negocio.giro);
  if (!sesion) return <>{entrada(entrar)}</>;
  return <Contexto.Provider value={sesion}>{children}</Contexto.Provider>;
}
