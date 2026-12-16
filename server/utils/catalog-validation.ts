export function catalogInput(body: unknown) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Invalid report.' })
  const input = body as Record<string, unknown>
  if (typeof input.reportKey !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.reportKey) || input.reportKey.length > 80 ||
      typeof input.name !== 'string' || input.name.trim().length < 2 || input.name.trim().length > 120 ||
      typeof input.description !== 'string' || input.description.trim().length > 500 ||
      typeof input.moduleKey !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.moduleKey) || input.moduleKey.length > 80 ||
      typeof input.active !== 'boolean') throw createError({ statusCode: 400, statusMessage: 'Check the report fields.' })
  return { key: input.reportKey, name: input.name.trim(), description: input.description.trim(), module: input.moduleKey, active: input.active }
}
