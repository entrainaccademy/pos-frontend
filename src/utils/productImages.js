/**
 * Resolves uploaded / custom food image URLs for NexPOS catalog and cart thumbnails,
 * falling back to a clean standard placeholder when no image is set or fails to load.
 */

const svgToDataUri = (svg) => `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;

export const STANDARD_PLACEHOLDER_IMAGE = svgToDataUri(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">
    <rect width="240" height="160" fill="#F8FAFC"/>
    <circle cx="120" cy="80" r="44" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="3"/>
    <circle cx="120" cy="80" r="30" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="2" stroke-dasharray="4 4"/>
    <path d="M98 62 v14 a6 6 0 0 0 12 0 v-14 M104 62 v36" fill="none" stroke="#94A3B8" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M136 62 c0 0 6 6 6 15 v21 M136 62 v36" fill="none" stroke="#94A3B8" stroke-width="2.5" stroke-linecap="round"/>
  </svg>
`);

export function isValidCustomImageUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.includes('images.unsplash.com')) return false;
  return (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/')
  );
}

export function getProductCustomImageUrl(product) {
  if (!product) return '';
  const candidates = [
    product.imageUrl,
    product.image,
    product.recipeImage,
    product.photo,
    product.thumbnail,
    product.image_url,
  ];
  for (const candidate of candidates) {
    if (isValidCustomImageUrl(candidate)) {
      return candidate.trim();
    }
  }
  return '';
}

/**
 * Returns the product's or linked recipe's uploaded image URL when valid,
 * or a clean standard placeholder when no image is available.
 */
export function getProductImageUrl(product) {
  const customUrl = getProductCustomImageUrl(product);
  if (customUrl) {
    return customUrl;
  }
  return STANDARD_PLACEHOLDER_IMAGE;
}
