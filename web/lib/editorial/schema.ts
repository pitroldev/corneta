import { z } from "zod";
import {
  EDITORIAL_COLLECTIONS,
  EDITORIAL_ASSET_MAX_BYTES,
  EDITORIAL_CATEGORIES,
  EDITORIAL_CONTENT_ID_PATTERN,
  EDITORIAL_IMAGE_KINDS,
  EDITORIAL_IMAGE_LANGUAGES,
  EDITORIAL_IMAGE_RIGHTS,
  EDITORIAL_IMAGE_SOURCES,
  EDITORIAL_INTENTS,
  EDITORIAL_KINDS,
  EDITORIAL_LOCALES,
  EDITORIAL_ORIGINAL_ASSET_PATTERN,
  EDITORIAL_PUBLIC_ASSET_PATTERN,
  EDITORIAL_SOURCE_KINDS,
  LOWERCASE_ASCII_KEBAB_CASE_PATTERN,
  GUIDE_CATEGORIES,
  HELP_CATEGORIES,
  TRANSLATION_KEY_PATTERN,
} from "./constants";
import {
  hasUrlUserInfo,
  parseAbsoluteUrl,
  sensitiveQueryKeys,
} from "./url-security";
import { REVISION_DATE_PATTERN, revisionDay } from "./revision-date";

// YAML reads unquoted timestamps as Dates; keep any time so the format check rejects it.
const parseYamlDate = (value: unknown) => {
  if (!(value instanceof Date)) return value;
  const iso = value.toISOString();
  return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso;
};

function isRealDate(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value)
  );
}

export const isoDateSchema = z.preprocess(
  parseYamlDate,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "use a date in YYYY-MM-DD format")
    .refine(isRealDate, "use a real date"),
);

/** Review and update dates compare as strings, so a same-day time still orders after the day. */
export const revisionDateSchema = z.preprocess(
  parseYamlDate,
  z
    .string()
    .regex(
      REVISION_DATE_PATTERN,
      "use YYYY-MM-DD, or YYYY-MM-DDTHH:MM for another revision on the same day",
    )
    .refine((value) => isRealDate(revisionDay(value)), "use a real date"),
);

const httpsUrlSchema = z
  .url("use a valid absolute URL")
  .superRefine((value, context) => {
    const url = parseAbsoluteUrl(value);
    if (!url || url.protocol !== "https:") {
      context.addIssue({ code: "custom", message: "use HTTPS" });
      return;
    }
    if (hasUrlUserInfo(url)) {
      context.addIssue({
        code: "custom",
        message: "the URL cannot contain a username or password",
      });
    }
    const sensitiveKeys = sensitiveQueryKeys(url);
    if (sensitiveKeys.length > 0) {
      context.addIssue({
        code: "custom",
        message: `remove sensitive URL parameters: ${sensitiveKeys.join(", ")}`,
      });
    }
  });

const repositoryPathSchema = z
  .string()
  .min(1)
  .max(240)
  .refine((value) => !value.includes("\\"), "use forward slashes")
  .refine((value) => !value.startsWith("/"), "use a repository-relative path")
  .refine(
    (value) => !value.split("/").includes(".."),
    "the path cannot escape the repository",
  );

export const testedVersionSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    version: z.string().trim().min(1).max(80),
    environment: z.string().trim().min(2).max(120).optional(),
  })
  .strict();

export const editorialSourceSchema = z
  .object({
    title: z.string().trim().min(3).max(180),
    kind: z.enum(EDITORIAL_SOURCE_KINDS),
    url: httpsUrlSchema.optional(),
    repoPath: repositoryPathSchema.optional(),
    reviewedAt: revisionDateSchema.optional(),
  })
  .strict()
  .superRefine((source, context) => {
    if (!source.url && !source.repoPath) {
      context.addIssue({
        code: "custom",
        message: "provide url or repoPath",
        path: ["url"],
      });
    }
    if (source.url && source.repoPath) {
      context.addIssue({
        code: "custom",
        message: "use either url or repoPath, not both",
        path: ["url"],
      });
    }
  });

