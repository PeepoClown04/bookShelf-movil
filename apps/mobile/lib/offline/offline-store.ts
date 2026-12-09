/**
 * El almacén de textos por nombre: un archivo plano, sin base de datos.
 * El puerto se inyecta para que las pruebas corran en Node, donde no hay
 * sistema de archivos de teléfono.
 */
export interface FilePort {
  read(name: string): Promise<string | null>;
  write(name: string, contents: string): Promise<void>;
}

export interface JsonStore {
  read<T>(name: string): Promise<T | null>;
  write(name: string, contents: unknown): Promise<void>;
}

/**
 * JSON sobre el puerto. Un archivo que no está, o que quedó a medias de una
 * escritura anterior, se trata como ausente: la app arranca como si fuera la
 * primera vez en vez de romperse.
 */
export function jsonStore(port: FilePort): JsonStore {
  return {
    async read<T>(name: string): Promise<T | null> {
      const raw = await port.read(name);
      if (raw === null) return null;
      try {
        return JSON.parse(raw) as T;
      } catch {
        // Un archivo a medias se lee como ausente: la app arranca igual, pero los
        // bytes quedan aparte para que el siguiente guardado no los borre sin rastro.
        await port.write(`${name}.corrupt`, raw);
        return null;
      }
    },
    async write(name: string, contents: unknown): Promise<void> {
      await port.write(name, JSON.stringify(contents));
    },
  };
}
