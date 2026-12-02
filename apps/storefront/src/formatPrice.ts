export function formatPrice(
  price: { amount: number; currency: string; formatted?: string },
  locale = 'fr-FR',
) {
  if (price.formatted) return price.formatted;

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: price.currency,
  }).format(price.amount);
}