const percent = z.number().min(0).max(100);

/** Numbered marks drawn over a picture by the page, so the master stays clean. Their order is their number. */
const editorialImageMarksSchema = z
  .array(
    z
      .object({
        /** Left, top, width and height of what is being pointed at, in percent of the picture. */
        box: z.tuple([percent, percent, percent, percent]),
        /** Which side the number sits on, outside the box; "end" is inside, on the right. The top left corner when omitted. */
        at: z.enum(["left", "right", "top", "bottom", "end"]).optional(),
      })
      .strict(),
  )
  .min(1)
  .max(9);

const editorialImageBaseSchema = z
  .object({
    src: z
      .string()
      .regex(
        EDITORIAL_PUBLIC_ASSET_PATTERN,
        "use /images/editorial and lowercase ASCII kebab-case names; language requires human review",
      ),
    originalPath: z
      .string()
      .regex(
        EDITORIAL_ORIGINAL_ASSET_PATTERN,
        "use assets/originals and lowercase ASCII kebab-case names; language requires human review",
      ),
    baseName: z
      .string()
      .regex(
        LOWERCASE_ASCII_KEBAB_CASE_PATTERN,
        "use a lowercase ASCII kebab-case name; language requires human review",
      ),
    alt: z.string().trim().min(8).max(240),
    caption: z.string().trim().min(3).max(320).optional(),
    width: z.number().int().positive().max(10_000),
    height: z.number().int().positive().max(10_000),
    kind: z.enum(EDITORIAL_IMAGE_KINDS),
    source: z.enum(EDITORIAL_IMAGE_SOURCES),
    rights: z.enum(EDITORIAL_IMAGE_RIGHTS),
    language: z.enum(EDITORIAL_IMAGE_LANGUAGES),
    capturedAt: isoDateSchema.optional(),
    productVersion: z.string().trim().min(1).max(80).optional(),
    sourceVersion: z.string().trim().min(1).max(80).optional(),
    externalUiReviewedAt: isoDateSchema.optional(),
    generatedAt: isoDateSchema.optional(),
    generationModel: z.string().trim().min(2).max(120).optional(),
    marks: editorialImageMarksSchema.optional(),
  })
  .strict();

/** Articles cite an asset by baseName; its file, size and provenance come from assets/manifest.json. */
export const editorialImageReferenceSchema = editorialImageBaseSchema
  .pick({ baseName: true, alt: true, caption: true })
  .strict();

export const editorialImageSchema = editorialImageBaseSchema.superRefine(
  (image, context) => {
    const publicFileName = image.src.split("/").at(-1) ?? "";
    const publicBaseName = publicFileName.replace(/\.[^.]+$/, "");
    const originalFileName = image.originalPath.split("/").at(-1) ?? "";
    const originalBaseName = originalFileName.replace(/\.[^.]+$/, "");

    if (
      publicBaseName !== image.baseName ||
      originalBaseName !== image.baseName
    ) {
      context.addIssue({
        code: "custom",
        message: "baseName must match the original and public filenames",
        path: ["baseName"],
      });
    }

    if (image.kind === "screenshot" && !image.capturedAt) {
      context.addIssue({
        code: "custom",
        message: "screenshot requires capturedAt",
        path: ["capturedAt"],
      });
    }

    if (
      image.kind === "screenshot" &&
      image.source === "corneta" &&
      !image.productVersion
    ) {
      context.addIssue({
        code: "custom",
        message: "Corneta screenshot requires productVersion",
        path: ["productVersion"],
      });
    }

    if (
      image.kind === "screenshot" &&
      image.source === "obs" &&
      !image.sourceVersion
    ) {
      context.addIssue({
        code: "custom",
        message: "OBS screenshot requires sourceVersion",
        path: ["sourceVersion"],
      });
    }

    if (
      image.kind === "screenshot" &&
      ["obs", "twitch", "youtube", "kick"].includes(image.source) &&
      !image.externalUiReviewedAt
    ) {
      context.addIssue({
        code: "custom",
        message: "external screenshot requires externalUiReviewedAt",
        path: ["externalUiReviewedAt"],
      });
    }

    if (image.kind === "generated") {
      if (image.source !== "generated") {
        context.addIssue({
          code: "custom",
          message: "generated image must declare source: generated",
          path: ["source"],
        });
      }
      if (!image.generatedAt || !image.generationModel) {
        context.addIssue({
          code: "custom",
          message: "generated image requires generatedAt and generationModel",
          path: ["generationModel"],
        });
      }
    } else if (image.source === "generated") {
      context.addIssue({
        code: "custom",
        message: "source: generated requires kind: generated",
        path: ["source"],
      });
    }
  },
);

