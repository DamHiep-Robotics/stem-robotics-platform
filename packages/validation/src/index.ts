import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const clientPlatformSchema = z.enum(["web", "ios", "android"]);

export const scopeLevelSchema = z.enum(["own", "assigned_class", "branch", "org"]);

export const errorEnvelopeSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  details: z.unknown().optional(),
  request_id: z.string().min(1),
});

export const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().optional(),
});

export const optimisticVersionSchema = z.object({
  expected_version: z.number().int().positive(),
});

export const checkInRequestSchema = z
  .object({
    session_id: uuidSchema.optional(),
    training_participant_id: uuidSchema.optional(),
    location_id: uuidSchema.optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    accuracy_m: z.number().positive().max(100_000).optional(),
    is_mocked_flag: z.boolean().optional(),
    client_timestamp: z.string().datetime({ offset: true }).optional(),
  })
  .refine(
    (data) => Boolean(data.session_id) !== Boolean(data.training_participant_id),
    {
      message: "Exactly one of session_id or training_participant_id must be provided.",
    },
  );

export const availabilityBatchReviewSchema = z
  .object({
    review_scope: z.enum([
      "single_entry",
      "week",
      "month",
      "employee_month",
      "all_pending_in_scope",
    ]),
    decision: z.enum(["approve", "reject"]),
    reason: z.string().trim().min(1).max(1000).optional(),
    entry_ids: z.array(uuidSchema).optional(),
    branch_id: uuidSchema.optional(),
    employee_id: uuidSchema.optional(),
    period_start: z.string().date().optional(),
    period_end: z.string().date().optional(),
  })
  .refine(
    (data) => (data.decision === "reject" ? Boolean(data.reason?.length) : true),
    {
      message: "Reason is mandatory when rejecting availability.",
      path: ["reason"],
    },
  );

export const rolePermissionUpdateSchema = z.object({
  expected_version: z.number().int().positive(),
  reason: z.string().trim().min(3).max(1000),
  grants: z.array(
    z.object({
      permission_key: z.string().min(3).max(120),
      granted_scope: scopeLevelSchema,
    }),
  ),
});

export const appVersionPolicySchema = z.object({
  platform: z.enum(["ios", "android"]),
  min_supported_version: z.string().regex(/^\d+\.\d+\.\d+$/),
  latest_version: z.string().regex(/^\d+\.\d+\.\d+$/),
  update_mode: z.enum(["none", "soft", "force"]),
  store_url: z.string().url().nullable(),
  message: z.string().nullable(),
});
