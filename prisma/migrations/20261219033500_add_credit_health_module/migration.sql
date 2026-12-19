-- CreateEnum
CREATE TYPE "CreditHealthStatus" AS ENUM ('NEW', 'CONTACT_PENDING', 'CONTACTED', 'UNDER_REVIEW', 'GUIDANCE_PROVIDED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CreditHealthContactMethod" AS ENUM ('CALL', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "CreditHealthPaymentStatus" AS ENUM ('NOT_REQUIRED', 'PENDING', 'PAID', 'FAILED', 'REFUNDED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'CREDIT_HEALTH_REQUEST';
ALTER TYPE "NotificationType" ADD VALUE 'CREDIT_HEALTH_ASSIGNED';
ALTER TYPE "NotificationType" ADD VALUE 'CREDIT_HEALTH_UPDATED';

-- CreateTable
CREATE TABLE "CreditHealthService" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CreditHealthService_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreditHealthRequest" (
    "id" UUID NOT NULL,
    "referenceNumber" TEXT NOT NULL,
    "customerId" UUID NOT NULL,
    "serviceId" UUID NOT NULL,
    "serviceNameSnapshot" TEXT NOT NULL,
    "servicePriceSnapshot" INTEGER NOT NULL,
    "paymentStatus" "CreditHealthPaymentStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
    "assignedAdvisorId" UUID,
    "fullName" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "email" TEXT,
    "preferredContactMethod" "CreditHealthContactMethod" NOT NULL DEFAULT 'CALL',
    "preferredContactTime" TEXT,
    "customerDescription" TEXT NOT NULL,
    "consentAccepted" BOOLEAN NOT NULL DEFAULT false,
    "consentAcceptedAt" TIMESTAMP(3) NOT NULL,
    "status" "CreditHealthStatus" NOT NULL DEFAULT 'NEW',
    "advisorResponse" TEXT,
    "internalNotes" TEXT,
    "statusTimeline" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "CreditHealthRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CreditHealthService_slug_key" ON "CreditHealthService"("slug");

-- CreateIndex
CREATE INDEX "CreditHealthService_isActive_displayOrder_idx" ON "CreditHealthService"("isActive", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "CreditHealthRequest_referenceNumber_key" ON "CreditHealthRequest"("referenceNumber");

-- CreateIndex
CREATE INDEX "CreditHealthRequest_customerId_idx" ON "CreditHealthRequest"("customerId");

-- CreateIndex
CREATE INDEX "CreditHealthRequest_assignedAdvisorId_idx" ON "CreditHealthRequest"("assignedAdvisorId");

-- CreateIndex
CREATE INDEX "CreditHealthRequest_serviceId_idx" ON "CreditHealthRequest"("serviceId");

-- CreateIndex
CREATE INDEX "CreditHealthRequest_status_idx" ON "CreditHealthRequest"("status");

-- CreateIndex
CREATE INDEX "CreditHealthRequest_createdAt_idx" ON "CreditHealthRequest"("createdAt");

-- AddForeignKey
ALTER TABLE "CreditHealthRequest" ADD CONSTRAINT "CreditHealthRequest_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "CustomerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreditHealthRequest" ADD CONSTRAINT "CreditHealthRequest_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "CreditHealthService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreditHealthRequest" ADD CONSTRAINT "CreditHealthRequest_assignedAdvisorId_fkey" FOREIGN KEY ("assignedAdvisorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
