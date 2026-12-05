import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  createProduct,
  updateProduct,
  createCategory,
  createBrand,
  createUnit,
} from '../../services/api';

/**
 * AddItem
 * Implementation of "Add New Item" module
 */
export default function AddItem({
  token,
  editingItem = null,
  onClose,
  onSaved,
  onMasterDataChanged,
  existingCategories = [],
  existingBrands = [],
  existingUnits = [],
  allProducts = [],
}) {
  // =========================================================================
  // 1. STATE MANAGEMENT
  // =========================================================================

  // Item Type: 'standard' | 'variants' | 'composite'
  const [itemType, setItemType] = useState(editingItem?.itemType || 'standard');

  // Basic Details
  const [itemName, setItemName] = useState(editingItem?.name || '');
  const [description, setDescription] = useState(editingItem?.description || '');
  const [category, setCategory] = useState(editingItem?.category || (existingCategories[0]?.name || ''));
  const [brand, setBrand] = useState(editingItem?.brand || '');
  const [unit, setUnit] = useState(editingItem?.unit || 'NOS');
  const [sku, setSku] = useState(editingItem?.sku || (editingItem ? '' : `SKU-${Math.floor(1000 + Math.random() * 9000)}`));
  const [mrp, setMrp] = useState(editingItem?.mrp !== undefined ? editingItem.mrp : 0);
  const [hsn, setHsn] = useState(editingItem?.hsn || '');

  // Pricing & Stock
  const [retailPrice, setRetailPrice] = useState(editingItem?.price !== undefined ? editingItem.price : 0);
  const [minRetailPrice, setMinRetailPrice] = useState(editingItem?.minRetailPrice !== undefined ? editingItem.minRetailPrice : 0);
  const [inventoryCost, setInventoryCost] = useState(editingItem?.cost !== undefined ? editingItem.cost : 0);
  const [openInventory, setOpenInventory] = useState(editingItem?.stockQuantity !== undefined ? editingItem.stockQuantity : 50);
  const [reorderPoint, setReorderPoint] = useState(editingItem?.lowStockAlert !== undefined ? editingItem.lowStockAlert : 10);

  // Modifiers
  const defaultModifiersPool = [
    { id: 'mod_1', name: 'Extra Cheese', price: 30 },
    { id: 'mod_2', name: 'Spicy Dip', price: 20 },
    { id: 'mod_3', name: 'Sugar Free Syrup', price: 15 },
    { id: 'mod_4', name: 'Almond Milk Sub', price: 40 },
    { id: 'mod_5', name: 'Double Shot Espresso', price: 50 },
    { id: 'mod_6', name: 'Whipped Cream', price: 25 },
    { id: 'mod_7', name: 'Chocolate Drizzle', price: 20 },
    { id: 'mod_8', name: 'Gluten-Free Base', price: 60 },
  ];
  const [availableModifiers, setAvailableModifiers] = useState(defaultModifiersPool);
  const [selectedModifiers, setSelectedModifiers] = useState(editingItem?.modifiers || []);
  const [modifierSearch, setModifierSearch] = useState('');

  // Tax & GST
  const [saleGst, setSaleGst] = useState(editingItem?.saleGst || '5%');
  const [purchaseGst, setPurchaseGst] = useState(editingItem?.purchaseGst || '5%');

  // Item Image
  const [itemImage, setItemImage] = useState(editingItem?.image || editingItem?.icon || '');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const fileInputRef = useRef(null);

  // Availability Toggles
  const [availableForSale, setAvailableForSale] = useState(editingItem?.isAvailable !== false);
  const [isFavorite, setIsFavorite] = useState(editingItem?.popular || editingItem?.isFavorite || false);

  // Behavior Toggles
  const [trackStock, setTrackStock] = useState(editingItem?.trackStock !== false);
  const [openItem, setOpenItem] = useState(editingItem?.openItem || false);
  const [weighingScale, setWeighingScale] = useState(editingItem?.weighingScale || false);
  const [trackSerial, setTrackSerial] = useState(editingItem?.trackSerial || false);
  const [isService, setIsService] = useState(editingItem?.isService || false);

  // Dietary Tags
  const allDietaryTags = [
    'Vegetarian',
    'Vegan',
    'Halal',
    'Kosher',
    'Gluten-Free',
    'Dairy-Free',
    'Nut-Free',
    'Keto',
    'Spicy',
    'Contains Alcohol',
  ];
  const [selectedDietaryTags, setSelectedDietaryTags] = useState(editingItem?.dietaryTags || []);

  // Variants management (when itemType === 'variants') - NO hardcoded demo variants
  const [variantsList, setVariantsList] = useState(() =>
    Array.isArray(editingItem?.variants) && editingItem.variants.length > 0
      ? editingItem.variants.map((v) => ({
          ...(v._id ? { _id: v._id } : {}),
          name: v.name || '',
          sku: v.sku || '',
          price: Number(v.price) || 0,
          mrp: Number(v.mrp !== undefined && v.mrp !== '' ? v.mrp : v.price) || 0,
          stockQuantity: Number(v.stockQuantity ?? v.stock ?? 0),
          recipeId: v.recipeId || undefined,
          isAvailable: v.isAvailable !== false,
        }))
      : []
  );
  const [newVariantName, setNewVariantName] = useState('');
  const [newVariantPrice, setNewVariantPrice] = useState('');
  const [newVariantMrp, setNewVariantMrp] = useState('');
  const [newVariantSku, setNewVariantSku] = useState('');
  const [newVariantStock, setNewVariantStock] = useState('');
  const [editingVariantIdx, setEditingVariantIdx] = useState(null);
  const [variantError, setVariantError] = useState('');

  const buildVariantAutoSku = (vName, existingList = variantsList, skipIdx = -1) => {
    const cleanBase =
      String(sku || '').trim() ||
      `${String(itemName || 'ITM')
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .slice(0, 3) || 'ITM'}-001`;
    const vCode =
      String(vName || 'V')
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .slice(0, 1) || 'V';
    const used = new Set(
      existingList
        .filter((_, idx) => idx !== skipIdx)
        .map((x) => String(x.sku || '').trim().toUpperCase())
        .filter(Boolean)
    );
    let candidate = `${cleanBase}-${vCode}`;
    if (!used.has(candidate.toUpperCase())) return candidate;
    const vCodeLong =
      String(vName || 'VAR')
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .slice(0, 3) || 'VAR';
    candidate = `${cleanBase}-${vCodeLong}`;
    let seq = 2;
    while (used.has(candidate.toUpperCase())) {
      candidate = `${cleanBase}-${vCodeLong}${seq}`;
      seq += 1;
    }
    return candidate;
  };

  const resetVariantInputs = () => {
    setNewVariantName('');
    setNewVariantPrice('');
    setNewVariantMrp('');
    setNewVariantSku('');
    setNewVariantStock('');
    setEditingVariantIdx(null);
    setVariantError('');
  };

  const handleAddOrUpdateVariant = () => {
    setVariantError('');
    const cleanName = String(newVariantName || '').trim();
    if (!cleanName) {
      setVariantError('Variant Name is required (e.g., Full, Half).');
      return;
    }

    const parsedPrice = Number(newVariantPrice);
    if (newVariantPrice === '' || isNaN(parsedPrice) || parsedPrice <= 0) {
      setVariantError('Selling Price must be greater than zero.');
      return;
    }

    const parsedStock = newVariantStock === '' ? 0 : Number(newVariantStock);
    if (isNaN(parsedStock) || parsedStock < 0) {
      setVariantError('Stock Quantity cannot be negative.');
      return;
    }

    const parsedMrp = newVariantMrp === '' ? parsedPrice : Number(newVariantMrp);
    if (isNaN(parsedMrp) || parsedMrp < 0) {
      setVariantError('MRP cannot be negative.');
      return;
    }

    const isDupName = variantsList.some(
      (v, idx) =>
        idx !== editingVariantIdx &&
        String(v.name || '').trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (isDupName) {
      setVariantError(`Variant "${cleanName}" already exists. Duplicate variant names are not allowed.`);
      return;
    }

    const resolvedSku =
      String(newVariantSku || '').trim() ||
      buildVariantAutoSku(cleanName, variantsList, editingVariantIdx ?? -1);

    const entry = {
      ...(editingVariantIdx !== null && variantsList[editingVariantIdx]?._id
        ? { _id: variantsList[editingVariantIdx]._id }
        : {}),
      name: cleanName,
      sku: resolvedSku,
      price: parsedPrice,
      mrp: parsedMrp,
      stockQuantity: parsedStock,
      isAvailable: true,
    };

    if (editingVariantIdx !== null) {
      setVariantsList((prev) => prev.map((v, idx) => (idx === editingVariantIdx ? entry : v)));
    } else {
      setVariantsList((prev) => [...prev, entry]);
    }
    resetVariantInputs();
  };

  const handleStartEditVariant = (idx) => {
    const target = variantsList[idx];
    if (!target) return;
    setEditingVariantIdx(idx);
    setNewVariantName(target.name || '');
    setNewVariantPrice(String(target.price ?? ''));
    setNewVariantMrp(target.mrp !== undefined && target.mrp !== '' ? String(target.mrp) : String(target.price ?? ''));
    setNewVariantSku(target.sku || '');
    setNewVariantStock(String(target.stockQuantity ?? target.stock ?? 0));
    setVariantError('');
  };

  // Composite / Combo components management (when itemType === 'composite')
  const [compositeComponents, setCompositeComponents] = useState(
    editingItem?.compositeItems || []
  );
  const [selectedComponentId, setSelectedComponentId] = useState('');
  const [componentQty, setComponentQty] = useState(1);

  // Quick Create: Categories State
  const [categoriesList, setCategoriesList] = useState(existingCategories);
  const [catForm, setCatForm] = useState({ name: '', displayOrder: 0, image: '' });
  const [catImageError, setCatImageError] = useState('');
  const catFileInputRef = useRef(null);

  // Quick Create: Brands State
  const [brandsList, setBrandsList] = useState(existingBrands);
  const [brandForm, setBrandForm] = useState({ name: '', displayOrder: 0 });

  // Quick Create: Units State
  const [unitsList, setUnitsList] = useState(existingUnits);
  const [unitForm, setUnitForm] = useState({ uom: 'NOS - NUMBERS', name: '', decimalPlaces: 0 });

  // Loading & Error State
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Sync categories / brands / units if parent changes
  useEffect(() => {
    if (existingCategories?.length) setCategoriesList(existingCategories);
  }, [existingCategories]);
  useEffect(() => {
    if (existingBrands?.length) setBrandsList(existingBrands);
  }, [existingBrands]);
  useEffect(() => {
    if (existingUnits?.length) setUnitsList(existingUnits);
  }, [existingUnits]);

  // =========================================================================
  // 2. QUICK CREATE HANDLERS
  // =========================================================================

  // Handle New Category Image Upload (validating PNG/JPG, <= 64KB, max 256x256)
  const handleCatImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCatImageError('');

    // Format validation
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setCatImageError('Only PNG or JPG files are allowed.');
      return;
    }

    // Size validation: max 64 KB (64 * 1024 bytes)
    if (file.size > 64 * 1024) {
      setCatImageError(`Image size (${Math.round(file.size / 1024)} KB) exceeds 64 KB limit.`);
      return;
    }

    // Dimension validation: max 256x256 px
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        if (img.width > 256 || img.height > 256) {
          setCatImageError(`Dimensions (${img.width}x${img.height}px) exceed 256x256 px.`);
          return;
        }
        setCatForm((prev) => ({ ...prev, image: event.target.result }));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!catForm.name.trim()) return;
    setCatImageError('');
    try {
      const savedCat = await createCategory(
        {
          name: catForm.name.trim(),
          displayOrder: Number(catForm.displayOrder) || 0,
          image: catForm.image || '',
          status: 'Active',
        },
        token
      );
      setCategoriesList((prev) => [...prev, savedCat]);
      setCategory(savedCat.name);
      setCatForm({ name: '', displayOrder: 0, image: '' });
      if (onMasterDataChanged) onMasterDataChanged();
    } catch (err) {
      setCatImageError(err.message || 'Failed to save category to database.');
    }
  };

  const handleSaveBrand = async (e) => {
    e.preventDefault();
    if (!brandForm.name.trim()) return;
    try {
      const savedBrand = await createBrand(
        {
          name: brandForm.name.trim(),
          status: 'Active',
        },
        token
      );
      setBrandsList((prev) => [...prev, savedBrand]);
      setBrand(savedBrand.name);
      setBrandForm({ name: '', displayOrder: 0 });
      if (onMasterDataChanged) onMasterDataChanged();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to save brand to database.');
    }
  };

  const handleSaveUnit = async (e) => {
    e.preventDefault();
    if (!unitForm.name.trim()) return;
    const uomCode = unitForm.uom.split(' - ')[0] || unitForm.name.trim().toUpperCase().slice(0, 3);
    try {
      const savedUnit = await createUnit(
        {
          uomCode,
          name: unitForm.name.trim(),
          decimalPlaces: Number(unitForm.decimalPlaces) || 0,
          status: 'Active',
        },
        token
      );
      setUnitsList((prev) => [...prev, savedUnit]);
      setUnit(savedUnit.name);
      setUnitForm({ uom: 'NOS - NUMBERS', name: '', decimalPlaces: 0 });
      if (onMasterDataChanged) onMasterDataChanged();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to save unit to database.');
    }
  };

  // =========================================================================
  // 3. IMAGE UPLOAD & AI GENERATION
  // =========================================================================

  const handleItemImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setItemImage(event.target.result);
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateWithAi = () => {
    setIsGeneratingAi(true);
    setTimeout(() => {
      // Pick a high-res themed food placeholder image according to category/item
      const foodImages = [
        'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=400&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=400&auto=format&fit=crop&q=80',
      ];
      const randomImg = foodImages[Math.floor(Math.random() * foodImages.length)];
      setItemImage(randomImg);
      setIsGeneratingAi(false);
    }, 900);
  };

  // =========================================================================
  // 4. MODIFIERS DRAG / REORDER / TOGGLE
  // =========================================================================

  const filteredModifiers = useMemo(() => {
    if (!modifierSearch.trim()) return availableModifiers;
    return availableModifiers.filter((m) =>
      m.name.toLowerCase().includes(modifierSearch.toLowerCase())
    );
  }, [availableModifiers, modifierSearch]);

  const handleAddModifier = (mod) => {
    if (selectedModifiers.some((m) => m.id === mod.id)) return;
    setSelectedModifiers((prev) => [...prev, mod]);
  };

  const handleRemoveModifier = (modId) => {
    setSelectedModifiers((prev) => prev.filter((m) => m.id !== modId));
  };

  const moveModifier = (index, direction) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= selectedModifiers.length) return;
    const updated = [...selectedModifiers];
    const [moved] = updated.splice(index, 1);
    updated.splice(newIndex, 0, moved);
    setSelectedModifiers(updated);
  };

  // =========================================================================
  // 5. DIETARY TAGS TOGGLE
  // =========================================================================

  const toggleDietaryTag = (tag) => {
    setSelectedDietaryTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  // =========================================================================
  // 6. SAVE ITEM (BACKEND MONGO INTEGRATION)
  // =========================================================================

  const handleSave = async (e) => {
    e?.preventDefault();
    setErrorMessage('');

    // Validation
    if (!itemName.trim()) {
      setErrorMessage('Item Name is required.');
      return;
    }
    if (!category.trim()) {
      setErrorMessage('Category is required.');
      return;
    }
    if (itemType !== 'variants' && (retailPrice === '' || Number(retailPrice) < 0)) {
      setErrorMessage('Retail Price is required and cannot be negative.');
      return;
    }

    if (itemType === 'variants') {
      if (variantsList.length === 0) {
        setErrorMessage('Please add at least one valid variant before saving.');
        return;
      }
      const seenNames = new Set();
      for (const v of variantsList) {
        const cleanVName = String(v.name || '').trim();
        if (!cleanVName) {
          setErrorMessage('All variants must have a Variant Name.');
          return;
        }
        if (seenNames.has(cleanVName.toLowerCase())) {
          setErrorMessage(`Duplicate variant name "${cleanVName}" is not allowed.`);
          return;
        }
        seenNames.add(cleanVName.toLowerCase());
        if (Number(v.price) <= 0 || isNaN(Number(v.price))) {
          setErrorMessage(`Variant "${cleanVName}" must have a selling price greater than zero.`);
          return;
        }
        if (Number(v.stockQuantity ?? v.stock ?? 0) < 0 || isNaN(Number(v.stockQuantity ?? v.stock ?? 0))) {
          setErrorMessage(`Variant "${cleanVName}" stock cannot be negative.`);
          return;
        }
      }
    }

    if (itemType === 'composite' && compositeComponents.length === 0) {
      setErrorMessage('Please add at least one component to this combo/bundle item.');
      return;
    }

    setSaving(true);

    try {
      const sanitizedVariants =
        itemType === 'variants'
          ? variantsList.map((v, idx) => ({
              ...(v._id ? { _id: v._id } : {}),
              name: String(v.name || '').trim(),
              sku: String(v.sku || '').trim() || buildVariantAutoSku(v.name, variantsList, idx),
              price: Number(v.price),
              mrp: Number(v.mrp !== undefined && v.mrp !== '' ? v.mrp : v.price),
              stockQuantity: Math.max(0, Number(v.stockQuantity ?? v.stock ?? 0)),
              ...(v.recipeId ? { recipeId: v.recipeId } : {}),
              isAvailable: v.isAvailable !== false,
            }))
          : [];

      const computedBasePrice =
        itemType === 'variants'
          ? (Number(retailPrice) > 0
              ? Number(retailPrice)
              : Math.min(...sanitizedVariants.map((v) => v.price)))
          : Number(retailPrice);

      const computedStock =
        itemType === 'variants'
          ? sanitizedVariants.reduce((sum, v) => sum + Number(v.stockQuantity || 0), 0)
          : Number(openInventory) || 0;

      const payload = {
        name: itemName.trim(),
        description: description.trim(),
        category: category.trim(),
        brand: brand.trim(),
        unit: unit.trim(),
        sku: sku.trim(),
        barcode: '',
        mrp: Number(mrp) || computedBasePrice,
        hsn: hsn.trim(),
        price: computedBasePrice,
        minRetailPrice: Number(minRetailPrice) || 0,
        cost: Number(inventoryCost) || 0,
        openInventory: computedStock,
        reorderPoint: Number(reorderPoint) || 0,
        stockQuantity: computedStock,
        lowStockAlert: Number(reorderPoint) || 0,
        saleGst: String(saleGst),
        purchaseGst: String(purchaseGst),
        image: itemImage,
        isAvailable: availableForSale,
        popular: isFavorite,
        isFavorite,
        trackStock,
        openItem,
        weighingScale,
        trackSerial,
        isService,
        itemType,
        dietaryTags: selectedDietaryTags,
        variants: sanitizedVariants,
        compositeItems: itemType === 'composite' ? compositeComponents : [],
        modifiers: selectedModifiers,
      };

      let result;
      if (editingItem && (editingItem._id || editingItem.id)) {
        const id = editingItem._id || editingItem.id;
        result = await updateProduct(id, payload, token);
      } else {
        result = await createProduct(payload, token);
      }

      setSaving(false);
      if (onSaved) {
        onSaved(result, Boolean(editingItem));
      }
    } catch (err) {
      setSaving(false);
      setErrorMessage(err.message || 'Failed to save item. Please check your connection or inputs.');
    }
  };

  // =========================================================================
  // 7. RENDER COMPONENT
  // =========================================================================

  return (
    <div className="w-full bg-slate-50 min-h-screen text-slate-800 pb-16 font-sans">
      {/* ------------------------------------------------------------- */}
      {/* A. PAGE HEADER (ERP Standard)                                 */}
      {/* ------------------------------------------------------------- */}
      <div className="sticky top-0 z-20 bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-md bg-white border border-slate-300 hover:bg-slate-50 flex items-center justify-center text-slate-700 transition-colors cursor-pointer"
            title="Go Back"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">
              {editingItem ? 'Edit Item' : 'Add New Item'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure pricing, availability, dietary info, and stock settings.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-3.5 py-1.5 rounded-md border border-slate-300 text-slate-700 font-medium text-xs bg-white hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-1.5 rounded-md bg-orange-500 hover:bg-orange-600 text-white font-medium text-xs shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            {saving ? (
              <>
                <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                <span>Saving...</span>
              </>
            ) : (
              'Save Item'
            )}
          </button>
        </div>
      </div>

      {/* Error alert banner */}
      {errorMessage && (
        <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 rounded-md flex items-center gap-2.5 text-rose-800 text-xs font-medium">
          <svg className="w-4 h-4 text-rose-500 shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* B. MAIN FORM CONTAINER                                        */}
      {/* ------------------------------------------------------------- */}
      <div className="p-6 space-y-4 max-w-[1550px] mx-auto">
        {/* ----------------------------------------------------------- */}
        {/* 1. ITEM TYPE SELECTOR                                       */}
        {/* ----------------------------------------------------------- */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Item Type
          </label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Standard */}
            <div
              onClick={() => setItemType('standard')}
              className={`p-3.5 rounded-lg border transition-all cursor-pointer flex items-center gap-3 bg-white shadow-xs ${
                itemType === 'standard'
                  ? 'border-orange-500 ring-1 ring-orange-500'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                itemType === 'standard' ? 'border-orange-500' : 'border-slate-300'
              }`}>
                {itemType === 'standard' && <div className="h-2 w-2 rounded-full bg-orange-500" />}
              </div>
              <div>
                <h3 className="font-semibold text-xs text-slate-900">Standard</h3>
                <p className="text-[11px] text-slate-500">One item, one price. Simplest.</p>
              </div>
            </div>

            {/* Variants */}
            <div
              onClick={() => setItemType('variants')}
              className={`p-3.5 rounded-lg border transition-all cursor-pointer flex items-center gap-3 bg-white shadow-xs ${
                itemType === 'variants'
                  ? 'border-orange-500 ring-1 ring-orange-500'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                itemType === 'variants' ? 'border-orange-500' : 'border-slate-300'
              }`}>
                {itemType === 'variants' && <div className="h-2 w-2 rounded-full bg-orange-500" />}
              </div>
              <div>
                <h3 className="font-semibold text-xs text-slate-900">Variants</h3>
                <p className="text-[11px] text-slate-500">Sizes, flavours, colours.</p>
              </div>
            </div>

            {/* Composite / Combo */}
            <div
              onClick={() => setItemType('composite')}
              className={`p-3.5 rounded-lg border transition-all cursor-pointer flex items-center gap-3 bg-white shadow-xs ${
                itemType === 'composite'
                  ? 'border-orange-500 ring-1 ring-orange-500'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                itemType === 'composite' ? 'border-orange-500' : 'border-slate-300'
              }`}>
                {itemType === 'composite' && <div className="h-2 w-2 rounded-full bg-orange-500" />}
              </div>
              <div>
                <h3 className="font-semibold text-xs text-slate-900">Composite / Combo</h3>
                <p className="text-[11px] text-slate-500">Bundle of multiple items.</p>
              </div>
            </div>
          </div>
        </div>

        {/* ----------------------------------------------------------- */}
        {/* DYNAMIC: VARIANTS LIST (If itemType === 'variants')         */}
        {/* ----------------------------------------------------------- */}
        {itemType === 'variants' && (
          <div className="bg-white rounded-lg p-5 border border-slate-200 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Manage Item Variants</h2>
                <p className="text-xs text-slate-500 font-medium">
                  Add sizes or portions (e.g. Full, Half) with individual selling prices, auto/custom SKUs, and separate stock quantities.
                </p>
              </div>
              {variantsList.length > 0 && (
                <span className="rounded-full bg-orange-50 border border-orange-200 px-3 py-1 text-xs font-bold text-orange-700">
                  {variantsList.length} Variant{variantsList.length === 1 ? '' : 's'} Added
                </span>
              )}
            </div>

            {/* Variant Creation / Edit Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-2.5 items-end bg-slate-50 p-3.5 rounded-lg border border-slate-200">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Variant Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g., Full, Half"
                  value={newVariantName}
                  onChange={(e) => setNewVariantName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddOrUpdateVariant();
                    }
                  }}
                  className="w-full h-9 px-3 bg-white border border-slate-300 rounded-md text-xs font-semibold text-slate-900 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Selling Price (₹) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="180"
                  value={newVariantPrice}
                  onChange={(e) => setNewVariantPrice(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddOrUpdateVariant();
                    }
                  }}
                  className="w-full h-9 px-3 bg-white border border-slate-300 rounded-md text-xs font-bold text-slate-900 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  MRP (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Optional"
                  value={newVariantMrp}
                  onChange={(e) => setNewVariantMrp(e.target.value)}
                  className="w-full h-9 px-3 bg-white border border-slate-300 rounded-md text-xs font-semibold text-slate-900 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  SKU (Auto if blank)
                </label>
                <input
                  type="text"
                  placeholder="Auto-generated"
                  value={newVariantSku}
                  onChange={(e) => setNewVariantSku(e.target.value)}
                  className="w-full h-9 px-3 bg-white border border-slate-300 rounded-md text-xs font-mono text-slate-800 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Stock Qty <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="50"
                  value={newVariantStock}
                  onChange={(e) => setNewVariantStock(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddOrUpdateVariant();
                    }
                  }}
                  className="w-full h-9 px-3 bg-white border border-slate-300 rounded-md text-xs font-semibold text-slate-900 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="sm:col-span-2 md:col-span-6 flex items-center justify-between gap-2 pt-1">
                {variantError ? (
                  <span className="text-xs font-semibold text-rose-600">{variantError}</span>
                ) : (
                  <span className="text-[11px] text-slate-500">
                    {editingVariantIdx !== null
                      ? `Editing variant "${variantsList[editingVariantIdx]?.name}" — click Update Variant to save row changes.`
                      : 'Enter variant details above and click + Add Variant.'}
                  </span>
                )}

                <div className="flex items-center gap-2 shrink-0">
                  {editingVariantIdx !== null && (
                    <button
                      type="button"
                      onClick={resetVariantInputs}
                      className="px-3.5 h-9 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleAddOrUpdateVariant}
                    className="px-4 h-9 bg-orange-500 text-white rounded-md text-xs font-bold hover:bg-orange-600 cursor-pointer transition-colors"
                  >
                    {editingVariantIdx !== null ? 'Update Variant' : '+ Add Variant'}
                  </button>
                </div>
              </div>
            </div>

            {/* Variants Table */}
            <div className="border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-black border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Variant Name</th>
                    <th className="py-2.5 px-4">SKU</th>
                    <th className="py-2.5 px-4">Price</th>
                    <th className="py-2.5 px-4">MRP</th>
                    <th className="py-2.5 px-4">Stock</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {variantsList.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 px-4 text-center text-slate-400">
                        No variants added yet. Add variants such as Full or Half above.
                      </td>
                    </tr>
                  ) : (
                    variantsList.map((v, i) => (
                      <tr
                        key={v._id || `${v.name}_${i}`}
                        className={`hover:bg-slate-50/70 ${editingVariantIdx === i ? 'bg-orange-50/50' : ''}`}
                      >
                        <td className="py-2.5 px-4 font-bold text-slate-900">{v.name}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-600">{v.sku || '—'}</td>
                        <td className="py-2.5 px-4 font-bold text-slate-900">₹{Number(v.price || 0)}</td>
                        <td className="py-2.5 px-4 font-medium text-slate-500">₹{Number(v.mrp || v.price || 0)}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-700">{Number(v.stockQuantity ?? v.stock ?? 0)}</td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleStartEditVariant(i)}
                              className="text-orange-600 hover:text-orange-800 font-bold cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setVariantsList((prev) => prev.filter((_, idx) => idx !== i));
                                if (editingVariantIdx === i) resetVariantInputs();
                                else if (editingVariantIdx !== null && editingVariantIdx > i) {
                                  setEditingVariantIdx(editingVariantIdx - 1);
                                }
                              }}
                              className="text-rose-500 hover:text-rose-700 font-bold cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ----------------------------------------------------------- */}
        {/* DYNAMIC: COMPOSITE / COMBO LIST (If itemType === 'composite') */}
        {/* ----------------------------------------------------------- */}
        {itemType === 'composite' && (
          <div className="bg-white rounded-lg p-5 border border-slate-200 shadow-2xs space-y-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Combo Components (Bundle Items)</h2>
              <p className="text-xs text-slate-500 font-medium">Select component items bundled into this package.</p>
            </div>

            <div className="flex items-center gap-3">
              <select
                value={selectedComponentId}
                onChange={(e) => setSelectedComponentId(e.target.value)}
                className="flex-1 px-4 py-2 border border-slate-200 rounded-md text-sm font-semibold focus:outline-none focus:border-orange-500"
              >
                <option value="">Select an item to bundle...</option>
                {allProducts.map((p) => (
                  <option key={p._id || p.id} value={p._id || p.id}>
                    {p.name} (₹{p.price})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                value={componentQty}
                onChange={(e) => setComponentQty(Math.max(1, Number(e.target.value)))}
                className="w-24 px-4 py-2 border border-slate-200 rounded-md text-sm font-semibold focus:outline-none focus:border-orange-500"
                placeholder="Qty"
              />
              <button
                type="button"
                onClick={() => {
                  if (!selectedComponentId) return;
                  const prod = allProducts.find((p) => (p._id || p.id) === selectedComponentId);
                  if (!prod) return;
                  setCompositeComponents((prev) => [
                    ...prev,
                    {
                      productId: selectedComponentId,
                      name: prod.name,
                      quantity: componentQty,
                      unitPrice: prod.price,
                    },
                  ]);
                  setSelectedComponentId('');
                  setComponentQty(1);
                }}
                className="px-4 py-2 bg-orange-500 text-white rounded-md text-xs font-bold hover:bg-orange-600 cursor-pointer"
              >
                + Add Component
              </button>
            </div>

            {compositeComponents.length > 0 && (
              <div className="border border-slate-200 rounded-md overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-black border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">Component Item</th>
                      <th className="py-2.5 px-4">Qty</th>
                      <th className="py-2.5 px-4">Unit Price</th>
                      <th className="py-2.5 px-4">Subtotal</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {compositeComponents.map((c, i) => (
                      <tr key={i} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-4 font-bold text-slate-900">{c.name}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-700">{c.quantity}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-700">₹{c.unitPrice}</td>
                        <td className="py-2.5 px-4 font-bold text-slate-900">₹{c.quantity * c.unitPrice}</td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setCompositeComponents((prev) => prev.filter((_, idx) => idx !== i))}
                            className="text-rose-500 hover:text-rose-700 font-bold cursor-pointer"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ----------------------------------------------------------- */}
        {/* 2-COLUMN SECTION: LEFT FORM + RIGHT QUICK-CREATE CARDS      */}
        {/* ----------------------------------------------------------- */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* ========================================================= */}
          {/* LEFT COLUMN: BASIC DETAILS, PRICING, MODIFIERS, TAX       */}
          {/* ========================================================= */}
          <div className="lg:col-span-8 space-y-5">
            {/* CARD 1: BASIC DETAILS */}
            <div className="bg-white rounded-lg p-6 border border-slate-200/90 shadow-2xs space-y-4">
              <h2 className="text-base font-extrabold text-slate-900 tracking-tight">Basic Details</h2>

              {/* Item Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                  Item Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Margherita Pizza"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all"
                />
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Description</label>
                <textarea
                  rows={2}
                  placeholder="Brief description, ingredients, anything worth highlighting..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all"
                />
              </div>

              {/* Category, Brand, Unit Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {/* Category Dropdown */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-orange-500 transition-all"
                  >
                    <option value="">Select category</option>
                    {categoriesList.map((c) => (
                      <option key={c.id || c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Brand Dropdown */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Brand</label>
                  <select
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-orange-500 transition-all"
                  >
                    <option value="">No brand</option>
                    {brandsList.map((b) => (
                      <option key={b.id || b.name} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Unit Dropdown */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Unit</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-orange-500 transition-all"
                  >
                    <option value="">No unit</option>
                    {unitsList.map((u) => (
                      <option key={u.id || u.name} value={u.name}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* SKU, MRP, HSN Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">SKU / Item Code</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="1001"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-orange-500 transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">MRP (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={mrp}
                    onChange={(e) => setMrp(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-orange-500 transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">HSN / SAC</label>
                  <input
                    type="text"
                    placeholder="e.g., 1905"
                    value={hsn}
                    onChange={(e) => setHsn(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-orange-500 transition-all"
                  />
                </div>
              </div>

              {/* + New Category quick helper link */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('new-category-card');
                    el?.scrollIntoView({ behavior: 'smooth' });
                    el?.classList.add('ring-2', 'ring-orange-500');
                    setTimeout(() => el?.classList.remove('ring-2', 'ring-orange-500'), 1500);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                >
                  <span className="text-sm font-extrabold">+</span> New Category
                </button>
              </div>
            </div>

            {/* CARD 2: PRICING & STOCK */}
            <div className="bg-white rounded-lg p-6 border border-slate-200/90 shadow-2xs space-y-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 tracking-tight">Pricing &amp; Stock</h2>
                <p className="text-xs text-slate-400 font-medium">
                  {itemType === 'variants'
                    ? 'Selling price and stock are managed per variant above (base retail price defaults to the lowest variant price).'
                    : 'Same price or per store - scales to 100+ stores'}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                    {itemType === 'variants' ? 'Base Price (Auto)' : 'Retail Price'} {itemType !== 'variants' && <span className="text-rose-500">*</span>}
                  </label>
                  <input
                    type="number"
                    min="0"
                    required={itemType !== 'variants'}
                    value={retailPrice}
                    onChange={(e) => setRetailPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-black text-slate-900 focus:bg-white focus:outline-none focus:border-orange-500 transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider">
                    Min Retail Price
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={minRetailPrice}
                    onChange={(e) => setMinRetailPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-orange-500 transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider">
                    Inventory Cost
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={inventoryCost}
                    onChange={(e) => setInventoryCost(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-orange-500 transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider">
                    Open Inventory
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={openInventory}
                    onChange={(e) => setOpenInventory(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-orange-500 transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider">
                    Reorder Point
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={reorderPoint}
                    onChange={(e) => setReorderPoint(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-orange-500 transition-all"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500 font-medium pt-1">
                <svg className="w-4 h-4 text-sky-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Switch to Per-store or By group above for different prices per location.</span>
              </div>
            </div>

            {/* ROW WITH MODIFIERS + TAX & GST */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* MODIFIERS (col-span-7) */}
              <div className="md:col-span-7 bg-white rounded-lg p-6 border border-slate-200/90 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-slate-900">Modifiers</h2>
                  <span className="text-xs font-bold text-slate-500">Selected ({selectedModifiers.length})</span>
                </div>

                <div className="space-y-3">
                  {/* Search Modifiers */}
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search modifiers..."
                      value={modifierSearch}
                      onChange={(e) => setModifierSearch(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold text-slate-900 focus:outline-none focus:border-orange-500"
                    />
                    <svg className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>

                  {/* Available Modifiers Badges */}
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                    {filteredModifiers.map((mod) => {
                      const isAdded = selectedModifiers.some((m) => m.id === mod.id);
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => handleAddModifier(mod)}
                          disabled={isAdded}
                          className={`text-xs px-2.5 py-1 rounded-lg font-bold border transition-colors flex items-center gap-1.5 cursor-pointer ${
                            isAdded
                              ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                              : 'bg-white text-slate-700 border-slate-300 hover:border-slate-800 hover:text-slate-900'
                          }`}
                        >
                          <span>{mod.name}</span>
                          <span className="text-[10px] text-slate-400">+₹{mod.price}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Modifiers Drag / Reorder Box */}
                  <div className="p-3 bg-slate-50 border border-dashed border-slate-200 rounded-md min-h-[90px] space-y-1.5">
                    {selectedModifiers.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-6 font-medium">
                        Pick modifiers from the list to add them here. Drag to reorder.
                      </p>
                    ) : (
                      selectedModifiers.map((mod, idx) => (
                        <div
                          key={mod.id}
                          className="flex items-center justify-between px-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs font-bold shadow-2xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-slate-400 font-mono text-[10px]">{idx + 1}.</span>
                            <span className="text-slate-800">{mod.name}</span>
                            <span className="text-[10px] text-emerald-600 font-semibold">+₹{mod.price}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveModifier(idx, -1)}
                              disabled={idx === 0}
                              className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-20 cursor-pointer"
                              title="Move Up"
                            >
                              ▲
                            </button>
                            <button
                              type="button"
                              onClick={() => moveModifier(idx, 1)}
                              disabled={idx === selectedModifiers.length - 1}
                              className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-20 cursor-pointer"
                              title="Move Down"
                            >
                              ▼
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveModifier(mod.id)}
                              className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer text-sm font-black"
                              title="Remove"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* TAX & GST (col-span-5) */}
              <div className="md:col-span-5 bg-white rounded-lg p-6 border border-slate-200/90 shadow-2xs space-y-4">
                <h2 className="text-base font-extrabold text-slate-900">Tax & GST</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                      Sale GST <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={saleGst}
                      onChange={(e) => setSaleGst(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-bold text-slate-900 focus:bg-white focus:outline-none focus:border-orange-500"
                    >
                      <option value="0%">0% (Exempt)</option>
                      <option value="5%">5% (Standard F&B)</option>
                      <option value="12%">12%</option>
                      <option value="18%">18%</option>
                      <option value="28%">28%</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700">Purchase GST</label>
                    <select
                      value={purchaseGst}
                      onChange={(e) => setPurchaseGst(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-bold text-slate-900 focus:bg-white focus:outline-none focus:border-orange-500"
                    >
                      <option value="0%">0%</option>
                      <option value="5%">5%</option>
                      <option value="12%">12%</option>
                      <option value="18%">18%</option>
                      <option value="28%">28%</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* RIGHT COLUMN: QUICK-CREATE FOR CATEGORY, BRAND, UNIT      */}
          {/* ========================================================= */}
          <div className="lg:col-span-4 space-y-5">
            {/* QUICK-CREATE 1: NEW CATEGORY */}
            <div id="new-category-card" className="bg-white rounded-lg p-5 border border-slate-200/90 shadow-2xs space-y-3 transition-all">
              <div className="flex gap-4">
                {/* PREVIEW BOX */}
                <div className="w-24 shrink-0 space-y-1">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Preview</span>
                  <div className="h-24 w-24 rounded-md bg-slate-100 border border-slate-200 flex flex-col items-center justify-center overflow-hidden">
                    {catForm.image ? (
                      <img src={catForm.image} alt="Preview" className="h-full w-full object-cover" />
                    ) : (
                      <svg className="w-8 h-8 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    )}
                  </div>
                </div>

                {/* FORM FIELDS */}
                <div className="flex-1 space-y-2">
                  <h3 className="text-sm font-extrabold text-slate-900 leading-tight">New Category</h3>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Basic Information</span>
                    <input
                      type="text"
                      placeholder="e.g., Appetizers"
                      value={catForm.name}
                      onChange={(e) => setCatForm((prev) => ({ ...prev, name: e.target.value }))}
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Category Image</span>
                    <input
                      type="file"
                      ref={catFileInputRef}
                      onChange={handleCatImageUpload}
                      accept="image/png,image/jpeg"
                      className="hidden"
                    />
                    <div
                      onClick={() => catFileInputRef.current?.click()}
                      className="p-2 border border-dashed border-slate-300 hover:border-slate-400 rounded-md text-center cursor-pointer transition-colors"
                    >
                      <svg className="w-4 h-4 mx-auto text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <p className="text-[10px] text-slate-600 font-semibold mt-0.5">Drop image here, or browse</p>
                      <p className="text-[9px] text-slate-400">PNG, JPG · up to 64 KB · max 256×256 px</p>
                    </div>
                    {catImageError && (
                      <p className="text-[10px] text-rose-500 font-bold">{catImageError}</p>
                    )}
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setCatForm({ name: '', displayOrder: 0, image: '' })}
                      className="px-3 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveCategory}
                      className="px-3 py-1 text-xs font-bold bg-orange-500 text-white rounded-lg hover:bg-orange-600 cursor-pointer"
                    >
                      Save Category
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* QUICK-CREATE 2: NEW BRAND */}
            <div className="bg-white rounded-lg p-5 border border-slate-200/90 shadow-2xs space-y-3">
              <div className="flex gap-4">
                {/* PREVIEW BOX */}
                <div className="w-20 shrink-0 space-y-1">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">New Brand</span>
                  <div className="h-20 w-20 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center font-black text-2xl text-slate-400">
                    {brandForm.name ? brandForm.name[0].toUpperCase() : '?'}
                  </div>
                </div>

                {/* FORM FIELDS */}
                <div className="flex-1 space-y-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Brand Details</span>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-0.5">
                      <label className="text-[10px] font-bold text-slate-600">Brand Name *</label>
                      <input
                        type="text"
                        placeholder="e.g., Nike"
                        value={brandForm.name}
                        onChange={(e) => setBrandForm((prev) => ({ ...prev, name: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold focus:outline-none focus:border-orange-500"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <label className="text-[10px] font-bold text-slate-600">Display Order</label>
                      <input
                        type="number"
                        min="0"
                        value={brandForm.displayOrder}
                        onChange={(e) => setBrandForm((prev) => ({ ...prev, displayOrder: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold focus:outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setBrandForm({ name: '', displayOrder: 0 })}
                      className="px-3 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveBrand}
                      className="px-3 py-1 text-xs font-bold bg-orange-500 text-white rounded-lg hover:bg-orange-600 cursor-pointer"
                    >
                      Save Brand
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* QUICK-CREATE 3: NEW UNIT */}
            <div className="bg-white rounded-lg p-5 border border-slate-200/90 shadow-2xs space-y-3">
              <div className="flex gap-4">
                {/* PREVIEW BOX */}
                <div className="w-20 shrink-0 space-y-1">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">New Unit</span>
                  <div className="h-20 w-20 rounded-md bg-sky-50 border border-sky-100 flex items-center justify-center font-black text-sm text-sky-800">
                    {unitForm.name ? unitForm.name.slice(0, 3).toUpperCase() : 'NOS'}
                  </div>
                </div>

                {/* FORM FIELDS */}
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Unit Details</span>
                    <span className="text-[10px] text-slate-400">{unitForm.decimalPlaces} decimal places</span>
                  </div>

                  <div className="space-y-1.5">
                    <select
                      value={unitForm.uom}
                      onChange={(e) => setUnitForm((prev) => ({ ...prev, uom: e.target.value }))}
                      className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold focus:outline-none focus:border-orange-500"
                    >
                      <option value="NOS - NUMBERS">NOS - NUMBERS</option>
                      <option value="PCS - PIECES">PCS - PIECES</option>
                      <option value="KGS - KILOGRAMS">KGS - KILOGRAMS</option>
                      <option value="LTR - LITRES">LTR - LITRES</option>
                      <option value="BOX - BOXES">BOX - BOXES</option>
                    </select>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="e.g., Kilogram"
                        value={unitForm.name}
                        onChange={(e) => setUnitForm((prev) => ({ ...prev, name: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold focus:outline-none focus:border-orange-500"
                      />
                      <input
                        type="number"
                        min="0"
                        max="4"
                        placeholder="Decimals (0)"
                        value={unitForm.decimalPlaces}
                        onChange={(e) => setUnitForm((prev) => ({ ...prev, decimalPlaces: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold focus:outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setUnitForm({ uom: 'NOS - NUMBERS', name: '', decimalPlaces: 0 })}
                      className="px-3 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveUnit}
                      className="px-3 py-1 text-xs font-bold bg-orange-500 text-white rounded-lg hover:bg-orange-600 cursor-pointer"
                    >
                      Save Unit
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ----------------------------------------------------------- */}
        {/* BOTTOM ROW: 4 CARDS (Image, Availability, Behavior, Dietary)*/}
        {/* ----------------------------------------------------------- */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* CARD 1: ITEM IMAGE */}
          <div className="bg-white rounded-lg p-5 border border-slate-200/90 shadow-2xs space-y-3.5 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 mb-2">Item Image</h2>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleItemImageUpload}
                accept="image/png,image/jpeg"
                className="hidden"
              />

              {itemImage ? (
                <div className="relative group rounded-md overflow-hidden border border-slate-200 bg-slate-50 aspect-square flex items-center justify-center">
                  {itemImage.startsWith('http') || itemImage.startsWith('data:') ? (
                    <img src={itemImage} alt="Item" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-5xl">{itemImage}</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setItemImage('')}
                    className="absolute top-2 right-2 bg-slate-900/80 text-white p-1 rounded-full text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    title="Remove image"
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-200 hover:border-slate-400 rounded-md p-6 text-center cursor-pointer transition-colors bg-slate-50/50"
                >
                  <svg className="w-8 h-8 mx-auto text-slate-400 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <p className="text-xs font-bold text-slate-800">Drop image here, or browse</p>
                  <p className="text-[10px] text-slate-400 mt-1">PNG or JPG, cropped to a square for the POS</p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleGenerateWithAi}
              disabled={isGeneratingAi}
              className="w-full py-2 px-3 border border-slate-200 hover:border-slate-300 rounded-md text-xs font-extrabold text-slate-700 bg-white hover:bg-slate-50 flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            >
              <span className="text-purple-600">✨</span>
              {isGeneratingAi ? 'Generating image...' : 'Generate with AI'}
            </button>
          </div>

          {/* CARD 2: AVAILABILITY */}
          <div className="bg-white rounded-lg p-5 border border-slate-200/90 shadow-2xs space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">Availability</h2>

            <div className="space-y-4">
              {/* Available for sale */}
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="text-xs font-extrabold text-slate-900">Available for sale</span>
                  </div>
                  <p className="text-[11px] text-slate-400 font-medium">Item can be sold in POS</p>
                </div>
                <button
                  type="button"
                  onClick={() => setAvailableForSale(!availableForSale)}
                  className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                    availableForSale ? 'bg-orange-500' : 'bg-slate-200'
                  }`}
                >
                  <div
                    className={`h-4 w-4 rounded-full bg-white transition-transform absolute top-1 ${
                      availableForSale ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Favorite */}
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <svg className="w-4 h-4 text-amber-500" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                    <span className="text-xs font-extrabold text-slate-900">Favorite</span>
                  </div>
                  <p className="text-[11px] text-slate-400 font-medium">Show first on the POS favourites tab</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFavorite(!isFavorite)}
                  className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                    isFavorite ? 'bg-orange-500' : 'bg-slate-200'
                  }`}
                >
                  <div
                    className={`h-4 w-4 rounded-full bg-white transition-transform absolute top-1 ${
                      isFavorite ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* CARD 3: BEHAVIOR */}
          <div className="bg-white rounded-lg p-5 border border-slate-200/90 shadow-2xs space-y-3">
            <h2 className="text-base font-extrabold text-slate-900">Behavior</h2>

            <div className="space-y-3">
              {/* Track stock */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Track stock</h4>
                  <p className="text-[10px] text-slate-400">Maintain inventory counts for this item</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTrackStock(!trackStock)}
                  className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                    trackStock ? 'bg-orange-500' : 'bg-slate-200'
                  }`}
                >
                  <div
                    className={`h-3.5 w-3.5 rounded-full bg-white transition-transform absolute top-0.5 ${
                      trackStock ? 'translate-x-4.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Open item */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Open item (confirm qty & price)</h4>
                  <p className="text-[10px] text-slate-400">In POS, each tap confirms quantity and price</p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenItem(!openItem)}
                  className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                    openItem ? 'bg-orange-500' : 'bg-slate-200'
                  }`}
                >
                  <div
                    className={`h-3.5 w-3.5 rounded-full bg-white transition-transform absolute top-0.5 ${
                      openItem ? 'translate-x-4.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Weighing scale item */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Weighing scale item</h4>
                  <p className="text-[10px] text-slate-400">Barcode based weighing scale item</p>
                </div>
                <button
                  type="button"
                  onClick={() => setWeighingScale(!weighingScale)}
                  className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                    weighingScale ? 'bg-orange-500' : 'bg-slate-200'
                  }`}
                >
                  <div
                    className={`h-3.5 w-3.5 rounded-full bg-white transition-transform absolute top-0.5 ${
                      weighingScale ? 'translate-x-4.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Track serial numbers */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Track serial numbers</h4>
                  <p className="text-[10px] text-slate-400">Capture a serial number on each sale</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTrackSerial(!trackSerial)}
                  className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                    trackSerial ? 'bg-orange-500' : 'bg-slate-200'
                  }`}
                >
                  <div
                    className={`h-3.5 w-3.5 rounded-full bg-white transition-transform absolute top-0.5 ${
                      trackSerial ? 'translate-x-4.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Service item */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Service item</h4>
                  <p className="text-[10px] text-slate-400">Represents a service, not a physical good</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsService(!isService)}
                  className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                    isService ? 'bg-orange-500' : 'bg-slate-200'
                  }`}
                >
                  <div
                    className={`h-3.5 w-3.5 rounded-full bg-white transition-transform absolute top-0.5 ${
                      isService ? 'translate-x-4.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* CARD 4: DIETARY TAGS */}
          <div className="bg-white rounded-lg p-5 border border-slate-200/90 shadow-2xs space-y-3">
            <h2 className="text-base font-extrabold text-slate-900">Dietary Tags</h2>

            <div className="flex flex-wrap gap-1.5">
              {allDietaryTags.map((tag) => {
                const isSelected = selectedDietaryTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleDietaryTag(tag)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer flex items-center gap-1 ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span>{tag}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export { AddItem as LithosAddItem };
