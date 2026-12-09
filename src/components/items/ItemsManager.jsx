import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  toggleProductAvailability,
  deleteProduct,
  fetchRecipes,
  createRecipe,
  updateRecipe,
  toggleRecipeStatus,
  deleteRecipe,
  fetchMasterData,
  createCategory,
  createUnit,
  createBrand,
  createMenuConfig,
  toggleMenuConfigStatus,
  createModifierGroup,
  toggleModifierGroupStatus,
  deleteModifierGroup,
  createDiscountRule,
  toggleDiscountRuleStatus,
  deleteDiscountRule,
  savePriceBookEntry,
} from '../../services/api';
import { lazyWithRetry, LazyBoundary, TabLoadingFallback } from '../../utils/lazyWithRetry';
const AddItem = lazyWithRetry(() => import('./AddItem'), 'add_item_form');

const DEFAULT_STANDARD_UNITS = [
  { id: 'u_nos', name: 'NOS', uomCode: 'NOS', decimalPlaces: 0, status: 'Active' },
  { id: 'u_pcs', name: 'piece', uomCode: 'PCS', decimalPlaces: 0, status: 'Active' },
  { id: 'u_g', name: 'g', uomCode: 'GMS', decimalPlaces: 2, status: 'Active' },
  { id: 'u_kg', name: 'kg', uomCode: 'KGS', decimalPlaces: 3, status: 'Active' },
  { id: 'u_ml', name: 'ml', uomCode: 'ML', decimalPlaces: 2, status: 'Active' },
  { id: 'u_ltr', name: 'litre', uomCode: 'LTR', decimalPlaces: 3, status: 'Active' },
];

function normalizeRecipeUnit(unit) {
  const key = String(unit || '').trim().toLowerCase();
  if (['g', 'gm', 'gms', 'gram', 'grams'].includes(key)) return 'g';
  if (['kg', 'kgs', 'kilogram', 'kilograms'].includes(key)) return 'kg';
  if (['ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres'].includes(key)) return 'ml';
  if (['l', 'lt', 'ltr', 'ltrs', 'litre', 'litres', 'liter', 'liters'].includes(key)) return 'litre';
  return 'piece';
}

function getCompatibleRecipeUnits(invUnit) {
  const norm = normalizeRecipeUnit(invUnit);
  if (norm === 'g' || norm === 'kg') return ['g', 'kg'];
  if (norm === 'ml' || norm === 'litre') return ['ml', 'litre'];
  return ['piece'];
}

function convertRecipeQty(qty, fromUnit, toUnit) {
  const n = Number(qty) || 0;
  const f = normalizeRecipeUnit(fromUnit);
  const t = normalizeRecipeUnit(toUnit);
  if (f === t) return n;
  if (f === 'g' && t === 'kg') return n / 1000;
  if (f === 'kg' && t === 'g') return n * 1000;
  if (f === 'ml' && t === 'litre') return n / 1000;
  if (f === 'litre' && t === 'ml') return n * 1000;
  return n;
}

/**
 * ItemsManager
 * Implements the full Items module with all sub-pages:
 * 1. Items Catalog (Items)
 * 2. Categories
 * 3. Units
 * 4. Brands
 * 5. Price Book
 * 6. Menus
 * 7. Modifiers, Discounts, Recipes
 */
