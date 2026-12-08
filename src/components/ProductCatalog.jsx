import React, { useState, useMemo } from 'react';
import { getProductImageUrl, STANDARD_PLACEHOLDER_IMAGE } from '../utils/productImages';

export default function ProductCatalog({
  products = [],
  cartItems = [],
  onAddToCart,
  onOpenEditProduct,
  onOpenMenuManagement,
  isLoading = false,
  loadError = null,
  onRetryLoad,
  cashierName = 'Cashier',
}) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [variantModalProduct, setVariantModalProduct] = useState(null);

  // Count how many of each item (and per-variant + parent total) is currently in the cart
  const { itemCountsInCart, variantCountsInCart } = useMemo(() => {
    const parentMap = {};
    const variantMap = {};
    for (const item of cartItems) {
      const parentId = item.product || item.id || item._id;
      const lineId = item.id || item._id;
      const qty = Number(item.quantity || 1);
      parentMap[parentId] = (parentMap[parentId] || 0) + qty;
      if (lineId) {
        variantMap[lineId] = (variantMap[lineId] || 0) + qty;
      }
    }
    return { itemCountsInCart: parentMap, variantCountsInCart: variantMap };
  }, [cartItems]);

  // Dynamically compute available categories from products
  const categoryList = useMemo(() => {
    const set = new Set();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });

    const dynamic = Array.from(set);
    // Standard order with All at start
    const result = [{ id: 'All', label: 'All' }];
    dynamic.forEach((cat) => {
      result.push({
        id: cat,
        label: cat,
      });
    });
    return result;
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      if (product.isAvailable === false || product.status === 'Inactive' || product.isDeleted) {
        return false;
      }
      if (product.itemType === 'category' || product.isCategory === true) {
        return false;
      }
      const matchesCategory =
        selectedCategory === 'All' || product.category === selectedCategory;
      const matchesSearch =
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (product.description &&
          product.description.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  return (
    <div className="flex flex-col gap-2.5 w-full max-w-full min-w-0">
      {/* Compact Toolbar: Categories + Search + Quick Manage */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 w-full min-w-0">
        {/* Category Tabs */}
        <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto pb-0.5 sm:pb-0 scrollbar-none min-w-0 max-w-full">
          {categoryList.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`cursor-pointer shrink-0 inline-flex h-7 sm:h-9 lg:h-10 items-center rounded px-2.5 sm:px-3.5 text-[10px] sm:text-xs lg:text-sm font-medium transition-colors ${
                  isSelected
                    ? 'bg-orange-500 text-white'
                    : 'bg-slate-100 sm:bg-white text-slate-600 sm:text-slate-700 sm:border sm:border-slate-200 hover:bg-slate-200/70 sm:hover:bg-slate-50'
                }`}
              >
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search Input & Filter Action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 w-full sm:w-auto min-w-0">
          <div className="relative flex-1 sm:w-56 md:w-64 flex items-center bg-white rounded-md border border-slate-200 h-9 sm:h-10 px-2.5 sm:px-3 transition-colors focus-within:border-orange-500">
            <svg
              className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 shrink-0 mr-1.5 sm:mr-2"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search items..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-medium text-slate-800 outline-none placeholder:text-slate-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="cursor-pointer flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 text-xs shrink-0"
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </div>

          {onOpenMenuManagement && (
            <button
              type="button"
              onClick={onOpenMenuManagement}
              className="cursor-pointer flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-md bg-white border border-slate-200 text-slate-500 hover:text-orange-600 hover:border-orange-300 active:bg-orange-50 transition-colors"
              title="Menu Management"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Catalog Error Banner */}
      {loadError && (
        <div className="flex items-center justify-between rounded border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-800">
          <span>{loadError}</span>
          {onRetryLoad && (
            <button
              type="button"
              onClick={onRetryLoad}
              className="cursor-pointer font-medium text-amber-900 underline hover:text-amber-700"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Product Grid */}
      {isLoading ? (
        <div className="flex h-64 items-center justify-center rounded border border-slate-200 bg-white">
          <div className="flex flex-col items-center gap-2">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
            <p className="text-xs font-medium text-slate-500">Loading catalog items...</p>
          </div>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded border border-slate-200 bg-white py-10 text-center text-slate-400">
          <svg className="w-7 h-7 mx-auto text-slate-300 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <p className="text-xs font-medium text-slate-700">
            {searchQuery.trim()
              ? <>No items matching &ldquo;{searchQuery}&rdquo;</>
              : products.length === 0
                ? 'No menu items or recipes available yet'
                : 'No items in this category'}
          </p>
          <button
            type="button"
            className="mt-2.5 cursor-pointer h-10 rounded-md bg-orange-500 px-4 text-xs sm:text-sm font-medium text-white hover:bg-orange-600 active:bg-orange-700"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
            }}
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-1.5 sm:gap-2.5 w-full min-w-0">
          {filteredProducts.map((product) => {
            const pId = product.id || product._id;
            const qtyInCart = itemCountsInCart[pId] || 0;
            const isVariantProduct =
              product.itemType === 'variants' && Array.isArray(product.variants) && product.variants.length > 0;
            const trackStock = Boolean(product.stockTracking || product.trackStock);

            const isOutOfStock =
              product.isAvailable === false ||
              (isVariantProduct
                ? product.variants.every(
                    (v) => v.isAvailable === false || (trackStock && Number(v.stockQuantity ?? 0) <= 0)
                  )
                : trackStock && Number(product.stockQuantity) <= 0);

            const imageUrl = getProductImageUrl(product);
            const variantPrices = isVariantProduct
              ? product.variants.map((v) => Number(v.price || 0)).filter((x) => !isNaN(x))
              : [];
            const minPrice = variantPrices.length > 0 ? Math.min(...variantPrices) : Number(product.price || 0);
            const maxPrice = variantPrices.length > 0 ? Math.max(...variantPrices) : Number(product.price || 0);

            const handleProductClick = () => {
              if (isOutOfStock) return;
              if (isVariantProduct) {
                setVariantModalProduct(product);
              } else {
                onAddToCart(product);
              }
            };

            return (
              <div
                key={pId}
                onClick={handleProductClick}
                role="button"
                tabIndex={isOutOfStock ? -1 : 0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isOutOfStock) {
                    e.preventDefault();
                    handleProductClick();
                  }
                }}
                className={`group relative flex select-none flex-col justify-between rounded-md bg-white p-1.5 sm:p-2 border border-slate-200 transition-colors hover:border-orange-300 ${
                  isOutOfStock
                    ? 'cursor-not-allowed opacity-70'
                    : 'cursor-pointer hover:bg-slate-50/50'
                }`}
              >
                {/* Photo container */}
                <div className="h-14 sm:h-28 w-full rounded overflow-hidden relative mb-1 sm:mb-1.5 bg-slate-100">
                  <img
                    src={imageUrl}
                    alt={product.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      if (e.currentTarget.src !== STANDARD_PLACEHOLDER_IMAGE) {
                        e.currentTarget.src = STANDARD_PLACEHOLDER_IMAGE;
                      }
                    }}
                    className="w-full h-full object-cover"
                  />

                  {/* Popular Tag */}
                  {product.popular && !isOutOfStock && (
                    <span className="hidden sm:inline-block absolute top-1.5 left-1.5 rounded bg-amber-50/95 border border-amber-200 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                      Popular
                    </span>
                  )}

                  {/* Out of Stock Overlay */}
                  {isOutOfStock && (
                    <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center">
                      <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                        Out of Stock
                      </span>
                    </div>
                  )}

                  {/* Variant indicator */}
                  {isVariantProduct && !isOutOfStock && (
                    <span className="absolute top-1.5 right-1.5 rounded bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {product.variants.length} Variants
                    </span>
                  )}

                  {/* Quantity In Cart Indicator Badge */}
                  {qtyInCart > 0 && !isOutOfStock && (
                    <span className="absolute bottom-1.5 left-1.5 rounded bg-orange-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {qtyInCart} in order
                    </span>
                  )}
                </div>

                {/* Product Name & Optional Description */}
                <div className="flex-1 min-w-0">
                  <h3 className="text-[11px] sm:text-sm font-semibold text-slate-900 truncate leading-tight group-hover:text-orange-600">
                    {product.name}
                  </h3>
                  {product.description ? (
                    <p className="hidden sm:block mt-0.5 text-[11px] text-slate-500 line-clamp-1">
                      {product.description}
                    </p>
                  ) : product.category ? (
                    <p className="hidden sm:block mt-0.5 text-[11px] text-slate-400 truncate">
                      {product.category}
                    </p>
                  ) : null}
                </div>

                {/* Price in ₹ + Easy (+) Add Button */}
                <div className="mt-1 sm:mt-1.5 sm:pt-1.5 flex items-center justify-between gap-1 sm:border-t sm:border-slate-100">
                  <span className="text-[11px] sm:text-sm font-bold text-orange-600 tabular-nums truncate">
                    {isVariantProduct
                      ? minPrice === maxPrice
                        ? `₹${minPrice}`
                        : `₹${minPrice}–${maxPrice}`
                      : `₹${product.price}`}
                  </span>

                  <button
                    type="button"
                    disabled={isOutOfStock}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleProductClick();
                    }}
                    aria-label={`Add ${product.name}`}
                    className={`shrink-0 flex items-center justify-center rounded font-bold text-xs sm:text-base leading-none transition-colors h-7 w-7 sm:h-9 sm:w-9 lg:h-8 lg:w-8 ${
                      isOutOfStock
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-orange-500 text-white hover:bg-orange-600 active:bg-orange-700 cursor-pointer'
                    }`}
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Select Variant Modal */}
      {variantModalProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setVariantModalProduct(null)}
        >
          <div
            className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Select Variant</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {variantModalProduct.name}
                  {variantModalProduct.category ? ` • ${variantModalProduct.category}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVariantModalProduct(null)}
                className="cursor-pointer h-8 w-8 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 font-bold text-sm flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[60vh] overflow-y-auto">
              {(variantModalProduct.variants || []).map((v, idx) => {
                const parentId = variantModalProduct.id || variantModalProduct._id;
                const vKey = String(v._id || v.name || idx).replace(/\s+/g, '_');
                const cartLineId = `${parentId}__var__${vKey}`;
                const inCart = variantCountsInCart[cartLineId] || 0;
                const trackVarStock = Boolean(
                  variantModalProduct.stockTracking || variantModalProduct.trackStock !== false
                );
                const vStock = Number(v.stockQuantity ?? v.stock ?? 0);
                const vDisabled = v.isAvailable === false || (trackVarStock && vStock <= 0);

                return (
                  <button
                    key={cartLineId}
                    type="button"
                    disabled={vDisabled}
                    onClick={() => {
                      if (vDisabled) return;
                      onAddToCart({
                        ...variantModalProduct,
                        id: cartLineId,
                        product: parentId,
                        baseProductName: variantModalProduct.name,
                        name: `${variantModalProduct.name} - ${v.name}`,
                        variantId: v._id ? String(v._id) : '',
                        variantName: v.name,
                        variantSku: v.sku || '',
                        variant: v.name,
                        sku: v.sku || variantModalProduct.sku,
                        price: Number(v.price),
                        mrp: Number(v.mrp || v.price),
                        stockQuantity: vStock,
                      });
                      setVariantModalProduct(null);
                    }}
                    className={`rounded-lg border p-3.5 text-left transition-all flex flex-col justify-between gap-2 ${
                      vDisabled
                        ? 'border-slate-200 bg-slate-50 opacity-55 cursor-not-allowed'
                        : 'border-slate-200 bg-white hover:border-orange-500 hover:bg-orange-50/40 active:bg-orange-50 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{v.name}</span>
                      {inCart > 0 && (
                        <span className="rounded bg-orange-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {inCart} in cart
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-slate-100">
                      <span className="text-base font-black text-orange-600 tabular-nums">
                        ₹{Number(v.price)}
                      </span>
                      <span
                        className={`text-[10px] font-semibold ${
                          vDisabled ? 'text-rose-600' : 'text-slate-500'
                        }`}
                      >
                        {vDisabled ? 'Out of stock' : trackVarStock ? `${vStock} left` : 'In stock'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
