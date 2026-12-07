/** Total in cents. `discount` is a percentage, for example 10 for 10% off. */
export function cartTotal(items, discount = 0) {
  const sum = items.reduce((t, item) => t + item.price, 0);
  return Math.round(sum - discount);
}
