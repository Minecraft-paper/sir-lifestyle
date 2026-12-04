import { categoryKey } from './catalogue-data.js?v=category-covers-1';

export const cataloguePath = '/catalogue/';
const droneCategories = ['drone', 'drones'];

const watches = {
  path: cataloguePath + 'watches/',
  title: 'Watches',
  description: 'Browse the watch collection from SIR Lifestyle.',
  categories: ['watches', 'watch'],
};
export const technologyPage = {
  path: cataloguePath + 'technology/',
  title: 'Technology',
  description: 'Browse drones, audio and other technology by category.',
  categories: ['technology', 'electronics', 'audio & accessories', 'earbuds', 'phones', 'laptops', 'computer peripherals', 'computer accessories', ...droneCategories],
};
export const dronesPage = {
  path: technologyPage.path + 'drones/',
  title: 'Drones',
  description: 'Browse drone listings from SIR Lifestyle.',
  categories: droneCategories,
  parent: technologyPage,
};

export const cataloguePages = [watches, technologyPage, dronesPage];
export const technologyPages = [technologyPage, dronesPage];

export function cataloguePageForPath(pathname) {
  const path = pathname.replace(/\/index\.html$/, '/').replace(/\/?$/, '/');
  return cataloguePages.find(page => page.path === path);
}

export function categoryMatchesPage(category, page) {
  return !page || page.categories.includes(categoryKey(category));
}

export function catalogueUrl(category = 'all', query = '', path = cataloguePath, sort = 'featured') {
  const params = new URLSearchParams();
  if (category !== 'all') params.set('category', category);
  if (query) params.set('q', query);
  if (sort !== 'featured') params.set('sort', sort);
  return path + (params.size ? '?' + params : '');
}

export function categoryHref(category) {
  const key = categoryKey(category);
  if (categoryMatchesPage(key, watches)) return watches.path;
  if (categoryMatchesPage(key, dronesPage)) return dronesPage.path;
  if (key === 'technology') return technologyPage.path;
  return catalogueUrl(category);
}
