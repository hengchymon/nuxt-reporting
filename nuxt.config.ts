export default defineNuxtConfig({
  runtimeConfig: {
    sqlServer: '192.168.1.131', sqlPort: '1444', sqlDatabase: 'pawn_out', sqlUser: 'sa', sqlPassword: 'cred@123',
    sqlCaFile: ''
  },
  compatibilityDate: '2026-01-01',
  nitro: { preset: 'node-server' }
})
