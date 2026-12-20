import { Router } from 'express'
import {
  getCsrfToken,
  getMe,
  getStagingTestOtp,
  logout,
  refreshSession,
  requestCustomerOtp,
  staffLogin,
  verifyCustomerOtp,
} from '../controllers/auth.controller'
import { authenticate } from '../middlewares/auth.middleware'
import {
  authAttemptRateLimiter,
  otpRequestRateLimiter,
} from '../middlewares/rateLimit.middleware'

const authRouter = Router()

authRouter.get('/csrf', getCsrfToken)
authRouter.post('/customer/otp/request', otpRequestRateLimiter, requestCustomerOtp)
authRouter.post('/customer/otp/verify', authAttemptRateLimiter, verifyCustomerOtp)
authRouter.post('/staff/login', authAttemptRateLimiter, staffLogin)
authRouter.post('/refresh', refreshSession)
authRouter.post('/logout', logout)
authRouter.get('/me', authenticate, getMe)
authRouter.get('/staging/otp/:mobile', authAttemptRateLimiter, getStagingTestOtp)

export default authRouter
