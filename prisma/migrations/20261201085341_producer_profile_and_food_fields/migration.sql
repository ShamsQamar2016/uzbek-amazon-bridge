-- AlterTable
ALTER TABLE "User" ADD COLUMN "bankAccount" TEXT;
ALTER TABLE "User" ADD COLUMN "bankMfo" TEXT;
ALTER TABLE "User" ADD COLUMN "bankName" TEXT;
ALTER TABLE "User" ADD COLUMN "fdaRegistration" TEXT;
ALTER TABLE "User" ADD COLUMN "taxId" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "adminNote" TEXT,
    "nameUz" TEXT NOT NULL,
    "descriptionUz" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "brand" TEXT,
    "materials" TEXT,
    "costUzs" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "weightKg" REAL NOT NULL,
    "lengthCm" REAL,
    "widthCm" REAL,
    "heightCm" REAL,
    "gtin" TEXT,
    "images" TEXT NOT NULL DEFAULT '[]',
    "lotNumber" TEXT,
    "expiryDate" DATETIME,
    "countryOfOrigin" TEXT NOT NULL DEFAULT 'UZ',
    "allergens" TEXT,
    "containsSulfites" BOOLEAN NOT NULL DEFAULT false,
    "titleEn" TEXT,
    "bulletsEn" TEXT,
    "descriptionEn" TEXT,
    "keywordsEn" TEXT,
    "productType" TEXT,
    "priceUsd" REAL,
    "sku" TEXT,
    "amazonStatus" TEXT,
    "amazonResponse" TEXT,
    "listedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Product_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Product" ("adminNote", "amazonResponse", "amazonStatus", "brand", "bulletsEn", "category", "costUzs", "createdAt", "descriptionEn", "descriptionUz", "gtin", "heightCm", "id", "images", "keywordsEn", "lengthCm", "listedAt", "materials", "nameUz", "ownerId", "priceUsd", "productType", "quantity", "sku", "status", "titleEn", "updatedAt", "weightKg", "widthCm") SELECT "adminNote", "amazonResponse", "amazonStatus", "brand", "bulletsEn", "category", "costUzs", "createdAt", "descriptionEn", "descriptionUz", "gtin", "heightCm", "id", "images", "keywordsEn", "lengthCm", "listedAt", "materials", "nameUz", "ownerId", "priceUsd", "productType", "quantity", "sku", "status", "titleEn", "updatedAt", "weightKg", "widthCm" FROM "Product";
DROP TABLE "Product";
ALTER TABLE "new_Product" RENAME TO "Product";
CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
