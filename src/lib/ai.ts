import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod/v4";

// Ўзбекча товар маълумотидан Amazon (amazon.com, en_US) учун листинг тайёрлайди.
export const ListingDraftSchema = z.object({
  title: z.string().describe("Amazon product title, max ~150 characters"),
  bullets: z.array(z.string()).describe("Exactly 5 key feature bullet points"),
  description: z.string().describe("Product description, 1-3 short paragraphs"),
  keywords: z.string().describe("Backend search terms, space separated, under 250 bytes"),
  productType: z.string().describe("Best-guess Amazon SP-API product type, e.g. RUG, HOME_BED_AND_BATH, NUTS"),
  complianceNotes: z
    .array(z.string())
    .describe("Things the operator must check before listing (certifications, labeling, restricted category, FDA, etc.)"),
});
export type ListingDraft = z.infer<typeof ListingDraftSchema>;

const SYSTEM = `You prepare Amazon.com listings for products made in Uzbekistan.
The producer wrote the details in Uzbek (Cyrillic or Latin script) or Russian. Translate faithfully and write
for US shoppers in clear, natural English, following Amazon's style rules: no promotional claims
like "best" or "#1", no prices or shipping info in text, no claims the input does not support.
Mention "Made in Uzbekistan" and handmade/natural qualities only when the input supports it.
If a detail is missing, leave it out rather than inventing it. Use complianceNotes to flag what
the operator must verify (e.g. food items need FDA facility registration and English labels;
cosmetics need ingredient lists; children's products need CPC testing).`;

export interface ProductForAi {
  nameUz: string;
  descriptionUz: string;
  category: string;
  brand?: string | null;
  materials?: string | null;
  weightKg: number;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  countryOfOrigin?: string;
  allergens?: string | null;
  containsSulfites?: boolean;
  expiryDate?: Date | null;
}

export function aiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function draftListing(p: ProductForAi): Promise<ListingDraft> {
  const client = new Anthropic();
  const dims = [p.lengthCm, p.widthCm, p.heightCm].every((d) => d != null)
    ? `${p.lengthCm} x ${p.widthCm} x ${p.heightCm} cm`
    : "not given";

  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(ListingDraftSchema) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          `Name: ${p.nameUz}`,
          `Description: ${p.descriptionUz}`,
          `Category: ${p.category}`,
          `Brand: ${p.brand || "not given"}`,
          `Materials / ingredients: ${p.materials || "not given"}`,
          `Weight: ${p.weightKg} kg`,
          `Dimensions: ${dims}`,
          `Country of origin: ${p.countryOfOrigin || "UZ"}`,
          ...(p.allergens ? [`Allergens: ${p.allergens}`] : []),
          ...(p.containsSulfites ? ["Contains sulfites: yes"] : []),
          ...(p.expiryDate ? [`Best before: ${p.expiryDate.toISOString().slice(0, 10)}`] : []),
        ].join("\n"),
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("AI бу товар учун листинг тайёрлай олмади. Қўлда тўлдиринг.");
  }
  if (!response.parsed_output) {
    throw new Error(`AI жавоби тўлиқ эмас (stop_reason: ${response.stop_reason})`);
  }
  return response.parsed_output;
}
