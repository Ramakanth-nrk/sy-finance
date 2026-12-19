-- CreateEnum
CREATE TYPE "CallOutcome" AS ENUM ('CALL_CONNECTED', 'NO_ANSWER', 'BUSY', 'CUSTOMER_REQUESTED_CALLBACK', 'CUSTOMER_INTERESTED', 'CUSTOMER_NOT_INTERESTED', 'WRONG_NUMBER');

-- AlterEnum
ALTER TYPE "FollowUpStatus" ADD VALUE 'PENDING';

-- AlterTable
ALTER TABLE "Application" ADD COLUMN     "externalCollectionDate" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "FollowUp" ADD COLUMN     "callDateTime" TIMESTAMP(3),
ADD COLUMN     "callOutcome" "CallOutcome";
