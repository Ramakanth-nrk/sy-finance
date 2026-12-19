import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import { env } from './config/env'
import { PROFILE_PHOTOS_DIR } from './controllers/customer.controller'
import { csrfProtection } from './middlewares/csrf.middleware'
import { errorHandler } from './middlewares/error.middleware'
import { notFoundHandler } from './middlewares/notFound.middleware'
import apiRouter from './routes'

const app = express()

app.set('trust proxy', 1)

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  }),
)

app.use(
  '/api/v1',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many requests, please try again later.',
    },
  }),
)

app.use(express.json({ limit: '3mb' }))
app.use(express.urlencoded({ extended: true }))
app.use(cookieParser())
app.use(
  `${env.API_PREFIX}/uploads/profile-photos`,
  express.static(PROFILE_PHOTOS_DIR, { maxAge: '7d', index: false }),
)
app.use(env.API_PREFIX, csrfProtection)

app.use(env.API_PREFIX, apiRouter)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
