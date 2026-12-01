-- CreateIndex
CREATE INDEX IF NOT EXISTS "items_status_type_createdAt_idx" ON "items"("status", "type", "createdAt" DESC);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "items_createdAt_idx" ON "items"("createdAt" DESC);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "items_blockId_status_idx" ON "items"("blockId", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "items_categoryId_status_idx" ON "items"("categoryId", "status");
