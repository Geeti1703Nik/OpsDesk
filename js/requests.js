/**
 * Purchase request service: creation, visibility and the approval workflow.
 *
 * Every rule (who can see / approve / reject what) is enforced here, not just
 * hidden in the UI. Each request carries a `history` array: an append-only log
 * of { at, action, byId, byName, byRole, note }. `comments` holds the
 * conversation ({ id, at, byId, byName, byRole, text }) and `commentReads`
 * when each user last read it.
 *
 * Note: rules run in the browser, so they guide honest users but can be
 * bypassed with dev tools. A backend is needed for tamper-proof approvals.
 */
(function (global) {
  'use strict';

  const COLLECTION = 'purchaseRequests';
  const PRIORITIES = ['Low', 'Medium', 'High'];
  const STATUSES = ['pending', 'approved', 'rejected'];

  /** Managers may not approve or reject requests they raised themselves (separation of duties). */
  const BLOCK_SELF_APPROVAL = true;
  const MAX_COMMENT = 1000;

  class ValidationError extends Error {
    constructor(errors) {
      super(Object.values(errors)[0]);
      this.errors = errors;
    }
  }

  const isManager = (user) => !!user && user.role === 'Manager';
  const byNewest = (a, b) => (b.createdAt || '').localeCompare(a.createdAt || '');

  function requireUser(user) {
    if (!user) throw new ValidationError({ _form: 'Your session has ended. Please log in again.' });
  }

  function event(action, user, note) {
    return {
      at: new Date().toISOString(),
      action,
      byId: user.id,
      byName: user.fullName,
      byRole: user.role,
      ...(note ? { note } : {}),
    };
  }

  function nextNumber() {
    const max = Store.list(COLLECTION).reduce((m, r) => {
      const n = parseInt(String(r.number || '').replace(/\D/g, ''), 10);
      return Number.isFinite(n) && n > m ? n : m;
    }, 0);
    return 'PR-' + String(max + 1).padStart(4, '0');
  }

  const Requests = {
    PRIORITIES,
    STATUSES,
    MAX_COMMENT,
    ValidationError,
    isManager,

    /** Requests the user may see: managers see all, employees only their own. */
    visibleTo(user) {
      if (!user) return [];
      const all = Store.list(COLLECTION);
      return (isManager(user) ? all : all.filter((r) => r.requesterId === user.id)).sort(byNewest);
    },

    canView(r, user) {
      return !!r && !!user && (isManager(user) || r.requesterId === user.id);
    },

    get(id, user) {
      const r = Store.get(COLLECTION, id);
      return Requests.canView(r, user) ? r : null;
    },

    /** True if the search text appears in the request's ID, item, vendor, requester or reason. */
    matches(r, q) {
      return [r.number, r.itemName, r.vendor, r.requesterName, r.reason].join(' ').toLowerCase().includes(String(q).trim().toLowerCase());
    },

    /** Why the user can't decide on this request, or '' if they can. */
    decisionBlocker(r, user) {
      if (!isManager(user)) return 'Only managers can approve or reject requests.';
      if (r.status !== 'pending') return `This request has already been ${r.status}.`;
      if (BLOCK_SELF_APPROVAL && r.requesterId === user.id)
        return 'You raised this request, so another manager needs to review it.';
      return '';
    },

    canDecide(r, user) {
      return !Requests.decisionBlocker(r, user);
    },

    /** Requests waiting on this user: pending ones a manager can act on, or an employee's own pending ones. */
    pendingFor(user) {
      return Requests.visibleTo(user).filter((r) =>
        r.status === 'pending' && (isManager(user) ? Requests.canDecide(r, user) : true)
      );
    },

    /**
     * Create a request. `files` is an array of File objects (PDF or image).
     * Throws ValidationError with per-field messages on bad input.
     */
    async create(data, user, files = []) {
      requireUser(user);
      const errors = {};
      const itemName = String(data.itemName || '').trim().replace(/\s+/g, ' ');
      // The vendor is a saved one, or a company picked from the directory (added on success).
      const company = data.company ? Companies.get(String(data.company)) : null;
      let vendorRec = data.vendorId ? Store.get('vendors', String(data.vendorId)) : null;
      // Optional link to the inventory item this request restocks (ignored if it doesn't exist).
      const invItem = data.inventoryItemId ? Store.get('inventory', String(data.inventoryItemId)) : null;
      const reason = String(data.reason || '').trim();
      const quantity = Number(data.quantity);
      const cost = Number(data.estimatedCost);

      if (!itemName) errors.itemName = 'Enter the item you need.';
      else if (itemName.length < 2) errors.itemName = 'Item name must be at least 2 characters.';
      else if (itemName.length > 120) errors.itemName = 'Item name must be 120 characters or fewer.';

      if (data.quantity === '' || data.quantity == null) errors.quantity = 'Enter a quantity.';
      else if (!Number.isInteger(quantity) || quantity < 1) errors.quantity = 'Quantity must be a whole number of 1 or more.';
      else if (quantity > 1000000) errors.quantity = 'Quantity looks too large. Check the number.';

      if (data.estimatedCost === '' || data.estimatedCost == null) errors.estimatedCost = 'Enter the estimated total cost.';
      else if (!Number.isFinite(cost) || cost <= 0) errors.estimatedCost = 'Estimated cost must be greater than 0.';
      else if (cost > 100000000) errors.estimatedCost = 'Estimated cost looks too large. Check the amount.';

      if (!data.vendorId && !company) errors.vendorId = 'Choose a vendor from the list.';
      else if (!vendorRec && !company) errors.vendorId = 'That vendor no longer exists. Choose another one.';

      if (!PRIORITIES.includes(data.priority)) errors.priority = 'Choose a priority.';

      if (!reason) errors.reason = 'Explain why this purchase is needed.';
      else if (reason.length < 10) errors.reason = 'Please give a little more detail (at least 10 characters).';
      else if (reason.length > 1000) errors.reason = 'Keep the reason under 1000 characters.';

      const fileError = await Docs.validate(files);
      if (fileError) errors.documents = fileError;

      if (Object.keys(errors).length) throw new ValidationError(errors);

      if (!vendorRec) vendorRec = Vendors.addCompany(company.name, user);

      const record = Store.create(COLLECTION, {
        number: nextNumber(),
        itemName,
        vendorId: vendorRec.id,
        vendor: vendorRec.name, // copy kept so history survives renames/deletes
        ...(invItem ? { inventoryItemId: invItem.id } : {}),
        quantity,
        estimatedCost: Math.round(cost * 100) / 100,
        currency: Store.getSettings().currency,
        priority: data.priority,
        reason,
        documents: [],
        status: 'pending',
        requesterId: user.id,
        requesterName: user.fullName,
        requesterEmail: user.email,
        requesterRole: user.role,
        history: [event('submitted', user)],
      });

      if (!files.length) return record;
      try {
        const documents = await Docs.saveAll(files, record.id);
        return Store.update(COLLECTION, record.id, { documents });
      } catch (e) {
        // Don't leave a request behind that claims attachments it doesn't have.
        Store.remove(COLLECTION, record.id);
        throw new ValidationError({
          documents: 'Your documents could not be saved (browser storage may be full or blocked). Please try again.',
        });
      }
    },

    /**
     * Load an attached document, only if this user may see its request.
     * Returns { name, type, size, blob } or null.
     */
    async getDocument(requestId, docId, user) {
      const r = Requests.get(requestId, user);
      if (!r || !(r.documents || []).some((d) => d.id === docId)) return null;
      return Docs.get(docId);
    },

    approve(id, user, comment) {
      requireUser(user);
      const r = Store.get(COLLECTION, id);
      if (!r) throw new ValidationError({ _form: 'This request no longer exists.' });
      const blocker = Requests.decisionBlocker(r, user);
      if (blocker) throw new ValidationError({ _form: blocker });
      const note = String(comment || '').trim().slice(0, 500);
      return Store.update(COLLECTION, id, {
        status: 'approved',
        decidedAt: new Date().toISOString(),
        decidedById: user.id,
        decidedByName: user.fullName,
        history: [...(r.history || []), event('approved', user, note)],
      });
    },

    reject(id, user, reason) {
      requireUser(user);
      const r = Store.get(COLLECTION, id);
      if (!r) throw new ValidationError({ _form: 'This request no longer exists.' });
      const blocker = Requests.decisionBlocker(r, user);
      if (blocker) throw new ValidationError({ _form: blocker });
      const why = String(reason || '').trim();
      if (!why) throw new ValidationError({ reason: 'A reason is required to reject a request.' });
      if (why.length < 5) throw new ValidationError({ reason: 'Please give a clearer reason (at least 5 characters).' });
      if (why.length > 500) throw new ValidationError({ reason: 'Keep the reason under 500 characters.' });
      return Store.update(COLLECTION, id, {
        status: 'rejected',
        decidedAt: new Date().toISOString(),
        decidedById: user.id,
        decidedByName: user.fullName,
        rejectionReason: why,
        history: [...(r.history || []), event('rejected', user, why)],
      });
    },

    /** Add a comment. Anyone who can see the request can write, before or after the decision. */
    addComment(id, user, text) {
      requireUser(user);
      const r = Requests.get(id, user);
      if (!r) throw new ValidationError({ comment: 'This request is no longer available.' });
      const body = String(text || '').trim();
      if (!body) throw new ValidationError({ comment: 'Write a comment first.' });
      if (body.length > MAX_COMMENT) throw new ValidationError({ comment: `Keep comments under ${MAX_COMMENT} characters.` });
      const at = new Date().toISOString();
      const comment = {
        id: 'c_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        at,
        byId: user.id,
        byName: user.fullName,
        byRole: user.role,
        text: body,
      };
      return Store.update(COLLECTION, id, {
        comments: [...(r.comments || []), comment],
        commentReads: { ...(r.commentReads || {}), [user.id]: at },
      });
    },

    /** How many comments from other people this user hasn't seen yet. */
    unreadComments(r, user) {
      const seen = (r.commentReads || {})[user.id] || '';
      return (r.comments || []).filter((c) => c.byId !== user.id && c.at > seen).length;
    },

    markCommentsRead(id, user) {
      const r = Requests.get(id, user);
      if (!r || !Requests.unreadComments(r, user)) return;
      const last = r.comments[r.comments.length - 1].at;
      Store.update(COLLECTION, id, { commentReads: { ...(r.commentReads || {}), [user.id]: last } });
    },

    /** Latest timeline events and comments across the requests this user can see. */
    recentActivity(user, limit = 6) {
      return Requests.visibleTo(user)
        .flatMap((r) => [
          ...(r.history || []).map((h) => ({ ...h, request: r })),
          ...(r.comments || []).map((c) => ({ ...c, action: 'commented', request: r })),
        ])
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, limit);
    },
  };

  global.Requests = Requests;
})(window);
