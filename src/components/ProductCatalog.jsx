import React, { useState, useMemo } from 'react';
import { getProductImageUrl } from '../utils/productImages';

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

  // Count how many of each item is currently in the cart
  const itemCountsInCart = useMemo(() => {
    const map = {};
    for (const item of cartItems) {
      const id = item.id || item._id;
      map[id] = (map[id] || 0) + item.quantity;
    }
    return map;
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
    <div className="flex flex-col gap-6">
      {/* Top Bar: Greeting & Search Bar matching screenshot */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Welcome, {cashierName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Discover whatever you need easily
          </p>
        </div>

        {/* Search Input & Action Tools */}
        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 md:w-72 sm:w-80 flex items-center bg-white rounded-2xl border border-slate-100 shadow-2xs px-3.5 py-2.5 transition-all focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/10">
            <svg
              className="w-4 h-4 text-slate-400 shrink-0 mr-2.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search product..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent text-xs sm:text-sm font-medium text-slate-800 outline-none placeholder:text-slate-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="cursor-pointer text-slate-400 hover:text-slate-700 text-xs px-1"
              >
                ✕
              </button>
            )}
          </div>

          {/* Filter / Quick Manage button */}
          {onOpenMenuManagement && (
            <button
              type="button"
              onClick={onOpenMenuManagement}
              className="cursor-pointer flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white border border-slate-100 shadow-2xs text-slate-500 hover:text-orange-500 hover:border-orange-200 transition-all active:scale-95"
              title="Menu Management"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Category Pills Row */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {categoryList.map((cat) => {
          const isSelected = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`cursor-pointer shrink-0 inline-flex items-center rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                isSelected
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Catalog Error Banner */}
      {loadError && (
        <div className="flex items-center justify-between rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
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
        <div className="flex h-72 items-center justify-center rounded-lg border border-slate-200 bg-white">
          <div className="flex flex-col items-center gap-2">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
            <p className="text-xs font-medium text-slate-500">Loading catalog items...</p>
          </div>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white py-12 text-center text-slate-400">
          <svg className="w-8 h-8 mx-auto text-slate-300 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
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
            className="mt-2.5 cursor-pointer rounded-md bg-orange-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-orange-600 shadow-xs"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
            }}
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 min-[440px]:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {filteredProducts.map((product) => {
            const pId = product.id || product._id;
            const qtyInCart = itemCountsInCart[pId] || 0;
            const isOutOfStock =
              product.isAvailable === false ||
              ((product.stockTracking || product.trackStock) && Number(product.stockQuantity) <= 0);
            const imageUrl = getProductImageUrl(product);

            return (
              <div
                key={pId}
                onClick={() => {
                  if (!isOutOfStock) onAddToCart(product);
                }}
                role="button"
                tabIndex={isOutOfStock ? -1 : 0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isOutOfStock) {
                    e.preventDefault();
                    onAddToCart(product);
                  }
                }}
                className={`group relative flex select-none flex-col justify-between rounded-lg bg-white p-3 border border-slate-200 shadow-2xs transition-colors hover:border-slate-300 ${
                  isOutOfStock
                    ? 'cursor-not-allowed opacity-75'
                    : 'cursor-pointer hover:bg-slate-50/40'
                }`}
              >
                {/* Photo container */}
                <div className="aspect-[4/3] w-full rounded-md overflow-hidden relative mb-2.5 bg-slate-100">
                  <img
                    src={imageUrl}
                    alt={product.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-200"
                  />

                  {/* Out of Stock Overlay */}
                  {isOutOfStock && (
                    <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center">
                      <span className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white shadow-xs">
                        Out of Stock
                      </span>
                    </div>
                  )}

                  {/* Quantity In Cart Indicator Badge */}
                  {qtyInCart > 0 && !isOutOfStock && (
                    <span className="absolute bottom-2 left-2 rounded bg-orange-500 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                      {qtyInCart} in order
                    </span>
                  )}
                </div>

                {/* Product Name & Description */}
                <div className="flex-1">
                  <h3 className="text-xs sm:text-sm font-semibold text-slate-900 line-clamp-1 group-hover:text-orange-600 transition-colors">
                    {product.name}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                    {product.description || 'Artisanal dessert handcrafted fresh daily.'}
                  </p>
                </div>

                {/* Price in ₹ */}
                <div className="mt-2.5 pt-2 flex items-baseline justify-between border-t border-slate-100">
                  <div className="flex items-baseline gap-1">
                    <span className="text-sm sm:text-base font-bold text-orange-600">
                      ₹{product.price}
                    </span>
                    <span className="text-[10px] font-medium text-slate-400">
                      / portion
                    </span>
                  </div>

                  {product.popular && (
                    <span className="text-[10px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                      Popular
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
