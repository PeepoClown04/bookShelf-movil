export function initialsOf(title: string): string {
  const words = title.trim().split(/\s+/).filter((word) => word !== "");
  // Las palabras cortas son artículos y preposiciones: «The three voices» empieza
  // con T por el artículo, no por el título.
  const picked = words.filter((word) => word.length > 3).slice(0, 2);
  const selected = picked.length > 0 ? picked : words.slice(0, 2);
  let out = "";
  for (const word of selected) {
    out += word[0]?.toUpperCase() ?? "";
  }
  return out;
}
