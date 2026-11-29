-- Section-based page builder. Pages without a row keep rendering their built-in default layout.
CREATE TABLE "PageLayout" (
    "key" TEXT NOT NULL,
    "draft" TEXT NOT NULL,
    "published" TEXT,
    "publishedAt" TIMESTAMP(3),
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PageLayout_pkey" PRIMARY KEY ("key")
);