const identityShape = {
  contentId: z
    .string()
    .min(3)
    .max(64)
    .regex(
      EDITORIAL_CONTENT_ID_PATTERN,
      "use help_... or guide_... with lowercase letters, digits, and underscores",
    ),
  locale: z.enum(EDITORIAL_LOCALES),
  collection: z.enum(EDITORIAL_COLLECTIONS),
  kind: z.enum(EDITORIAL_KINDS),
  category: z.enum(EDITORIAL_CATEGORIES),
  slug: z
    .string()
    .max(100)
    .regex(
      LOWERCASE_ASCII_KEBAB_CASE_PATTERN,
      "use lowercase ASCII kebab-case; the catalog requires human approval of the English path",
    ),
  translationKey: z.string().max(100).regex(TRANSLATION_KEY_PATTERN).optional(),
};

// Reject common template markers; registry checks and human review establish
// attribution. A plausible name alone cannot prove authorship or review.
const editorialPersonNameSchema = z
  .string()
  .trim()
  .min(2)
  .max(100)
  .refine((value) => {
    const normalized = value
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ");
    return (
      !/[<>{}]/.test(value) &&
      !/^(?:todo|tbd|placeholder|change me|your name|author name|reviewer name|seu nome|nome do autor|nome da autora|nome do revisor|nome da revisora|nome da pessoa)$/.test(
        normalized,
      )
    );
  }, "provide the registered identity, not a placeholder");

const draftEditorialFrontmatterSchema = z
  .object({
    ...identityShape,
    status: z.literal("draft"),
    title: z.string().trim().min(8).max(140).optional(),
    description: z.string().trim().min(40).max(180).optional(),
    summary: z.string().trim().min(20).max(500).optional(),
    intent: z.enum(EDITORIAL_INTENTS).optional(),
    author: editorialPersonNameSchema.optional(),
    reviewedBy: editorialPersonNameSchema.optional(),
    publishedAt: isoDateSchema.optional(),
    updatedAt: revisionDateSchema.optional(),
    reviewedAt: revisionDateSchema.optional(),
    productVersion: z.string().trim().min(1).max(80).optional(),
    testedWith: z.array(testedVersionSchema).default([]),
    reviewIntervalDays: z.number().int().min(1).max(730).optional(),
    experimental: z.boolean().default(false),
    primaryQuery: z.string().trim().min(3).max(180).optional(),
    related: z
      .array(z.string().regex(EDITORIAL_CONTENT_ID_PATTERN))
      .default([]),
    sources: z.array(editorialSourceSchema).default([]),
    images: z.array(editorialImageReferenceSchema).default([]),
  })
  .strict();

export const publishedEditorialFrontmatterSchema = z
  .object({
    ...identityShape,
    status: z.literal("published"),
    title: z.string().trim().min(8).max(140),
    description: z.string().trim().min(40).max(180),
    summary: z.string().trim().min(20).max(500),
    intent: z.enum(EDITORIAL_INTENTS),
    author: editorialPersonNameSchema,
    reviewedBy: editorialPersonNameSchema,
    publishedAt: isoDateSchema,
    updatedAt: revisionDateSchema,
    reviewedAt: revisionDateSchema,
    productVersion: z.string().trim().min(1).max(80),
    testedWith: z.array(testedVersionSchema).min(1),
    reviewIntervalDays: z.number().int().min(1).max(730),
    experimental: z.boolean(),
    primaryQuery: z.string().trim().min(3).max(180),
    related: z.array(z.string().regex(EDITORIAL_CONTENT_ID_PATTERN)),
    sources: z.array(editorialSourceSchema).min(1),
    images: z.array(editorialImageReferenceSchema),
  })
  .strict();

