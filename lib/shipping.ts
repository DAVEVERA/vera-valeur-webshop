import type { ShippingMethod } from './types';

export const FREE_SHIPPING_FROM = 25000;
export const STANDARD_SHIPPING = 995;

export const shippingMethods: { id: ShippingMethod; name: string; note: string; price: (subtotal: number) => number }[] = [
  { id: 'standaard', name: 'Standaard', note: '2–3 werkdagen', price: (s) => (s >= FREE_SHIPPING_FROM ? 0 : STANDARD_SHIPPING) },
  { id: 'witte-handschoen', name: 'Witte handschoen', note: 'Op afspraak bezorgd en geplaatst door ons atelier', price: () => 4500 },
  { id: 'ophalen', name: 'Ophalen in het atelier', note: 'Amsterdam · vanaf morgen', price: () => 0 },
];

export function shippingPrice(method: ShippingMethod, subtotal: number): number {
  return (shippingMethods.find((m) => m.id === method) ?? shippingMethods[0]).price(subtotal);
}
