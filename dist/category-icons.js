// Category artwork is decorative. The adjacent text supplies the accessible name.
const icons=new Map([
  ['watches','<path d="M24 16V6h16v10M24 48v10h16V48"/><circle cx="32" cy="32" r="20"/><path d="M32 18v3M32 43v3M18 32h3M43 32h3M23 26l9 6 10-11M52 28h4v8h-4"/>'],
  ['bags','<path d="M16 24h32l6 32H10l6-32ZM23 28V17a9 9 0 0 1 18 0v11"/><path d="M20 24v6M44 24v6"/>'],
  ['perfumes','<rect x="16" y="25" width="32" height="32" rx="3"/><path d="M23 25v-8h18v8M24 17V7h16v10"/><rect x="23" y="34" width="18" height="14" rx="1"/>'],
  ['earbuds','<path d="M25 28V17a7 7 0 1 0-7 7v8M39 28V17a7 7 0 1 1 7 7v8"/><path d="M20 16h3M41 16h3"/><rect x="11" y="36" width="42" height="23" rx="10"/><path d="M12 44h40"/><circle cx="32" cy="51" r="1"/>'],
  ['phones','<rect x="17" y="6" width="30" height="52" rx="5"/><circle cx="25" cy="15" r="3"/><circle cx="34" cy="15" r="3"/><circle cx="25" cy="24" r="3"/><path d="M28 52h8"/>'],
  ['laptops','<rect x="10" y="11" width="44" height="33" rx="3"/><path d="M10 49h44l7 8H3l7-8ZM25 49l-2 4h18l-2-4"/>'],
  ['jewellery','<path d="m22 14 5-7h10l5 7-10 11-10-11ZM22 14h20M27 7l5 18 5-18"/><circle cx="32" cy="43" r="18"/><circle cx="32" cy="43" r="13"/>'],
]);
const generic='<rect x="10" y="10" width="17" height="17" rx="3"/><rect x="37" y="10" width="17" height="17" rx="3"/><rect x="10" y="37" width="17" height="17" rx="3"/><rect x="37" y="37" width="17" height="17" rx="3"/>';
export const categoryIcon=name=>`<svg class="category-icon" viewBox="0 0 64 64" aria-hidden="true">${icons.get(String(name).toLowerCase())||generic}</svg>`;
