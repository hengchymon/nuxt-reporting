import { authPool, sessionUser } from '../utils/auth'
import { createHash } from 'node:crypto'
import sql from 'mssql'
import { getReportingPool } from '../utils/database'

// Parent procedure definitions are pinned; encrypted helper calculations
// cannot be independently verified. A changed parent remains blocked.
const reviewedDisbursement = 'b21d22b43edc777f37aeae5176aac6faf2a70d002f89a0fd36dfb6dd94d65d0e'
const reviewedLoanOutstanding = 'd45daeca64029795d898a9b6d72dc319f89bab1ce49fa5d644a74828f045ec96'
const reviewedCreditManagement = 'd00a3c66c8f1196ec52bf59094dcd6d8b9fee95c0c6a7bdf9206238f3d2f481a'
const reviewedAccountStatement = '5cd12152ef3bc118f6232dc7ef9ad8b762aad1b44b555c803d858844c01736bc'
const balanceDefinitions: Record<string, string> = {
  'lives-cf': 'd0cfc1413232d8c270e344236fcdb7ce9c0bac3aae3e23913e85c307e75cd036',
  'pawn_out': '0cd6490625665cc374d77d1e123c170ca536a1f75b3d7d596cbc556306a2c079'
}
const reportKeys: Record<string, string> = {
  '/api/reports/transaction-summary': 'customer-preview',
  '/api/reports/customer-enquiry': 'customer-enquiry',
  '/api/reports/loan-disbursements': 'loan-disbursements',
  '/api/reports/loan-outstanding': 'loan-outstanding',
  '/api/reports/credit-management': 'credit-management',
  '/api/reports/account-statement': 'account-statements',
  '/api/reports/balance-sheet-details': 'balance-sheet-details'
}
async function authorizeCustomerScope(event: import('h3').H3Event, userId: string, reportKey: string, method: string) {
  const databaseId = getRequestHeader(event, 'x-report-database')
  if (databaseId !== 'lives-cf' || event.method !== method) throw createError({ statusCode: 403, statusMessage: 'This report is not yet approved for branch-scoped access on this database.' })
  const result = await authPool().query(
    `SELECT rb.branch_code FROM reporting_users u
     JOIN reporting_role_databases rd ON rd.role_id = u.role_id
     JOIN reporting_role_reports rr ON rr.role_id = u.role_id AND rr.database_id = rd.database_id
     JOIN reporting_role_branches rb ON rb.role_id = u.role_id AND rb.database_id = rd.database_id
     JOIN reporting_branches b ON b.database_id = rb.database_id AND b.branch_code = rb.branch_code AND b.active
     WHERE u.id = $1 AND u.active AND rd.database_id = $2 AND rr.report_key = $3`,
    [userId, databaseId, reportKey]
  )
  const branches = result.rows.map(row => String(row.branch_code).trim()).filter(Boolean)
  if (!branches.length) throw createError({ statusCode: 403, statusMessage: 'Your role has no assigned report and branch access.' })
  event.context.customerEnquiryBranches = branches
}
async function authorizeScopedLoan(event: import('h3').H3Event, userId: string, reportKey: 'loan-disbursements' | 'loan-outstanding' | 'credit-management') {
  const databaseId = getRequestHeader(event, 'x-report-database')
  const supported = reportKey === 'credit-management' ? ['lives-cf', 'pawn_out'] : ['lives-cf']
  if (!databaseId || !supported.includes(databaseId) || event.method !== 'POST') throw createError({ statusCode: 403, statusMessage: 'This report is not yet approved for branch-scoped access on this database.' })
  const body = await readBody<unknown>(event)
  const branch = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>).branchCode : undefined
  if (typeof branch !== 'string' || !/^[a-z0-9-]{1,10}$/i.test(branch) || branch.toUpperCase() === 'ALL') throw createError({ statusCode: 403, statusMessage: 'Enter one assigned branch code; ALL is not permitted.' })
  const grants = await authPool().query(
    `SELECT rb.branch_code FROM reporting_users u
     JOIN reporting_role_databases rd ON rd.role_id = u.role_id
     JOIN reporting_role_reports rr ON rr.role_id = u.role_id AND rr.database_id = rd.database_id
     JOIN reporting_role_branches rb ON rb.role_id = u.role_id AND rb.database_id = rd.database_id
     JOIN reporting_branches b ON b.database_id = rb.database_id AND b.branch_code = rb.branch_code AND b.active
     WHERE u.id = $1 AND u.active AND rd.database_id = $2 AND rr.report_key = $3`,
    [userId, databaseId, reportKey]
  )
  const allowed = new Set(grants.rows.map(row => String(row.branch_code).trim()))
  if (!allowed.has(branch)) throw createError({ statusCode: 403, statusMessage: 'Your role is not assigned this report and branch.' })
  const pool = await getReportingPool(databaseId)
  const procedureName = reportKey === 'loan-disbursements' ? 'dbo.fi_ld_rpt_disbursement' : reportKey === 'loan-outstanding' ? 'dbo.fi_ld_rpt_loan_outstanding' : 'dbo.fi_ld_rpt_creditmanagement'
  const result = await pool.request().input('branch', sql.NVarChar(10), branch).input('procedureName', sql.NVarChar(128), procedureName).query(`
    SELECT OBJECT_DEFINITION(OBJECT_ID(@procedureName)) AS definition;
    SELECT BranchCode FROM dbo.sysBranches
    WHERE BranchCode LIKE @branch + N'%' OR SubOfBranchCode LIKE @branch + N'%'
  `)
  const sets = result.recordsets as sql.IRecordSet<Record<string, unknown>>[]
  const definition = sets[0]?.[0]?.definition
  const matches = sets[1]?.map(row => String(row.BranchCode ?? '').trim()) ?? []
  const expected = reportKey === 'loan-disbursements' ? reviewedDisbursement : reportKey === 'loan-outstanding' ? reviewedLoanOutstanding : reviewedCreditManagement
  if (typeof definition !== 'string' || createHash('sha256').update(definition).digest('hex') !== expected) throw createError({ statusCode: 403, statusMessage: 'The report definition needs branch security review.' })
  if (!matches.length || matches.some(code => !allowed.has(code))) throw createError({ statusCode: 403, statusMessage: 'This branch selection includes branches not assigned to your role.' })
  event.context.allowedReportBranches = matches
  if (reportKey === 'loan-outstanding') event.context.loanOutstandingDefinition = definition
}
async function authorizeAccountStatement(event: import('h3').H3Event, userId: string) {
  const databaseId = getRequestHeader(event, 'x-report-database')
  if (databaseId !== 'lives-cf' || event.method !== 'POST') throw createError({ statusCode: 403, statusMessage: 'This report is not yet approved for branch-scoped access on this database.' })
  const body = await readBody<unknown>(event)
  const accountId = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>).accountId : undefined
  if (typeof accountId !== 'string' || !accountId.trim() || accountId.trim().length > 20) throw createError({ statusCode: 400, statusMessage: 'Enter an account ID of at most 20 characters.' })
  const grants = await authPool().query(
    `SELECT rb.branch_code FROM reporting_users u
     JOIN reporting_role_databases rd ON rd.role_id = u.role_id
     JOIN reporting_role_reports rr ON rr.role_id = u.role_id AND rr.database_id = rd.database_id
     JOIN reporting_role_branches rb ON rb.role_id = u.role_id AND rb.database_id = rd.database_id
     JOIN reporting_branches b ON b.database_id = rb.database_id AND b.branch_code = rb.branch_code AND b.active
     WHERE u.id = $1 AND u.active AND rd.database_id = $2 AND rr.report_key = $3`,
    [userId, databaseId, 'account-statements']
  )
  const allowed = new Set(grants.rows.map(row => String(row.branch_code).trim()))
  if (!allowed.size) throw createError({ statusCode: 403, statusMessage: 'Your role has no assigned report and branch access.' })
  const pool = await getReportingPool(databaseId)
  const result = await pool.request().input('account', sql.NVarChar(20), accountId.trim()).query(`
    SELECT OBJECT_DEFINITION(OBJECT_ID('dbo.fi_sv_acc_statement')) AS definition,
      CASE WHEN EXISTS (SELECT 1 FROM dbo.tblAccChartAccounts WHERE AccountID = @account) THEN 1 ELSE 0 END AS isLedger;
    SELECT TOP (2) a.branchCode AS accountBranch, c.branchcode AS customerBranch, c.CustomerID AS customerId
      FROM dbo.tblAccounts a INNER JOIN dbo.tblCustomers c ON c.CustomerID = a.CustomerID
      WHERE a.AccountID = @account;
  `)
  const sets = result.recordsets as sql.IRecordSet<Record<string, unknown>>[]
  const definition = sets[0]?.[0]?.definition
  if (typeof definition !== 'string' || createHash('sha256').update(definition).digest('hex') !== reviewedAccountStatement) throw createError({ statusCode: 403, statusMessage: 'The report definition needs branch security review.' })
  const rows = sets[1] ?? []
  const account = rows[0]
  if (sets[0]?.[0]?.isLedger || rows.length !== 1 || !account || !allowed.has(String(account.accountBranch ?? '').trim()) || !allowed.has(String(account.customerBranch ?? '').trim())) throw createError({ statusCode: 403, statusMessage: 'Account not found or not permitted for your assigned branches.' })
  const mismatches = await pool.request().input('account', sql.NVarChar(20), accountId.trim()).input('customer', sql.NVarChar(50), String(account.customerId)).query(`
    SELECT TOP (1) 1 AS mismatch FROM dbo.tblTransactions
    WHERE AccountID = @account AND (CustomerID IS NULL OR CustomerID <> @customer)
  `)
  if (mismatches.recordset.length) throw createError({ statusCode: 403, statusMessage: 'Account not found or not permitted for your assigned branches.' })
  event.context.statementScope = { customerId: String(account.customerId).trim(), accountBranch: String(account.accountBranch).trim(), customerBranch: String(account.customerBranch).trim() }
}
async function authorizeBalanceSheet(event: import('h3').H3Event, userId: string) {
  const databaseId = getRequestHeader(event, 'x-report-database')
  if (!databaseId || !Object.hasOwn(balanceDefinitions, databaseId) || event.method !== 'POST') throw createError({ statusCode: 403, statusMessage: 'Balance Sheet Details is not configured for this database.' })
  const body = await readBody<unknown>(event)
  const branch = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>).branchCode : undefined
  if (typeof branch !== 'string' || !/^[a-z0-9-]{1,10}$/i.test(branch) || branch.toUpperCase() === 'ALL') throw createError({ statusCode: 403, statusMessage: 'Select one assigned branch.' })
  const grants = await authPool().query(
    `SELECT rb.branch_code FROM reporting_users u
     JOIN reporting_role_databases rd ON rd.role_id = u.role_id
     JOIN reporting_role_reports rr ON rr.role_id = u.role_id AND rr.database_id = rd.database_id
     JOIN reporting_role_branches rb ON rb.role_id = u.role_id AND rb.database_id = rd.database_id
     JOIN reporting_branches b ON b.database_id = rb.database_id AND b.branch_code = rb.branch_code AND b.active
     WHERE u.id = $1 AND u.active AND rd.database_id = $2 AND rr.report_key = $3`,
    [userId, databaseId, 'balance-sheet-details']
  )
  const allowed = new Set(grants.rows.map(row => String(row.branch_code).trim()))
  if (!allowed.has(branch)) throw createError({ statusCode: 403, statusMessage: 'Your role is not assigned this report and branch.' })
  const pool = await getReportingPool(databaseId)
  const result = await pool.request().input('branch', sql.NVarChar(10), branch).query(`
    SELECT OBJECT_DEFINITION(OBJECT_ID('dbo.ACC_RptBalanceSheetDetail')) AS definition;
    SELECT BranchCode FROM dbo.sysBranches WHERE BranchCode LIKE @branch + N'%'
  `)
  const sets = result.recordsets as sql.IRecordSet<Record<string, unknown>>[]
  const definition = sets[0]?.[0]?.definition
  const matches = sets[1]?.map(row => String(row.BranchCode ?? '').trim()) ?? []
  if (typeof definition !== 'string' || createHash('sha256').update(definition).digest('hex') !== balanceDefinitions[databaseId]) throw createError({ statusCode: 403, statusMessage: 'The report definition needs branch security review.' })
  if (!matches.length || matches.some(code => !allowed.has(code))) throw createError({ statusCode: 403, statusMessage: 'This branch selection includes branches not assigned to your role.' })
}

