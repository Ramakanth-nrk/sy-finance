import { NextFunction, Request, Response } from 'express'
import { prisma } from '../config/db'
import { AppError } from '../utils/AppError'

const CHECKLIST_DISCLAIMER =
  'Document requirements are indicative and may vary depending on the financial institution and service. Our team will contact you to confirm the exact requirements.'

export async function getPublicServices(_req: Request, res: Response, next: NextFunction) {
  try {
    const categories = await prisma.serviceCategory.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        displayOrder: true,
        services: {
          where: { isActive: true },
          orderBy: { displayOrder: 'asc' },
          select: {
            id: true,
            name: true,
            slug: true,
            shortDescription: true,
            detailedDescription: true,
            icon: true,
            displayOrder: true,
            checklists: {
              where: { isActive: true },
              orderBy: { displayOrder: 'asc' },
              select: {
                id: true,
                documentName: true,
                description: true,
                isRequired: true,
                displayOrder: true,
              },
            },
          },
        },
      },
    })

    const services = categories.flatMap((cat) =>
      cat.services.map((svc) => ({
        ...svc,
        category: { id: cat.id, name: cat.name, slug: cat.slug },
      })),
    )

    res.status(200).json({
      success: true,
      categories,
      services,
      disclaimer: CHECKLIST_DISCLAIMER,
    })
  } catch (err) {
    next(err)
  }
}

export async function getPublicServiceBySlug(req: Request, res: Response, next: NextFunction) {
  try {
    const slug = String(req.params.slug).trim().toLowerCase()

    const service = await prisma.service.findFirst({
      where: {
        slug,
        isActive: true,
        category: { isActive: true },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        shortDescription: true,
        detailedDescription: true,
        icon: true,
        displayOrder: true,
        category: {
          select: { id: true, name: true, slug: true },
        },
        checklists: {
          where: { isActive: true },
          orderBy: { displayOrder: 'asc' },
          select: {
            id: true,
            documentName: true,
            description: true,
            isRequired: true,
            displayOrder: true,
          },
        },
      },
    })

    if (!service) {
      throw new AppError('Service not found', 404)
    }

    res.status(200).json({
      success: true,
      service,
      disclaimer: CHECKLIST_DISCLAIMER,
    })
  } catch (err) {
    next(err)
  }
}
