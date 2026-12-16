import sql from 'mssql'
import { enquiryColumns, enquiryFilters, type EnquiryResult, type EnquiryRow } from '#shared/customer-enquiry'
import { getReportingPool } from '../../utils/database'
import { scopedCustomerEnquiry } from '../../utils/customer-enquiry-scoped'

const loopbackHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i
// Set to a positive number to limit results, or null for unlimited results.
const rowLimit: number | null = null
type BoundFilter = (typeof enquiryFilters)[number] & { value: string }

function badFilter(label: string, detail: string): never {
  throw createError({ statusCode: 400, statusMessage: `${label}: ${detail}` })
}

function sqlBirthDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  const date = new Date(`${value}T00:00:00.000Z`)
  if (!match || match[1] === '0000' || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    badFilter('Birth date', 'Enter a valid date.')
  }
  const [, year, month, day] = match
  return `${day}${month}${year}`
}

function reportCell(value: unknown): string | number | null {
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return typeof value === 'string' || typeof value === 'number' ? value : null
}

export default defineEventHandler(async (event): Promise<EnquiryResult> => {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  if (!import.meta.dev || !loopbackHost.test(getRequestHost(event))) {
    throw createError({ statusCode: 403, statusMessage: 'Local development access required.' })
  }
  const contentType = getRequestHeader(event, 'content-type')?.split(';')[0]?.trim().toLowerCase()
  if (contentType !== 'application/json') {
    throw createError({ statusCode: 415, statusMessage: 'Expected a JSON request.' })
  }

  const body = await readBody<unknown>(event)
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw createError({ statusCode: 400, statusMessage: 'Expected a report filter object.' })
  }

  const fields = body as Record<string, unknown>
  // Independently validate supplied filters; an empty set is currently allowed.
  const filters = enquiryFilters.flatMap<BoundFilter>((field) => {
    const raw = fields[field.key]
    if (raw === undefined || raw === null) return []
    if (typeof raw !== 'string') badFilter(field.label, 'Enter a text value.')

    const value = raw.trim()
    if (!value) return []
    if (field.key === 'birthDate') return [{ ...field, value: sqlBirthDate(value) }]
    if (value.length > field.maxLength) badFilter(field.label, `Use at most ${field.maxLength} characters.`)
    if (/[%_\[\]]/.test(value)) badFilter(field.label, 'Wildcards are not supported.')
    return [{ ...field, value }]
  })
  // Restore this check along with the client check to require a search filter:
  // if (!filters.length) {
  //   throw createError({ statusCode: 400, statusMessage: 'Enter at least one search filter.' })
  // }
  const customerId = filters.find(field => field.key === 'customerId')?.value

  const poolPromise = getReportingPool(getRequestHeader(event, 'x-report-database'))
  try {
    const pool = await poolPromise
    const request = pool.request()
    const scopedBranches = event.context.customerEnquiryBranches as string[] | undefined
    for (const field of scopedBranches ? enquiryFilters : filters) {
      const value = filters.find(item => item.key === field.key)?.value ?? ''
      request.input(field.parameter, sql.NVarChar(field.maxLength), value)
    }
    if (scopedBranches) {
      if (scopedBranches.length > 500) throw createError({ statusCode: 403, statusMessage: 'Too many assigned branches.' })
      scopedBranches.forEach((branch, index) => request.input('scopeBranch' + index, sql.NVarChar(50), branch))
    }

    const stream = request.toReadableStream()
    const branchParams = scopedBranches?.map((_, index) => '@scopeBranch' + index).join(', ') ?? ''
    const completion = (scopedBranches ? request.query(scopedCustomerEnquiry.replaceAll('__ALLOWED_BRANCHES__', branchParams)) : request.execute('dbo.fi_customer_enquiry')).catch((error: Error) => {
      stream.destroy(error)
    })
    const rows: EnquiryRow[] = []
    let truncated = false

    try {
      for await (const row of stream as AsyncIterable<Record<string, unknown>>) {
        if (customerId && row.CustomerID !== customerId) continue
        if (rowLimit !== null && rows.length === rowLimit) {
          truncated = true
          request.cancel()
          break
        }
        rows.push(Object.fromEntries(enquiryColumns.map(({ key }) => [key, reportCell(row[key])])))
      }
    } finally {
      await completion
    }

    return { rows, truncated }
  } catch (error) {
    const sqlError = error as { code?: string; number?: number }
    console.error('Customer enquiry failed', { code: sqlError?.code, number: sqlError?.number })
    throw createError({ statusCode: 503, statusMessage: 'Customer enquiry is temporarily unavailable.' })
  }
})
