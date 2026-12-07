import 'server-only';
import { z } from 'zod';
import { getProducts } from './data';
import { unitPrice } from './pricing';
import { shippingPrice } from './shipping';
import type { Product } from './types';

export const checkoutSchema = z.object({
  items: z.array(z.object({
    slug: z.string().min(1).max(120),
    color: z.string().max(60).nullable(),
    stems: z.string().max(60).nullable(),
    vase: z.string().max(120).nullable(),
    quantity: z.number().int().min(1).max(20),
  })).min(1).max(50),
  customer: z.object({
    email: z.string().email().max(200),
    phone: z.string().max(40).optional().default(''),
    newsletter: z.boolean().optional().default(false),
    first_name: z.string().min(1).max(80),
    last_name: z.string().min(1).max(80),
    street: z.string().max(160).optional().default(''),
    postal_code: z.string().max(16).optional().default(''),
    city: z.string().max(80).optional().default(''),
    country: z.enum(['NL', 'BE', 'LU', 'DE']),
    shipping: z.enum(['standaard', 'witte-handschoen', 'ophalen']),
  }),
  gift: z.object({ wrap: z.boolean(), message: z.string().max(240) }),
  promotion_code: z.string().max(80).nullable(),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export type PricedLine = {
  product: Product;
  vase: Product | null;
  color: string | null;
  stems: string | null;
  quantity: number;
  unit_price: number;
  description: string;
};

/** Prijzen worden altijd opnieuw op de server berekend uit de catalogus. */
export async function priceOrder(input: CheckoutInput) {
  const catalog = await getProducts();
  const lines: PricedLine[] = [];
  for (const it of input.items) {
    const product = catalog.find((p) => p.slug === it.slug);
    if (!product) throw new OrderError(`Een stuk in uw collectie is niet meer beschikbaar.`);
    if (product.stock < it.quantity) throw new OrderError(`${product.name} is niet meer in deze aantallen leverbaar.`);
    const vase = it.vase ? catalog.find((p) => p.slug === it.vase && product.pairs_with.includes(p.slug)) ?? null : null;
    if (it.vase && !vase) throw new OrderError(`De gekozen vaas bij ${product.name} is niet meer beschikbaar.`);
    if (vase && vase.stock < it.quantity) throw new OrderError(`${vase.name} is niet meer in deze aantallen leverbaar.`);
    if (it.color && !product.colors.some((c) => c.name === it.color)) throw new OrderError(`Kies opnieuw een kleur voor ${product.name}.`);
    if (it.stems && !product.stem_options?.some((o) => o.label === it.stems && o.available)) throw new OrderError(`Kies opnieuw het aantal stelen voor ${product.name}.`);
    lines.push({
      product, vase, color: it.color, stems: it.stems, quantity: it.quantity,
      unit_price: unitPrice(product, { stems: it.stems }, vase),
      description: [it.stems, it.color, vase ? `met ${vase.name}` : null].filter(Boolean).join(' · '),
    });
  }
  const subtotal = lines.reduce((n, l) => n + l.unit_price * l.quantity, 0);
  const shipping = shippingPrice(input.customer.shipping, subtotal);
  return { lines, subtotal, shipping };
}

export class OrderError extends Error {}