export const editorialFrontmatterSchema = z
  .discriminatedUnion("status", [
    draftEditorialFrontmatterSchema,
    publishedEditorialFrontmatterSchema,
  ])
  .superRefine((frontmatter, context) => {
    const allowedCategories =
      frontmatter.collection === "help" ? HELP_CATEGORIES : GUIDE_CATEGORIES;

    if (
      !(allowedCategories as readonly string[]).includes(frontmatter.category)
    ) {
      context.addIssue({
        code: "custom",
        message: `invalid category for ${frontmatter.collection}`,
        path: ["category"],
      });
    }

    if (
      (frontmatter.collection === "help" &&
        !frontmatter.contentId.startsWith("help_")) ||
      (frontmatter.collection === "guides" &&
        !frontmatter.contentId.startsWith("guide_"))
    ) {
      context.addIssue({
        code: "custom",
        message: "the contentId prefix must match the collection",
        path: ["contentId"],
      });
    }

    const validKind =
      (frontmatter.collection === "help" &&
        ["help", "troubleshooting"].includes(frontmatter.kind)) ||
      (frontmatter.collection === "guides" &&
        ["guide", "comparison"].includes(frontmatter.kind));

    if (!validKind) {
      context.addIssue({
        code: "custom",
        message: `kind is incompatible with collection ${frontmatter.collection}`,
        path: ["kind"],
      });
    }

    if (
      frontmatter.kind === "comparison" &&
      frontmatter.reviewIntervalDays &&
      (frontmatter.reviewIntervalDays < 60 ||
        frontmatter.reviewIntervalDays > 90)
    ) {
      context.addIssue({
        code: "custom",
        message: "comparisons require a review interval between 60 and 90 days",
        path: ["reviewIntervalDays"],
      });
    }

    if (
      frontmatter.publishedAt &&
      frontmatter.updatedAt &&
      frontmatter.updatedAt < frontmatter.publishedAt
    ) {
      context.addIssue({
        code: "custom",
        message: "updatedAt cannot precede publishedAt",
        path: ["updatedAt"],
      });
    }

    if (
      frontmatter.updatedAt &&
      frontmatter.reviewedAt &&
      frontmatter.reviewedAt < frontmatter.updatedAt
    ) {
      context.addIssue({
        code: "custom",
        message: "reviewedAt cannot precede updatedAt",
        path: ["reviewedAt"],
      });
    }

    if (frontmatter.status === "published") {
      frontmatter.sources.forEach((source, index) => {
        if (!source.reviewedAt) {
          context.addIssue({
            code: "custom",
            message: "published content sources require reviewedAt",
            path: ["sources", index, "reviewedAt"],
          });
        }
        if (source.reviewedAt && source.reviewedAt > frontmatter.reviewedAt) {
          context.addIssue({
            code: "custom",
            message:
              "the source review cannot be later than the article review",
            path: ["sources", index, "reviewedAt"],
          });
        }
      });
    }

    const seenImages = new Set<string>();
    frontmatter.images.forEach((image, index) => {
      if (seenImages.has(image.baseName)) {
        context.addIssue({
          code: "custom",
          message: "the same asset was declared more than once",
          path: ["images", index, "baseName"],
        });
      }
      seenImages.add(image.baseName);
    });
  });

