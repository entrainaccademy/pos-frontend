/**
 * Safe KOT formatting and sharing helpers for saved NexPOS kitchen tickets.
 * Never formats unsaved carts and omits customer PII / financial totals.
 */

export function resolveKotSharePayload(
  order,
  kotOverride = null,
  { restaurantName = '', waiterName = '' } = {}
) {
  // Refuse unsaved orders (must have persisted orderNumber or saved KOT identity)
  if (!order || !order.orderNumber) {
    return null;
  }

  const latestKot =
    kotOverride ||
    (Array.isArray(order.kotRecords) && order.kotRecords.length > 0
      ? order.kotRecords[order.kotRecords.length - 1]
      : null);

  const sourceItems =
    Array.isArray(latestKot?.items) && latestKot.items.length > 0
      ? latestKot.items
      : Array.isArray(order.items)
      ? order.items
      : [];

  if (sourceItems.length === 0) {
    return null;
  }

  const kotNumber = latestKot?.kotNumber || `KOT-${order.orderNumber}-1`;
  const resolvedRestaurant =
    String(
      restaurantName ||
        order?.billingDetails?.businessName ||
        order?.billingDetails?.restaurantName ||
        order?.restaurantName ||
        'NexPOS'
    ).trim() || 'NexPOS';

  const resolvedTable =
    order.serviceType === 'Dine in'
      ? String(
          order.tableNumber ||
            (Array.isArray(order.tableNames) && order.tableNames.join(' + ')) ||
            'Dine-In Table'
        ).trim()
      : order.serviceType || 'Takeaway';

  const resolvedWaiter = String(
    latestKot?.addedBy || order.waiterName || waiterName || 'Floor Waiter'
  ).trim();

  const rawDate = latestKot?.printedAt || order.updatedAt || order.createdAt || new Date();
  const parsedDate = new Date(rawDate);
  const dateTimeStr = Number.isNaN(parsedDate.getTime())
    ? String(rawDate)
    : parsedDate.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });

  const kitchenNotes = String(latestKot?.notes ?? order.kitchenNotes ?? '').trim();

  const items = sourceItems.map((item) => ({
    name: String(item.name || 'Menu Item').trim(),
    variant: String(item.variantName || item.variant || '').trim(),
    quantity: Number(item.quantity || 1),
    notes: String(item.notes || '').trim(),
  }));

  return {
    restaurantName: resolvedRestaurant,
    kotNumber,
    orderNumber: order.orderNumber,
    tableNumber: resolvedTable,
    dateTimeStr,
    waiterName: resolvedWaiter,
    kitchenNotes,
    items,
  };
}

export function formatKotShareText(order, kotOverride = null, options = {}) {
  const payload = resolveKotSharePayload(order, kotOverride, options);
  if (!payload) return null;

  const lines = [
    `*${payload.restaurantName} - KITCHEN ORDER TICKET*`,
    `KOT No: ${payload.kotNumber}`,
    `Table: ${payload.tableNumber}`,
    `Date & Time: ${payload.dateTimeStr}`,
    `Waiter: ${payload.waiterName}`,
    '--------------------------------',
    'Items:',
  ];

  for (const item of payload.items) {
    const label = item.variant ? `${item.name} (${item.variant})` : item.name;
    lines.push(`${item.quantity}x ${label}`);
    if (item.notes) {
      lines.push(`   Note: ${item.notes}`);
    }
  }

  if (payload.kitchenNotes) {
    lines.push('--------------------------------');
    lines.push(`Kitchen Instructions: ${payload.kitchenNotes}`);
  }

  lines.push('--------------------------------');
  return lines.join('\n');
}

export function buildWhatsAppShareUrl(kotText) {
  if (!kotText || typeof kotText !== 'string') return '';
  return `https://wa.me/?text=${encodeURIComponent(kotText)}`;
}

export async function copyTextToClipboard(text) {
  if (!text) return false;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below when clipboard API is restricted
    }
  }

  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    document.body.removeChild(textarea);
    return copied;
  }

  return false;
}

export function canUseNativeShare() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function shareKotNative(order, kotOverride = null, options = {}) {
  const payload = resolveKotSharePayload(order, kotOverride, options);
  const kotText = formatKotShareText(order, kotOverride, options);
  if (!payload || !kotText) {
    return { status: 'unsaved', copied: false };
  }

  if (canUseNativeShare()) {
    try {
      await navigator.share({
        title: `KOT ${payload.kotNumber} - ${payload.tableNumber}`,
        text: kotText,
      });
      return { status: 'shared', copied: false };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { status: 'cancelled', copied: false };
      }
      // Fall through to clipboard fallback when Web Share is rejected/unsupported by platform
    }
  }

  const copied = await copyTextToClipboard(kotText);
  return { status: copied ? 'fallback_copied' : 'failed', copied, text: kotText };
}

