import { NextFunction, Request, Response } from 'express'
import { Prisma } from '@prisma/client'
import { ZodError } from 'zod'
import { env } from '../config/env'
import { AppError } from '../utils/AppError'

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.details !== undefined ? { details: err.details } : {}),
    })
    return
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: 'Validation failed',
      details: err.flatten().fieldErrors,
    })
    return
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    console.error(`[PRISMA ERROR] ${err.code} on ${_req.method} ${_req.originalUrl}`)
    if (err.code === 'P2002') {
      res.status(409).json({
        success: false,
        message: 'A record with this unique value already exists.',
      })
      return
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        success: false,
        message: 'Requested record was not found.',
      })
      return
    }
    if (err.code === 'P2021') {
      res.status(503).json({
        success: false,
        message: 'Database schema is not ready. Please run pending migrations.',
      })
      return
    }
    res.status(400).json({
      success: false,
      message: 'Database request could not be completed.',
    })
    return
  }

  if (err instanceof Prisma.PrismaClientInitializationError) {
    console.error(`[PRISMA INIT ERROR] on ${_req.method} ${_req.originalUrl}`)
    res.status(503).json({
      success: false,
      message: 'Database service is temporarily unavailable. Please try again.',
    })
    return
  }

  console.error(`[UNHANDLED ERROR] ${_req.method} ${_req.originalUrl}:`, err.name, err.message)

  res.status(500).json({
    success: false,
    message: env.NODE_ENV === 'production' ? 'Internal server error' : err.message || 'Internal server error',
  })
}
