// Un solo plegado para buscar y para ordenar: cambiarlo reescribe los resultados y mueve los libros de sitio.
export function foldText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
