export async function recordExcelExport(reportKey: string, databaseId: string, rowCount: number) {
  await $fetch('/api/exports', {
    method: 'POST', headers: { 'x-report-database': databaseId }, body: { reportKey, rowCount }, retry: 0
  })
}
