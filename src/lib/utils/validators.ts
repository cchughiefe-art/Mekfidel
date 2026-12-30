import { z } from "zod";

export const productSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  slug: z.string().optional(),
  description: z.string().min(10, "Description must be at least 10 characters"),
  category_id: z.string().uuid("Invalid category"),
  brand_id: z.string().uuid("Invalid brand"),
  price: z.coerce.number().positive("Price must be positive"),
  compare_price: z.preprocess(
    (value) => (value === "" ? null : value),
    z.coerce.number().nonnegative().optional().nullable(),
  ),
  stock: z.coerce.number().int().min(0, "Stock cannot be negative"),
  sku: z.string().min(2, "SKU is required"),
  warranty: z.string().default("No warranty"),
  availability: z.enum(["in_stock", "out_of_stock", "pre_order"]),
  features: z.array(z.string()).default([]),
  specifications: z.record(z.string(), z.string()).default({}),
  is_featured: z.boolean().default(false),
  is_active: z.boolean().default(true),
  seo_title: z.string().optional(),
  seo_description: z.string().optional(),
});

export const categorySchema = z.object({
  name: z.string().min(2, "Name is required"),
  description: z.string().optional(),
  parent_id: z.string().uuid().optional().nullable(),
  order: z.coerce.number().int().default(0),
  is_active: z.boolean().default(true),
});

export const brandSchema = z.object({
  name: z.string().min(2, "Name is required"),
  description: z.string().optional(),
  is_active: z.boolean().default(true),
});

/** Nigerian states (36 + FCT). "Abuja"/"FCT" are accepted aliases for the capital. */
export const NIGERIAN_STATES = [
  "Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno",
  "Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","Gombe","Imo","Jigawa",
  "Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger",
  "Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe",
  "Zamfara","Abuja",
] as const;

export function normalizeNigerianState(value: string): string | null {
  const wanted = value.trim().toLowerCase();
  if (wanted === "fct" || wanted === "federal capital territory") return "Abuja";
  return (
    NIGERIAN_STATES.find((state) => state.toLowerCase() === wanted) ?? null
  );
}

export const orderSchema = z.object({
  customer_name: z.string().trim().min(2, "Name is required").max(120),
  customer_phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{8,20}$/, "Valid phone is required"),
  customer_email: z
    .string()
    .trim()
    .email("Valid email is required")
    .max(254)
    .toLowerCase(),
  customer_address: z.string().trim().min(5, "Address is required").max(500),
  state: z
    .string()
    .trim()
    .max(60)
    .transform((value, ctx) => {
      const normalized = normalizeNigerianState(value);
      if (!normalized) {
        ctx.addIssue({
          code: "custom",
          message: "Choose a Nigerian state",
        });
        return z.NEVER;
      }
      return normalized;
    }),
  city: z.string().trim().min(2, "City is required").max(100),
  notes: z.string().max(2000).optional(),
  payment_method: z
    .enum(["bank_transfer", "cash_on_delivery", "pay_on_confirmation"])
    .default("pay_on_confirmation"),
});

export const orderItemSchema = z.object({
  product_id: z.string().uuid("Invalid product"),
  quantity: z.coerce.number().int().min(1).max(100),
  expected_price: z.number().finite().positive(),
});

/** Checkout abuse limits, enforced in POST /api/orders via request_limits. */
export const CHECKOUT_LIMITS = {
  ip: { limit: 5, seconds: 600 },
  email: { limit: 5, seconds: 3600 },
  phone: { limit: 5, seconds: 3600 },
  maxLines: 50,
  maxUnits: 200,
  maxUnitsPerProduct: 100,
} as const;

export const createOrderSchema = orderSchema
  .extend({
    items: z
      .array(orderItemSchema)
      .min(1, "Your cart is empty")
      .max(CHECKOUT_LIMITS.maxLines),
    // Honeypot: real customers leave this empty (hidden field in the cart).
    website: z.string().max(0, "Invalid order").optional(),
    // Required only when TURNSTILE_SECRET_KEY is configured server-side.
    turnstile_token: z.string().max(2048).optional(),
  })
  .superRefine((order, ctx) => {
    const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
    if (units > CHECKOUT_LIMITS.maxUnits)
      ctx.addIssue({
        code: "custom",
        path: ["items"],
        message: `Orders are limited to ${CHECKOUT_LIMITS.maxUnits} items. Contact the shop for bulk orders.`,
      });
    const perProduct = new Map<string, number>();
    for (const item of order.items)
      perProduct.set(
        item.product_id,
        (perProduct.get(item.product_id) || 0) + item.quantity,
      );
    if (
      [...perProduct.values()].some(
        (quantity) => quantity > CHECKOUT_LIMITS.maxUnitsPerProduct,
      )
    )
      ctx.addIssue({
        code: "custom",
        path: ["items"],
        message: `Orders are limited to ${CHECKOUT_LIMITS.maxUnitsPerProduct} units per product.`,
      });
  });

export const blogPostSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters"),
  content: z.string().min(50, "Content must be at least 50 characters"),
  excerpt: z.string().min(10, "Excerpt is required"),
  category: z.string().optional(),
  tags: z.array(z.string()).default([]),
  author: z.string().min(2, "Author is required"),
  is_published: z.boolean().default(false),
  seo_title: z.string().optional(),
  seo_description: z.string().optional(),
});

export const siteSettingsSchema = z.object({
  company_name: z.string().min(2),
  phone: z.string().min(8),
  whatsapp: z.string().min(8),
  email: z.string().email(),
  address: z.string().min(5),
  business_hours: z.string(),
  homepage_hero_title: z.string(),
  homepage_hero_subtitle: z.string(),
  about_text: z.string(),
  footer_text: z.string(),
  seo_title: z.string(),
  seo_description: z.string(),
  seo_keywords: z.string(),
  google_maps_embed: z.string().optional(),
  social_media: z.object({
    facebook: z.string().optional(),
    instagram: z.string().optional(),
    twitter: z.string().optional(),
    linkedin: z.string().optional(),
    youtube: z.string().optional(),
    tiktok: z.string().optional(),
  }),
});

export const contactFormSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Valid email is required"),
  phone: z.string().min(8, "Valid phone is required"),
  subject: z.string().min(5, "Subject is required"),
  message: z.string().min(10, "Message must be at least 10 characters"),
});

export const loginSchema = z.object({
  email: z.string().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const compatibilitySchema = z.object({
  brand: z.string().min(1, "Brand is required"),
  model: z.string().min(1, "Model is required"),
  series: z.string().optional(),
  screen_code: z.string().optional(),
  manufacturer_model: z.string().optional(),
  compatible_with: z.array(z.string()).default([]),
  notes: z.string().max(2000).optional(),
});
