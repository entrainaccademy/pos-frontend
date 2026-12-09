import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { lazyWithRetry, LazyBoundary, TabLoadingFallback } from '../../utils/lazyWithRetry';
const PurchaseOrdersView = lazyWithRetry(() => import('./PurchaseOrdersView'), 'mgr_po');
import {
  fetchInventory,
  fetchPurchases,
  createPurchase,
  fetchWastages,
  createWastage,
  adjustProductStock,
  toggleProductAvailability,
  fetchInventoryTransactions,
  fetchSuppliers,
  createSupplier,
  fetchPurchaseReturns,
  createPurchaseReturn,
  fetchStockTransfers,
  createStockTransfer,
} from '../../services/api';

/**
 * TAB TO ROUTE & VIEW MAPPINGS
 */
const INVENTORY_TABS = [
  { id: 'inv_po', view: 'po', label: 'Purchase Orders', path: '/purchase-orders' },
  { id: 'inv_returns', view: 'returns', label: 'Purchase Returns', path: '/purchase-returns' },
  { id: 'inv_suppliers', view: 'suppliers', label: 'Suppliers', path: '/suppliers' },
  { id: 'inv_onhand', view: 'onhand', label: 'Stock on Hand', path: '/stock-on-hand' },
  { id: 'inv_integrity', view: 'integrity', label: 'Stock Integrity', path: '/stock-integrity' },
  { id: 'inv_movements', view: 'movements', label: 'Stock Movements', path: '/stock-movements' },
  { id: 'inv_transfers', view: 'transfers', label: 'Stock Transfers', path: '/stock-transfers' },
  { id: 'inv_adjustments', view: 'adjustments', label: 'Stock Adjustments', path: '/stock-adjustments' },
];

