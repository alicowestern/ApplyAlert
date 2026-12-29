-- AlterTable
ALTER TABLE "User" ADD COLUMN "googleId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");

-- The sign-in state is now shared by all providers. Its rows live for 10 minutes, so none are kept.
DELETE FROM "LinkedInLogin";
ALTER TABLE "LinkedInLogin" RENAME TO "SocialLogin";
ALTER TABLE "SocialLogin" RENAME CONSTRAINT "LinkedInLogin_pkey" TO "SocialLogin_pkey";
ALTER INDEX "LinkedInLogin_stateHash_key" RENAME TO "SocialLogin_stateHash_key";
ALTER INDEX "LinkedInLogin_codeHash_key" RENAME TO "SocialLogin_codeHash_key";
ALTER TABLE "SocialLogin" ADD COLUMN "provider" TEXT NOT NULL;
