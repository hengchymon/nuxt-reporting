// The caller verifies the exact database procedure hash before using this
// transformation. Never fall back to the original unscoped procedure.
export function scopedLoanOutstanding(definition: string): string {
  const start = /\bas\s+begin\b/i.exec(definition)
  if (!start) throw new Error('Reviewed procedure body not found')
  const bodyIndex = start.index + start[0].toLowerCase().lastIndexOf('begin')
  let body = definition.slice(bodyIndex)
  const join = 'INNER JOIN sysBranches SB ON C.branchcode = SB.BranchCode'
  const account = 'dbo.fi_acc_format(DC.AccountID) AccountID'
  if (body.split(join).length !== 2 || body.split(account).length !== 2) throw new Error('Reviewed procedure structure changed')
  body = body.replace(join, `${join}
    AND L.branchCode = C.branchcode
    AND DC.CustomerID = C.CustomerID
    AND R.branchcode = C.branchcode`)
  body = body.replace(account, `CASE WHEN EXISTS (
    SELECT 1 FROM dbo.tblAccounts scopedAccount
    WHERE scopedAccount.AccountID = DC.AccountID
      AND scopedAccount.CustomerID = DC.CustomerID
      AND scopedAccount.branchCode = C.branchcode
  ) THEN dbo.fi_acc_format(DC.AccountID) ELSE NULL END AccountID`)
  return body
}
