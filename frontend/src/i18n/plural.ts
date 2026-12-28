const ORDER: Intl.LDMLPluralRule[] = ['zero', 'one', 'two', 'few', 'many', 'other']

/**
 * Forma do plural para mensagens "a | b | c", na ordem do CLDR. O russo, por exemplo, usa três
 * ("файл | файла | файлов") e o japonês, uma. Sem forma própria, vale a última.
 */
export function pluralIndex(locale: string) {
  const rules = new Intl.PluralRules(locale)
  const categories = ORDER.filter((c) => rules.resolvedOptions().pluralCategories.includes(c))
  return (count: number, forms: number) => Math.min(categories.indexOf(rules.select(count)), forms - 1)
}
