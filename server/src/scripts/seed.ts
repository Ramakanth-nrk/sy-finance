import '../config/env'
import bcrypt from 'bcryptjs'
import { Role } from '@prisma/client'
import { prisma } from '../config/db'

interface ChecklistSeedItem {
  documentName: string
  description?: string
  isRequired: boolean
}

interface ServiceSeedItem {
  name: string
  slug: string
  shortDescription: string
  detailedDescription: string
  icon: string
  checklist: ChecklistSeedItem[]
}

interface CategorySeedItem {
  name: string
  slug: string
  description: string
  services: ServiceSeedItem[]
}

const commonChecklist: ChecklistSeedItem[] = [
  { documentName: 'PAN Card', description: 'Copy of PAN card for identity verification', isRequired: true },
  { documentName: 'Identity Proof', description: 'Aadhaar Card, Passport, Voter ID, or Driving Licence', isRequired: true },
  { documentName: 'Address Proof', description: 'Aadhaar Card, Passport, or recent utility bill', isRequired: true },
]

const catalogSeed: CategorySeedItem[] = [
  {
    name: 'Loans',
    slug: 'loans',
    description: 'Indicative guidance for personal, home, business, property, vehicle, and education financing.',
    services: [
      {
        name: 'Personal Loan',
        slug: 'personal-loan',
        shortDescription: 'Explore personal financing options with clear, one-to-one guidance.',
        detailedDescription:
          'Whether you are planning family milestones, medical expenses, or personal commitments, our advisors help you understand the typical paperwork required and guide your enquiry through our partner network.',
        icon: 'wallet',
        checklist: [
          ...commonChecklist,
          { documentName: 'Salary Slips (if applicable)', description: 'Recent 3 months salary slips', isRequired: false },
          { documentName: 'Bank Statements (if required)', description: 'Recent 6 months bank statements', isRequired: false },
          { documentName: 'Photograph', description: 'Recent passport-size photograph', isRequired: false },
        ],
      },
      {
        name: 'Home Loan',
        slug: 'home-loan',
        shortDescription: 'Understand home financing options and the documents commonly requested.',
        detailedDescription:
          'Guidance for purchasing a ready or under-construction residential property. Our advisors help you prepare indicative income and property paperwork before submitting to lending partners.',
        icon: 'house',
        checklist: [
          ...commonChecklist,
          { documentName: 'Income Proof (if applicable)', isRequired: false },
          { documentName: 'Bank Statements (if required)', isRequired: false },
          { documentName: 'Property Documents (if available)', isRequired: false },
        ],
      },
      {
        name: 'Business Loan',
        slug: 'business-loan',
        shortDescription: 'Guidance for business funding needs, from enquiry to next steps.',
        detailedDescription:
          'Support for working capital, business expansion, and equipment needs. Our team explains indicative business registration and financial documentation.',
        icon: 'briefcase',
        checklist: [
          ...commonChecklist,
          { documentName: 'Business Registration Proof (if applicable)', isRequired: false },
          { documentName: 'Bank Statements (if required)', isRequired: false },
          { documentName: 'ITR / Financial Statements (if applicable)', isRequired: false },
        ],
      },
      {
        name: 'Education Loan',
        slug: 'education-loan',
        shortDescription: 'Get guidance for domestic or overseas education financing enquiries.',
        detailedDescription:
          'Clear, practical guidance for higher education financing enquiries, including co-applicant income and admission letter checklists.',
        icon: 'graduation-cap',
        checklist: [
          ...commonChecklist,
          { documentName: 'Admission or Fee Details (if available)', isRequired: false },
          { documentName: 'Co-applicant Income Proof (if applicable)', isRequired: false },
        ],
      },
      {
        name: 'Car Loan',
        slug: 'car-loan',
        shortDescription: 'Explore new or pre-owned car finance options with advisor support.',
        detailedDescription:
          'Assistance for new and pre-owned car financing enquiries with clear guidance on indicative income and vehicle quotation documents.',
        icon: 'car',
        checklist: [
          ...commonChecklist,
          { documentName: 'Income Proof (if applicable)', isRequired: false },
          { documentName: 'Vehicle Quotation / Proforma Invoice (if available)', isRequired: false },
        ],
      },
      {
        name: 'Vehicle Loan',
        slug: 'vehicle-loan',
        shortDescription: 'Explore two-wheeler, four-wheeler, and commercial vehicle finance options.',
        detailedDescription:
          'Get clear, practical guidance for vehicle loan enquiries with personal support from our advisors.',
        icon: 'car',
        checklist: [
          ...commonChecklist,
          { documentName: 'Income Proof (if applicable)', isRequired: false },
          { documentName: 'Vehicle Quotation (if available)', isRequired: false },
        ],
      },
      {
        name: 'Plot Purchase Loan',
        slug: 'plot-purchase-loan',
        shortDescription: 'Guidance for residential plot acquisition financing enquiries.',
        detailedDescription:
          'Understand typical documentation for purchasing residential plots, including title deeds, layout approvals, and income records.',
        icon: 'house',
        checklist: [
          ...commonChecklist,
          { documentName: 'Plot Sale Agreement / Title Documents (if available)', isRequired: false },
          { documentName: 'Income Proof (if applicable)', isRequired: false },
        ],
      },
      {
        name: 'Construction Loan',
        slug: 'construction-loan',
        shortDescription: 'Support for self-construction financing on owned residential plots.',
        detailedDescription:
          'Guidance for home construction enquiries, including indicative plan approvals, cost estimates, and income documentation.',
        icon: 'house',
        checklist: [
          ...commonChecklist,
          { documentName: 'Approved Building Plan & Cost Estimate (if available)', isRequired: false },
          { documentName: 'Land Ownership Proof', isRequired: false },
          { documentName: 'Income Proof (if applicable)', isRequired: false },
        ],
      },
      {
        name: 'Mortgage Loan',
        slug: 'mortgage-loan',
        shortDescription: 'Loan against property enquiries with structured documentation guidance.',
        detailedDescription:
          'Explore loan against residential or commercial property options with advisor-led guidance on property valuation and income records.',
        icon: 'house',
        checklist: [
          ...commonChecklist,
          { documentName: 'Property Ownership & Title Deeds (if available)', isRequired: false },
          { documentName: 'Income Proof & Bank Statements (if applicable)', isRequired: false },
        ],
      },
      {
        name: 'Loans to NRIs',
        slug: 'nri-loan',
        shortDescription: 'Dedicated financing guidance for Non-Resident Indian applicants.',
        detailedDescription:
          'Tailored support for NRIs seeking Indian property or personal financing, including overseas income and Power of Attorney checklists.',
        icon: 'wallet',
        checklist: [
          { documentName: 'Valid Passport & Visa / OCI Copy', isRequired: true },
          { documentName: 'PAN Card', isRequired: true },
          { documentName: 'Overseas Address & Employment Proof', isRequired: false },
          { documentName: 'NRE / NRO Bank Statements (if applicable)', isRequired: false },
        ],
      },
      {
        name: 'Term Loan, OD & CC',
        slug: 'term-loan-od-cc',
        shortDescription: 'Guidance for business term loans, Overdraft (OD), and Cash Credit (CC).',
        detailedDescription:
          'Structured support for business credit facilities including Term Loans, Overdraft limits, and Cash Credit enquiries.',
        icon: 'briefcase',
        checklist: [
          ...commonChecklist,
          { documentName: 'Business Registration & GST Proof (if applicable)', isRequired: false },
          { documentName: 'Audited Financials / ITR (if available)', isRequired: false },
          { documentName: '12 Months Bank Statements (if required)', isRequired: false },
        ],
      },
      {
        name: 'Apartment Construction Loan',
        slug: 'apartment-construction-loan',
        shortDescription: 'Project and residential apartment construction financing enquiries.',
        detailedDescription:
          'Assistance for builders and landowners exploring apartment construction financing, including project estimates and statutory approvals.',
        icon: 'house',
        checklist: [
          ...commonChecklist,
          { documentName: 'Project Plan & Sanction Approvals (if available)', isRequired: false },
          { documentName: 'Land Title & Joint Development Records (if applicable)', isRequired: false },
        ],
      },
      {
        name: 'All Commercial Construction Loans',
        slug: 'commercial-construction-loan',
        shortDescription: 'Financing guidance for commercial building and infrastructure projects.',
        detailedDescription:
          'Advisory support for commercial construction financing enquiries, helping organize project feasibility and entity documentation.',
        icon: 'briefcase',
        checklist: [
          ...commonChecklist,
          { documentName: 'Entity Registration & Financial Statements', isRequired: false },
          { documentName: 'Commercial Project Approvals & Cost Estimate', isRequired: false },
        ],
      },
    ],
  },
  {
    name: 'CIBIL',
    slug: 'cibil',
    description: 'Manual credit-report review, discrepancy understanding, and authorised dispute guidance.',
    services: [
      {
        name: 'CIBIL Score Assistance',
        slug: 'cibil-score-assistance',
        shortDescription: 'Manual credit-report review and authorised dispute guidance.',
        detailedDescription:
          'Our advisors provide manual credit-report review and authorised dispute guidance to help you understand your credit profile, identify reporting discrepancies, and follow proper bureau or lender channels. We never guarantee score increases or request bureau passwords.',
        icon: 'chart',
        checklist: [
          ...commonChecklist,
          { documentName: 'Existing Credit Report Copy (optional)', isRequired: false },
        ],
      },
      {
        name: 'Credit Report Review',
        slug: 'credit-report-review',
        shortDescription: 'Get help understanding account information and reported discrepancies.',
        detailedDescription:
          'Advisors walk through your credit report line by line to help you understand active accounts, closed loan statuses, reported balances, and any unfamiliar entries.',
        icon: 'file',
        checklist: [
          ...commonChecklist,
          { documentName: 'Existing Credit Report Copy (optional)', isRequired: false },
        ],
      },
      {
        name: 'Credit Report Dispute Guidance',
        slug: 'credit-report-dispute-guidance',
        shortDescription: 'Manual assistance for raising disputes with credit bureaus or lenders.',
        detailedDescription:
          'Learn how to document and submit official dispute requests with the relevant credit bureau or lender for closed loans showing open, incorrect balances, wrong personal details, or EMI status mismatches. Corrections remain subject to bureau and lender investigation.',
        icon: 'shield',
        checklist: [
          ...commonChecklist,
          { documentName: 'Existing Credit Report Copy (optional)', isRequired: false },
          { documentName: 'Loan Closure / NOC / Payment Records (if available)', isRequired: false },
        ],
      },
      {
        name: 'Credit Consultation',
        slug: 'credit-consultation',
        shortDescription: 'Discuss credit-report concerns and case-by-case options with an advisor.',
        detailedDescription:
          'One-on-one consultation to discuss written-off or settled loan accounts, overdue reporting questions, and practical next steps.',
        icon: 'message',
        checklist: [
          ...commonChecklist,
          { documentName: 'Existing Credit Report Copy (optional)', isRequired: false },
        ],
      },
    ],
  },
  {
    name: 'Insurance',
    slug: 'insurance',
    description: 'Explore health, life, and motor insurance enquiries with clear advisor-led guidance.',
    services: [
      {
        name: 'Health Insurance Enquiry',
        slug: 'health-insurance',
        shortDescription: 'Explore individual and family health cover options with advisor support.',
        detailedDescription:
          'Discuss your health insurance needs with an advisor to understand indicative plan structures, family floater considerations, and typical proposal paperwork.',
        icon: 'heart',
        checklist: [
          ...commonChecklist,
          { documentName: 'Existing Policy Copy (if renewing / porting)', isRequired: false },
        ],
      },
      {
        name: 'Life Insurance Enquiry',
        slug: 'life-insurance',
        shortDescription: 'Get guidance to understand term and life protection options.',
        detailedDescription:
          'Speak with our team to understand life cover options and the indicative identity and income documents typically requested by insurers.',
        icon: 'life',
        checklist: [
          ...commonChecklist,
          { documentName: 'Income Proof (if applicable)', isRequired: false },
          { documentName: 'Existing Policy Details (if applicable)', isRequired: false },
        ],
      },
      {
        name: 'Motor Insurance Enquiry',
        slug: 'motor-insurance',
        shortDescription: 'Explore two-wheeler and four-wheeler motor insurance enquiries.',
        detailedDescription:
          'Get straightforward guidance for comprehensive or third-party motor insurance enquiries with minimal initial details.',
        icon: 'car',
        checklist: [
          ...commonChecklist,
          { documentName: 'Vehicle Registration Certificate (RC)', isRequired: false },
          { documentName: 'Previous Policy Copy (if applicable)', isRequired: false },
        ],
      },
    ],
  },
  {
    name: 'Consultation',
    slug: 'consultation',
    description: '1-on-1 financial guidance and open-ended enquiries.',
    services: [
      {
        name: 'Financial Consultation',
        slug: 'financial-consultation',
        shortDescription: 'Talk through a financial question and get practical next-step guidance.',
        detailedDescription:
          'Schedule a one-on-one conversation with an SY Financial Services advisor to structure your documentation and plan your next steps clearly.',
        icon: 'users',
        checklist: [...commonChecklist],
      },
      {
        name: 'General Financial Enquiry',
        slug: 'general-financial-enquiry',
        shortDescription: 'Tell us what you need help with and our team will guide you.',
        detailedDescription:
          'Not sure which specific service fits your situation? Submit a general enquiry with your preferred callback time and our team will guide you.',
        icon: 'help',
        checklist: [...commonChecklist],
      },
    ],
  },
]

