import { t } from '../../textos/es';
import { useTema } from '../tema';
import { Opciones } from './base';

export function SelectorDeTema() {
  const [tema, setTema] = useTema();
  return (
    <div>
      <Opciones etiqueta={t.tema.titulo} columnas={3} valor={tema} onCambio={setTema} opciones={[
        { valor: 'auto', texto: t.tema.auto }, { valor: 'claro', texto: t.tema.claro }, { valor: 'oscuro', texto: t.tema.oscuro },
      ]} />
      <p className="text-sm text-slate-600 mt-1">{t.tema.ayuda}</p>
    </div>
  );
}
