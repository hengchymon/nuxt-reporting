export type CustomFilter = { key: string; label: string; parameter: string; type: 'text' | 'date' | 'integer'; required: boolean; defaultValue: string }
export function validateCustomDefinition(body: unknown) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Invalid report definition.' })
  const data = body as Record<string, unknown>
  if (typeof data.reportKey !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.reportKey) || data.reportKey.length > 80 || typeof data.databaseId !== 'string' || !/^[a-zA-Z0-9_-]{1,40}$/.test(data.databaseId) || typeof data.procedureName !== 'string' || !/^[a-zA-Z_][a-zA-Z0-9_]{0,127}\.[a-zA-Z_][a-zA-Z0-9_]{0,127}$/.test(data.procedureName) || !Array.isArray(data.filters) || data.filters.length > 30) throw createError({ statusCode: 400, statusMessage: 'Check the report, database, procedure name, and filters.' })
  const filters: CustomFilter[] = []
  for (const item of data.filters) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw createError({ statusCode: 400, statusMessage: 'Invalid filter.' })
    const f = item as Record<string, unknown>
    if (typeof f.key !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(f.key) || typeof f.parameter !== 'string' || !/^[a-zA-Z_][a-zA-Z0-9_]{0,127}$/.test(f.parameter) || typeof f.label !== 'string' || !f.label.trim() || f.label.length > 100 || !['text','date','integer'].includes(String(f.type)) || typeof f.required !== 'boolean' || typeof f.defaultValue !== 'string' || f.defaultValue.length > 255 || filters.some(x => x.key.toLowerCase() === String(f.key).toLowerCase() || x.parameter.toLowerCase() === String(f.parameter).toLowerCase())) throw createError({ statusCode: 400, statusMessage: 'Check filter names, types, and defaults; keys and parameters must be unique.' })
    filters.push({ key: f.key, label: f.label.trim(), parameter: f.parameter, type: f.type as CustomFilter['type'], required: f.required, defaultValue: f.defaultValue })
  }
  return { reportKey: data.reportKey, databaseId: data.databaseId, procedureName: data.procedureName, filters }
}
