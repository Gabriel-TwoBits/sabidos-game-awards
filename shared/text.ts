/** Case- and accent-insensitive form, so "ragnarok" matches "Ragnarök". */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim()
}