async function seedCatalog() {
  for (let catIndex = 0; catIndex < catalogSeed.length; catIndex++) {
    const categoryData = catalogSeed[catIndex]
    const category = await prisma.serviceCategory.upsert({
      where: { slug: categoryData.slug },
      update: {
        name: categoryData.name,
        description: categoryData.description,
        displayOrder: catIndex + 1,
        isActive: true,
      },
      create: {
        name: categoryData.name,
        slug: categoryData.slug,
        description: categoryData.description,
        displayOrder: catIndex + 1,
        isActive: true,
      },
    })

    for (let svcIndex = 0; svcIndex < categoryData.services.length; svcIndex++) {
      const svcData = categoryData.services[svcIndex]
      const service = await prisma.service.upsert({
        where: { slug: svcData.slug },
        update: {
          categoryId: category.id,
          name: svcData.name,
          shortDescription: svcData.shortDescription,
          detailedDescription: svcData.detailedDescription,
          icon: svcData.icon,
          displayOrder: svcIndex + 1,
          isActive: true,
        },
        create: {
          categoryId: category.id,
          name: svcData.name,
          slug: svcData.slug,
          shortDescription: svcData.shortDescription,
          detailedDescription: svcData.detailedDescription,
          icon: svcData.icon,
          displayOrder: svcIndex + 1,
          isActive: true,
        },
      })

      const existingCount = await prisma.documentChecklist.count({
        where: { serviceId: service.id },
      })

      if (existingCount === 0) {
        await prisma.documentChecklist.createMany({
          data: svcData.checklist.map((item, idx) => ({
            serviceId: service.id,
            documentName: item.documentName,
            description: item.description ?? null,
            isRequired: item.isRequired,
            displayOrder: idx + 1,
            isActive: true,
          })),
        })
      }
    }
  }
}

