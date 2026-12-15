import { createError, defineEventHandler } from 'h3'

export default defineNuxtConfig({
  runtimeConfig: {
    sqlServer: '192.168.1.131', sqlPort: '1444', sqlDatabase: 'pawn_out', sqlUser: 'sa', sqlPassword: 'cred@123',
    sqlCaFile: ''
  },
  compatibilityDate: '2026-01-01',
  nitro: {
    preset: 'node-server',
    devHandlers: ['/api/reports/customer-enquiry', '/api/reports/credit-management', '/api/reports/account-statement', '/api/reports/loan-disbursements', '/api/system-date'].map(route => ({
      route,
      handler: defineEventHandler((event) => {
        // Check the front listener before Nitro proxies the request to its worker.
        const address = event.node.req.socket.remoteAddress
        if (address !== '::1' && address !== '127.0.0.1' && address !== '::ffff:127.0.0.1') {
          throw createError({ statusCode: 403, statusMessage: 'Local development access required.' })
        }
      })
    }))
  }
})
