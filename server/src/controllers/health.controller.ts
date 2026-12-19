import { Request, Response } from 'express'
import { checkDatabaseConnection } from '../config/db'

export async function getHealth(_req: Request, res: Response) {
  const isConnected = await checkDatabaseConnection()

  if (!isConnected) {
    res.status(503).json({
      success: false,
      message: 'SY Financial Services API is running, but database connection failed',
      database: 'disconnected',
    })
    return
  }

  res.status(200).json({
    success: true,
    message: 'SY Financial Services API is running',
    database: 'connected',
  })
}
