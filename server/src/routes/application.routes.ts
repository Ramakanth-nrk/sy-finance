import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { createPublicApplication } from '../controllers/application.controller'

const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many enquiry submissions. Please try again later.',
  },
})

const applicationRouter = Router()

applicationRouter.post('/', enquiryLimiter, createPublicApplication)

export default applicationRouter