export default defineEventHandler(async (event) => {
  const path = getRequestURL(event).pathname
  if (!path.startsWith('/api/')) return
  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (!['GET', 'HEAD', 'OPTIONS'].includes(event.method)) {
    const origin = getRequestHeader(event, 'origin')
    if (origin) {
      try {
        if (new URL(origin).host !== getRequestHost(event)) throw new Error('origin mismatch')
      } catch { throw createError({ statusCode: 403, statusMessage: 'Invalid request origin.' }) }
    }
  }
  if (path === '/api/auth/login' || path === '/api/health') return
  try {
    const user = await sessionUser(event)
    event.context.reportUser = user
    if (path === '/api/auth/session') { event.context.reportUser = user; return }
    if (!user) throw createError({ statusCode: 401, statusMessage: 'Sign in required.' })
    if (path.startsWith('/api/reports/') && user.isAdmin && reportKeys[path]) {
      const active = await authPool().query('SELECT 1 FROM reporting_reports r JOIN reporting_modules m ON m.module_key=r.module_key WHERE r.report_key=$1 AND r.active AND m.active', [reportKeys[path]])
      if (!active.rowCount) throw createError({ statusCode: 403, statusMessage: 'This report is not available.' })
    }
    if (!user.isAdmin) {
      const databaseId = getRequestHeader(event, 'x-report-database')
      if (path === '/api/system-date' && !databaseId) throw createError({ statusCode: 400, statusMessage: 'Select a reporting database.' })
      if (databaseId) {
        const allowed = await authPool().query('SELECT 1 FROM reporting_users u JOIN reporting_role_databases rd ON rd.role_id = u.role_id WHERE u.id = $1 AND u.active AND rd.database_id = $2', [user.id, databaseId])
        if (!allowed.rowCount) throw createError({ statusCode: 403, statusMessage: 'Database access denied.' })
      }
    }
    if (path.startsWith('/api/reports/') && !user.isAdmin) {
      const databaseId = getRequestHeader(event, 'x-report-database')
      const reportKey = reportKeys[path]
      if (!databaseId || !reportKey) throw createError({ statusCode: 403, statusMessage: 'Report access denied.' })
      const reportGrant = await authPool().query(
        `SELECT 1 FROM reporting_users u
         JOIN reporting_role_databases rd ON rd.role_id = u.role_id
         JOIN reporting_role_reports rr ON rr.role_id = u.role_id AND rr.database_id = rd.database_id
         JOIN reporting_reports r ON r.report_key = rr.report_key AND r.active
         JOIN reporting_modules m ON m.module_key = r.module_key AND m.active
         WHERE u.id = $1 AND u.active AND rd.database_id = $2 AND rr.report_key = $3`,
        [user.id, databaseId, reportKey]
      )
      if (!reportGrant.rowCount) throw createError({ statusCode: 403, statusMessage: 'This report is not assigned to your role.' })
      if (path === '/api/reports/loan-disbursements') await authorizeScopedLoan(event, user.id, 'loan-disbursements')
      else if (path === '/api/reports/customer-enquiry') await authorizeCustomerScope(event, user.id, 'customer-enquiry', 'POST')
      else if (path === '/api/reports/transaction-summary') await authorizeCustomerScope(event, user.id, 'customer-preview', 'GET')
      else if (path === '/api/reports/loan-outstanding') await authorizeScopedLoan(event, user.id, 'loan-outstanding')
      else if (path === '/api/reports/account-statement') await authorizeAccountStatement(event, user.id)
      else if (path === '/api/reports/balance-sheet-details') await authorizeBalanceSheet(event, user.id)
      else if (path === '/api/reports/credit-management') await authorizeScopedLoan(event, user.id, 'credit-management')
      else throw createError({ statusCode: 403, statusMessage: 'Branch-scoped access for this report is not yet available.' })
    }
    event.context.reportUser = user
  } catch (error) {
    if ([400, 401, 403].includes((error as { statusCode?: number }).statusCode ?? 0)) throw error
    console.error('Authentication service unavailable')
    throw createError({ statusCode: 503, statusMessage: 'Authentication service unavailable.' })
  }
})
