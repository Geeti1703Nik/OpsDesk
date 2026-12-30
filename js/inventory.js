/**
 * Inventory service: items, Stock In / Stock Out, and low-stock detection.
 *
 * An item is "low stock" when currentStock is BELOW minStock.
 * Every change is recorded in the item's `movements` log
 * ({ at, type, qty, balance, note, byName, byRole }), newest last.
 */
(function (global) {
  'use strict';

  const COLLECTION = 'inventory';
  const CATEGORIES = ['Packaging', 'Raw Material', 'IT Equipment', 'Office Supplies', 'Spare Parts', 'Safety', 'Cleaning', 'Other'];
  const UNITS = ['pcs', 'boxes', 'cartons', 'pallets', 'rolls', 'reams', 'kg', 'litres', 'metres', 'sets'];
  const MAX_QTY = 10000000;
  const MAX_MOVEMENTS = 200;

  class ValidationError extends Error {
    constructor(errors) {
      super(Object.values(errors)[0]);
      this.errors = errors;
    }
  }

  const clean = (v) => String(v ?? '').trim().replace(/\s+/g, ' ');
  const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

  function requireUser(user) {
    if (!user) throw new ValidationError({ _form: 'Your session has ended. Please log in again.' });
  }

  function movement(type, qty, balance, user, note) {
    return {
      at: new Date().toISOString(),
      type,
      qty,
      balance,
      byId: user.id,
      byName: user.fullName,
      byRole: user.role,
      ...(note ? { note } : {}),
    };
  }

  /** Parse a whole-number quantity field. Returns [value, errorMessage]. */
  function wholeNumber(raw, label, { min = 0 } = {}) {
    if (raw === '' || raw == null) return [null, `Enter the ${label}.`];
    const n = Number(raw);
    if (!Number.isInteger(n)) return [null, `${label[0].toUpperCase() + label.slice(1)} must be a whole number.`];
    if (n < min) return [null, `${label[0].toUpperCase() + label.slice(1)} must be ${min} or more.`];
    if (n > MAX_QTY) return [null, `${label[0].toUpperCase() + label.slice(1)} looks too large.`];
    return [n, ''];
  }

  function validate(data, id, isNew) {
    const errors = {};
    const v = {
      name: clean(data.name),
      category: clean(data.category),
      unit: clean(data.unit),
      location: clean(data.location),
    };

    if (!v.name) errors.name = 'Enter the item name.';
    else if (v.name.length < 2) errors.name = 'Item name must be at least 2 characters.';
    else if (v.name.length > 100) errors.name = 'Item name must be 100 characters or fewer.';
    else if (
      Store.list(COLLECTION).some(
        (x) => x.id !== id && x.name.toLowerCase() === v.name.toLowerCase() && x.location.toLowerCase() === v.location.toLowerCase()
      )
    )
      errors.name = 'This item already exists at this location. Use Stock In to add to it.';

    if (!CATEGORIES.includes(v.category)) errors.category = 'Choose a category.';
    if (!UNITS.includes(v.unit)) errors.unit = 'Choose a unit.';

    if (!v.location) errors.location = 'Enter the warehouse or location.';
    else if (v.location.length > 60) errors.location = 'Location must be 60 characters or fewer.';

    if (isNew) {
      const [cur, e1] = wholeNumber(data.currentStock, 'current stock');
      if (e1) errors.currentStock = e1;
      else v.currentStock = cur;
    }
    const [min, e2] = wholeNumber(data.minStock, 'minimum stock level');
    if (e2) errors.minStock = e2;
    else v.minStock = min;

    if (Object.keys(errors).length) throw new ValidationError(errors);
    return v;
  }

  function addMovement(item, m) {
    return [...(item.movements || []), m].slice(-MAX_MOVEMENTS);
  }

  const Inventory = {
    CATEGORIES,
    UNITS,
    ValidationError,

    list() {
      return Store.list(COLLECTION).sort(byName);
    },

    /** True if the search text appears in the item's name, category, location or unit. */
    matches(i, q) {
      return [i.name, i.category, i.location, i.unit].join(' ').toLowerCase().includes(String(q).trim().toLowerCase());
    },

    get(id) {
      return Store.get(COLLECTION, id);
    },

    isLow(item) {
      return Number(item.currentStock) < Number(item.minStock);
    },

    isOut(item) {
      return Number(item.currentStock) <= 0;
    },

    /** Low-stock items, most urgent first (lowest stock as a share of the minimum). */
    lowStock() {
      const ratio = (i) => (Number(i.minStock) ? Number(i.currentStock) / Number(i.minStock) : 0);
      return Inventory.list()
        .filter(Inventory.isLow)
        .sort((a, b) => ratio(a) - ratio(b) || byName(a, b));
    },

    /** Distinct locations in use, for suggestions and the filter. */
    locations() {
      return [...new Set(Store.list(COLLECTION).map((i) => i.location).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    },

    /**
     * Quantity to order so stock gets back to twice the minimum level
     * (at least enough to reach the minimum, and at least 1).
     */
    suggestedReorder(item) {
      const cur = Math.max(0, Number(item.currentStock));
      const min = Number(item.minStock);
      return Math.max(1, min * 2 - cur, min - cur);
    },

    /** The newest pending purchase request raised for this item, if any. */
    pendingRequest(item) {
      return Store.list('purchaseRequests')
        .filter((r) => r.inventoryItemId === item.id && r.status === 'pending')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] || null;
    },

    create(data, user) {
      requireUser(user);
      const v = validate(data, null, true);
      return Store.create(COLLECTION, {
        ...v,
        createdById: user.id,
        createdByName: user.fullName,
        movements: [movement('created', v.currentStock, v.currentStock, user)],
      });
    },

    /** Edit details and minimum level. Stock itself only changes via stockIn/stockOut. */
    update(id, data, user) {
      requireUser(user);
      const item = Store.get(COLLECTION, id);
      if (!item) throw new ValidationError({ _form: 'This item no longer exists.' });
      const v = validate(data, id, false);
      return Store.update(COLLECTION, id, v);
    },

    remove(id) {
      return Store.remove(COLLECTION, id);
    },

    stockIn(id, qtyRaw, note, user) {
      return Inventory._move(id, 'in', qtyRaw, note, user);
    },

    stockOut(id, qtyRaw, note, user) {
      return Inventory._move(id, 'out', qtyRaw, note, user);
    },

    _move(id, type, qtyRaw, note, user) {
      requireUser(user);
      const item = Store.get(COLLECTION, id);
      if (!item) throw new ValidationError({ _form: 'This item no longer exists.' });
      const [qty, err] = wholeNumber(qtyRaw, 'quantity', { min: 1 });
      if (err) throw new ValidationError({ qty: err });
      const cur = Number(item.currentStock);
      if (type === 'out' && qty > cur)
        throw new ValidationError({
          qty: cur === 0 ? 'There is no stock to take out.' : `Only ${cur} ${item.unit} in stock. You can't take out more than that.`,
        });
      const balance = type === 'in' ? cur + qty : cur - qty;
      if (balance > MAX_QTY) throw new ValidationError({ qty: 'That would make the stock level too large.' });
      const n = clean(note).slice(0, 200);
      return Store.update(COLLECTION, id, {
        currentStock: balance,
        movements: addMovement(item, movement(type, qty, balance, user, n)),
      });
    },
  };

  global.Inventory = Inventory;
})(window);
