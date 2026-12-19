import { env } from './config/env'
import { prisma } from './config/db'
import app from './app'

const server = app.listen(env.PORT, () => {
  console.log(`SY Financial Services API listening on http://localhost:${env.PORT}/api/v1`)
})

async function shutdown(signal: string) {
  console.log(`Received ${signal}. Shutting down gracefully...`)
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}

process.on('SIGINT', () => {
  void shutdown('SIGINT')
})

process.on('SIGTERM', () => {
  void shutdown('SIGTERM')
})
