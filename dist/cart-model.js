export function cartLimit(product) {
  if(!product) return 0;
  // Unpriced listings can be saved for an enquiry; their stock is unconfirmed.
  if(product.price == null) return 99;
  return Math.min(99, Math.max(0, Math.floor(Number(product.stock) || 0)));
}

export function cartTotals(products, bag) {
  let subtotal = 0, pendingCount = 0;
  for(const [id, quantity] of Object.entries(bag)) {
    const product = products.find(item => item.id === id);
    if(!product || !Number.isInteger(quantity) || quantity <= 0) continue;
    const count = Math.min(quantity, cartLimit(product));
    if(product.price == null) pendingCount += count;
    else subtotal += product.price * count;
  }
  return {subtotal, pendingCount};
}