export default function ManagerInventory({
  token,
  activeTab = 'inv_po',
  subTab = 'purchases',
  products: initialProducts = [],
  onProductUpdated,
  onNavigateTab,
}) {
  // Sync view from activeTab
  const getViewFromTab = useCallback((tab) => {
    const found = INVENTORY_TABS.find((t) => t.id === tab);
    return found ? found.view : 'po';
  }, []);

  const [currentView, setCurrentView] = useState(() => getViewFromTab(activeTab));

  useEffect(() => {
    setCurrentView(getViewFromTab(activeTab));
  }, [activeTab, getViewFromTab]);

  const handleSwitchTab = (tabId, targetPath) => {
    setCurrentView(getViewFromTab(tabId));
    if (onNavigateTab) {
      onNavigateTab(tabId, null, targetPath);
    }
  };

  // ---------------------------------------------------------------------------
  // STATE MANAGEMENT
  // ---------------------------------------------------------------------------
  const [purchases, setPurchases] = useState([]);
  const [wastages, setWastages] = useState([]);
  const [inventoryTransactions, setInventoryTransactions] = useState([]);
  const [inventoryList, setInventoryList] = useState([]);
  const [inventorySummary, setInventorySummary] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // ---------------------------------------------------------------------------
  // SUPPLIERS DIRECTORY STATE
  // ---------------------------------------------------------------------------
  const [suppliersList, setSuppliersList] = useState([]);

  // ---------------------------------------------------------------------------
  // PURCHASE RETURNS STATE
  // ---------------------------------------------------------------------------
  const [purchaseReturns, setPurchaseReturns] = useState([]);

  // ---------------------------------------------------------------------------
  // STOCK TRANSFERS STATE
  // ---------------------------------------------------------------------------
  const [stockTransfers, setStockTransfers] = useState([]);

  // ---------------------------------------------------------------------------
  // MODAL STATES
  // ---------------------------------------------------------------------------
  const [showPoModal, setShowPoModal] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showWastageModal, setShowWastageModal] = useState(false);
  const [showStockAdjustModal, setShowStockAdjustModal] = useState(false);
  const [selectedPoForView, setSelectedPoForView] = useState(null);
  const [selectedProductForAdjust, setSelectedProductForAdjust] = useState(null);

  // Filters & Searches
  const [poFilterStatus, setPoFilterStatus] = useState('ALL');
  const [poSearchQuery, setPoSearchQuery] = useState('');
  const [returnsFilterStatus, setReturnsFilterStatus] = useState('ALL');
  const [returnsSearch, setReturnsSearch] = useState('');
  const [supplierCategoryFilter, setSupplierCategoryFilter] = useState('ALL');
  const [supplierSearch, setSupplierSearch] = useState('');
  const [onHandCategoryFilter, setOnHandCategoryFilter] = useState('ALL');
  const [onHandStockFilter, setOnHandStockFilter] = useState('ALL');
  const [onHandSearch, setOnHandSearch] = useState('');
  const [movementsFilterType, setMovementsFilterType] = useState('ALL');
  const [movementsSearch, setMovementsSearch] = useState('');
  const [integrityCounts, setIntegrityCounts] = useState({});

  // ---------------------------------------------------------------------------
  // FORM STATES
  // ---------------------------------------------------------------------------
  // 1. PO Form
  const [poForm, setPoForm] = useState({
    invoiceNumber: `PO-${Date.now().toString().slice(-6)}`,
    supplierName: '',
    supplierContact: '',
    orderDate: new Date().toISOString().split('T')[0],
    expectedDelivery: '',
    paymentStatus: 'PAID',
    taxRate: '5%',
    notes: '',
    items: [
      {
        itemName: '',
        category: 'Raw Materials',
        quantity: 10,
        unit: 'KG',
        unitCost: 150,
      },
    ],
  });
  const [savingPo, setSavingPo] = useState(false);

  // 2. Return Form
  const [returnForm, setReturnForm] = useState({
    originalPo: '',
    supplierName: '',
    itemName: '',
    quantity: 1,
    unit: 'KG',
    refundAmount: 0,
    reason: 'Damaged / Defective',
    notes: '',
  });

  // 3. New Supplier Form
  const [supplierForm, setSupplierForm] = useState({
    name: '',
    category: 'Dairy & Milk',
    contactPerson: '',
    contact: '',
    email: '',
    address: '',
    gstin: '',
    leadTime: '24 Hours',
  });

  // 4. New Transfer Form
  const [transferForm, setTransferForm] = useState({
    source: 'Central Cold Storage',
    destination: 'Counter Dessert Display',
    itemName: '',
    quantity: 10,
    unit: 'PCS',
    notes: '',
  });

  // 5. Wastage Form
  const [wasteProdName, setWasteProdName] = useState('');
  const [wasteQty, setWasteQty] = useState(1);
  const [wasteReason, setWasteReason] = useState('damaged');
  const [wasteNotes, setWasteNotes] = useState('');

  // 6. Quick Adjust Form
  const [adjustUnits, setAdjustUnits] = useState(10);
  const [adjustType, setAdjustType] = useState('added');
  const [adjustReason, setAdjustReason] = useState('Fresh Inventory Inflow');
  const [isSubmittingAdjust, setIsSubmittingAdjust] = useState(false);

  const initialProductsRef = useRef(initialProducts);
  initialProductsRef.current = initialProducts;

  // ---------------------------------------------------------------------------
  // LOAD DATA FROM API
  // ---------------------------------------------------------------------------
  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [purData, wstData, invData, txData, supData, retData, trfData] = await Promise.all([
        fetchPurchases(token).catch(() => []),
        fetchWastages(token).catch(() => []),
        fetchInventory(token).catch(() => null),
        fetchInventoryTransactions({ limit: 300 }, token).catch(() => []),
        fetchSuppliers(token).catch(() => []),
        fetchPurchaseReturns(token).catch(() => []),
        fetchStockTransfers(token).catch(() => []),
      ]);
      setPurchases(Array.isArray(purData) ? purData : []);
      setWastages(Array.isArray(wstData) ? wstData : []);
      setInventoryTransactions(Array.isArray(txData) ? txData : []);
      setSuppliersList(Array.isArray(supData) ? supData : []);
      setPurchaseReturns(Array.isArray(retData) ? retData : []);
      setStockTransfers(Array.isArray(trfData) ? trfData : []);
      if (invData && Array.isArray(invData.products)) {
        setInventoryList(invData.products);
        setInventorySummary(invData.summary || null);
      } else if (Array.isArray(initialProductsRef.current) && initialProductsRef.current.length > 0) {
        setInventoryList(initialProductsRef.current);
      }
    } catch (err) {
      console.warn('Failed to load inventory data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Sync initialProducts whenever updated by cashier checkout or edits
  useEffect(() => {
    if (Array.isArray(initialProducts) && initialProducts.length > 0) {
      setInventoryList(initialProducts);
    }
  }, [initialProducts]);

  // Lightweight stock-only refresh for order completions (never reloads all 7 inventory tables)
  useEffect(() => {
    let lastSyncAt = 0;
    const refreshStockSummary = async () => {
      const now = Date.now();
      if (now - lastSyncAt < 1500) return;
      lastSyncAt = now;
      try {
        const [invData, txData] = await Promise.all([
          fetchInventory(token).catch(() => null),
          fetchInventoryTransactions({ limit: 300 }, token).catch(() => null),
        ]);
        if (invData && Array.isArray(invData.products)) {
          setInventoryList(invData.products);
          setInventorySummary(invData.summary || null);
        }
        if (Array.isArray(txData)) {
          setInventoryTransactions(txData);
        }
      } catch {}
    };
    const handleStorage = (e) => {
      if (e.key === 'laban_last_order_timestamp') {
        refreshStockSummary();
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  }, [token]);

  // ---------------------------------------------------------------------------
  // HANDLERS
  // ---------------------------------------------------------------------------
  // PO line items
  const handleAddItemRow = () => {
    setPoForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          itemName: '',
          category: 'Raw Materials',
          quantity: 1,
          unit: 'KG',
          unitCost: 100,
        },
      ],
    }));
  };

  const handleRemoveItemRow = (index) => {
    if (poForm.items.length <= 1) return;
    setPoForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  };

  const handleItemFieldChange = (index, field, value) => {
    setPoForm((prev) => {
      const updated = [...prev.items];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, items: updated };
    });
  };

  const handleSelectCatalogProduct = (index, prodName) => {
    const prod = inventoryList.find((p) => p.name === prodName);
    if (!prod) return;
    setPoForm((prev) => {
      const updated = [...prev.items];
      updated[index] = {
        ...updated[index],
        itemName: prod.name,
        category: prod.category || 'Desserts',
        unitCost: prod.costPrice || (prod.price ? Math.round(prod.price * 0.45) : 50),
      };
      return { ...prev, items: updated };
    });
  };

  // PO Totals
  const subtotalAmount = useMemo(() => {
    return poForm.items.reduce((sum, item) => {
      const q = Number(item.quantity) || 0;
      const c = Number(item.unitCost) || 0;
      return sum + q * c;
    }, 0);
  }, [poForm.items]);

  const taxRateNum = parseFloat(poForm.taxRate) || 0;
  const calculatedTax = (subtotalAmount * taxRateNum) / 100;
  const grandTotalAmount = subtotalAmount + calculatedTax;

  // Save PO
  const handleSavePurchaseOrder = async (e) => {
    e.preventDefault();
    if (!poForm.supplierName.trim()) {
      alert('Please enter a Supplier Name');
      return;
    }
    const hasEmptyItem = poForm.items.some((it) => !it.itemName.trim() || Number(it.quantity) <= 0);
    if (hasEmptyItem) {
      alert('Please make sure all items have a description and valid quantity');
      return;
    }

    setSavingPo(true);
    try {
      const payload = {
        invoiceNumber: poForm.invoiceNumber.trim(),
        supplierName: poForm.supplierName.trim(),
        supplierContact: poForm.supplierContact.trim(),
        purchaseDate: poForm.orderDate,
        expectedDelivery: poForm.expectedDelivery,
        paymentStatus: poForm.paymentStatus,
        subtotal: subtotalAmount,
        taxAmount: calculatedTax,
        totalAmount: grandTotalAmount,
        notes: poForm.notes.trim(),
        items: poForm.items.map((it) => ({
          itemName: it.itemName.trim(),
          category: it.category || 'Raw Materials',
          quantity: Number(it.quantity),
          unit: it.unit || 'KG',
          unitCost: Number(it.unitCost),
          totalCost: Number(it.quantity) * Number(it.unitCost),
        })),
      };

      await createPurchase(payload, token);
      showToast(`Purchase Order ${payload.invoiceNumber} created & inventory updated!`);
      setShowPoModal(false);

      // Reset form
      setPoForm({
        invoiceNumber: `PO-${Date.now().toString().slice(-6)}`,
        supplierName: '',
        supplierContact: '',
        orderDate: new Date().toISOString().split('T')[0],
        expectedDelivery: '',
        paymentStatus: 'PAID',
        taxRate: '5%',
        notes: '',
        items: [
          {
            itemName: '',
            category: 'Raw Materials',
            quantity: 10,
            unit: 'KG',
            unitCost: 150,
          },
        ],
      });

      loadData();
    } catch (err) {
      alert(err.message || 'Failed to create purchase order');
    } finally {
      setSavingPo(false);
    }
  };

  // Save Return
  const handleSaveReturn = async (e) => {
    e.preventDefault();
    if (!returnForm.supplierName.trim() || !returnForm.itemName.trim()) {
      alert('Please fill in Supplier and Item name');
      return;
    }

    try {
      const saved = await createPurchaseReturn(
        {
          originalPo: returnForm.originalPo.trim() || `PO-${Date.now().toString().slice(-5)}`,
          supplierName: returnForm.supplierName.trim(),
          itemName: returnForm.itemName.trim(),
          quantity: Number(returnForm.quantity),
          unit: returnForm.unit,
          refundAmount: Number(returnForm.refundAmount),
          reason: returnForm.reason,
          notes: returnForm.notes.trim(),
        },
        token
      );
      setPurchaseReturns((prev) => [saved, ...prev]);
      showToast(`Purchase return ${saved.id} saved to database!`);
      setShowReturnModal(false);
      setReturnForm({
        originalPo: '',
        supplierName: '',
        itemName: '',
        quantity: 1,
        unit: 'KG',
        refundAmount: 0,
        reason: 'Damaged / Defective',
        notes: '',
      });
    } catch (err) {
      alert(err.message || 'Failed to save purchase return');
    }
  };

  // Save Supplier
  const handleSaveSupplier = async (e) => {
    e.preventDefault();
    if (!supplierForm.name.trim()) return;

    try {
      const saved = await createSupplier(
        {
          name: supplierForm.name.trim(),
          category: supplierForm.category,
          contactPerson: supplierForm.contactPerson.trim(),
          contact: supplierForm.contact.trim(),
          email: supplierForm.email.trim(),
          address: supplierForm.address.trim(),
          gstin: supplierForm.gstin.trim(),
          leadTime: supplierForm.leadTime,
        },
        token
      );
      setSuppliersList((prev) => [...prev, saved]);
      showToast(`Supplier ${saved.name} saved to database!`);
      setShowSupplierModal(false);
      setSupplierForm({
        name: '',
        category: 'Dairy & Milk',
        contactPerson: '',
        contact: '',
        email: '',
        address: '',
        gstin: '',
        leadTime: '24 Hours',
      });
    } catch (err) {
      alert(err.message || 'Failed to save supplier');
    }
  };

  // Save Transfer
  const handleSaveTransfer = async (e) => {
    e.preventDefault();
    if (!transferForm.itemName.trim()) return;

    try {
      const saved = await createStockTransfer(
        {
          source: transferForm.source,
          destination: transferForm.destination,
          items: [
            {
              itemName: transferForm.itemName.trim(),
              quantity: Number(transferForm.quantity),
              unit: transferForm.unit,
            },
          ],
          notes: transferForm.notes.trim(),
        },
        token
      );
      setStockTransfers((prev) => [saved, ...prev]);
      showToast(`Stock transfer ${saved.id} saved to database!`);
      setShowTransferModal(false);
      setTransferForm({
        source: 'Central Cold Storage',
        destination: 'Counter Dessert Display',
        itemName: '',
        quantity: 10,
        unit: 'PCS',
        notes: '',
      });
    } catch (err) {
      alert(err.message || 'Failed to save stock transfer');
    }
  };

  // Submit Wastage
  const handleCreateWastage = async (e) => {
    e.preventDefault();
    if (!wasteProdName.trim()) return;
    try {
      await createWastage(
        {
          productName: wasteProdName.trim(),
          quantity: Number(wasteQty),
          reason: wasteReason,
          notes: wasteNotes.trim(),
        },
        token
      );
      setShowWastageModal(false);
      setWasteNotes('');
      setWasteProdName('');
      showToast('Wastage record logged successfully');
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to record wastage');
    }
  };

  // Quick Adjust Product Stock
  const handleProductStockAdjust = async (e) => {
    e.preventDefault();
    if (!selectedProductForAdjust) return;
    setIsSubmittingAdjust(true);
    try {
      const prodId = selectedProductForAdjust._id || selectedProductForAdjust.id;
      const qtyNum = Math.abs(Number(adjustUnits) || 0);
      const res = await adjustProductStock(
        prodId,
        {
          adjustmentType: adjustType === 'corrected' ? 'corrected' : adjustType === 'added' ? 'added' : 'wasted',
          quantity: qtyNum,
          ...(adjustType === 'corrected' ? { targetQuantity: qtyNum } : {}),
          reason: adjustReason,
        },
        token
      );

      showToast(`Stock adjusted for ${selectedProductForAdjust.name}!`);
      setShowStockAdjustModal(false);
      setSelectedProductForAdjust(null);
      if (onProductUpdated && res) {
        onProductUpdated(res);
      }
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to adjust stock');
    } finally {
      setIsSubmittingAdjust(false);
    }
  };

  // Stock Integrity Reconcile Action
  const handleReconcileItem = async (prod, physicalCount) => {
    const currentStock = prod.stockQuantity ?? prod.stock ?? 0;
    const targetNum = Math.max(0, Number(physicalCount));
    const diff = targetNum - Number(currentStock);
    if (diff === 0) {
      showToast(`${prod.name} count already matches system stock!`);
      return;
    }
    try {
      const prodId = prod._id || prod.id;
      const updated = await adjustProductStock(
        prodId,
        {
          adjustmentType: 'corrected',
          quantity: targetNum,
          targetQuantity: targetNum,
          reason: `Physical Audit Reconciliation (${diff > 0 ? '+' : ''}${diff} units)`,
        },
        token
      );
      if (onProductUpdated && updated) onProductUpdated(updated);
      showToast(`Reconciled ${prod.name}: Stock set to ${targetNum} units!`);
      loadData();
    } catch (err) {
      alert(`Failed to reconcile ${prod.name}: ${err.message}`);
    }
  };

  // Toggle item availability
  const handleToggleProduct = async (prod) => {
    try {
      const prodId = prod._id || prod.id;
      const updated = await toggleProductAvailability(prodId, token);
      if (onProductUpdated) onProductUpdated(updated);
      loadData();
      showToast(`${prod.name} is now ${updated.isAvailable ? 'Available' : 'Unavailable'}`);
    } catch (err) {
      alert(err.message || 'Failed to toggle availability');
    }
  };

  // ---------------------------------------------------------------------------
  // FILTERED DATASETS
  // ---------------------------------------------------------------------------
  // 1. POs
  const filteredPurchases = useMemo(() => {
    return purchases.filter((po) => {
      if (poFilterStatus !== 'ALL') {
        if ((po.paymentStatus || 'PAID').toUpperCase() !== poFilterStatus) return false;
      }
      if (poSearchQuery.trim()) {
        const q = poSearchQuery.toLowerCase();
        const invMatch = (po.invoiceNumber || '').toLowerCase().includes(q);
        const supMatch = (po.supplierName || '').toLowerCase().includes(q);
        const itemMatch = (po.items || []).some((it) => (it.itemName || '').toLowerCase().includes(q));
        if (!invMatch && !supMatch && !itemMatch) return false;
      }
      return true;
    });
  }, [purchases, poFilterStatus, poSearchQuery]);

  const poStats = useMemo(() => {
    let totalSpend = 0;
    let pendingSpend = 0;
    purchases.forEach((p) => {
      const amt = Number(p.totalAmount) || 0;
      totalSpend += amt;
      if (p.paymentStatus === 'PENDING' || p.paymentStatus === 'PARTIAL') {
        pendingSpend += amt;
      }
    });
    return {
      totalCount: purchases.length,
      totalSpend,
      pendingSpend,
    };
  }, [purchases]);

  // 2. Returns
  const filteredReturns = useMemo(() => {
    return purchaseReturns.filter((r) => {
      if (returnsFilterStatus !== 'ALL' && r.status !== returnsFilterStatus) return false;
      if (returnsSearch.trim()) {
        const q = returnsSearch.toLowerCase();
        return (
          r.id.toLowerCase().includes(q) ||
          r.originalPo.toLowerCase().includes(q) ||
          r.supplierName.toLowerCase().includes(q) ||
          r.itemName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [purchaseReturns, returnsFilterStatus, returnsSearch]);

  const returnsStats = useMemo(() => {
    const totalVal = purchaseReturns.reduce((sum, r) => sum + (Number(r.refundAmount) || 0), 0);
    const pendingVal = purchaseReturns
      .filter((r) => r.status === 'PENDING_CREDIT')
      .reduce((sum, r) => sum + (Number(r.refundAmount) || 0), 0);
    return {
      count: purchaseReturns.length,
      totalVal,
      pendingVal,
    };
  }, [purchaseReturns]);

  // 3. Suppliers
  const filteredSuppliers = useMemo(() => {
    return suppliersList.filter((s) => {
      if (supplierCategoryFilter !== 'ALL' && s.category !== supplierCategoryFilter) return false;
      if (supplierSearch.trim()) {
        const q = supplierSearch.toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.contact.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.contactPerson.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [suppliersList, supplierCategoryFilter, supplierSearch]);

  // 4. Stock on Hand
  const filteredOnHand = useMemo(() => {
    return inventoryList.filter((item) => {
      if (onHandCategoryFilter !== 'ALL' && item.category !== onHandCategoryFilter) return false;
      const stock = item.stockQuantity ?? item.stock ?? 0;
      if (onHandStockFilter === 'IN_STOCK' && stock <= 0) return false;
      if (onHandStockFilter === 'LOW_STOCK' && (stock <= 0 || stock > 10)) return false;
      if (onHandStockFilter === 'OUT_OF_STOCK' && stock > 0) return false;
      if (onHandSearch.trim()) {
        const q = onHandSearch.toLowerCase();
        return (
          (item.name || '').toLowerCase().includes(q) ||
          (item.sku || '').toLowerCase().includes(q) ||
          (item.category || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [inventoryList, onHandCategoryFilter, onHandStockFilter, onHandSearch]);

  const onHandStats = useMemo(() => {
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    let totalValuation = 0;
    inventoryList.forEach((it) => {
      const stock = it.stockQuantity ?? it.stock ?? 0;
      const cost = it.costPrice || (it.price ? it.price * 0.45 : 40);
      totalValuation += stock * cost;
      if (stock <= 0) outOfStock++;
      else if (stock <= 10) lowStock++;
      else inStock++;
    });
    return {
      total: inventoryList.length,
      inStock,
      lowStock,
      outOfStock,
      totalValuation,
    };
  }, [inventoryList]);

  // 5. Movements Log (Aggregated)
  const allMovements = useMemo(() => {
    const list = [];
    // Purchases
    purchases.forEach((po) => {
      (po.items || []).forEach((it) => {
        list.push({
          id: `mov_po_${po._id || po.invoiceNumber}_${it.itemName}`,
          date: po.purchaseDate || po.createdAt || new Date().toISOString(),
          itemName: it.itemName,
          type: 'PURCHASE',
          direction: 'INFLOW',
          quantity: it.quantity,
          unit: it.unit || 'units',
          reference: po.invoiceNumber,
          actor: po.supplierName || 'Supplier Delivery',
          notes: `Purchased at ₹${it.unitCost || 0}/unit`,
        });
      });
    });
    // Wastages
    wastages.forEach((w) => {
      list.push({
        id: `mov_wst_${w._id || Math.random()}`,
        date: w.date || w.createdAt || new Date().toISOString(),
        itemName: w.productName,
        type: 'WASTAGE',
        direction: 'OUTFLOW',
        quantity: w.quantity,
        unit: 'units',
        reference: `WST-${(w._id || '').slice(-5)}`,
        actor: 'Kitchen Staff',
        notes: `Reason: ${w.reason || 'Damaged'}${w.notes ? ` (${w.notes})` : ''}`,
      });
    });
    // Recipe Sales, Refunds, Cancellations & Stock Transactions
    inventoryTransactions.forEach((tx) => {
      const qtyDelta = Number(tx.quantityChanged ?? tx.deductedQuantity ?? 0);
      const isInflow = qtyDelta >= 0;
      const mappedType =
        tx.transactionType === 'Recipe Sale'
          ? 'RECIPE_SALE'
          : tx.transactionType === 'Recipe Refund' ||
              tx.transactionType === 'Order Cancellation' ||
              tx.transactionType === 'Stock Restoration'
            ? 'RESTORATION'
            : tx.transactionType === 'Product Sale'
              ? 'SALE'
              : tx.transactionType === 'Purchase'
                ? 'PURCHASE'
                : tx.transactionType === 'Wastage'
                  ? 'WASTAGE'
                  : 'ADJUSTMENT';

      list.push({
        id: `mov_tx_${tx._id || Math.random()}`,
        date: tx.createdAt || new Date().toISOString(),
        itemName: tx.ingredientName,
        type: mappedType,
        typeLabel: tx.transactionType,
        direction: isInflow ? 'INFLOW' : 'OUTFLOW',
        quantity: Math.abs(qtyDelta),
        unit: tx.unit || 'piece',
        previousStock: tx.previousStock,
        remainingStock: tx.remainingStock,
        recipeName: tx.recipeName || '',
        reference: tx.orderNumber || tx.transactionType,
        actor: tx.staff || 'System',
        notes: tx.reason || (tx.recipeName ? `Recipe: ${tx.recipeName}` : ''),
      });
    });
    // Sort descending by date
    return list.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [purchases, wastages, inventoryTransactions]);

  const filteredMovements = useMemo(() => {
    return allMovements.filter((m) => {
      if (movementsFilterType !== 'ALL' && m.type !== movementsFilterType) return false;
      if (movementsSearch.trim()) {
        const q = movementsSearch.toLowerCase();
        return (
          m.itemName.toLowerCase().includes(q) ||
          m.reference.toLowerCase().includes(q) ||
          m.actor.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allMovements, movementsFilterType, movementsSearch]);

  // ---------------------------------------------------------------------------
  // RENDER MAIN COMPONENT
  // ---------------------------------------------------------------------------
  return (
    <div className="flex flex-col gap-5 text-slate-800 antialiased font-sans select-none">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 bg-[#0B1528] text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-slate-700 text-xs font-bold animate-bounce">
          <span className="text-emerald-400 text-sm">✓</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 1. TOP MODULE NAVIGATION BAR (8 INDEPENDENT ROUTE PILLS)       */}
      {/* ------------------------------------------------------------- */}
      <div className="bg-white p-2 rounded-xl border border-slate-200/90 shadow-2xs flex items-center justify-between gap-3 overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-1.5 min-w-max">
          {INVENTORY_TABS.map((tab) => {
            const isActive = currentView === tab.view;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSwitchTab(tab.id, tab.path)}
                className={`cursor-pointer px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Refresh Action */}
        <button
          type="button"
          onClick={loadData}
          disabled={isLoading}
          className="cursor-pointer shrink-0 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-white text-xs font-medium text-slate-700 hover:text-slate-900 transition-all flex items-center gap-1.5"
          title="Refresh Inventory Data"
        >
          <svg
            className={`w-3.5 h-3.5 text-slate-500 ${isLoading ? 'animate-spin' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>

      {/* ============================================================= */}
      {/* 2. VIEW 1: PURCHASE ORDERS (/purchase-orders)                 */}
      {/* ============================================================= */}
      {currentView === 'po' && (
        <LazyBoundary resetKey="mgr_po" fallback={<TabLoadingFallback />}>
          <PurchaseOrdersView
            token={token}
            purchases={purchases}
            suppliersList={suppliersList}
            inventoryList={inventoryList}
            onRefresh={loadData}
            showToast={showToast}
          />
        </LazyBoundary>
      )}

      {/* ============================================================= */}
      {/* 3. VIEW 2: PURCHASE RETURNS (/purchase-returns)               */}
      {/* ============================================================= */}
      {currentView === 'returns' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">Purchase Returns</h1>
                <span className="px-2 py-0.5 rounded text-[11px] font-medium uppercase bg-slate-100 text-slate-600 border border-slate-200">
                  RTV &amp; Credits
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Track damaged deliveries, souring ingredients, and vendor credit notes.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowReturnModal(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 hover:bg-orange-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs transition-colors"
            >
              <span>+ Record Purchase Return</span>
            </button>
          </div>

          {/* Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Returns</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{returnsStats.count} Recorded</div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Returned Value</div>
              <div className="text-xl font-bold text-slate-900 mt-1">₹{returnsStats.totalVal.toLocaleString('en-IN')}</div>
            </div>

            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Pending Vendor Credits</div>
              <div className="text-xl font-bold text-slate-900 mt-1">₹{returnsStats.pendingVal.toLocaleString('en-IN')}</div>
            </div>
          </div>

          {/* Returns Table */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-3 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white">
              <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md w-fit">
                {['ALL', 'PENDING_CREDIT', 'CREDITED'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setReturnsFilterStatus(st)}
                    className={`cursor-pointer px-3 py-1.5 rounded text-xs font-medium transition-all ${
                      returnsFilterStatus === st ? 'bg-white text-slate-900 shadow-xs border border-slate-200 font-semibold' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'ALL' ? 'All Returns' : st === 'PENDING_CREDIT' ? 'Pending Credit' : 'Credited / Refunded'}
                  </button>
                ))}
              </div>

              <input
                type="text"
                placeholder="Search return # or supplier..."
                value={returnsSearch}
                onChange={(e) => setReturnsSearch(e.target.value)}
                className="w-64 h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wider">
                    <th className="py-2.5 px-3">Return #</th>
                    <th className="py-2.5 px-3">Original PO</th>
                    <th className="py-2.5 px-3">Supplier</th>
                    <th className="py-2.5 px-3">Item Returned</th>
                    <th className="py-2.5 px-3">Reason</th>
                    <th className="py-2.5 px-3 text-right">Credit Value</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredReturns.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-medium text-slate-900">{r.id}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-600">{r.originalPo}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{r.supplierName}</td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {r.itemName} ({r.quantity} {r.unit})
                      </td>
                      <td className="py-2.5 px-3 text-rose-700 font-medium">{r.reason}</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-slate-900">₹{r.refundAmount}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                            r.status === 'CREDITED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {r.status === 'CREDITED' ? 'CREDITED' : 'PENDING'}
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

      {/* ============================================================= */}
      {/* 4. VIEW 3: SUPPLIERS DIRECTORY (/suppliers)                   */}
      {/* ============================================================= */}
      {currentView === 'suppliers' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">Suppliers Directory</h1>
                <span className="px-2 py-0.5 rounded text-[11px] font-medium uppercase bg-slate-100 text-slate-600 border border-slate-200">
                  Vendors
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Verified suppliers for artisanal dairy, chocolate, flour, and packaging materials.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowSupplierModal(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 hover:bg-orange-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs transition-colors"
            >
              <span>+ Add Supplier</span>
            </button>
          </div>

          {/* Supplier Category Filters */}
          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                'ALL',
                'Dairy & Milk',
                'Flour & Grains',
                'Chocolate & Sweeteners',
                'Fruits & Toppings',
                'Packaging & Disposables',
              ].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSupplierCategoryFilter(cat)}
                  className={`cursor-pointer px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                    supplierCategoryFilter === cat
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat === 'ALL' ? 'All Suppliers' : cat}
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="Search vendor name or contact..."
              value={supplierSearch}
              onChange={(e) => setSupplierSearch(e.target.value)}
              className="w-64 h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
            />
          </div>

          {/* Suppliers Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredSuppliers.map((sup) => {
              const supplierOrders = purchases.filter(
                (p) => p.supplierName?.toLowerCase() === sup.name.toLowerCase()
              );

              return (
                <div
                  key={sup.id}
                  className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-semibold text-sm text-slate-900">{sup.name}</h3>
                        <span className="text-[11px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded inline-block mt-1">
                          {sup.category}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Active
                      </span>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-600 pt-2 border-t border-slate-100">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Contact:</span>
                        <span className="font-medium text-slate-800">{sup.contactPerson}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Phone:</span>
                        <span className="font-mono font-medium text-slate-800">{sup.contact}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Lead Time:</span>
                        <span className="font-medium text-slate-700">{sup.leadTime}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">GSTIN:</span>
                        <span className="font-mono text-[11px] text-slate-600">{sup.gstin}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Total Orders</div>
                      <div className="text-xs font-semibold text-slate-900">{supplierOrders.length} placed</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSwitchTab('inv_po', '/purchase-orders')}
                      className="cursor-pointer text-xs font-medium px-3 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      + Order
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* 5. VIEW 4: STOCK ON HAND (/stock-on-hand)                     */}
      {/* ============================================================= */}
      {currentView === 'onhand' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">Stock on Hand</h1>
                <span className="px-2 py-0.5 rounded text-[11px] font-medium uppercase bg-slate-100 text-slate-600 border border-slate-200">
                  Live Inventory
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Real-time stock counts, asset valuations, and low-inventory warnings.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (inventoryList.length > 0) {
                    setSelectedProductForAdjust(inventoryList[0]);
                    setShowStockAdjustModal(true);
                  }
                }}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 hover:bg-orange-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs transition-colors"
              >
                <span>+ Adjust Stock</span>
              </button>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total SKUs</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{onHandStats.total} Products</div>
            </div>
            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">In Stock</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">{onHandStats.inStock} Available</div>
            </div>
            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">Low Stock</div>
              <div className="text-xl font-bold text-amber-700 mt-1">{onHandStats.lowStock} Alerts</div>
            </div>
            <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Asset Valuation</div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                ₹{Math.round(onHandStats.totalValuation).toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-3 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white">
              <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                {['ALL', 'IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOnHandStockFilter(st)}
                    className={`cursor-pointer px-3 py-1.5 rounded text-xs font-medium transition-all ${
                      onHandStockFilter === st
                        ? 'bg-white text-slate-900 shadow-xs border border-slate-200 font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'ALL'
                      ? 'All Stock'
                      : st === 'IN_STOCK'
                      ? 'In Stock'
                      : st === 'LOW_STOCK'
                      ? 'Low Stock'
                      : 'Out of Stock'}
                  </button>
                ))}
              </div>

              <input
                type="text"
                placeholder="Search product name or SKU..."
                value={onHandSearch}
                onChange={(e) => setOnHandSearch(e.target.value)}
                className="w-64 h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wider">
                    <th className="py-2.5 px-3">Item Name</th>
                    <th className="py-2.5 px-3">SKU / Code</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-center">Stock Level</th>
                    <th className="py-2.5 px-3 text-right">Unit Cost</th>
                    <th className="py-2.5 px-3 text-right">Selling Price</th>
                    <th className="py-2.5 px-3 text-center">Saleable</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOnHand.map((prod) => {
                    const stock = prod.stockQuantity ?? prod.stock ?? 0;
                    const isLow = stock <= 10 && stock > 0;
                    const isOut = stock <= 0;
                    const cost = prod.costPrice || (prod.price ? Math.round(prod.price * 0.45) : 40);

                    return (
                      <tr key={prod.id || prod._id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900 text-xs">{prod.name}</div>
                          {prod.description && (
                            <div className="text-[10px] text-slate-500 truncate max-w-xs">{prod.description}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">{prod.sku || 'SKU-1000'}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                            {prod.category || 'Desserts'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                              isOut
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : isLow
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {stock} units
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-600">₹{cost}</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-slate-900">₹{prod.price || 0}</td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleProduct(prod)}
                            className={`cursor-pointer px-2 py-0.5 rounded text-[11px] font-medium transition-colors border ${
                              prod.isAvailable !== false
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            {prod.isAvailable !== false ? 'Active' : 'Disabled'}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProductForAdjust(prod);
                              setShowStockAdjustModal(true);
                            }}
                            className="cursor-pointer px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors"
                          >
                            Adjust Stock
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
      {/* ============================================================= */}
      {/* 6. VIEW 5: STOCK INTEGRITY (/stock-integrity)                 */}
      {/* ============================================================= */}
      {currentView === 'integrity' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">Stock Integrity &amp; Audits</h1>
                <span className="px-2 py-0.5 rounded text-[11px] font-medium uppercase bg-slate-100 text-slate-600 border border-slate-200">
                  Variance Audit
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Physical count reconciliation vs system stock, discrepancy detection, and shrinkage prevention.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-3 border-b border-slate-200 flex items-center justify-between bg-white">
              <span className="text-xs font-medium text-slate-500">
                Enter counted quantity from shelf to reconcile discrepancies automatically.
              </span>
              <span className="text-xs font-semibold text-slate-700">
                Total Products: {inventoryList.length}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wider">
                    <th className="py-2.5 px-3">Item</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-center">System Recorded Count</th>
                    <th className="py-2.5 px-3 text-center">Actual Physical Count</th>
                    <th className="py-2.5 px-3 text-center">Variance (Diff)</th>
                    <th className="py-2.5 px-3 text-right">Audit Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inventoryList.map((prod) => {
                    const sysCount = prod.stockQuantity ?? prod.stock ?? 0;
                    const physCount =
                      integrityCounts[prod.id || prod._id] !== undefined
                        ? integrityCounts[prod.id || prod._id]
                        : sysCount;
                    const diff = Number(physCount) - Number(sysCount);

                    return (
                      <tr key={prod.id || prod._id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{prod.name}</td>
                        <td className="py-2.5 px-3 text-slate-600">{prod.category || 'Desserts'}</td>
                        <td className="py-2.5 px-3 text-center font-medium text-slate-800">{sysCount}</td>
                        <td className="py-2.5 px-3 text-center">
                          <input
                            type="number"
                            min="0"
                            value={physCount}
                            onChange={(e) =>
                              setIntegrityCounts({
                                ...integrityCounts,
                                [prod.id || prod._id]: e.target.value,
                              })
                            }
                            className="w-20 px-2 py-1 text-center bg-white border border-slate-300 rounded-md font-medium text-slate-900 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                              diff === 0
                                ? 'bg-slate-100 text-slate-600 border-slate-200'
                                : diff > 0
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {diff > 0 ? `+${diff}` : diff}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleReconcileItem(prod, physCount)}
                            className="cursor-pointer px-3 py-1 rounded-md bg-orange-500 hover:bg-orange-600 text-white text-xs font-medium shadow-xs transition-colors"
                          >
                            Reconcile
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

      {/* ============================================================= */}
      {/* 7. VIEW 6: STOCK MOVEMENTS (/stock-movements)                 */}
      {/* ============================================================= */}
      {currentView === 'movements' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">Stock Movements Log</h1>
                <span className="px-2 py-0.5 rounded text-[11px] font-medium uppercase bg-slate-100 text-slate-600 border border-slate-200">
                  Audit Trail
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Comprehensive chronological history of purchases, sales deductions, and wastage events.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-3 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white">
              <div className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                {['ALL', 'RECIPE_SALE', 'RESTORATION', 'PURCHASE', 'WASTAGE'].map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setMovementsFilterType(tp)}
                    className={`cursor-pointer px-3 py-1.5 rounded text-xs font-medium transition-all ${
                      movementsFilterType === tp
                        ? 'bg-white text-slate-900 shadow-xs border border-slate-200 font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tp === 'ALL'
                      ? 'All Movements'
                      : tp === 'RECIPE_SALE'
                        ? 'Recipe Sales'
                        : tp === 'RESTORATION'
                          ? 'Refunds & Cancellations'
                          : tp === 'PURCHASE'
                            ? 'Purchases (Inflow)'
                            : 'Wastage (Outflow)'}
                  </button>
                ))}
              </div>

              <input
                type="text"
                placeholder="Search item, reference, or actor..."
                value={movementsSearch}
                onChange={(e) => setMovementsSearch(e.target.value)}
                className="w-64 h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wider">
                    <th className="py-2.5 px-3">Date &amp; Time</th>
                    <th className="py-2.5 px-3">Item Name</th>
                    <th className="py-2.5 px-3 text-center">Type</th>
                    <th className="py-2.5 px-3 text-center">Quantity Change</th>
                    <th className="py-2.5 px-3">Reference Document</th>
                    <th className="py-2.5 px-3">Logged By / Actor</th>
                    <th className="py-2.5 px-3">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMovements.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400 font-medium">
                        No movement logs found matching the filter.
                      </td>
                    </tr>
                  ) : (
                    filteredMovements.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3 font-mono text-slate-500">
                          {new Date(m.date).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{m.itemName}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                              m.type === 'PURCHASE' || m.type === 'RESTORATION'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : m.type === 'RECIPE_SALE'
                                  ? 'bg-orange-50 text-orange-700 border-orange-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {m.typeLabel || m.type}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center font-semibold">
                          <span className={m.direction === 'INFLOW' ? 'text-emerald-700' : 'text-rose-700'}>
                            {m.direction === 'INFLOW' ? `+${m.quantity}` : `-${m.quantity}`} {m.unit}
                          </span>
                          {m.previousStock !== undefined && m.remainingStock !== undefined && (
                            <div className="text-[10px] font-mono text-slate-400">
                              {m.previousStock} → {m.remainingStock} {m.unit}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-700">
                          <div>{m.reference}</div>
                          {m.recipeName && (
                            <div className="text-[10px] font-sans text-orange-700 font-medium">
                              Recipe: {m.recipeName}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{m.actor}</td>
                        <td className="py-2.5 px-3 text-slate-500 truncate max-w-xs">{m.notes}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* 8. VIEW 7: STOCK TRANSFERS (/stock-transfers)                 */}
      {/* ============================================================= */}
      {currentView === 'transfers' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">Stock Transfers</h1>
                <span className="px-2 py-0.5 rounded text-[11px] font-medium uppercase bg-slate-100 text-slate-600 border border-slate-200">
                  Inter-Branch
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Transfer ingredients and finished desserts between Central Warehouse, Kitchen, and Counter.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowTransferModal(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 hover:bg-orange-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs transition-colors"
            >
              <span>+ New Stock Transfer</span>
            </button>
          </div>

          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wider">
                    <th className="py-2.5 px-3">Transfer ID</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Source Location</th>
                    <th className="py-2.5 px-3">Destination</th>
                    <th className="py-2.5 px-3">Transferred Items</th>
                    <th className="py-2.5 px-3">Dispatched By</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stockTransfers.map((trf) => (
                    <tr key={trf.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-medium text-slate-900">{trf.id}</td>
                      <td className="py-2.5 px-3 text-slate-600">{trf.date}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-800">{trf.source}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-800">{trf.destination}</td>
                      <td className="py-2.5 px-3">
                        {(trf.items || []).map((it, i) => (
                          <span
                            key={i}
                            className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px] font-medium border border-slate-200 mr-1"
                          >
                            {it.itemName} ({it.quantity} {it.unit})
                          </span>
                        ))}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{trf.dispatchedBy}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                            trf.status === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {trf.status}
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

      {/* ============================================================= */}
      {/* 9. VIEW 8: STOCK ADJUSTMENTS (/stock-adjustments)             */}
      {/* ============================================================= */}
      {currentView === 'adjustments' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">Stock Adjustments &amp; Spoilage</h1>
                <span className="px-2 py-0.5 rounded text-[11px] font-medium uppercase bg-slate-100 text-slate-600 border border-slate-200">
                  Loss Control
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Log spilled items, souring ingredients, preparation burnt batches, and quality check rejects.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowWastageModal(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-rose-600 hover:bg-rose-700 px-3.5 py-2 text-xs font-medium text-white shadow-xs transition-colors"
            >
              <span>Record Spoilage / Wastage</span>
            </button>
          </div>

          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wider">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Product / Ingredient</th>
                    <th className="py-2.5 px-3 text-center">Wasted Quantity</th>
                    <th className="py-2.5 px-3">Reason</th>
                    <th className="py-2.5 px-3">Notes / Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {wastages.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400 font-medium">
                        No wastage or spoilage recorded yet.
                      </td>
                    </tr>
                  ) : (
                    wastages.map((w, idx) => (
                      <tr key={w._id || idx} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3 font-mono text-slate-500">
                          {new Date(w.date || w.createdAt || Date.now()).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{w.productName}</td>
                        <td className="py-2.5 px-3 text-center font-semibold text-rose-700">
                          -{w.quantity} units
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-700 uppercase text-[11px]">
                          {w.reason || 'Damaged'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 truncate max-w-sm">{w.notes || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL 3: RECORD PURCHASE RETURN MODAL                         */}
      {/* ============================================================= */}
      {showReturnModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-lg w-full max-w-md p-5 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Record Purchase Return (RTV)</h3>
              <button
                type="button"
                onClick={() => setShowReturnModal(false)}
                className="cursor-pointer text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-100 text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveReturn} className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-slate-700 block mb-1">Supplier *</label>
                <input
                  type="text"
                  required
                  list="suppliers-list-rtv"
                  placeholder="e.g. Bengaluru Dairy Supplies"
                  value={returnForm.supplierName}
                  onChange={(e) => setReturnForm({ ...returnForm, supplierName: e.target.value })}
                  className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
                <datalist id="suppliers-list-rtv">
                  {suppliersList.map((s) => (
                    <option key={s.id} value={s.name} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Original PO #</label>
                  <input
                    type="text"
                    placeholder="e.g. PO-98214"
                    value={returnForm.originalPo}
                    onChange={(e) => setReturnForm({ ...returnForm, originalPo: e.target.value })}
                    className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Reason</label>
                  <select
                    value={returnForm.reason}
                    onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}
                    className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  >
                    <option value="Damaged / Souring">Damaged / Souring</option>
                    <option value="Quality Rejection">Quality Rejection</option>
                    <option value="Wrong Item Received">Wrong Item Received</option>
                    <option value="Expired Stock">Expired Stock</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">Item Description *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Milk, Waffle Mix, Cocoa"
                  value={returnForm.itemName}
                  onChange={(e) => setReturnForm({ ...returnForm, itemName: e.target.value })}
                  className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Qty</label>
                  <input
                    type="number"
                    min="1"
                    value={returnForm.quantity}
                    onChange={(e) => setReturnForm({ ...returnForm, quantity: e.target.value })}
                    className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 text-center focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Unit</label>
                  <select
                    value={returnForm.unit}
                    onChange={(e) => setReturnForm({ ...returnForm, unit: e.target.value })}
                    className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md text-slate-800 text-center focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  >
                    <option value="KG">KG</option>
                    <option value="LTR">LTR</option>
                    <option value="PCS">PCS</option>
                    <option value="BOX">BOX</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Credit Amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={returnForm.refundAmount}
                    onChange={(e) => setReturnForm({ ...returnForm, refundAmount: e.target.value })}
                    className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 text-right focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">Notes / Credit Note Ref</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Awaiting vendor replacement or credit note..."
                  value={returnForm.notes}
                  onChange={(e) => setReturnForm({ ...returnForm, notes: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowReturnModal(false)}
                  className="cursor-pointer px-3.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cursor-pointer px-3.5 py-1.5 rounded-md bg-orange-500 hover:bg-orange-600 text-white text-xs font-medium shadow-xs transition-colors"
                >
                  Save Return
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL 4: ADD SUPPLIER MODAL                                   */}
      {/* ============================================================= */}
      {showSupplierModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-lg w-full max-w-md p-5 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Add New Supplier</h3>
              <button
                type="button"
                onClick={() => setShowSupplierModal(false)}
                className="cursor-pointer text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-100 text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveSupplier} className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-slate-700 block mb-1">Supplier / Company Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Bangalore Organic Dairy Ltd."
                  value={supplierForm.name}
                  onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
                  className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Category</label>
                  <select
                    value={supplierForm.category}
                    onChange={(e) => setSupplierForm({ ...supplierForm, category: e.target.value })}
                    className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  >
                    <option value="Dairy & Milk">Dairy &amp; Milk</option>
                    <option value="Flour & Grains">Flour &amp; Grains</option>
                    <option value="Chocolate & Sweeteners">Chocolate &amp; Sweeteners</option>
                    <option value="Fruits & Toppings">Fruits &amp; Toppings</option>
                    <option value="Packaging & Disposables">Packaging &amp; Disposables</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Lead Time</label>
                  <input
                    type="text"
                    placeholder="e.g. 24 Hours"
                    value={supplierForm.leadTime}
                    onChange={(e) => setSupplierForm({ ...supplierForm, leadTime: e.target.value })}
                    className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Contact Person</label>
                  <input
                    type="text"
                    placeholder="e.g. Suresh Kumar"
                    value={supplierForm.contactPerson}
                    onChange={(e) => setSupplierForm({ ...supplierForm, contactPerson: e.target.value })}
                    className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Phone *</label>
                  <input
                    type="text"
                    required
                    placeholder="+91 98765 43210"
                    value={supplierForm.contact}
                    onChange={(e) => setSupplierForm({ ...supplierForm, contact: e.target.value })}
                    className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Email</label>
                  <input
                    type="email"
                    placeholder="orders@supplier.com"
                    value={supplierForm.email}
                    onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })}
                    className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">GSTIN</label>
                  <input
                    type="text"
                    placeholder="29AAAAA0000A1Z5"
                    value={supplierForm.gstin}
                    onChange={(e) => setSupplierForm({ ...supplierForm, gstin: e.target.value })}
                    className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md font-mono text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowSupplierModal(false)}
                  className="cursor-pointer px-3.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cursor-pointer px-3.5 py-1.5 rounded-md bg-orange-500 hover:bg-orange-600 text-white text-xs font-medium shadow-xs transition-colors"
                >
                  Save Supplier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL 5: RECORD WASTAGE MODAL                                 */}
      {/* ============================================================= */}
      {showWastageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-lg p-5 w-full max-w-md shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Record Wastage / Spoilage</h3>
              <button
                type="button"
                onClick={() => setShowWastageModal(false)}
                className="cursor-pointer text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-100 text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateWastage} className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-slate-700 block mb-1">Product / Ingredient Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Spoiled Cream, Burnt Waffles"
                  value={wasteProdName}
                  onChange={(e) => setWasteProdName(e.target.value)}
                  className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    value={wasteQty}
                    onChange={(e) => setWasteQty(e.target.value)}
                    className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 text-center focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Reason</label>
                  <select
                    value={wasteReason}
                    onChange={(e) => setWasteReason(e.target.value)}
                    className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  >
                    <option value="damaged">Damaged / Dropped</option>
                    <option value="expired">Expired / Souring</option>
                    <option value="preparation_error">Burnt / Preparation Error</option>
                    <option value="quality_check">Quality Rejection</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">Notes</label>
                <textarea
                  rows={2}
                  placeholder="Optional notes on why item was wasted..."
                  value={wasteNotes}
                  onChange={(e) => setWasteNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowWastageModal(false)}
                  className="cursor-pointer px-3.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cursor-pointer px-3.5 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium shadow-xs transition-colors"
                >
                  Log Wastage
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL 6: QUICK STOCK ADJUST MODAL                             */}
      {/* ============================================================= */}
      {showStockAdjustModal && selectedProductForAdjust && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-lg p-5 w-full max-w-md shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Adjust Product Stock</h3>
                <span className="text-xs text-slate-500">{selectedProductForAdjust.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowStockAdjustModal(false)}
                className="cursor-pointer text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-100 text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleProductStockAdjust} className="space-y-3 text-xs">
              <div className="p-2.5 bg-slate-50 rounded-md border border-slate-200 flex items-center justify-between">
                <span className="text-slate-500">Current Stock on Hand:</span>
                <span className="text-sm font-bold text-slate-900">
                  {selectedProductForAdjust.stockQuantity ?? selectedProductForAdjust.stock ?? 0} units
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Adjustment Type</label>
                  <select
                    value={adjustType}
                    onChange={(e) => setAdjustType(e.target.value)}
                    className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  >
                    <option value="added">Add Stock (+)</option>
                    <option value="damaged">Deduct Damaged (-)</option>
                    <option value="corrected">Correct Count (±)</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Units</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={adjustUnits}
                    onChange={(e) => setAdjustUnits(e.target.value)}
                    className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 text-center focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">Reason / Audit Remark</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Fresh batch produced, shipment count correction..."
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowStockAdjustModal(false)}
                  disabled={isSubmittingAdjust}
                  className="cursor-pointer px-3.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAdjust}
                  className="cursor-pointer px-3.5 py-1.5 rounded-md bg-orange-500 hover:bg-orange-600 text-white text-xs font-medium shadow-xs transition-colors"
                >
                  {isSubmittingAdjust ? 'Adjusting...' : 'Confirm Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL 7: NEW STOCK TRANSFER MODAL                             */}
      {/* ============================================================= */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-lg p-5 w-full max-w-md shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Initiate Stock Transfer</h3>
              <button
                type="button"
                onClick={() => setShowTransferModal(false)}
                className="cursor-pointer text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-100 text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveTransfer} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">From (Source)</label>
                  <select
                    value={transferForm.source}
                    onChange={(e) => setTransferForm({ ...transferForm, source: e.target.value })}
                    className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  >
                    <option value="Central Cold Storage">Central Cold Storage</option>
                    <option value="Main Bakery Kitchen">Main Bakery Kitchen</option>
                    <option value="Warehouse Depot">Warehouse Depot</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">To (Destination)</label>
                  <select
                    value={transferForm.destination}
                    onChange={(e) => setTransferForm({ ...transferForm, destination: e.target.value })}
                    className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  >
                    <option value="Counter Dessert Display">Counter Dessert Display</option>
                    <option value="Indiranagar Storefront">Indiranagar Storefront</option>
                    <option value="Kitchen Prep Station">Kitchen Prep Station</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">Item / Product *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Classic Kunafa, Waffle Batter"
                  value={transferForm.itemName}
                  onChange={(e) => setTransferForm({ ...transferForm, itemName: e.target.value })}
                  className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={transferForm.quantity}
                    onChange={(e) => setTransferForm({ ...transferForm, quantity: e.target.value })}
                    className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 text-center focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Unit</label>
                  <select
                    value={transferForm.unit}
                    onChange={(e) => setTransferForm({ ...transferForm, unit: e.target.value })}
                    className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md text-slate-800 text-center focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  >
                    <option value="PCS">PCS</option>
                    <option value="KG">KG</option>
                    <option value="LTR">LTR</option>
                    <option value="BOX">BOX</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">Dispatch Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Batch #401, temperature controlled"
                  value={transferForm.notes}
                  onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
                  className="w-full h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowTransferModal(false)}
                  className="cursor-pointer px-3.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cursor-pointer px-3.5 py-1.5 rounded-md bg-orange-500 hover:bg-orange-600 text-white text-xs font-medium shadow-xs transition-colors"
                >
                  Initiate Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
