import { Router } from 'express'
import adminRouter from './admin.routes'
import advisorRouter from './advisor.routes'
import applicationRouter from './application.routes'
import authRouter from './auth.routes'
import customerRouter from './customer.routes'
import healthRouter from './health.routes'
import notificationRouter from './notification.routes'
import serviceRouter from './service.routes'

const apiRouter = Router()

apiRouter.use('/health', healthRouter)
apiRouter.use('/auth', authRouter)
apiRouter.use('/services', serviceRouter)
apiRouter.use('/applications', applicationRouter)
apiRouter.use('/customer', customerRouter)
apiRouter.use('/admin', adminRouter)
apiRouter.use('/advisor', advisorRouter)
apiRouter.use('/notifications', notificationRouter)

export default apiRouter
