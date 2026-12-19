import { Router } from 'express'
import { getPublicServiceBySlug, getPublicServices } from '../controllers/service.controller'

const serviceRouter = Router()

serviceRouter.get('/', getPublicServices)
serviceRouter.get('/:slug', getPublicServiceBySlug)

export default serviceRouter
