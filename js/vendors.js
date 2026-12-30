/**
 * Vendor service: validation, create/update/delete and contract status.
 *
 * Purchase requests keep a vendorId plus a copy of the vendor's name at the
 * time of the request, so deleting or renaming a vendor never rewrites history.
 */
(function (global) {
  'use strict';

  const COLLECTION = 'vendors';
  const CATEGORIES = ['Packaging', 'Logistics', 'Raw Material', 'IT', 'Office Supplies', 'Maintenance', 'Services',
    'Electronics', 'Food & Beverage', 'Automotive', 'Retail', 'Energy', 'Healthcare', 'Telecom', 'Finance', 'Other'];
  const EXPIRY_WARNING_DAYS = 60;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PHONE_RE = /^\+?[\d\s\-().]{6,20}$/;

  class ValidationError extends Error {
    constructor(errors) {
      super(Object.values(errors)[0]);
      this.errors = errors;
    }
  }

  const clean = (v) => String(v ?? '').trim().replace(/\s+/g, ' ');
  const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

  /** Whole days from today (local) until a YYYY-MM-DD date; negative if past. */
  function daysUntil(day) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) return null;
    const [y, m, d] = day.split('-').map(Number);
    const end = new Date(y, m - 1, d);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((end - today) / 86400000);
  }

  function validate(data, id) {
    const errors = {};
    const v = {
      name: clean(data.name),
      category: clean(data.category),
      contactPerson: clean(data.contactPerson),
      phone: clean(data.phone),
      email: clean(data.email).toLowerCase(),
      city: clean(data.city),
      contractEnd: clean(data.contractEnd),
      rating: Number(data.rating),
    };

    if (!v.name) errors.name = 'Enter the vendor name.';
    else if (v.name.length < 2) errors.name = 'Vendor name must be at least 2 characters.';
    else if (v.name.length > 80) errors.name = 'Vendor name must be 80 characters or fewer.';
    else if (Store.list(COLLECTION).some((x) => x.id !== id && x.name.toLowerCase() === v.name.toLowerCase()))
      errors.name = 'A vendor with this name already exists.';

    if (!CATEGORIES.includes(v.category)) errors.category = 'Choose a category.';

    if (!v.contactPerson) errors.contactPerson = 'Enter a contact person.';
    else if (v.contactPerson.length > 60) errors.contactPerson = 'Name must be 60 characters or fewer.';

    if (!v.phone) errors.phone = 'Enter a phone number.';
    else if (!PHONE_RE.test(v.phone) || v.phone.replace(/\D/g, '').length < 6)
      errors.phone = 'Enter a valid phone number (digits, spaces, +, - and brackets).';

    if (!v.email) errors.email = 'Enter an email address.';
    else if (!EMAIL_RE.test(v.email) || v.email.length > 120) errors.email = 'Enter a valid email address.';

    if (!v.city) errors.city = 'Enter the city.';
    else if (v.city.length > 60) errors.city = 'City must be 60 characters or fewer.';

    if (!v.contractEnd) errors.contractEnd = 'Choose the contract end date.';
    else if (daysUntil(v.contractEnd) === null) errors.contractEnd = 'Enter a valid date.';

    if (!Number.isInteger(v.rating) || v.rating < 1 || v.rating > 5) errors.rating = 'Choose a rating from 1 to 5 stars.';

    if (Object.keys(errors).length) throw new ValidationError(errors);
    return v;
  }

  const Vendors = {
    CATEGORIES,
    EXPIRY_WARNING_DAYS,
    ValidationError,
    daysUntil,

    list() {
      return Store.list(COLLECTION).sort(byName);
    },

    /** True if the search text appears in any of the vendor's details. */
    matches(v, q) {
      return [v.name, v.category, v.contactPerson, v.phone, v.email, v.city].join(' ').toLowerCase().includes(String(q).trim().toLowerCase());
    },

    get(id) {
      return Store.get(COLLECTION, id);
    },

    create(data, user) {
      if (!user) throw new ValidationError({ _form: 'Your session has ended. Please log in again.' });
      const v = validate(data);
      return Store.create(COLLECTION, { ...v, createdById: user.id, createdByName: user.fullName });
    },

    /**
     * Add a company from the directory (js/companies.js), or return the vendor
     * that already has its name. Contact, contract and rating start empty.
     */
    addCompany(name, user) {
      if (!user) throw new ValidationError({ _form: 'Your session has ended. Please log in again.' });
      const c = Companies.get(name);
      if (!c) throw new ValidationError({ _form: 'That company is not in the directory.' });
      const existing = Store.list(COLLECTION).find((v) => v.name.toLowerCase() === c.name.toLowerCase());
      if (existing) return existing;
      return Store.create(COLLECTION, {
        name: c.name,
        category: c.category,
        city: Companies.place(c),
        contactPerson: '',
        phone: '',
        email: '',
        contractEnd: '',
        rating: 0,
        createdById: user.id,
        createdByName: user.fullName,
      });
    },

    update(id, data, user) {
      if (!user) throw new ValidationError({ _form: 'Your session has ended. Please log in again.' });
      if (!Store.get(COLLECTION, id)) throw new ValidationError({ _form: 'This vendor no longer exists.' });
      const v = validate(data, id);
      return Store.update(COLLECTION, id, { ...v, updatedById: user.id, updatedByName: user.fullName });
    },

    remove(id) {
      return Store.remove(COLLECTION, id);
    },

    /** How many purchase requests point at this vendor (kept intact if it is deleted). */
    requestCount(id) {
      return Store.list('purchaseRequests').filter((r) => r.vendorId === id).length;
    },

    /**
     * Contract state: { state: 'expired' | 'expiring' | 'active', days }.
     * 'expiring' means it ends within EXPIRY_WARNING_DAYS (today included).
     */
    contractStatus(v) {
      const days = daysUntil(v.contractEnd);
      if (days === null) return { state: 'unknown', days };
      if (days < 0) return { state: 'expired', days };
      if (days <= EXPIRY_WARNING_DAYS) return { state: 'expiring', days };
      return { state: 'active', days };
    },
  };

  global.Vendors = Vendors;
})(window);
