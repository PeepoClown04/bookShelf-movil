export interface FilePort {
  read(name: string): Promise<string | null>;
  write(name: string, contents: string): Promise<void>;
}

export interface JsonStore {
  read<T>(name: string): Promise<T | null>;
  write(name: string, contents: unknown): Promise<void>;
}

export function jsonStore(port: FilePort): JsonStore {
  return {
    async read<T>(name: string): Promise<T | null> {
      const raw = await port.read(name);
      if (raw === null) return null;
      try {
        return JSON.parse(raw) as T;
      } catch {
        // Preserva los bytes corruptos aparte antes de tratar el archivo como ausente.
        await port.write(`${name}.corrupt`, raw);
        return null;
      }
    },
    async write(name: string, contents: unknown): Promise<void> {
      await port.write(name, JSON.stringify(contents));
    },
  };
}