export const editorialAssetManifestEntrySchema = z
  .object({
    baseName: z.string().regex(LOWERCASE_ASCII_KEBAB_CASE_PATTERN),
    originalPath: z.string().regex(EDITORIAL_ORIGINAL_ASSET_PATTERN),
    derivatives: z
      .array(
        z
          .object({
            src: z.string().regex(EDITORIAL_PUBLIC_ASSET_PATTERN),
            width: z.number().int().positive().max(10_000),
            height: z.number().int().positive().max(10_000),
            bytes: z.number().int().positive().max(EDITORIAL_ASSET_MAX_BYTES),
          })
          .strict(),
      )
      .min(1),
    kind: z.enum(EDITORIAL_IMAGE_KINDS),
    source: z.enum(EDITORIAL_IMAGE_SOURCES),
    rights: z.enum(EDITORIAL_IMAGE_RIGHTS),
    language: z.enum(EDITORIAL_IMAGE_LANGUAGES),
    capturedAt: isoDateSchema.optional(),
    productVersion: z.string().trim().min(1).max(80).optional(),
    sourceVersion: z.string().trim().min(1).max(80).optional(),
    externalUiReviewedAt: isoDateSchema.optional(),
    generatedAt: isoDateSchema.optional(),
    generationModel: z.string().trim().min(2).max(120).optional(),
    marks: editorialImageMarksSchema.optional(),
  })
  .strict()
  .superRefine((entry, context) => {
    const originalBaseName = (
      entry.originalPath.split("/").at(-1) ?? ""
    ).replace(/\.[^.]+$/, "");
    if (originalBaseName !== entry.baseName) {
      context.addIssue({
        code: "custom",
        message: "baseName must match the master filename",
        path: ["originalPath"],
      });
    }
    entry.derivatives.forEach((derivative, index) => {
      const derivativeBaseName = (
        derivative.src.split("/").at(-1) ?? ""
      ).replace(/\.[^.]+$/, "");
      if (derivativeBaseName !== entry.baseName) {
        context.addIssue({
          code: "custom",
          message: "baseName must match the derivative filename",
          path: ["derivatives", index, "src"],
        });
      }
    });

    if (entry.kind === "screenshot" && !entry.capturedAt) {
      context.addIssue({
        code: "custom",
        message: "screenshot requires capturedAt",
        path: ["capturedAt"],
      });
    }
    if (
      entry.kind === "screenshot" &&
      entry.source === "corneta" &&
      !entry.productVersion
    ) {
      context.addIssue({
        code: "custom",
        message: "Corneta screenshot requires productVersion",
        path: ["productVersion"],
      });
    }
    if (
      entry.kind === "screenshot" &&
      entry.source === "obs" &&
      !entry.sourceVersion
    ) {
      context.addIssue({
        code: "custom",
        message: "OBS screenshot requires sourceVersion",
        path: ["sourceVersion"],
      });
    }
    if (
      entry.kind === "screenshot" &&
      ["obs", "twitch", "youtube", "kick"].includes(entry.source) &&
      !entry.externalUiReviewedAt
    ) {
      context.addIssue({
        code: "custom",
        message: "external screenshot requires externalUiReviewedAt",
        path: ["externalUiReviewedAt"],
      });
    }
    if (entry.kind === "generated") {
      if (entry.source !== "generated") {
        context.addIssue({
          code: "custom",
          message: "generated image must declare source: generated",
          path: ["source"],
        });
      }
      if (!entry.generatedAt || !entry.generationModel) {
        context.addIssue({
          code: "custom",
          message: "generated image requires generatedAt and generationModel",
          path: ["generationModel"],
        });
      }
    } else if (entry.source === "generated") {
      context.addIssue({
        code: "custom",
        message: "source: generated requires kind: generated",
        path: ["source"],
      });
    }
  });

export const editorialAssetManifestSchema = z
  .object({
    version: z.literal(1),
    assets: z.array(editorialAssetManifestEntrySchema),
  })
  .strict();

export const editorialPeopleRegistrySchema = z
  .object({
    version: z.literal(1),
    people: z
      .array(
        z
          .object({
            name: editorialPersonNameSchema,
            role: z.string().trim().min(2).max(120),
            type: z.enum(["person", "organization"]),
            url: httpsUrlSchema.optional(),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();
