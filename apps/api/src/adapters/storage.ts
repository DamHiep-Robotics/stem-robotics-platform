/**
 * Storage Adapter boundary for Cloudflare R2 (ADR-005).
 * Bind @aws-sdk/client-s3 + @aws-sdk/s3-request-presigner in Phase 1 step 3.
 * Rules: private buckets only for sensitive docs/student photos/exports,
 * short-lived signed URLs, image compression + EXIF GPS stripping prior to put.
 */
export interface StorageAdapter {
  createSignedUploadUrl(params: {
    bucket: "public_cms" | "private_ops";
    objectKey: string;
    contentType: string;
    ttlSeconds: number;
  }): Promise<{ url: string; expiresAt: string }>;

  createSignedReadUrl(params: {
    bucket: "public_cms" | "private_ops";
    objectKey: string;
    ttlSeconds: number;
  }): Promise<{ url: string; expiresAt: string }>;

  deleteObject(params: {
    bucket: "public_cms" | "private_ops";
    objectKey: string;
  }): Promise<void>;
}