async function seedSuperAdmin() {
  const name = process.env.SUPER_ADMIN_NAME?.trim()
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.SUPER_ADMIN_PASSWORD
  const mobile = process.env.SUPER_ADMIN_MOBILE?.trim() || '9999999999'

  if (!name || !email || !password) {
    console.warn(
      'Skipping Super Admin seed: SUPER_ADMIN_NAME, SUPER_ADMIN_EMAIL, or SUPER_ADMIN_PASSWORD not set in .env.',
    )
    return
  }

  const passwordHash = await bcrypt.hash(password, 12)
  const now = new Date()

  const existingByEmail = await prisma.user.findUnique({ where: { email } })

  if (existingByEmail) {
    await prisma.user.update({
      where: { id: existingByEmail.id },
      data: {
        fullName: name,
        passwordHash,
        role: Role.SUPER_ADMIN,
        isActive: true,
        emailVerifiedAt: existingByEmail.emailVerifiedAt ?? now,
        mobileVerifiedAt: existingByEmail.mobileVerifiedAt ?? now,
      },
    })
    console.log(`Super Admin already exists (${email}); synced name, passwordHash, and SUPER_ADMIN role.`)
    return
  }

  const existingByMobile = await prisma.user.findUnique({ where: { mobile } })
  if (existingByMobile && existingByMobile.role === Role.SUPER_ADMIN) {
    await prisma.user.update({
      where: { id: existingByMobile.id },
      data: {
        fullName: name,
        email,
        passwordHash,
        isActive: true,
        emailVerifiedAt: existingByMobile.emailVerifiedAt ?? now,
        mobileVerifiedAt: existingByMobile.mobileVerifiedAt ?? now,
      },
    })
    console.log(`Updated existing Super Admin (${mobile}) to email ${email}.`)
    return
  }

  await prisma.user.create({
    data: {
      fullName: name,
      email,
      mobile,
      passwordHash,
      role: Role.SUPER_ADMIN,
      isActive: true,
      emailVerifiedAt: now,
      mobileVerifiedAt: now,
    },
  })

  console.log(`Seeded initial Super Admin: ${email}`)
}

import { ensureCreditHealthServicesSeeded } from '../services/creditHealth.service'

async function main() {
  await seedCatalog()
  await ensureCreditHealthServicesSeeded()
  await seedSuperAdmin()
  console.log('Seed completed successfully.')
}

main()
  .catch((error) => {
    console.error('Seed failed:', error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
