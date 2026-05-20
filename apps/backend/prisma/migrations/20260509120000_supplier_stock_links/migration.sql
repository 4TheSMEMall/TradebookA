CREATE TABLE IF NOT EXISTS "supplier_stock_links" (
  "id" TEXT NOT NULL,
  "trader_id" TEXT NOT NULL,
  "supplier_id" TEXT NOT NULL,
  "stock_item_id" TEXT NOT NULL,
  "is_preferred" BOOLEAN NOT NULL DEFAULT false,
  "last_cost_price" DECIMAL(12,2),
  "note" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "supplier_stock_links_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "supplier_stock_links_supplier_id_stock_item_id_key"
  ON "supplier_stock_links"("supplier_id", "stock_item_id");

CREATE INDEX IF NOT EXISTS "supplier_stock_links_trader_id_supplier_id_idx"
  ON "supplier_stock_links"("trader_id", "supplier_id");

CREATE INDEX IF NOT EXISTS "supplier_stock_links_trader_id_stock_item_id_idx"
  ON "supplier_stock_links"("trader_id", "stock_item_id");

CREATE INDEX IF NOT EXISTS "supplier_stock_links_trader_id_stock_item_id_is_preferred_idx"
  ON "supplier_stock_links"("trader_id", "stock_item_id", "is_preferred");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'supplier_stock_links_trader_id_fkey'
  ) THEN
    ALTER TABLE "supplier_stock_links"
      ADD CONSTRAINT "supplier_stock_links_trader_id_fkey"
      FOREIGN KEY ("trader_id") REFERENCES "traders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'supplier_stock_links_supplier_id_fkey'
  ) THEN
    ALTER TABLE "supplier_stock_links"
      ADD CONSTRAINT "supplier_stock_links_supplier_id_fkey"
      FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'supplier_stock_links_stock_item_id_fkey'
  ) THEN
    ALTER TABLE "supplier_stock_links"
      ADD CONSTRAINT "supplier_stock_links_stock_item_id_fkey"
      FOREIGN KEY ("stock_item_id") REFERENCES "stock_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END$$;