export default function ItemsManager({
  products = [],
  token,
  activeTab = 'items_all',
  onNavigateTab,
  onProductCreated,
  onProductUpdated,
  onRecipesChanged,
  userName = 'Kasim',
}) {
  // Success Notification Alert
  const [actionSuccessMsg, setActionSuccessMsg] = useState(null);
  const showToast = (msg) => {
    setActionSuccessMsg(msg);
    setTimeout(() => setActionSuccessMsg(null), 4000);
  };

  // Determine current active subview
  // 'items' | 'categories' | 'units' | 'brands' | 'pricebook' | 'menus' | 'modifier' | 'discounts' | 'recipes' | 'ai_import'
  const currentView = useMemo(() => {
    if (activeTab === 'items_categories') return 'categories';
    if (activeTab === 'items_units') return 'units';
    if (activeTab === 'items_brands') return 'brands';
    if (activeTab === 'items_pricebook') return 'pricebook';
    if (activeTab === 'items_menus') return 'menus';
    if (activeTab === 'items_modifier') return 'modifier';
    if (activeTab === 'items_discounts') return 'discounts';
    if (activeTab === 'items_recipes') return 'recipes';
    if (activeTab === 'items_ai_import') return 'ai_import';
    return 'items';
  }, [activeTab]);

  // =========================================================================
  // SHARED & PERSISTED STATE FOR SUB-SECTIONS
  // =========================================================================

  // Categories State (MongoDB-backed)
  const [customCategories, setCustomCategories] = useState([]);

  // Units State (Standard units merged with DB custom units)
  const [customUnits, setCustomUnits] = useState(DEFAULT_STANDARD_UNITS);

  // Brands State (MongoDB-backed)
  const [customBrands, setCustomBrands] = useState([]);

  // Menus State (MongoDB-backed)
  const [customMenus, setCustomMenus] = useState([]);

  // Price Book Custom Rates State: { [productId]: { price1, price2, saleRate, status, online } }
  const [priceBookRates, setPriceBookRates] = useState({});

  // Modifiers State (MongoDB-backed)
  const [customModifiers, setCustomModifiers] = useState([]);

  // Discounts & Charges State (MongoDB-backed)
  const [customDiscounts, setCustomDiscounts] = useState([]);

  // Load Master Data from MongoDB on mount / shop switch
  const loadMasterDataFromDb = useCallback(async () => {
    try {
      const data = await fetchMasterData(token);
      if (!data) return;
      setCustomCategories(Array.isArray(data.categories) ? data.categories : []);
      setCustomBrands(Array.isArray(data.brands) ? data.brands : []);
      setCustomMenus(Array.isArray(data.menus) ? data.menus : []);
      setCustomModifiers(Array.isArray(data.modifiers) ? data.modifiers : []);
      setCustomDiscounts(Array.isArray(data.discounts) ? data.discounts : []);
      if (data.priceBook && typeof data.priceBook === 'object') {
        setPriceBookRates(data.priceBook);
      }
      const dbUnits = Array.isArray(data.units) ? data.units : [];
      const seen = new Set(DEFAULT_STANDARD_UNITS.map((u) => u.name.toLowerCase()));
      const mergedUnits = [
        ...DEFAULT_STANDARD_UNITS,
        ...dbUnits.filter((u) => !seen.has(String(u.name || '').toLowerCase())),
      ];
      setCustomUnits(mergedUnits);
    } catch (err) {
      console.warn('Failed to load catalog master data:', err.message);
    }
  }, [token]);

  useEffect(() => {
    loadMasterDataFromDb();
  }, [loadMasterDataFromDb]);

  // Recipes State (Database-backed)
  const [customRecipes, setCustomRecipes] = useState([]);
  const [recipesLoading, setRecipesLoading] = useState(false);
  const [recipeError, setRecipeError] = useState('');

  const loadRecipesFromDb = useCallback(async () => {
    setRecipesLoading(true);
    setRecipeError('');
    try {
      const list = await fetchRecipes({}, token);
      setCustomRecipes(Array.isArray(list) ? list : []);
    } catch (err) {
      setRecipeError(err.message || 'Failed to load recipes from server');
    } finally {
      setRecipesLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadRecipesFromDb();
  }, [loadRecipesFromDb]);

  // =========================================================================
  // VIEW 1: ITEMS CATALOG STATE
  // =========================================================================
  const [itemsStatusFilter, setItemsStatusFilter] = useState('Active');
  const [itemsSearchTerm, setItemsSearchTerm] = useState('');
  const [itemsCategoryFilter, setItemsCategoryFilter] = useState('All');
  const [itemsViewMode, setItemsViewMode] = useState('table');
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [itemsCurrentPage, setItemsCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [showAiModal, setShowAiModal] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const [addForm, setAddForm] = useState({
    name: '',
    price: '',
    mrp: '',
    category: 'Dessert',
    sku: '',
    barcode: '',
    brand: 'best',
    uom: 'NOS',
    gstRate: '18%',
    stockQuantity: 50,
    lowStockAlert: 10,
    description: '',
  });

  const [aiMenuText, setAiMenuText] = useState('');
  const [isAiProcessing, setIsAiProcessing] = useState(false);
  const [freeImportsLeft, setFreeImportsLeft] = useState(5);
  const [csvText, setCsvText] = useState('');

  // Items stats
  const { totalItems, activeItemsCount, lowStockCount, outOfStockCount } = useMemo(() => {
    let active = 0;
    let low = 0;
    let out = 0;

    products.forEach((p) => {
      const isAvailable = p.isAvailable !== false;
      const stock = typeof p.stockQuantity === 'number' ? p.stockQuantity : 50;
      const alertThreshold = typeof p.lowStockAlert === 'number' ? p.lowStockAlert : 10;

      if (isAvailable && stock > 0) active++;
      if (stock > 0 && stock <= alertThreshold) low++;
      if (!isAvailable || stock === 0) out++;
    });

    return {
      totalItems: products.length,
      activeItemsCount: active,
      lowStockCount: low,
      outOfStockCount: out,
    };
  }, [products]);

  // Filtered items
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const isAvailable = p.isAvailable !== false;
      const stock = typeof p.stockQuantity === 'number' ? p.stockQuantity : 50;

      if (itemsStatusFilter === 'Active' && (!isAvailable || stock === 0)) return false;
      if (itemsStatusFilter === 'Inactive' && isAvailable && stock > 0) return false;
      if (itemsCategoryFilter !== 'All' && p.category !== itemsCategoryFilter) return false;

      if (itemsSearchTerm.trim()) {
        const query = itemsSearchTerm.toLowerCase();
        const matchesName = p.name?.toLowerCase().includes(query);
        const matchesSku = (p.sku || p.id || '').toString().toLowerCase().includes(query);
        const matchesBarcode = (p.barcode || '').toString().toLowerCase().includes(query);
        const matchesCat = p.category?.toLowerCase().includes(query);
        if (!matchesName && !matchesSku && !matchesBarcode && !matchesCat) return false;
      }

      return true;
    });
  }, [products, itemsStatusFilter, itemsCategoryFilter, itemsSearchTerm]);

  const paginatedProducts = useMemo(() => {
    const start = (itemsCurrentPage - 1) * itemsPerPage;
    return filteredProducts.slice(start, start + itemsPerPage);
  }, [filteredProducts, itemsCurrentPage, itemsPerPage]);

  const itemsTotalPages = Math.max(1, Math.ceil(filteredProducts.length / itemsPerPage));

  // Toggle in-stock
  const handleToggleStock = async (product) => {
    const prodId = product.id || product._id;
    setTogglingId(prodId);
    try {
      const updated = await toggleProductAvailability(prodId, token);
      if (onProductUpdated) onProductUpdated(updated);
      showToast(`${product.name} is now ${updated.isAvailable ? 'Active' : 'Inactive'}.`);
    } catch (err) {
      alert(err.message || 'Failed to toggle availability in database.');
    } finally {
      setTogglingId(null);
    }
  };

  // Add Item Submit
  const handleCreateItemSubmit = (e) => {
    e.preventDefault();
    if (!addForm.name.trim() || !addForm.price) {
      alert('Please enter Item Name and Price');
      return;
    }

    const priceNum = parseFloat(addForm.price);
    const mrpNum = addForm.mrp ? parseFloat(addForm.mrp) : Number((priceNum * 1.1).toFixed(2));
    const generatedSku = addForm.sku || `${1000 + products.length}`;

    const newProduct = {
      id: `prod_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      name: addForm.name.trim(),
      price: priceNum,
      mrp: mrpNum,
      category: addForm.category || 'Dessert',
      sku: generatedSku,
      barcode: addForm.barcode || '-',
      brand: addForm.brand || 'best',
      uom: addForm.uom || 'NOS',
      gst: addForm.gstRate ? `GST ${addForm.gstRate}` : 'GST 18%',
      stockQuantity: parseInt(addForm.stockQuantity, 10) || 50,
      lowStockAlert: parseInt(addForm.lowStockAlert, 10) || 10,
      isAvailable: true,
      description: addForm.description || '',
    };

    if (onProductCreated) onProductCreated(newProduct);
    setShowAddProductModal(false);
    setAddForm({
      name: '',
      price: '',
      mrp: '',
      category: 'Dessert',
      sku: '',
      barcode: '',
      brand: 'best',
      uom: 'NOS',
      gstRate: '18%',
      stockQuantity: 50,
      lowStockAlert: 10,
      description: '',
    });
    showToast(`Item "${newProduct.name}" created successfully!`);
  };

  // =========================================================================
  // VIEW 2: CATEGORIES STATE & MODAL (SCREENSHOT 1)
  // =========================================================================
  const [catStatusFilter, setCatStatusFilter] = useState('Active');
  const [catSearch, setCatSearch] = useState('');
  const [showAddCatModal, setShowAddCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatOrder, setNewCatOrder] = useState('1');

  // Compute category statistics from products
  const categoryStats = useMemo(() => {
    const map = {};
    customCategories.forEach((c) => {
      map[c.name.toLowerCase()] = {
        id: c.id,
        name: c.name,
        displayOrder: c.displayOrder,
        status: c.status,
        itemsCount: 0,
        stock: 0,
        stockValue: 0,
      };
    });

    products.forEach((p) => {
      const catKey = (p.category || 'no move').toLowerCase();
      if (!map[catKey]) {
        map[catKey] = {
          id: `cat_${catKey}`,
          name: p.category || 'no move',
          displayOrder: 10,
          status: 'Active',
          itemsCount: 0,
          stock: 0,
          stockValue: 0,
        };
      }
      map[catKey].itemsCount++;
      const stock = p.stockQuantity ?? 50;
      map[catKey].stock += stock;
      map[catKey].stockValue += (p.price || 0) * stock;
    });

    return Object.values(map);
  }, [customCategories, products]);

  const filteredCategories = useMemo(() => {
    return categoryStats.filter((c) => {
      if (catStatusFilter === 'Active' && c.status !== 'Active') return false;
      if (catStatusFilter === 'Inactive' && c.status === 'Active') return false;
      if (catSearch.trim() && !c.name.toLowerCase().includes(catSearch.toLowerCase())) return false;
      return true;
    });
  }, [categoryStats, catStatusFilter, catSearch]);

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      const saved = await createCategory(
        {
          name: newCatName.trim(),
          displayOrder: parseInt(newCatOrder, 10) || 1,
          status: 'Active',
        },
        token
      );
      setCustomCategories((prev) => [...prev, saved]);
      setShowAddCatModal(false);
      setNewCatName('');
      setNewCatOrder('1');
      showToast(`Category "${saved.name}" saved to database!`);
    } catch (err) {
      alert(err.message || 'Failed to create category');
    }
  };

  // =========================================================================
  // VIEW 3: UNITS STATE & MODAL (SCREENSHOT 2)
  // =========================================================================
  const [unitStatusFilter, setUnitStatusFilter] = useState('Active');
  const [unitSearch, setUnitSearch] = useState('');
  const [showAddUnitModal, setShowAddUnitModal] = useState(false);
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitCode, setNewUnitCode] = useState('');
  const [newUnitDecimals, setNewUnitDecimals] = useState('0');

  const filteredUnits = useMemo(() => {
    return customUnits.filter((u) => {
      if (unitStatusFilter === 'Active' && u.status !== 'Active') return false;
      if (unitStatusFilter === 'Inactive' && u.status === 'Active') return false;
      if (unitSearch.trim() && !u.name.toLowerCase().includes(unitSearch.toLowerCase())) return false;
      return true;
    });
  }, [customUnits, unitStatusFilter, unitSearch]);

  const handleCreateUnit = async (e) => {
    e.preventDefault();
    if (!newUnitName.trim()) return;
    try {
      const saved = await createUnit(
        {
          name: newUnitName.trim(),
          uomCode: (newUnitCode || newUnitName).trim().toUpperCase(),
          decimalPlaces: parseInt(newUnitDecimals, 10) || 0,
          status: 'Active',
        },
        token
      );
      setCustomUnits((prev) => [...prev, saved]);
      setShowAddUnitModal(false);
      setNewUnitName('');
      setNewUnitCode('');
      showToast(`Unit "${saved.name}" saved to database!`);
    } catch (err) {
      alert(err.message || 'Failed to create unit');
    }
  };

  // =========================================================================
  // VIEW 4: BRANDS STATE & MODAL (SCREENSHOT 3)
  // =========================================================================
  const [brandStatusFilter, setBrandStatusFilter] = useState('Active');
  const [brandSearch, setBrandSearch] = useState('');
  const [showAddBrandModal, setShowAddBrandModal] = useState(false);
  const [newBrandName, setNewBrandName] = useState('');

  const brandStats = useMemo(() => {
    return customBrands.map((b) => {
      let count = 0;
      let stock = 0;
      let val = 0;
      products.forEach((p) => {
        if ((p.brand || '').toLowerCase() === b.name.toLowerCase()) {
          count++;
          const s = p.stockQuantity ?? 50;
          stock += s;
          val += (p.price || 0) * s;
        }
      });
      return {
        ...b,
        itemsCount: count,
        stockUnits: stock,
        stockValue: val,
      };
    });
  }, [customBrands, products]);

  const filteredBrands = useMemo(() => {
    return brandStats.filter((b) => {
      if (brandStatusFilter === 'Active' && b.status !== 'Active') return false;
      if (brandStatusFilter === 'Inactive' && b.status === 'Active') return false;
      if (brandSearch.trim() && !b.name.toLowerCase().includes(brandSearch.toLowerCase())) return false;
      return true;
    });
  }, [brandStats, brandStatusFilter, brandSearch]);

  const handleCreateBrand = async (e) => {
    e.preventDefault();
    if (!newBrandName.trim()) return;
    try {
      const saved = await createBrand({ name: newBrandName.trim(), status: 'Active' }, token);
      setCustomBrands((prev) => [...prev, saved]);
      setShowAddBrandModal(false);
      setNewBrandName('');
      showToast(`Brand "${saved.name}" saved to database!`);
    } catch (err) {
      alert(err.message || 'Failed to create brand');
    }
  };

  // =========================================================================
  // VIEW 5: PRICE BOOK STATE (SCREENSHOT 4)
  // =========================================================================
  const [priceBookSearch, setPriceBookSearch] = useState('');
  const [priceBookStore, setPriceBookStore] = useState(`${userName}'s business`);
  const [priceBookCatFilter, setPriceBookCatFilter] = useState('All');
  const [selectedProductIds, setSelectedProductIds] = useState(new Set());

  const handlePriceChange = (prodId, field, value) => {
    setPriceBookRates((prev) => ({
      ...prev,
      [prodId]: {
        ...(prev[prodId] || {}),
        [field]: value,
      },
    }));
  };

  const handleSavePriceBookRate = async (p) => {
    const prodId = p.id || p._id;
    const rateData = priceBookRates[prodId];
    if (!rateData) return;

    try {
      const res = await savePriceBookEntry(prodId, rateData, token);
      if (res?.product && onProductUpdated) {
        onProductUpdated(res.product);
      } else if (rateData.saleRate !== undefined && onProductUpdated) {
        onProductUpdated({
          ...p,
          price: parseFloat(rateData.saleRate) || p.price,
        });
      }
      showToast(`Rates for "${p.name}" saved to database!`);
    } catch (err) {
      alert(err.message || 'Failed to save price book rate');
    }
  };

  // =========================================================================
  // VIEW 6: MENUS STATE (SCREENSHOT 5)
  // =========================================================================
  const [menuStatusFilter, setMenuStatusFilter] = useState('Active');
  const [menuSearch, setMenuSearch] = useState('');
  const [showAddMenuModal, setShowAddMenuModal] = useState(false);
  const [newMenuName, setNewMenuName] = useState('');
  const [newMenuChannels, setNewMenuChannels] = useState({
    delivery: true,
    takeaway: true,
    online: true,
  });

  const filteredMenus = useMemo(() => {
    return customMenus.filter((m) => {
      if (menuStatusFilter === 'Active' && m.status !== 'Active') return false;
      if (menuStatusFilter === 'Inactive' && m.status === 'Active') return false;
      if (menuSearch.trim() && !m.name.toLowerCase().includes(menuSearch.toLowerCase())) return false;
      return true;
    });
  }, [customMenus, menuStatusFilter, menuSearch]);

  const handleCreateMenu = async (e) => {
    e.preventDefault();
    if (!newMenuName.trim()) return;
    try {
      const saved = await createMenuConfig(
        {
          name: newMenuName.trim(),
          itemsCount: products.length,
          delivery: newMenuChannels.delivery,
          takeaway: newMenuChannels.takeaway,
          online: newMenuChannels.online,
        },
        token
      );
      setCustomMenus((prev) => [saved, ...prev]);
      setShowAddMenuModal(false);
      setNewMenuName('');
      showToast(`Menu "${saved.name}" saved to database!`);
    } catch (err) {
      alert(err.message || 'Failed to create menu');
    }
  };

  // =========================================================================
  // VIEW 7: MODIFIERS STATE & HANDLERS
  // =========================================================================
  const [modifierStatusFilter, setModifierStatusFilter] = useState('Active');
  const [modifierSearch, setModifierSearch] = useState('');
  const [showAddModifierModal, setShowAddModifierModal] = useState(false);
  const [newModGroup, setNewModGroup] = useState({
    name: '',
    required: false,
    minSelect: 0,
    maxSelect: 3,
    options: [
      { name: '', price: 0 },
      { name: '', price: 0 },
    ],
  });

  const filteredModifiers = useMemo(() => {
    return customModifiers.filter((m) => {
      if (modifierStatusFilter === 'Active' && m.status !== 'Active') return false;
      if (modifierStatusFilter === 'Inactive' && m.status === 'Active') return false;
      if (modifierSearch.trim() && !m.name.toLowerCase().includes(modifierSearch.toLowerCase())) return false;
      return true;
    });
  }, [customModifiers, modifierStatusFilter, modifierSearch]);

  const handleCreateModifierGroup = async (e) => {
    e.preventDefault();
    if (!newModGroup.name.trim()) return;
    const validOptions = newModGroup.options
      .filter((o) => o.name && o.name.trim())
      .map((o) => ({ name: o.name.trim(), price: Number(o.price) || 0 }));
    if (validOptions.length === 0) {
      alert('Please add at least one option to the modifier group.');
      return;
    }
    try {
      const saved = await createModifierGroup(
        {
          name: newModGroup.name.trim(),
          required: !!newModGroup.required,
          minSelect: Number(newModGroup.minSelect) || 0,
          maxSelect: Number(newModGroup.maxSelect) || validOptions.length,
          options: validOptions,
        },
        token
      );
      setCustomModifiers((prev) => [saved, ...prev]);
      setShowAddModifierModal(false);
      setNewModGroup({
        name: '',
        required: false,
        minSelect: 0,
        maxSelect: 3,
        options: [{ name: '', price: 0 }, { name: '', price: 0 }],
      });
      showToast(`Modifier Group "${saved.name}" saved to database!`);
    } catch (err) {
      alert(err.message || 'Failed to create modifier group');
    }
  };

  const handleToggleModifierStatus = async (id) => {
    try {
      const updated = await toggleModifierGroupStatus(id, token);
      setCustomModifiers((prev) => prev.map((m) => (String(m.id || m._id) === String(id) ? updated : m)));
      showToast('Modifier group status updated!');
    } catch (err) {
      alert(err.message || 'Failed to update modifier group');
    }
  };

  const handleDeleteModifier = async (id) => {
    if (!window.confirm('Delete this modifier group?')) return;
    try {
      await deleteModifierGroup(id, token);
      setCustomModifiers((prev) => prev.filter((m) => String(m.id || m._id) !== String(id)));
      showToast('Modifier group deleted.');
    } catch (err) {
      alert(err.message || 'Failed to delete modifier group');
    }
  };

  // =========================================================================
  // VIEW 8: DISCOUNT / CHARGES STATE & HANDLERS
  // =========================================================================
  const [discountStatusFilter, setDiscountStatusFilter] = useState('Active');
  const [discountTypeFilter, setDiscountTypeFilter] = useState('All');
  const [discountSearch, setDiscountSearch] = useState('');
  const [showAddDiscountModal, setShowAddDiscountModal] = useState(false);
  const [newDiscount, setNewDiscount] = useState({
    title: '',
    type: 'Discount',
    calculation: 'Percentage',
    value: 10,
    appliesTo: 'All Items',
    minOrderAmount: 0,
  });

  const filteredDiscounts = useMemo(() => {
    return customDiscounts.filter((d) => {
      if (discountStatusFilter === 'Active' && d.status !== 'Active') return false;
      if (discountStatusFilter === 'Inactive' && d.status === 'Active') return false;
      if (discountTypeFilter !== 'All' && d.type !== discountTypeFilter) return false;
      if (discountSearch.trim() && !d.title.toLowerCase().includes(discountSearch.toLowerCase())) return false;
      return true;
    });
  }, [customDiscounts, discountStatusFilter, discountTypeFilter, discountSearch]);

  const handleCreateDiscount = async (e) => {
    e.preventDefault();
    if (!newDiscount.title.trim()) return;
    try {
      const saved = await createDiscountRule(
        {
          title: newDiscount.title.trim(),
          type: newDiscount.type,
          calculation: newDiscount.calculation,
          value: Number(newDiscount.value) || 0,
          appliesTo: newDiscount.appliesTo || 'All Items',
          minOrderAmount: Number(newDiscount.minOrderAmount) || 0,
        },
        token
      );
      setCustomDiscounts((prev) => [saved, ...prev]);
      setShowAddDiscountModal(false);
      setNewDiscount({
        title: '',
        type: 'Discount',
        calculation: 'Percentage',
        value: 10,
        appliesTo: 'All Items',
        minOrderAmount: 0,
      });
      showToast(`${saved.type} "${saved.title}" saved to database!`);
    } catch (err) {
      alert(err.message || 'Failed to save rule');
    }
  };

  const handleToggleDiscountStatus = async (id) => {
    try {
      const updated = await toggleDiscountRuleStatus(id, token);
      setCustomDiscounts((prev) => prev.map((d) => (String(d.id || d._id) === String(id) ? updated : d)));
      showToast('Status updated!');
    } catch (err) {
      alert(err.message || 'Failed to update status');
    }
  };

  const handleDeleteDiscount = async (id) => {
    if (!window.confirm('Delete this discount/charge?')) return;
    try {
      await deleteDiscountRule(id, token);
      setCustomDiscounts((prev) => prev.filter((d) => String(d.id || d._id) !== String(id)));
      showToast('Record deleted.');
    } catch (err) {
      alert(err.message || 'Failed to delete record');
    }
  };

  // =========================================================================
  // VIEW 9: RECIPES STATE & HANDLERS
  // =========================================================================
  const [recipeCategoryFilter, setRecipeCategoryFilter] = useState('All');
  const [recipeSearch, setRecipeSearch] = useState('');
  const [showAddRecipeModal, setShowAddRecipeModal] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState(null);
  const [recipeSaving, setRecipeSaving] = useState(false);
  const [recipeModalError, setRecipeModalError] = useState('');

  const buildDefaultIngredientRow = useCallback(() => {
    const firstProd = products?.[0];
    if (!firstProd) {
      return { productId: '', ingredientName: '', quantity: 100, unit: 'g' };
    }
    const compatUnits = getCompatibleRecipeUnits(firstProd.unit || 'piece');
    return {
      productId: String(firstProd._id || firstProd.id),
      ingredientName: firstProd.name,
      quantity: compatUnits[0] === 'piece' ? 1 : 100,
      unit: compatUnits[0],
    };
  }, [products]);

  const [newRecipe, setNewRecipe] = useState({
    dishName: '',
    category: 'Main Course',
    sellingPrice: 150,
    image: '',
    instructions: '',
    status: 'Active',
    ingredients: [{ productId: '', ingredientName: '', quantity: 100, unit: 'g' }],
  });

  const openCreateRecipeModal = () => {
    setEditingRecipe(null);
    setRecipeModalError('');
    setNewRecipe({
      dishName: '',
      category: 'Main Course',
      sellingPrice: 150,
      image: '',
      instructions: '',
      status: 'Active',
      ingredients: [buildDefaultIngredientRow()],
    });
    setShowAddRecipeModal(true);
  };

  const openEditRecipeModal = (recipe) => {
    setEditingRecipe(recipe);
    setRecipeModalError('');
    const mappedIngs =
      Array.isArray(recipe.ingredients) && recipe.ingredients.length > 0
        ? recipe.ingredients.map((ing) => ({
            productId: String(ing.productId || ''),
            ingredientName: ing.ingredientName || ing.name || '',
            quantity: Number(ing.quantity ?? ing.qty ?? 1),
            unit: normalizeRecipeUnit(ing.unit || ing.uom || 'g'),
          }))
        : [buildDefaultIngredientRow()];

    setNewRecipe({
      dishName: recipe.dishName || '',
      category: recipe.category || 'Main Course',
      sellingPrice: Number(recipe.sellingPrice ?? 0),
      image: recipe.image || '',
      instructions: recipe.instructions || '',
      status: recipe.status === 'Inactive' ? 'Inactive' : 'Active',
      ingredients: mappedIngs,
    });
    setShowAddRecipeModal(true);
  };

  const recipeCategories = useMemo(() => {
    const set = new Set();
    customRecipes.forEach((r) => {
      if (r.category) set.add(r.category);
    });
    return ['All', ...Array.from(set)];
  }, [customRecipes]);

  const filteredRecipes = useMemo(() => {
    return customRecipes.filter((r) => {
      if (recipeCategoryFilter !== 'All' && r.category !== recipeCategoryFilter) return false;
      if (
        recipeSearch.trim() &&
        !String(r.dishName || '')
          .toLowerCase()
          .includes(recipeSearch.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [customRecipes, recipeCategoryFilter, recipeSearch]);

  const handleSaveRecipe = async (e) => {
    e.preventDefault();
    setRecipeModalError('');

    if (!newRecipe.dishName.trim()) {
      setRecipeModalError('Recipe name is required.');
      return;
    }

    const validIngredients = newRecipe.ingredients
      .filter((i) => i.productId && Number(i.quantity) > 0)
      .map((i) => {
        const prod = products.find((p) => String(p._id || p.id) === String(i.productId));
        return {
          productId: i.productId,
          ingredientName: prod?.name || i.ingredientName || '',
          quantity: Number(i.quantity),
          unit: normalizeRecipeUnit(i.unit || 'g'),
        };
      });

    if (validIngredients.length === 0) {
      setRecipeModalError('Please select at least one inventory ingredient with quantity greater than 0.');
      return;
    }

    setRecipeSaving(true);
    try {
      const payload = {
        dishName: newRecipe.dishName.trim(),
        category: String(newRecipe.category || 'Main Course').trim(),
        sellingPrice: Number(newRecipe.sellingPrice) || 0,
        image: String(newRecipe.image || '').trim(),
        instructions: String(newRecipe.instructions || '').trim(),
        status: newRecipe.status === 'Inactive' ? 'Inactive' : 'Active',
        ingredients: validIngredients,
      };

      if (editingRecipe) {
        const updated = await updateRecipe(editingRecipe._id || editingRecipe.id, payload, token);
        setCustomRecipes((prev) =>
          prev.map((r) =>
            String(r._id || r.id) === String(editingRecipe._id || editingRecipe.id) ? updated : r
          )
        );
        showToast(`Recipe "${updated.dishName}" updated.`);
      } else {
        const created = await createRecipe(payload, token);
        setCustomRecipes((prev) => [created, ...prev]);
        showToast(`Recipe "${created.dishName}" saved to database!`);
      }

      setShowAddRecipeModal(false);
      setEditingRecipe(null);
      try {
        window.dispatchEvent(new CustomEvent('laban_recipes_updated'));
      } catch {}
      if (onRecipesChanged) onRecipesChanged();
    } catch (err) {
      setRecipeModalError(err.message || 'Failed to save recipe.');
    } finally {
      setRecipeSaving(false);
    }
  };

  const handleToggleRecipeStatus = async (recipe) => {
    const id = recipe._id || recipe.id;
    const nextStatus = recipe.status === 'Active' ? 'Inactive' : 'Active';
    try {
      const updated = await toggleRecipeStatus(id, nextStatus, token);
      setCustomRecipes((prev) =>
        prev.map((r) => (String(r._id || r.id) === String(id) ? updated : r))
      );
      showToast(`Recipe "${updated.dishName}" marked as ${updated.status}.`);
      try {
        window.dispatchEvent(new CustomEvent('laban_recipes_updated'));
      } catch {}
      if (onRecipesChanged) onRecipesChanged();
    } catch (err) {
      showToast(`Error: ${err.message || 'Could not update recipe status'}`);
    }
  };

  const handleDeleteRecipe = async (recipe) => {
    const id = recipe._id || recipe.id;
    if (!window.confirm(`Delete recipe "${recipe.dishName}" permanently?`)) return;
    try {
      await deleteRecipe(id, token);
      setCustomRecipes((prev) => prev.filter((r) => String(r._id || r.id) !== String(id)));
      showToast(`Recipe "${recipe.dishName}" deleted.`);
      if (onRecipesChanged) onRecipesChanged();
    } catch (err) {
      showToast(`Error: ${err.message || 'Could not delete recipe'}`);
    }
  };

  // =========================================================================
  // VIEW 10: MENU IMPORT (AI) STATE & HANDLERS
  // =========================================================================
  const [aiMenuRawText, setAiMenuRawText] = useState('');
  const [extractedAiItems, setExtractedAiItems] = useState([]);
  const [isAiExtracting, setIsAiExtracting] = useState(false);

  const handleExtractAiMenu = () => {
    if (!aiMenuRawText.trim()) {
      alert('Please paste or enter some menu text to extract.');
      return;
    }
    setIsAiExtracting(true);
    setTimeout(() => {
      const lines = aiMenuRawText.split('\n').filter((l) => l.trim().length > 0);
      const parsed = lines.map((line, idx) => {
        const parts = line.split(/[-–|:]+/);
        const name = (parts[0] || `Menu Item ${idx + 1}`).trim();
        let price = 150;
        let desc = 'Freshly prepared item';
        let category = 'Dessert';

        for (let i = 1; i < parts.length; i++) {
          const pt = parts[i].trim();
          const numMatch = pt.match(/(\d+)/);
          if (numMatch && !pt.toLowerCase().includes('min') && !pt.toLowerCase().includes('piece')) {
            price = Number(numMatch[1]);
          } else if (pt.length > 3) {
            desc = pt;
          }
        }
        if (
          name.toLowerCase().includes('shake') ||
          name.toLowerCase().includes('latte') ||
          name.toLowerCase().includes('tea') ||
          name.toLowerCase().includes('coffee') ||
          name.toLowerCase().includes('drink') ||
          name.toLowerCase().includes('soda')
        ) {
          category = 'Drink';
        }
        return {
          id: `ai_${Date.now()}_${idx}`,
          name,
          category,
          price,
          mrp: Math.round(price * 1.15),
          foodType: 'Vegetarian',
          description: desc,
          confidence: Math.floor(95 + Math.random() * 5),
          status: 'Ready',
        };
      });

      setExtractedAiItems(parsed);
      setIsAiExtracting(false);
      setFreeImportsLeft((prev) => Math.max(0, prev - 1));
      showToast(`Successfully extracted ${parsed.length} items using AI OCR engine!`);
    }, 900);
  };

  const handleBulkImportAiItems = () => {
    if (extractedAiItems.length === 0) return;
    let count = 0;
    extractedAiItems.forEach((it) => {
      const newProd = {
        name: it.name,
        price: it.price,
        mrp: it.mrp,
        category: it.category,
        sku: `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
        isAvailable: true,
        trackStock: true,
        stockQuantity: 50,
        lowStockAlert: 10,
        description: it.description,
        icon: it.category === 'Drink' ? '🥤' : '🍰',
      };
      if (onProductCreated) {
        onProductCreated(newProd);
        count++;
      }
    });
    showToast(`Imported ${count || extractedAiItems.length} items directly to your Items catalog!`);
    if (onNavigateTab) {
      onNavigateTab('items_all', null, '/items');
    }
  };

  // Delete product handler
  const handleDeleteProduct = async (product) => {
    const prodId = product.id || product._id;
    if (!window.confirm(`Are you sure you want to delete "${product.name}"?`)) return;
    try {
      await deleteProduct(prodId, token);
      showToast(`Item "${product.name}" deleted successfully.`);
      if (onProductUpdated) {
        onProductUpdated({ ...product, _deleted: true });
      }
    } catch (err) {
      alert(err.message || 'Failed to delete product.');
    }
  };

  // Full-page Add / Edit New Item view matching user design
  if (showAddProductModal || editingProduct) {
    return (
      <LazyBoundary resetKey="add_item" fallback={<TabLoadingFallback />}>
        <AddItem
          token={token}
          editingItem={editingProduct}
          onClose={() => {
            setShowAddProductModal(false);
            setEditingProduct(null);
          }}
          onSaved={(savedProduct, isEdit) => {
            if (isEdit) {
              if (onProductUpdated) onProductUpdated(savedProduct);
              showToast(`Item "${savedProduct.name}" updated successfully!`);
            } else {
              if (onProductCreated) onProductCreated(savedProduct);
              showToast(`Item "${savedProduct.name}" created successfully!`);
            }
            loadMasterDataFromDb();
            setShowAddProductModal(false);
            setEditingProduct(null);
          }}
          onMasterDataChanged={loadMasterDataFromDb}
          existingCategories={customCategories}
          existingBrands={customBrands}
          existingUnits={customUnits}
          allProducts={products}
        />
      </LazyBoundary>
    );
  }

  return (
    <div className="space-y-5 antialiased">
      {/* Success Notification Alert */}
      {actionSuccessMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs font-bold text-emerald-800 flex items-center gap-2 shadow-2xs">
          <span>✓</span>
          <span>{actionSuccessMsg}</span>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 1: ITEMS CATALOG VIEW (SCREENSHOT 1 REFERENCED EARLIER)   */}
      {/* ============================================================== */}
      {currentView === 'items' && (
        <div className="space-y-4">
          {/* Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
            <div>
              <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                Items Catalog
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Manage your items, pricing, inventory stock, and sales channels.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCsvModal(true)}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <span>Import CSV</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab && onNavigateTab('items_ai_import', 'ai_import', '/menu-import')}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <span>Import from Menu</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAddProductModal(true)}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 hover:bg-orange-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs transition-colors"
              >
                <span>+ Add Item</span>
              </button>
            </div>
          </div>

          {/* 4 Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Items</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{totalItems}</div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Active Items</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">{activeItemsCount}</div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">Low Stock</div>
              <div className="text-xl font-bold text-amber-700 mt-1">{lowStockCount}</div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-rose-700 uppercase tracking-wider">Out of Stock</div>
              <div className="text-xl font-bold text-rose-700 mt-1">{outOfStockCount}</div>
            </div>
          </div>

          {/* Status Pills + Search Toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-xs">
            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md w-fit">
              <button
                type="button"
                onClick={() => setItemsStatusFilter('Active')}
                className={`cursor-pointer rounded px-3 py-1.5 text-xs font-medium transition-all ${
                  itemsStatusFilter === 'Active' ? 'bg-white text-slate-900 shadow-xs border border-slate-200 font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Active ({activeItemsCount})
              </button>
              <button
                type="button"
                onClick={() => setItemsStatusFilter('Inactive')}
                className={`cursor-pointer rounded px-3 py-1.5 text-xs font-medium transition-all ${
                  itemsStatusFilter === 'Inactive' ? 'bg-white text-slate-900 shadow-xs border border-slate-200 font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Inactive ({outOfStockCount})
              </button>
              <button
                type="button"
                onClick={() => setItemsStatusFilter('All')}
                className={`cursor-pointer rounded px-3 py-1.5 text-xs font-medium transition-all ${
                  itemsStatusFilter === 'All' ? 'bg-white text-slate-900 shadow-xs border border-slate-200 font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({totalItems})
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="text"
                value={itemsSearchTerm}
                onChange={(e) => setItemsSearchTerm(e.target.value)}
                placeholder="Name, SKU or barcode..."
                className="w-56 sm:w-64 h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
              />

              <button
                type="button"
                onClick={() => setItemsViewMode(itemsViewMode === 'table' ? 'grid' : 'table')}
                className="cursor-pointer inline-flex items-center justify-center h-8 w-8 rounded-md border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 transition-colors"
                title="Toggle Table/Grid"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <rect x="3" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="3" width="7" height="7" rx="1.5" />
                  <rect x="3" y="14" width="7" height="7" rx="1.5" />
                  <rect x="14" y="14" width="7" height="7" rx="1.5" />
                </svg>
              </button>
            </div>
          </div>

          {/* 16-Column Table */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full border-collapse text-left whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">ITEM</th>
                    <th className="py-3 px-3">SKU</th>
                    <th className="py-3 px-3">BARCODE</th>
                    <th className="py-3 px-3">ITEM1</th>
                    <th className="py-3 px-3">CATEGORY</th>
                    <th className="py-3 px-3">UOM</th>
                    <th className="py-3 px-3">CESS</th>
                    <th className="py-3 px-3">GST</th>
                    <th className="py-3 px-3">BRAND</th>
                    <th className="py-3 px-3">SERIAL NUMBER</th>
                    <th className="py-3 px-3">HSN/SAC</th>
                    <th className="py-3 px-3">MRP</th>
                    <th className="py-3 px-3">STOCKABLE</th>
                    <th className="py-3 px-3">SALABLE</th>
                    <th className="py-3 px-3">SELL ONLINE</th>
                    <th className="py-3 px-3">PRICE</th>
                    <th className="py-3 px-4 text-center">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {paginatedProducts.map((p) => {
                    const prodId = p.id || p._id;
                    const isAvailable = p.isAvailable !== false;
                    const stock = typeof p.stockQuantity === 'number' ? p.stockQuantity : 50;
                    return (
                      <tr key={prodId} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-slate-100 text-slate-600 font-bold text-sm flex items-center justify-center shrink-0 border border-slate-200/60">
                              {p.icon && p.icon !== '🍰' ? p.icon : p.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-slate-900 block truncate">{p.name}</span>
                                {p.itemType === 'variants' && Array.isArray(p.variants) && p.variants.length > 0 && (
                                  <span className="rounded bg-orange-50 border border-orange-200 px-1.5 py-0.2 text-[10px] font-bold text-orange-700 shrink-0">
                                    {p.variants.length} Variants
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {(p.category || 'Dessert').toLowerCase()} · {p.brand || 'best'} · #{p.sku || '1000'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-700">{p.sku || '1000'}</td>
                        <td className="py-3 px-3 text-slate-400">{p.barcode || '—'}</td>
                        <td className="py-3 px-3 text-slate-400">—</td>
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-orange-50 text-orange-600 border border-orange-200/50">
                            {p.category || 'no move'}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-600">{p.uom || 'NOS'}</td>
                        <td className="py-3 px-3 text-slate-500">None</td>
                        <td className="py-3 px-3 font-medium text-slate-600">{p.gst || 'GST 18%'}</td>
                        <td className="py-3 px-3 font-medium text-slate-700">{p.brand || 'best'}</td>
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500">✕ No</span>
                        </td>
                        <td className="py-3 px-3 text-slate-400">—</td>
                        <td className="py-3 px-3 font-semibold text-slate-700">{p.mrp || (p.price * 1.1).toFixed(2)}</td>
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">✓ Yes</span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">✓ Yes</span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500">✕ No</span>
                        </td>
                        <td className="py-3 px-3 font-black text-slate-900 text-sm">
                          {p.itemType === 'variants' && Array.isArray(p.variants) && p.variants.length > 0
                            ? (() => {
                                const prices = p.variants.map((v) => Number(v.price || 0)).filter((x) => !isNaN(x));
                                const minP = Math.min(...prices);
                                const maxP = Math.max(...prices);
                                return minP === maxP ? `₹${minP.toFixed(2)}` : `₹${minP.toFixed(0)}–₹${maxP.toFixed(0)}`;
                              })()
                            : `₹${p.price?.toFixed(2)}`}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleStock(p)}
                              disabled={togglingId === prodId}
                              title={isAvailable && stock > 0 ? 'Mark Inactive' : 'Mark Active'}
                              className={`cursor-pointer relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out ${
                                isAvailable && stock > 0 ? 'bg-emerald-500' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition duration-200 ease-in-out ${
                                  isAvailable && stock > 0 ? 'translate-x-4' : 'translate-x-1'
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingProduct(p)}
                              className="p-1 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                              title="Edit Item"
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                              </svg>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p)}
                              className="p-1 hover:bg-rose-50 rounded-lg text-rose-400 hover:text-rose-600 transition-colors cursor-pointer"
                              title="Delete Item"
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Showing 1-{paginatedProducts.length} of {filteredProducts.length} items</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={itemsCurrentPage <= 1}
                  onClick={() => setItemsCurrentPage((p) => Math.max(1, p - 1))}
                  className="h-7 w-7 rounded-lg border border-slate-200 flex items-center justify-center font-bold disabled:opacity-30"
                >
                  ‹
                </button>
                <span className="px-2 font-bold text-slate-700">{itemsCurrentPage}</span>
                <button
                  type="button"
                  disabled={itemsCurrentPage >= itemsTotalPages}
                  onClick={() => setItemsCurrentPage((p) => Math.min(itemsTotalPages, p + 1))}
                  className="h-7 w-7 rounded-lg border border-slate-200 flex items-center justify-center font-bold disabled:opacity-30"
                >
                  ›
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 2: CATEGORIES VIEW (SCREENSHOT 1: media_1795760343376_d02717f1) */}
      {/* ============================================================== */}
      {currentView === 'categories' && (
        <div className="space-y-5">
          {/* Breadcrumb & Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 mb-1">
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab('items_all', null, '/items')}
                  className="hover:text-slate-800 cursor-pointer"
                >
                  Items
                </button>
                <span>›</span>
                <span className="text-slate-700 font-bold">Categories</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Categories
              </h1>
              <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">
                Organize your items into categories and sub-sections.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddCatModal(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 hover:bg-orange-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs transition-colors self-start sm:self-auto"
            >
              <span className="text-sm font-bold">+</span>
              <span>New Category</span>
            </button>
          </div>

          {/* 3 Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Categories</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{categoryStats.length}</div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Active</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">
                {categoryStats.filter((c) => c.status === 'Active').length}
              </div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Inactive</div>
              <div className="text-xl font-bold text-slate-600 mt-1">
                {categoryStats.filter((c) => c.status !== 'Active').length}
              </div>
            </div>
          </div>

          {/* Filter Pills + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md border border-slate-200 w-fit">
              <button
                type="button"
                onClick={() => setCatStatusFilter('Active')}
                className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                  catStatusFilter === 'Active' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Active <span className="ml-1 opacity-80">{categoryStats.filter((c) => c.status === 'Active').length}</span>
              </button>
              <button
                type="button"
                onClick={() => setCatStatusFilter('Inactive')}
                className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                  catStatusFilter === 'Inactive' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Inactive <span className="ml-1 opacity-80">{categoryStats.filter((c) => c.status !== 'Active').length}</span>
              </button>
              <button
                type="button"
                onClick={() => setCatStatusFilter('All')}
                className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                  catStatusFilter === 'All' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All <span className="ml-1 opacity-80">{categoryStats.length}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <svg className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  value={catSearch}
                  onChange={(e) => setCatSearch(e.target.value)}
                  placeholder="Search categories..."
                  className="w-56 sm:w-64 h-8 rounded-md border border-slate-300 bg-white pl-8 pr-3 text-xs font-medium text-slate-800 placeholder-slate-400 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <button
                type="button"
                onClick={() => showToast('Categories catalog exported!')}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white h-8 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <svg className="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>Export</span>
              </button>
            </div>
          </div>

          {/* Categories Table */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full border-collapse text-left whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-2.5 px-3">CATEGORY</th>
                    <th className="py-3 px-4">ITEMS</th>
                    <th className="py-3 px-4">STOCK</th>
                    <th className="py-3 px-4">STOCK VALUE</th>
                    <th className="py-3 px-4">DISPLAY ORDER</th>
                    <th className="py-3 px-4">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredCategories.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-slate-100 text-slate-600 font-bold text-sm flex items-center justify-center shrink-0 border border-slate-200/60">
                            {c.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-bold text-slate-900">{c.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-700">{c.itemsCount}</td>
                      <td className="py-3 px-4 font-medium text-slate-600">{c.stock.toFixed(2)}</td>
                      <td className="py-3 px-4 font-black text-slate-900">₹{c.stockValue.toFixed(2)}</td>
                      <td className="py-3 px-4 font-semibold text-slate-600">{c.displayOrder}</td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                          ✓ Active
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 3: UNITS VIEW (SCREENSHOT 2: media_1795760362609_6a1f18df) */}
      {/* ============================================================== */}
      {currentView === 'units' && (
        <div className="space-y-5">
          {/* Breadcrumb & Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 mb-1">
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab('items_all', null, '/items')}
                  className="hover:text-slate-800 cursor-pointer"
                >
                  Items
                </button>
                <span>›</span>
                <span className="text-slate-700 font-bold">Units</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Units
              </h1>
              <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">
                Manage units used for items, KG, PCS, LTR, etc.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddUnitModal(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#0B1528] px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-slate-800 active:scale-95 transition-all self-start sm:self-auto"
            >
              <span className="text-sm font-bold">+</span>
              <span>New Unit</span>
            </button>
          </div>

          {/* 3 Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-2xs flex items-center gap-4">
              <div className="h-11 w-11 rounded-full bg-blue-50 text-blue-500 flex items-center justify-center text-lg shrink-0">
                ⬡
              </div>
              <div>
                <div className="text-xs font-medium text-slate-400">Total Units</div>
                <div className="text-2xl font-black text-slate-900 leading-tight mt-0.5">{customUnits.length}</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-2xs flex items-center gap-4">
              <div className="h-11 w-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center text-base shrink-0">
                ✓
              </div>
              <div>
                <div className="text-xs font-medium text-slate-400">Active</div>
                <div className="text-2xl font-black text-slate-900 leading-tight mt-0.5">
                  {customUnits.filter((u) => u.status === 'Active').length}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-2xs flex items-center gap-4">
              <div className="h-11 w-11 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center text-base shrink-0">
                ✕
              </div>
              <div>
                <div className="text-xs font-medium text-slate-400">Inactive</div>
                <div className="text-2xl font-black text-slate-900 leading-tight mt-0.5">
                  {customUnits.filter((u) => u.status !== 'Active').length}
                </div>
              </div>
            </div>
          </div>

          {/* Filter Pills + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="inline-flex items-center gap-1 p-1 bg-white rounded-full border border-slate-200/80 shadow-2xs w-fit">
              <button
                type="button"
                onClick={() => setUnitStatusFilter('Active')}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                  unitStatusFilter === 'Active' ? 'bg-[#0B1528] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Active <span className="ml-1 opacity-80">{customUnits.filter((u) => u.status === 'Active').length}</span>
              </button>
              <button
                type="button"
                onClick={() => setUnitStatusFilter('Inactive')}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                  unitStatusFilter === 'Inactive' ? 'bg-[#0B1528] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Inactive <span className="ml-1 opacity-80">{customUnits.filter((u) => u.status !== 'Active').length}</span>
              </button>
              <button
                type="button"
                onClick={() => setUnitStatusFilter('All')}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                  unitStatusFilter === 'All' ? 'bg-[#0B1528] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All <span className="ml-1 opacity-80">{customUnits.length}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <svg className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  value={unitSearch}
                  onChange={(e) => setUnitSearch(e.target.value)}
                  placeholder="Search units..."
                  className="w-56 sm:w-64 h-8 rounded-md border border-slate-300 bg-white pl-8 pr-3 text-xs font-medium text-slate-800 placeholder-slate-400 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <button
                type="button"
                onClick={() => showToast('Units exported!')}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white h-8 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <svg className="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>Export</span>
              </button>
            </div>
          </div>

          {/* Units Table */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full border-collapse text-left whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-2.5 px-3">UNIT NAME</th>
                    <th className="py-2.5 px-3">UOM CODE</th>
                    <th className="py-2.5 px-3">DECIMAL PLACES</th>
                    <th className="py-2.5 px-3">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredUnits.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-900">{u.name}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                          {u.uomCode}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-600">{u.decimalPlaces}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Active
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 4: BRANDS VIEW (SCREENSHOT 3: media_1795760377142_5fcf445e) */}
      {/* ============================================================== */}
      {currentView === 'brands' && (
        <div className="space-y-5">
          {/* Breadcrumb & Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 mb-1">
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab('items_all', null, '/items')}
                  className="hover:text-slate-800 cursor-pointer"
                >
                  Items
                </button>
                <span>›</span>
                <span className="text-slate-700 font-bold">Brands</span>
              </div>
              <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                Brands
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Manage your product brands and manufacturers.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddBrandModal(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 hover:bg-orange-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs transition-colors self-start sm:self-auto"
            >
              <span className="text-sm font-bold">+</span>
              <span>New Brand</span>
            </button>
          </div>

          {/* 3 Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Brands</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{customBrands.length}</div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Active</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">
                {customBrands.filter((b) => b.status === 'Active').length}
              </div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Inactive</div>
              <div className="text-xl font-bold text-slate-600 mt-1">
                {customBrands.filter((b) => b.status !== 'Active').length}
              </div>
            </div>
          </div>

          {/* Filter Pills + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md border border-slate-200 w-fit">
              <button
                type="button"
                onClick={() => setBrandStatusFilter('Active')}
                className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                  brandStatusFilter === 'Active' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Active <span className="ml-1 opacity-80">{customBrands.filter((b) => b.status === 'Active').length}</span>
              </button>
              <button
                type="button"
                onClick={() => setBrandStatusFilter('Inactive')}
                className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                  brandStatusFilter === 'Inactive' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Inactive <span className="ml-1 opacity-80">{customBrands.filter((b) => b.status !== 'Active').length}</span>
              </button>
              <button
                type="button"
                onClick={() => setBrandStatusFilter('All')}
                className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                  brandStatusFilter === 'All' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All <span className="ml-1 opacity-80">{customBrands.length}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <svg className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  value={brandSearch}
                  onChange={(e) => setBrandSearch(e.target.value)}
                  placeholder="Search brands..."
                  className="w-56 sm:w-64 h-8 rounded-md border border-slate-300 bg-white pl-8 pr-3 text-xs font-medium text-slate-800 placeholder-slate-400 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <button
                type="button"
                onClick={() => showToast('Brands exported!')}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white h-8 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <svg className="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>Export</span>
              </button>
            </div>
          </div>

          {/* Brands Table */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full border-collapse text-left whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">BRAND</th>
                    <th className="py-3 px-4">ITEMS</th>
                    <th className="py-3 px-4">STOCK</th>
                    <th className="py-3 px-4">STOCK VALUE</th>
                    <th className="py-3 px-4">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredBrands.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`h-10 w-10 rounded-xl font-bold text-sm flex items-center justify-center shrink-0 border ${
                            b.name === 'None' ? 'bg-slate-100 text-slate-400 border-slate-200' : 'bg-purple-50 text-purple-700 border-purple-200/60'
                          }`}>
                            {b.name === 'None' ? '—' : b.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 block">{b.name}</span>
                            {b.subtitle && <span className="text-[11px] text-slate-400">{b.subtitle}</span>}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-700">{b.itemsCount}</td>
                      <td className="py-3 px-4 font-medium text-slate-600">{b.stockUnits} units</td>
                      <td className="py-3 px-4 font-black text-slate-900">₹{b.stockValue.toFixed(2)}</td>
                      <td className="py-3 px-4">
                        {b.status === 'Active' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                            ✓ Active
                          </span>
                        ) : (
                          <span className="text-slate-400 font-bold">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 5: PRICE BOOK VIEW (SCREENSHOT 4: media_1795760412423_cf6cbb7a) */}
      {/* ============================================================== */}
      {currentView === 'pricebook' && (
        <div className="space-y-5">
          {/* Breadcrumb & Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 mb-1">
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab('items_all', null, '/items')}
                  className="hover:text-slate-800 cursor-pointer"
                >
                  Items
                </button>
                <span>›</span>
                <span className="text-slate-700 font-bold">Price Book</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Price Book
              </h1>
              <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">
                Manage per-store item prices, tiered rates, and online availability.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => showToast('Price Book Settings')}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 transition-all"
              >
                <svg className="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                </svg>
                <span>Settings</span>
              </button>

              <button
                type="button"
                onClick={() => showToast('Price Book exported!')}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 transition-all"
              >
                <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
                <span>Export</span>
              </button>
            </div>
          </div>

          {/* Filters Bar: Search + Store Pill + Category Pill + Menus Pill */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <svg className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={priceBookSearch}
                onChange={(e) => setPriceBookSearch(e.target.value)}
                placeholder="Search items, SKU, bar..."
                className="w-56 sm:w-64 h-8 rounded-md border border-slate-300 bg-white pl-8 pr-3 text-xs font-medium text-slate-800 placeholder-slate-400 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 h-8 text-xs font-medium text-slate-700">
              <span>{priceBookStore}</span>
              <span className="text-slate-400 text-[10px]">▼</span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 h-8 text-xs font-medium text-slate-700">
              <span>All Categories</span>
              <span className="text-slate-400 text-[10px]">▼</span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 h-8 text-xs font-medium text-slate-700">
              <span>All Menus</span>
              <span className="text-slate-400 text-[10px]">▼</span>
            </div>
          </div>

          {/* Price Book Table */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full border-collapse text-left whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4 w-10">
                      <input type="checkbox" className="rounded cursor-pointer" />
                    </th>
                    <th className="py-3 px-4">ITEM</th>
                    <th className="py-3 px-4">CATEGORY</th>
                    <th className="py-3 px-4">SALE RATE</th>
                    <th className="py-3 px-4">PRICE 1</th>
                    <th className="py-3 px-4">PRICE 2</th>
                    <th className="py-3 px-4 text-center">STATUS</th>
                    <th className="py-3 px-4 text-center">AGGREGATOR ONLINE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {products.map((p) => {
                    const prodId = p.id || p._id;
                    const rates = priceBookRates[prodId] || {};
                    const saleRate = rates.saleRate !== undefined ? rates.saleRate : p.price;
                    const price1 = rates.price1 !== undefined ? rates.price1 : 0;
                    const price2 = rates.price2 !== undefined ? rates.price2 : 0;
                    const isOnline = rates.online !== undefined ? rates.online : false;

                    return (
                      <tr key={prodId} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4">
                          <input type="checkbox" className="rounded cursor-pointer" />
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900">{p.name}</td>
                        <td className="py-3 px-4 text-slate-500">{p.category || 'no move'}</td>
                        <td className="py-3 px-4">
                          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-900 shadow-2xs focus-within:border-orange-500">
                            <span className="text-slate-400 font-medium">₹</span>
                            <input
                              type="number"
                              value={saleRate}
                              onChange={(e) => handlePriceChange(prodId, 'saleRate', e.target.value)}
                              onBlur={() => handleSavePriceBookRate(p)}
                              className="w-16 outline-none font-bold text-slate-900"
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-900 shadow-2xs focus-within:border-orange-500">
                            <span className="text-slate-400 font-medium">₹</span>
                            <input
                              type="number"
                              value={price1}
                              onChange={(e) => handlePriceChange(prodId, 'price1', e.target.value)}
                              className="w-16 outline-none font-bold text-slate-900"
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-900 shadow-2xs focus-within:border-orange-500">
                            <span className="text-slate-400 font-medium">₹</span>
                            <input
                              type="number"
                              value={price2}
                              onChange={(e) => handlePriceChange(prodId, 'price2', e.target.value)}
                              className="w-16 outline-none font-bold text-slate-900"
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleStock(p)}
                            className="cursor-pointer relative inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-[#0B1528] transition-colors"
                          >
                            <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition translate-x-4" />
                          </button>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handlePriceChange(prodId, 'online', !isOnline)}
                            className={`cursor-pointer relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                              isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                            }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${
                                isOnline ? 'translate-x-4' : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 6: MENUS VIEW (SCREENSHOT 5: media_1795760439215_afe05a75) */}
      {/* ============================================================== */}
      {currentView === 'menus' && (
        <div className="space-y-5">
          {/* Breadcrumb & Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 mb-1">
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab('items_all', null, '/items')}
                  className="hover:text-slate-800 cursor-pointer"
                >
                  Items
                </button>
                <span>›</span>
                <span className="text-slate-700 font-bold">Menus</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Menus
              </h1>
              <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">
                Create and manage menus for delivery, takeaway, and online ordering.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddMenuModal(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 hover:bg-orange-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs transition-colors self-start sm:self-auto"
            >
              <span className="text-sm font-bold">+</span>
              <span>Create Menu</span>
            </button>
          </div>

          {/* 4 Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Menus</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{customMenus.length}</div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Active Menus</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">
                {customMenus.filter((m) => m.status === 'Active').length}
              </div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Inactive Menus</div>
              <div className="text-xl font-bold text-slate-600 mt-1">
                {customMenus.filter((m) => m.status !== 'Active').length}
              </div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Delivery Menus</div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {customMenus.filter((m) => m.delivery).length}
              </div>
            </div>
          </div>

          {/* Filter Pills + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md border border-slate-200 w-fit">
              <button
                type="button"
                onClick={() => setMenuStatusFilter('Active')}
                className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                  menuStatusFilter === 'Active' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Active <span className="ml-1 opacity-80">{customMenus.filter((m) => m.status === 'Active').length}</span>
              </button>
              <button
                type="button"
                onClick={() => setMenuStatusFilter('Inactive')}
                className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                  menuStatusFilter === 'Inactive' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Inactive <span className="ml-1 opacity-80">{customMenus.filter((m) => m.status !== 'Active').length}</span>
              </button>
              <button
                type="button"
                onClick={() => setMenuStatusFilter('All')}
                className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                  menuStatusFilter === 'All' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All <span className="ml-1 opacity-80">{customMenus.length}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <svg className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  value={menuSearch}
                  onChange={(e) => setMenuSearch(e.target.value)}
                  placeholder="Search menus..."
                  className="w-56 sm:w-64 h-8 rounded-md border border-slate-300 bg-white pl-8 pr-3 text-xs font-medium text-slate-800 placeholder-slate-400 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <button
                type="button"
                onClick={() => showToast('Menus exported!')}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white h-8 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <svg className="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>Export</span>
              </button>
            </div>
          </div>

          {/* Menus Table */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full border-collapse text-left whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4 w-10">
                      <input type="checkbox" className="rounded cursor-pointer" />
                    </th>
                    <th className="py-3 px-4">MENU</th>
                    <th className="py-3 px-4">ITEMS</th>
                    <th className="py-3 px-4">DELIVERY</th>
                    <th className="py-3 px-4">TAKEAWAY</th>
                    <th className="py-3 px-4">ONLINE</th>
                    <th className="py-3 px-4">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredMenus.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-12 text-center text-slate-400 font-medium">
                        No menus found
                      </td>
                    </tr>
                  ) : (
                    filteredMenus.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4">
                          <input type="checkbox" className="rounded cursor-pointer" />
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900">{m.name}</td>
                        <td className="py-3 px-4 font-semibold text-slate-700">{m.itemsCount}</td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            m.delivery ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60' : 'bg-slate-100 text-slate-500'
                          }`}>
                            {m.delivery ? '✓ Yes' : '✕ No'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            m.takeaway ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60' : 'bg-slate-100 text-slate-500'
                          }`}>
                            {m.takeaway ? '✓ Yes' : '✕ No'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            m.online ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60' : 'bg-slate-100 text-slate-500'
                          }`}>
                            {m.online ? '✓ Yes' : '✕ No'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                            ✓ Active
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 7: MENU IMPORT (AI) VIEW (/menu-import)                   */}
      {/* ============================================================== */}
      {currentView === 'ai_import' && (
        <div className="space-y-5">
          {/* Breadcrumb & Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 mb-1">
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab('items_all', null, '/items')}
                  className="hover:text-slate-800 cursor-pointer"
                >
                  Items
                </button>
                <span>›</span>
                <span className="text-slate-700 font-bold">Menu Import (AI)</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                <span>Menu Import (AI)</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700 font-bold">
                  AI Powered
                </span>
              </h1>
              <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">
                Paste menu text or upload an image to automatically detect items, prices, and categories.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-200/80 px-3 py-1.5 rounded-xl">
                ✨ Free imports left: {freeImportsLeft} of 5
              </span>
              <button
                type="button"
                onClick={handleBulkImportAiItems}
                disabled={extractedAiItems.length === 0}
                className={`cursor-pointer inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold text-white shadow-xs transition-all ${
                  extractedAiItems.length > 0
                    ? 'bg-[#0B1528] hover:bg-slate-800 active:scale-95'
                    : 'bg-slate-300 cursor-not-allowed'
                }`}
              >
                <span>✓</span>
                <span>Import All to POS ({extractedAiItems.length})</span>
              </button>
            </div>
          </div>

          {/* 3 Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">OCR Accuracy</div>
              <div className="text-xl font-bold text-slate-900 mt-1">99.2%</div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Items Detected</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">
                {extractedAiItems.length}
              </div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Categories Mapped</div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {new Set(extractedAiItems.map((i) => i.category)).size}
              </div>
            </div>
          </div>

          {/* Input Box: Paste Menu Text or Drop Image */}
          <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">1. Paste Menu Text or Upload</h3>
                <p className="text-xs font-medium text-slate-500">
                  Paste item names, descriptions, and prices in any format. Our AI extracts them automatically.
                </p>
              </div>
            </div>

            <div className="relative">
              <textarea
                rows={5}
                value={aiMenuRawText}
                onChange={(e) => setAiMenuRawText(e.target.value)}
                placeholder="Paste your menu here: e.g. Belgian Chocolate Waffle - Rs 180 (Crispy waffle with chocolate)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs font-medium text-slate-800 placeholder-slate-400 outline-none focus:border-orange-500 focus:bg-white transition-all font-mono"
              />
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              <div className="text-xs text-slate-400 font-medium">
                Tip: Works with Zomato/Swiggy menus, photo OCR outputs, and WhatsApp item lists.
              </div>
              <button
                type="button"
                onClick={handleExtractAiMenu}
                disabled={isAiExtracting}
                className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-orange-500 hover:bg-orange-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-xs active:scale-95 transition-all w-full sm:w-auto justify-center"
              >
                {isAiExtracting ? (
                  <>
                    <svg className="w-4 h-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    <span>Extracting Items with AI...</span>
                  </>
                ) : (
                  <span>Extract Menu Items with AI</span>
                )}
              </button>
            </div>
          </div>

          {/* Extracted Items Preview Table */}
          {extractedAiItems.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">2. Review Extracted Menu Items</h3>
                  <p className="text-xs font-medium text-slate-500">
                    Verify pricing and categories before adding them to your catalog.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setExtractedAiItems([])}
                  className="text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  Clear All
                </button>
              </div>

              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full border-collapse text-left whitespace-nowrap">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-extrabold text-slate-400 tracking-wider">
                      <th className="py-3 px-4">ITEM NAME</th>
                      <th className="py-3 px-4">CATEGORY</th>
                      <th className="py-3 px-4">RETAIL PRICE</th>
                      <th className="py-3 px-4">MRP</th>
                      <th className="py-3 px-4">DESCRIPTION</th>
                      <th className="py-3 px-4">CONFIDENCE</th>
                      <th className="py-3 px-4">STATUS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {extractedAiItems.map((item, idx) => (
                      <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4 font-bold text-slate-900 flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center text-xs font-bold shrink-0">
                            {idx + 1}
                          </span>
                          <span>{item.name}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                            {item.category}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-black text-slate-900">₹{item.price}</td>
                        <td className="py-3 px-4 text-slate-400 font-semibold line-through">₹{item.mrp}</td>
                        <td className="py-3 px-4 text-slate-500 max-w-xs truncate">{item.description}</td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                            ★ {item.confidence}% Match
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700">
                            ● Ready to Import
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 8: MODIFIERS VIEW (/modifiers)                             */}
      {/* ============================================================== */}
      {currentView === 'modifier' && (
        <div className="space-y-5">
          {/* Breadcrumb & Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 mb-1">
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab('items_all', null, '/items')}
                  className="hover:text-slate-800 cursor-pointer"
                >
                  Items
                </button>
                <span>›</span>
                <span className="text-slate-700 font-bold">Modifier</span>
              </div>
              <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                Modifiers &amp; Add-ons
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Configure size options, flavor selections, sauces, and custom add-on pricing.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddModifierModal(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 hover:bg-orange-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs transition-colors self-start sm:self-auto"
            >
              <span className="text-sm font-bold">+</span>
              <span>New Modifier Group</span>
            </button>
          </div>

          {/* 3 Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Groups</div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {customModifiers.length}
              </div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Active Groups</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">
                {customModifiers.filter((m) => m.status === 'Active').length}
              </div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Options</div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {customModifiers.reduce((acc, m) => acc + (m.options?.length || 0), 0)}
              </div>
            </div>
          </div>

          {/* Filter Pills + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md border border-slate-200 w-fit">
              <button
                type="button"
                onClick={() => setModifierStatusFilter('Active')}
                className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                  modifierStatusFilter === 'Active' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Active <span className="ml-1 opacity-80">{customModifiers.filter((m) => m.status === 'Active').length}</span>
              </button>
              <button
                type="button"
                onClick={() => setModifierStatusFilter('Inactive')}
                className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                  modifierStatusFilter === 'Inactive' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Inactive <span className="ml-1 opacity-80">{customModifiers.filter((m) => m.status !== 'Active').length}</span>
              </button>
              <button
                type="button"
                onClick={() => setModifierStatusFilter('All')}
                className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                  modifierStatusFilter === 'All' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All <span className="ml-1 opacity-80">{customModifiers.length}</span>
              </button>
            </div>

            <div className="relative">
              <svg className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={modifierSearch}
                onChange={(e) => setModifierSearch(e.target.value)}
                placeholder="Search modifier groups..."
                className="w-56 sm:w-64 h-8 rounded-md border border-slate-300 bg-white pl-8 pr-3 text-xs font-medium text-slate-800 placeholder-slate-400 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>
          </div>

          {/* Modifiers Table */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full border-collapse text-left whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">MODIFIER GROUP</th>
                    <th className="py-3 px-4">SELECTION RULE</th>
                    <th className="py-3 px-4">OPTIONS &amp; ADD-ON PRICES</th>
                    <th className="py-3 px-4">LINKED ITEMS</th>
                    <th className="py-3 px-4">STATUS</th>
                    <th className="py-3 px-4 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredModifiers.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-12 text-center text-slate-400 font-medium">
                        No modifier groups found
                      </td>
                    </tr>
                  ) : (
                    filteredModifiers.map((mod) => (
                      <tr key={mod.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4 font-bold text-slate-900">
                          <div>{mod.name}</div>
                          <div className="text-[11px] font-normal text-slate-400">ID: {mod.id}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            mod.required ? 'bg-amber-50 text-amber-700 border border-amber-200/60' : 'bg-slate-100 text-slate-600'
                          }`}>
                            {mod.required ? `Mandatory (Pick ${mod.minSelect}-${mod.maxSelect})` : `Optional (Up to ${mod.maxSelect})`}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1.5 max-w-md">
                            {mod.options.map((opt, i) => (
                              <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-[11px] font-medium text-slate-700">
                                <span>{opt.name}</span>
                                {opt.price > 0 && <span className="font-bold text-orange-600">+₹{opt.price}</span>}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-700">{mod.itemsCount} items</td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => handleToggleModifierStatus(mod.id)}
                            className={`cursor-pointer inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-all ${
                              mod.status === 'Active'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                                : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                            }`}
                          >
                            {mod.status === 'Active' ? '✓ Active' : '✕ Inactive'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteModifier(mod.id)}
                            className="cursor-pointer text-slate-400 hover:text-rose-600 p-1 text-xs"
                            title="Delete modifier group"
                          >
                            🗑
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 9: DISCOUNT / CHARGES VIEW (/discount-charges)            */}
      {/* ============================================================== */}
      {currentView === 'discounts' && (
        <div className="space-y-5">
          {/* Breadcrumb & Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 mb-1">
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab('items_all', null, '/items')}
                  className="hover:text-slate-800 cursor-pointer"
                >
                  Items
                </button>
                <span>›</span>
                <span className="text-slate-700 font-bold">Discount/Charges</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Discounts &amp; Charges
              </h1>
              <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">
                Manage automated discounts, happy hour specials, service fees, and packaging charges.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddDiscountModal(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 hover:bg-orange-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs transition-colors self-start sm:self-auto"
            >
              <span className="text-sm font-bold">+</span>
              <span>New Discount / Charge</span>
            </button>
          </div>

          {/* 3 Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Active Discounts</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">
                {customDiscounts.filter((d) => d.type === 'Discount' && d.status === 'Active').length}
              </div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Service Charges</div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {customDiscounts.filter((d) => d.type === 'Charge' && d.status === 'Active').length}
              </div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Configured</div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {customDiscounts.length}
              </div>
            </div>
          </div>

          {/* Filter Pills + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md border border-slate-200">
                <button
                  type="button"
                  onClick={() => setDiscountStatusFilter('Active')}
                  className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                    discountStatusFilter === 'Active' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Active
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountStatusFilter('Inactive')}
                  className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                    discountStatusFilter === 'Inactive' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Inactive
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountStatusFilter('All')}
                  className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                    discountStatusFilter === 'All' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All
                </button>
              </div>

              <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md border border-slate-200">
                <button
                  type="button"
                  onClick={() => setDiscountTypeFilter('All')}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-all ${
                    discountTypeFilter === 'All' ? 'bg-orange-500 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Types
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountTypeFilter('Discount')}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-all ${
                    discountTypeFilter === 'Discount' ? 'bg-orange-500 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Discounts
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountTypeFilter('Charge')}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-all ${
                    discountTypeFilter === 'Charge' ? 'bg-orange-500 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Charges
                </button>
              </div>
            </div>

            <div className="relative">
              <svg className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={discountSearch}
                onChange={(e) => setDiscountSearch(e.target.value)}
                placeholder="Search discount or charge..."
                className="w-56 sm:w-64 h-8 rounded-md border border-slate-300 bg-white pl-8 pr-3 text-xs font-medium text-slate-800 placeholder-slate-400 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full border-collapse text-left whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-extrabold text-slate-400 tracking-wider">
                    <th className="py-3 px-4">NAME &amp; SCHEME</th>
                    <th className="py-3 px-4">TYPE</th>
                    <th className="py-3 px-4">RATE / VALUE</th>
                    <th className="py-3 px-4">APPLIES TO</th>
                    <th className="py-3 px-4">MIN. ORDER</th>
                    <th className="py-3 px-4">STATUS</th>
                    <th className="py-3 px-4 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredDiscounts.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-12 text-center text-slate-400 font-medium">
                        No discounts or charges configured
                      </td>
                    </tr>
                  ) : (
                    filteredDiscounts.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4 font-bold text-slate-900">{item.title}</td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            item.type === 'Discount' ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700'
                          }`}>
                            {item.type}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-black text-slate-900">
                          {item.calculation === 'Percentage' ? `${item.value}%` : `₹${item.value}`}
                        </td>
                        <td className="py-3 px-4 text-slate-600">{item.appliesTo}</td>
                        <td className="py-3 px-4 text-slate-600">
                          {item.minOrderAmount > 0 ? `₹${item.minOrderAmount}` : 'None'}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => handleToggleDiscountStatus(item.id)}
                            className={`cursor-pointer inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-all ${
                              item.status === 'Active'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                                : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                            }`}
                          >
                            {item.status === 'Active' ? '✓ Active' : '✕ Inactive'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteDiscount(item.id)}
                            className="cursor-pointer text-slate-400 hover:text-rose-600 p-1 text-xs"
                            title="Delete"
                          >
                            🗑
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 10: RECIPES VIEW (/recipes)                               */}
      {/* ============================================================== */}
      {currentView === 'recipes' && (
        <div className="space-y-5">
          {/* Breadcrumb & Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 mb-1">
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab('items_all', null, '/items')}
                  className="hover:text-slate-800 cursor-pointer"
                >
                  Items
                </button>
                <span>›</span>
                <span className="text-slate-700 font-bold">Recipes</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Recipes &amp; BOM
              </h1>
              <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">
                Manage raw ingredients, yield portions, production costs, and food margin percentages.
              </p>
            </div>

            <button
              type="button"
              onClick={openCreateRecipeModal}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 hover:bg-orange-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs transition-colors self-start sm:self-auto"
            >
              <span className="text-sm font-bold">+</span>
              <span>New Recipe</span>
            </button>
          </div>

          {recipeError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 flex items-center justify-between gap-2">
              <span>{recipeError}</span>
              <button
                type="button"
                onClick={loadRecipesFromDb}
                className="text-rose-800 underline font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* 3 Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Recipes</div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {customRecipes.length}
              </div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Avg Food Cost %</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">
                {customRecipes.length > 0
                  ? `${(
                      customRecipes.reduce((acc, r) => acc + (r.foodCostPercent || 0), 0) /
                      customRecipes.length
                    ).toFixed(1)}%`
                  : '0%'}
              </div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Active &amp; In Stock</div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {customRecipes.filter((r) => r.status === 'Active' && r.isAvailable !== false).length}
              </div>
            </div>
          </div>

          {/* Search & Category Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 rounded-md border border-slate-200 w-fit">
              {recipeCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setRecipeCategoryFilter(cat)}
                  className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                    recipeCategoryFilter === cat
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative">
              <svg className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={recipeSearch}
                onChange={(e) => setRecipeSearch(e.target.value)}
                placeholder="Search recipes..."
                className="w-56 sm:w-64 h-8 rounded-md border border-slate-300 bg-white pl-8 pr-3 text-xs font-medium text-slate-800 placeholder-slate-400 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>
          </div>

          {/* Recipes Table */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full border-collapse text-left whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Dish &amp; Recipe</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Inventory Ingredients</th>
                    <th className="py-3 px-4">Cost</th>
                    <th className="py-3 px-4">Selling Price</th>
                    <th className="py-3 px-4">Margin / Food Cost</th>
                    <th className="py-3 px-4">POS Stock</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {recipesLoading ? (
                    <tr>
                      <td colSpan="9" className="py-12 text-center text-slate-500 font-medium">
                        Loading saved recipes...
                      </td>
                    </tr>
                  ) : filteredRecipes.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="py-12 text-center text-slate-400 font-medium">
                        No recipes saved yet. Click &quot;+ New Recipe&quot; to link inventory ingredients to a sellable POS dish.
                      </td>
                    </tr>
                  ) : (
                    filteredRecipes.map((r) => {
                      const rid = r._id || r.id;
                      const cost = Number(r.calculatedCost ?? r.costPerPortion ?? 0);
                      const margin = Number(r.profitMargin ?? Number(r.sellingPrice || 0) - cost);
                      const fcPct = Number(r.foodCostPercent ?? (r.sellingPrice > 0 ? (cost / r.sellingPrice) * 100 : 0));
                      return (
                        <tr key={rid} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            <div className="flex items-center gap-2.5">
                              {r.image ? (
                                <img
                                  src={r.image}
                                  alt={r.dishName}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                  }}
                                  className="h-9 w-9 rounded-md object-cover border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="h-9 w-9 rounded-md bg-orange-50 border border-orange-200/70 flex items-center justify-center text-xs font-bold text-orange-600 shrink-0">
                                  {(r.dishName || 'R').slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div>
                                <div className="font-bold text-slate-900">{r.dishName}</div>
                                {r.instructions && (
                                  <div className="text-[11px] font-normal text-slate-400 truncate max-w-[200px]">
                                    {r.instructions}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                              {r.category}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap gap-1 max-w-sm">
                              {(r.ingredients || []).map((ing, i) => (
                                <span
                                  key={i}
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[11px] font-medium ${
                                    ing.inventoryFound === false || (ing.servingsPossible !== null && ing.servingsPossible <= 0)
                                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                                      : 'bg-slate-50 border-slate-200 text-slate-700'
                                  }`}
                                >
                                  {ing.ingredientName || ing.name} ({ing.quantity ?? ing.qty} {ing.unit || ing.uom})
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-700">₹{cost.toFixed(2)}</td>
                          <td className="py-3 px-4 font-bold text-slate-900">₹{Number(r.sellingPrice || 0).toFixed(2)}</td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-800">₹{margin.toFixed(2)}</div>
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold mt-0.5 ${
                                fcPct <= 30
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : fcPct <= 45
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {fcPct.toFixed(1)}% cost
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {r.maxServings === null || r.maxServings === undefined ? (
                              <span className="text-slate-500 font-medium">Available</span>
                            ) : r.maxServings > 0 ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {r.maxServings} servings
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                Out of stock
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => handleToggleRecipeStatus(r)}
                              className={`cursor-pointer inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-all ${
                                r.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border border-slate-200'
                              }`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${r.status === 'Active' ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                              {r.status}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() => openEditRecipeModal(r)}
                              className="cursor-pointer text-xs font-medium text-slate-600 hover:text-orange-600 px-2 py-1 rounded border border-slate-200 hover:border-orange-300"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRecipe(r)}
                              className="cursor-pointer text-xs font-medium text-rose-600 hover:text-rose-700 px-2 py-1 rounded border border-slate-200 hover:border-rose-300"
                              title="Delete"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ADD CATEGORY MODAL                                             */}
      {/* ============================================================== */}
      {showAddCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">New Category</h3>
              <button type="button" onClick={() => setShowAddCatModal(false)} className="text-slate-400 p-1">✕</button>
            </div>
            <form onSubmit={handleCreateCategory} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Category Name *</label>
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="e.g. Starters, Waffles, Hot Drinks"
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium text-slate-800 outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Display Order</label>
                <input
                  type="number"
                  value={newCatOrder}
                  onChange={(e) => setNewCatOrder(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium text-slate-800 outline-none focus:border-orange-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowAddCatModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#0B1528] text-white text-xs font-bold hover:bg-slate-800">Add Category</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ADD UNIT MODAL                                                 */}
      {/* ============================================================== */}
      {showAddUnitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">New Unit</h3>
              <button type="button" onClick={() => setShowAddUnitModal(false)} className="text-slate-400 p-1">✕</button>
            </div>
            <form onSubmit={handleCreateUnit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Unit Name *</label>
                <input
                  type="text"
                  required
                  value={newUnitName}
                  onChange={(e) => setNewUnitName(e.target.value)}
                  placeholder="e.g. GRAMS, PACKET, CUP"
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium text-slate-800 outline-none focus:border-orange-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">UOM Code</label>
                  <input
                    type="text"
                    value={newUnitCode}
                    onChange={(e) => setNewUnitCode(e.target.value)}
                    placeholder="e.g. GMS"
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium text-slate-800 outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Decimal Places</label>
                  <input
                    type="number"
                    value={newUnitDecimals}
                    onChange={(e) => setNewUnitDecimals(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium text-slate-800 outline-none focus:border-orange-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowAddUnitModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#0B1528] text-white text-xs font-bold hover:bg-slate-800">Add Unit</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ADD BRAND MODAL                                                */}
      {/* ============================================================== */}
      {showAddBrandModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">New Brand</h3>
              <button type="button" onClick={() => setShowAddBrandModal(false)} className="text-slate-400 p-1">✕</button>
            </div>
            <form onSubmit={handleCreateBrand} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Brand Name *</label>
                <input
                  type="text"
                  required
                  value={newBrandName}
                  onChange={(e) => setNewBrandName(e.target.value)}
                  placeholder="e.g. Nestle, Nutella, Amul"
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium text-slate-800 outline-none focus:border-orange-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowAddBrandModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#0B1528] text-white text-xs font-bold hover:bg-slate-800">Add Brand</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ADD MENU MODAL                                                 */}
      {/* ============================================================== */}
      {showAddMenuModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">Create Menu</h3>
              <button type="button" onClick={() => setShowAddMenuModal(false)} className="text-slate-400 p-1">✕</button>
            </div>
            <form onSubmit={handleCreateMenu} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Menu Name *</label>
                <input
                  type="text"
                  required
                  value={newMenuName}
                  onChange={(e) => setNewMenuName(e.target.value)}
                  placeholder="e.g. Late Night Menu, Breakfast"
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium text-slate-800 outline-none focus:border-orange-500"
                />
              </div>
              <div className="space-y-2 pt-1">
                <span className="block text-xs font-bold text-slate-700">Enabled Channels</span>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newMenuChannels.delivery}
                    onChange={(e) => setNewMenuChannels({ ...newMenuChannels, delivery: e.target.checked })}
                    className="rounded"
                  />
                  <span>Delivery</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newMenuChannels.takeaway}
                    onChange={(e) => setNewMenuChannels({ ...newMenuChannels, takeaway: e.target.checked })}
                    className="rounded"
                  />
                  <span>Takeaway</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newMenuChannels.online}
                    onChange={(e) => setNewMenuChannels({ ...newMenuChannels, online: e.target.checked })}
                    className="rounded"
                  />
                  <span>Online Aggregators (Zomato/Swiggy)</span>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowAddMenuModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#0B1528] text-white text-xs font-bold hover:bg-slate-800">Create Menu</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ADD MODIFIER MODAL                                             */}
      {/* ============================================================== */}
      {showAddModifierModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">New Modifier Group</h3>
              <button type="button" onClick={() => setShowAddModifierModal(false)} className="text-slate-400 p-1">✕</button>
            </div>
            <form onSubmit={handleCreateModifierGroup} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Group Name *</label>
                <input
                  type="text"
                  required
                  value={newModGroup.name}
                  onChange={(e) => setNewModGroup({ ...newModGroup, name: e.target.value })}
                  placeholder="e.g. Choose Size, Extra Toppings, Milk Preference"
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium text-slate-800 outline-none focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Min Selection</label>
                  <input
                    type="number"
                    min="0"
                    value={newModGroup.minSelect}
                    onChange={(e) => setNewModGroup({ ...newModGroup, minSelect: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Max Selection</label>
                  <input
                    type="number"
                    min="1"
                    value={newModGroup.maxSelect}
                    onChange={(e) => setNewModGroup({ ...newModGroup, maxSelect: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newModGroup.required}
                    onChange={(e) => setNewModGroup({ ...newModGroup, required: e.target.checked })}
                    className="rounded"
                  />
                  <span>Selection is Mandatory during POS billing</span>
                </label>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Options &amp; Prices</span>
                  <button
                    type="button"
                    onClick={() =>
                      setNewModGroup({
                        ...newModGroup,
                        options: [...newModGroup.options, { name: '', price: 0 }],
                      })
                    }
                    className="text-xs font-bold text-orange-600 hover:text-orange-700 cursor-pointer"
                  >
                    + Add Option
                  </button>
                </div>

                {newModGroup.options.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Option name (e.g. Oat Milk)"
                      value={opt.name}
                      onChange={(e) => {
                        const updated = [...newModGroup.options];
                        updated[idx].name = e.target.value;
                        setNewModGroup({ ...newModGroup, options: updated });
                      }}
                      className="flex-1 rounded-xl border border-slate-200 p-2 text-xs font-medium"
                    />
                    <div className="relative w-28">
                      <span className="absolute left-2.5 top-2 text-slate-400 text-xs">₹</span>
                      <input
                        type="number"
                        placeholder="0"
                        value={opt.price}
                        onChange={(e) => {
                          const updated = [...newModGroup.options];
                          updated[idx].price = e.target.value;
                          setNewModGroup({ ...newModGroup, options: updated });
                        }}
                        className="w-full rounded-xl border border-slate-200 py-2 pl-6 pr-2 text-xs font-medium"
                      />
                    </div>
                    {newModGroup.options.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const updated = newModGroup.options.filter((_, i) => i !== idx);
                          setNewModGroup({ ...newModGroup, options: updated });
                        }}
                        className="text-slate-400 hover:text-rose-600 text-xs p-1"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModifierModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0B1528] text-white text-xs font-bold hover:bg-slate-800"
                >
                  Save Modifier Group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ADD DISCOUNT / CHARGE MODAL                                    */}
      {/* ============================================================== */}
      {showAddDiscountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">New Discount / Charge</h3>
              <button type="button" onClick={() => setShowAddDiscountModal(false)} className="text-slate-400 p-1">✕</button>
            </div>
            <form onSubmit={handleCreateDiscount} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={newDiscount.title}
                  onChange={(e) => setNewDiscount({ ...newDiscount, title: e.target.value })}
                  placeholder="e.g. Festival Promo, Delivery Packaging Fee"
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium text-slate-800 outline-none focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category Type</label>
                  <select
                    value={newDiscount.type}
                    onChange={(e) => setNewDiscount({ ...newDiscount, type: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs font-medium"
                  >
                    <option value="Discount">Discount (Deduction)</option>
                    <option value="Charge">Charge (Addition)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Calculation</label>
                  <select
                    value={newDiscount.calculation}
                    onChange={(e) => setNewDiscount({ ...newDiscount, calculation: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs font-medium"
                  >
                    <option value="Percentage">Percentage (%)</option>
                    <option value="Fixed Amount">Fixed Amount (₹)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Value {newDiscount.calculation === 'Percentage' ? '(%)' : '(₹)'} *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={newDiscount.value}
                    onChange={(e) => setNewDiscount({ ...newDiscount, value: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Min. Order Amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={newDiscount.minOrderAmount}
                    onChange={(e) => setNewDiscount({ ...newDiscount, minOrderAmount: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Applies To</label>
                <input
                  type="text"
                  value={newDiscount.appliesTo}
                  onChange={(e) => setNewDiscount({ ...newDiscount, appliesTo: e.target.value })}
                  placeholder="e.g. All Items, Dine-In Only"
                  className="w-full rounded-xl border border-slate-200 p-2 text-xs font-medium"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddDiscountModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0B1528] text-white text-xs font-bold hover:bg-slate-800"
                >
                  Save {newDiscount.type}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ADD RECIPE MODAL                                               */}
      {/* ============================================================== */}
      {showAddRecipeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-lg w-full max-w-2xl p-6 shadow-xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingRecipe ? `Edit Recipe: ${editingRecipe.dishName}` : 'New Recipe'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select ingredients from inventory so POS sales automatically deduct exact stock quantities.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddRecipeModal(false);
                  setEditingRecipe(null);
                }}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {recipeModalError && (
              <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {recipeModalError}
              </div>
            )}

            <form onSubmit={handleSaveRecipe} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Recipe Name *</label>
                  <input
                    type="text"
                    required
                    value={newRecipe.dishName}
                    onChange={(e) => setNewRecipe({ ...newRecipe, dishName: e.target.value })}
                    placeholder="e.g. Chicken Burger"
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-800 outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
                  <input
                    type="text"
                    required
                    list="recipe-category-suggestions"
                    value={newRecipe.category}
                    onChange={(e) => setNewRecipe({ ...newRecipe, category: e.target.value })}
                    placeholder="e.g. Main Course, Burger, Dessert"
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-800 outline-none focus:border-orange-500"
                  />
                  <datalist id="recipe-category-suggestions">
                    <option value="Main Course" />
                    <option value="Burger" />
                    <option value="Fast Food" />
                    <option value="Snacks" />
                    <option value="Dessert" />
                    <option value="Drink" />
                    <option value="Beverages" />
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price (₹) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={newRecipe.sellingPrice}
                    onChange={(e) => setNewRecipe({ ...newRecipe, sellingPrice: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-800 outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Recipe Status</label>
                  <select
                    value={newRecipe.status}
                    onChange={(e) => setNewRecipe({ ...newRecipe, status: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-800 outline-none focus:border-orange-500"
                  >
                    <option value="Active">Active (Show in POS)</option>
                    <option value="Inactive">Inactive (Hidden in POS)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Recipe Image URL</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newRecipe.image}
                      onChange={(e) => setNewRecipe({ ...newRecipe, image: e.target.value })}
                      placeholder="https://... or /images/..."
                      className="flex-1 h-9 rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-800 outline-none focus:border-orange-500"
                    />
                    {newRecipe.image && newRecipe.image.trim() && (
                      <img
                        src={newRecipe.image.trim()}
                        alt="Recipe preview"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className="h-9 w-9 rounded-md object-cover border border-slate-200 shrink-0"
                      />
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Preparation Instructions <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={newRecipe.instructions}
                  onChange={(e) => setNewRecipe({ ...newRecipe, instructions: e.target.value })}
                  placeholder="Optional kitchen preparation notes..."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-orange-500"
                />
              </div>

              <div className="space-y-2.5 border-t border-slate-200 pt-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Ingredients from Inventory *
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setNewRecipe({
                        ...newRecipe,
                        ingredients: [...newRecipe.ingredients, buildDefaultIngredientRow()],
                      })
                    }
                    className="text-xs font-semibold text-orange-600 hover:text-orange-700 cursor-pointer"
                  >
                    + Add Ingredient
                  </button>
                </div>

                {products.length === 0 && (
                  <div className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                    No inventory items found yet. Please add raw ingredients in Items / Inventory first.
                  </div>
                )}

                {newRecipe.ingredients.map((ing, idx) => {
                  const selectedProd = products.find(
                    (p) => String(p._id || p.id) === String(ing.productId)
                  );
                  const compatUnits = selectedProd
                    ? getCompatibleRecipeUnits(selectedProd.unit || 'piece')
                    : ['g', 'kg', 'ml', 'litre', 'piece'];
                  const estIngCost = selectedProd
                    ? Number(selectedProd.cost || 0) *
                      convertRecipeQty(ing.quantity, ing.unit, selectedProd.unit || 'piece')
                    : 0;

                  return (
                    <div key={idx} className="grid grid-cols-12 items-center gap-2">
                      <select
                        required
                        value={ing.productId}
                        onChange={(e) => {
                          const pid = e.target.value;
                          const prod = products.find((p) => String(p._id || p.id) === String(pid));
                          const updated = [...newRecipe.ingredients];
                          const allowed = prod ? getCompatibleRecipeUnits(prod.unit || 'piece') : ['g', 'kg', 'ml', 'litre', 'piece'];
                          updated[idx] = {
                            ...updated[idx],
                            productId: pid,
                            ingredientName: prod?.name || '',
                            unit: allowed.includes(updated[idx].unit) ? updated[idx].unit : allowed[0],
                          };
                          setNewRecipe({ ...newRecipe, ingredients: updated });
                        }}
                        className="col-span-5 h-9 rounded-md border border-slate-300 px-2.5 text-xs font-medium text-slate-800 bg-white"
                      >
                        <option value="">Select inventory ingredient...</option>
                        {products.map((p) => {
                          const pid = String(p._id || p.id);
                          return (
                            <option key={pid} value={pid}>
                              {p.name} ({Number(p.stockQuantity ?? 0)} {normalizeRecipeUnit(p.unit || 'piece')})
                            </option>
                          );
                        })}
                      </select>

                      <input
                        type="number"
                        required
                        min="0.0001"
                        step="any"
                        placeholder="Qty"
                        value={ing.quantity}
                        onChange={(e) => {
                          const updated = [...newRecipe.ingredients];
                          updated[idx] = { ...updated[idx], quantity: e.target.value };
                          setNewRecipe({ ...newRecipe, ingredients: updated });
                        }}
                        className="col-span-2 h-9 rounded-md border border-slate-300 px-2.5 text-xs font-medium text-slate-800"
                      />

                      <select
                        value={ing.unit}
                        onChange={(e) => {
                          const updated = [...newRecipe.ingredients];
                          updated[idx] = { ...updated[idx], unit: e.target.value };
                          setNewRecipe({ ...newRecipe, ingredients: updated });
                        }}
                        className="col-span-2 h-9 rounded-md border border-slate-300 px-2 text-xs font-medium text-slate-800 bg-white"
                      >
                        {['g', 'kg', 'ml', 'litre', 'piece'].map((u) => (
                          <option
                            key={u}
                            value={u}
                            disabled={selectedProd ? !compatUnits.includes(u) : false}
                          >
                            {u}
                          </option>
                        ))}
                      </select>

                      <div className="col-span-2 text-right text-xs font-semibold text-slate-600 pr-1">
                        ₹{estIngCost.toFixed(2)}
                      </div>

                      <div className="col-span-1 text-right">
                        {newRecipe.ingredients.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const updated = newRecipe.ingredients.filter((_, i) => i !== idx);
                              setNewRecipe({ ...newRecipe, ingredients: updated });
                            }}
                            className="text-slate-400 hover:text-rose-600 text-xs p-1 cursor-pointer"
                            title="Remove ingredient"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
                <div className="text-xs text-slate-600">
                  Est. Ingredient Cost:{' '}
                  <span className="font-bold text-slate-900">
                    ₹
                    {newRecipe.ingredients
                      .reduce((sum, ing) => {
                        const prod = products.find(
                          (p) => String(p._id || p.id) === String(ing.productId)
                        );
                        if (!prod) return sum;
                        return (
                          sum +
                          Number(prod.cost || 0) *
                            convertRecipeQty(ing.quantity, ing.unit, prod.unit || 'piece')
                        );
                      }, 0)
                      .toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddRecipeModal(false);
                      setEditingRecipe(null);
                    }}
                    className="px-4 py-2 rounded-md border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={recipeSaving}
                    className="px-5 py-2 rounded-md bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                  >
                    {recipeSaving
                      ? 'Saving...'
                      : editingRecipe
                        ? 'Update Recipe'
                        : 'Save Recipe'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export { ItemsManager as LithosItemsManager };
