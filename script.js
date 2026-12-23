/**
 * ParcelFlow – Package Delivery Management System (PS29)
 * script.js
 *
 * Step 3: Package Registration module, validation, Singly Linked List
 * insertion, LocalStorage persistence, and live Recent/All Packages rendering.
 */

(function () {
  'use strict';

  const SECTION_TITLES = {
    'dashboard': 'Dashboard',
    'register-package': 'Register Package',
    'all-packages': 'All Packages',
    'delivery-personnel': 'Delivery Personnel',
    'assign-package': 'Package Assignment',
    'delivery-status': 'Delivery Status',
    'track-package': 'Track Package',
    'delivery-reports': 'Delivery Reports',
  };

  let activeFilter = 'all';
  let activeSearch = '';
  let activeTrackedTrackingId = '';
  let activeStatusPackageId = '';

  /**
   * Formats today's date in a clean, readable SaaS header format.
   * @returns {string}
   */
  function formatCurrentDate() {
    const now = new Date();
    return now.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  /**
   * Displays a temporary, non-intrusive toast notification.
   * @param {string} message
   */
  function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) {
      return;
    }

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.textContent = message;
    container.appendChild(toast);

    window.setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  /**
   * Validates phone numbers (7 to 15 digits, allowing +, spaces, dashes, parens).
   * @param {string} phone
   * @returns {boolean}
   */
  function isValidPhone(phone) {
    const trimmed = String(phone || '').trim();
    if (!/^\+?[\d\s\-()]{7,20}$/.test(trimmed)) {
      return false;
    }
    const digitsOnly = trimmed.replace(/\D/g, '');
    return digitsOnly.length >= 7 && digitsOnly.length <= 15;
  }

  /**
   * Creates a styled status pill element.
   * @param {string} status
   * @returns {HTMLSpanElement}
   */
  function createStatusBadge(status) {
    const badge = document.createElement('span');
    badge.className = 'status-badge';
    if (status === 'In Transit' || status === 'Out for Delivery') {
      badge.classList.add('status-in-transit');
    } else if (status === 'Delivered' || status === 'Completed') {
      badge.classList.add('status-delivered');
    } else {
      badge.classList.add('status-pending');
    }
    badge.textContent = status || 'Pending';
    return badge;
  }

  /**
   * Creates a table cell with safe text content.
   * @param {string} text
   * @param {string} [className]
   * @returns {HTMLTableCellElement}
   */
  function createTextCell(text, className) {
    const td = document.createElement('td');
    if (className) {
      td.className = className;
    }
    td.textContent = text;
    return td;
  }

  /**
   * Smoothly animates a numeric statistic element toward targetValue.
   * Falls back to immediate assignment when requestAnimationFrame is unavailable.
   * @param {HTMLElement|null} el
   * @param {number} targetValue
   */
  function animateStatValue(el, targetValue) {
    if (!el) return;
    const startValue = Number(el.textContent) || 0;
    if (startValue === targetValue || typeof window.requestAnimationFrame !== 'function') {
      el.textContent = String(targetValue);
      return;
    }

    const duration = 260;
    const startTime = Date.now();

    function step() {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const current = Math.round(startValue + (targetValue - startValue) * progress);
      el.textContent = String(current);
      if (progress < 1) {
        window.requestAnimationFrame(step);
      }
    }

    window.requestAnimationFrame(step);
  }

  /**
   * Updates dashboard statistics and status overview bars from the
   * custom ParcelFlowStore (never hardcoded).
   * @param {Object} store
   */
  function renderDashboardMetrics(store) {
    const stats = store.getStats();

    const totalEl = document.getElementById('stat-total-packages');
    const pendingEl = document.getElementById('stat-pending-deliveries');
    const transitEl = document.getElementById('stat-in-transit');
    const completedEl = document.getElementById('stat-completed-deliveries');

    animateStatValue(totalEl, stats.total);
    animateStatValue(pendingEl, stats.pending);
    animateStatValue(transitEl, stats.inTransit);
    animateStatValue(completedEl, stats.completed);

    const safePct = (count) => (stats.total > 0 ? Math.round((count / stats.total) * 100) : 0);
    const pendingPct = safePct(stats.pending);
    const transitPct = safePct(stats.inTransit);
    const completedPct = safePct(stats.completed);

    const setBar = (pctId, barId, pct) => {
      const pctEl = document.getElementById(pctId);
      const barEl = document.getElementById(barId);
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (barEl) barEl.style.width = `${pct}%`;
    };

    setBar('overview-pending-pct', 'overview-pending-bar', pendingPct);
    setBar('overview-transit-pct', 'overview-transit-bar', transitPct);
    setBar('overview-completed-pct', 'overview-completed-bar', completedPct);

    const statusBadge = document.getElementById('overview-status-badge');
    const statusText = document.getElementById('overview-status-text');
    if (statusBadge && statusText) {
      if (stats.total > 0) {
        statusBadge.className = 'badge badge-accent';
        statusBadge.textContent = 'Live Data';
        statusText.textContent = `Tracking ${stats.total} package${stats.total === 1 ? '' : 's'} in the Singly Linked List.`;
      } else {
        statusBadge.className = 'badge badge-neutral';
        statusBadge.textContent = 'Awaiting Data';
        statusText.textContent = 'Status percentages update dynamically as packages are added and dispatched.';
      }
    }
  }

  /**
   * Renders up to the 5 most recent packages in the Dashboard table.
   * Uses a temporary snapshot from PackageLinkedList.displayPackages().
   * @param {Object} store
   */
  function renderRecentPackages(store) {
    const tbody = document.getElementById('recent-packages-tbody');
    if (!tbody) {
      return;
    }

    const packages = store.packages.displayPackages();
    tbody.innerHTML = '';

    if (packages.length === 0) {
      tbody.innerHTML = `
        <tr class="empty-table-row">
          <td colspan="5">
            <div class="empty-state compact">
              <div class="empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                  <path d="m3.3 7 8.7 5 8.7-5" />
                  <path d="M12 22V12" />
                </svg>
              </div>
              <h3>No recent packages yet</h3>
              <p>Packages registered in the system will appear here automatically.</p>
              <button class="btn btn-secondary btn-sm" type="button" data-navigate="register-package">
                Go to Register Package
              </button>
            </div>
          </td>
        </tr>
      `;
      bindDynamicNavigateButtons(tbody);
      return;
    }

    // Show newest 5 packages first
    const recentSlice = packages.slice(-5).reverse();
    recentSlice.forEach((pkg) => {
      const tr = document.createElement('tr');
      tr.appendChild(createTextCell(pkg.trackingId || pkg.id, 'tracking-id-cell'));
      tr.appendChild(createTextCell(pkg.receiverName || pkg.recipientName || '—'));
      tr.appendChild(createTextCell(pkg.deliveryAddress || '—'));
      tr.appendChild(createTextCell(pkg.priority || 'Standard'));

      const statusTd = document.createElement('td');
      statusTd.appendChild(createStatusBadge(pkg.status));
      tr.appendChild(statusTd);

      tbody.appendChild(tr);
    });
  }

  /**
   * Renders the All Packages table from PackageLinkedList with active
   * status filtering and search query matching.
   * @param {Object} store
   */
  function renderAllPackages(store) {
    const tbody = document.getElementById('all-packages-tbody');
    if (!tbody) {
      return;
    }

    const query = activeSearch.trim().toLowerCase();
    const filtered = [];

    // Traverse PackageLinkedList nodes sequentially without creating a secondary storage structure
    let current = store.packages.head;
    while (current !== null) {
      const pkg = current.data;
      current = current.next;
      if (!pkg) continue;

      if (activeFilter !== 'all') {
        const status = pkg.status || '';
        if (activeFilter === 'In Transit') {
          if (status !== 'In Transit' && status !== 'Out for Delivery') continue;
        } else if (activeFilter === 'Delivered') {
          if (status !== 'Delivered' && status !== 'Completed') continue;
        } else if (status !== activeFilter) {
          continue;
        }
      }

      if (query) {
        const matchesField = [
          pkg.packageId,
          pkg.trackingId || pkg.id,
          pkg.senderName,
          pkg.receiverName || pkg.recipientName,
        ].some((val) => String(val || '').toLowerCase().includes(query));

        if (!matchesField) {
          continue;
        }
      }

      filtered.push(pkg);
    }

    tbody.innerHTML = '';

    if (filtered.length === 0) {
      const isEmptyStore = store.packages.size === 0;
      tbody.innerHTML = `
        <tr class="empty-table-row">
          <td colspan="7">
            <div class="empty-state">
              <div class="empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                  <polyline points="3.29 7 12 12 20.71 7" />
                  <line x1="12" x2="12" y1="22" y2="12" />
                </svg>
              </div>
              <h3>${isEmptyStore ? 'No packages in the manifest' : 'No packages found'}</h3>
              <p>${
                isEmptyStore
                  ? 'Your linked package list is currently empty. Register a package to populate this directory.'
                  : 'Try adjusting your search query or status filter.'
              }</p>
              ${
                isEmptyStore
                  ? '<button class="btn btn-primary btn-sm" type="button" data-navigate="register-package">Register First Package</button>'
                  : ''
              }
            </div>
          </td>
        </tr>
      `;
      bindDynamicNavigateButtons(tbody);
      return;
    }

    // Display newest first
    filtered
      .slice()
      .reverse()
      .forEach((pkg) => {
        const tr = document.createElement('tr');
        tr.appendChild(createTextCell(pkg.packageId || '—', 'package-id-cell'));
        tr.appendChild(createTextCell(pkg.trackingId || pkg.id, 'tracking-id-cell'));
        tr.appendChild(createTextCell(pkg.senderName || '—'));
        tr.appendChild(createTextCell(pkg.receiverName || pkg.recipientName || '—'));
        const agentText = pkg.assignedAgentName
          ? `${pkg.assignedAgentName} (${pkg.assignedAgentId})`
          : 'Unassigned';
        tr.appendChild(createTextCell(agentText));

        const statusTd = document.createElement('td');
        statusTd.appendChild(createStatusBadge(pkg.status));
        tr.appendChild(statusTd);

        const actionTd = document.createElement('td');
        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'btn btn-danger-outline btn-sm';
        deleteBtn.setAttribute('aria-label', `Delete package ${pkg.packageId || pkg.trackingId}`);
        deleteBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg><span>Delete</span>';
        deleteBtn.addEventListener('click', () => {
          openDeleteModal(store, pkg);
        });
        actionTd.appendChild(deleteBtn);
        tr.appendChild(actionTd);

        tbody.appendChild(tr);
      });
  }

  /**
   * Renders the Delivery Personnel table and agent count badge.
   * @param {Object} store
   */
  function renderPersonnelTable(store) {
    const tbody = document.getElementById('personnel-tbody');
    const countBadge = document.getElementById('agents-count-badge');
    const agents = store.getAgents();

    if (countBadge) {
      countBadge.textContent = `${agents.length} Agent${agents.length === 1 ? '' : 's'}`;
    }

    if (!tbody) {
      return;
    }

    tbody.innerHTML = '';

    if (agents.length === 0) {
      tbody.innerHTML = `
        <tr class="empty-table-row">
          <td colspan="5">
            <div class="empty-state compact">
              <div class="empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <h3>No delivery personnel added yet</h3>
              <p>Use the registration form to add your first courier agent.</p>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    agents.forEach((agent) => {
      const tr = document.createElement('tr');
      tr.appendChild(createTextCell(agent.id, 'tracking-id-cell'));
      tr.appendChild(createTextCell(agent.name));
      tr.appendChild(createTextCell(agent.phone));

      const statusTd = document.createElement('td');
      const badge = document.createElement('span');
      const isAvailable = agent.availability === 'Available';
      badge.className = `status-badge ${isAvailable ? 'status-available' : 'status-unavailable'}`;
      badge.textContent = agent.availability;
      statusTd.appendChild(badge);
      tr.appendChild(statusTd);

      const actionTd = document.createElement('td');
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'btn btn-outline btn-sm';
      const nextStatus = isAvailable ? 'Unavailable' : 'Available';
      toggleBtn.textContent = `Set ${nextStatus}`;
      toggleBtn.dataset.agentId = agent.id;
      toggleBtn.addEventListener('click', () => {
        store.updateAgentAvailability(agent.id, nextStatus);
        renderPersonnelTable(store);
        renderAssignmentOptions(store);
        showToast(`${agent.name} (${agent.id}) is now ${nextStatus}.`);
      });
      actionTd.appendChild(toggleBtn);
      tr.appendChild(actionTd);

      tbody.appendChild(tr);
    });
  }

  /**
   * Refreshes all UI views backed by ParcelFlowStore.
   * @param {Object} store
   */
  function refreshUI(store) {
    renderDashboardMetrics(store);
    renderRecentPackages(store);
    renderAllPackages(store);
    renderPersonnelTable(store);
    renderAssignmentOptions(store);

    if (activeTrackedTrackingId) {
      const tracked = store.packages.searchPackage(activeTrackedTrackingId);
      if (tracked && tracked.trackingId && tracked.trackingId.toUpperCase() === activeTrackedTrackingId.toUpperCase()) {
        renderTrackedPackage(store, tracked);
      }
    }

    if (activeStatusPackageId) {
      const statusPkg = store.packages.searchPackage(activeStatusPackageId);
      if (statusPkg) {
        renderStatusManagementDetails(store, statusPkg);
      }
    }

    renderDeliveryReports(store);
  }

  let navigateHandler = null;

  /**
   * Binds `[data-navigate]` triggers inside dynamically rendered containers.
   * @param {HTMLElement} root
   */
  function bindDynamicNavigateButtons(root) {
    if (!navigateHandler || !root) return;
    root.querySelectorAll('[data-navigate]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        navigateHandler(trigger.dataset.navigate);
      });
    });
  }

  /**
   * Initializes sidebar navigation, quick-action routing, and mobile drawer.
   */
  function initNavigation() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const openBtn = document.getElementById('sidebar-open-btn');
    const closeBtn = document.getElementById('sidebar-close-btn');
    const mobileLabel = document.getElementById('mobile-section-label');
    const navItems = document.querySelectorAll('.nav-item[data-section]');
    const sections = document.querySelectorAll('.view-section');

    function closeMobileSidebar() {
      if (sidebar) sidebar.classList.remove('open');
      if (backdrop) backdrop.classList.remove('visible');
    }

    function openMobileSidebar() {
      if (sidebar) sidebar.classList.add('open');
      if (backdrop) backdrop.classList.add('visible');
    }

    function navigateTo(sectionKey) {
      if (!SECTION_TITLES[sectionKey]) {
        return;
      }

      sections.forEach((section) => {
        const isTarget = section.id === `section-${sectionKey}`;
        section.hidden = !isTarget;
        section.classList.toggle('active', isTarget);
      });

      navItems.forEach((item) => {
        const isTarget = item.dataset.section === sectionKey;
        item.classList.toggle('active', isTarget);
        if (isTarget) {
          item.setAttribute('aria-current', 'page');
        } else {
          item.removeAttribute('aria-current');
        }
      });

      if (mobileLabel) {
        mobileLabel.textContent = SECTION_TITLES[sectionKey];
      }

      closeMobileSidebar();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    navigateHandler = navigateTo;

    navItems.forEach((item) => {
      item.addEventListener('click', () => {
        navigateTo(item.dataset.section);
      });
    });

    bindDynamicNavigateButtons(document);

    if (openBtn) openBtn.addEventListener('click', openMobileSidebar);
    if (closeBtn) closeBtn.addEventListener('click', closeMobileSidebar);
    if (backdrop) backdrop.addEventListener('click', closeMobileSidebar);

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeMobileSidebar();
      }
    });
  }

  /**
   * Sets or clears an inline validation error on a registration form field.
   * @param {string} inputId
   * @param {string} errorId
   * @param {string} message
   */
  function setFieldError(inputId, errorId, message) {
    const input = document.getElementById(inputId);
    const errorEl = document.getElementById(errorId);
    if (errorEl) {
      errorEl.textContent = message;
    }
    if (input) {
      const fieldWrap = input.closest('.form-field');
      if (fieldWrap) {
        fieldWrap.classList.toggle('has-error', Boolean(message));
      }
    }
  }

  /**
   * Initializes the Package Registration form with full validation,
   * tracking ID generation, PackageLinkedList insertion, and LocalStorage saving.
   * @param {Object} store
   */
  function initPackageRegistration(store) {
    const form = document.getElementById('register-package-form');
    const successBanner = document.getElementById('register-success-banner');
    const successMessage = document.getElementById('register-success-message');
    if (!form) {
      return;
    }

    const fieldSpecs = [
      { inputId: 'sender-name', errorId: 'error-sender-name', label: 'Sender Name', type: 'text' },
      { inputId: 'sender-phone', errorId: 'error-sender-phone', label: 'Sender Phone Number', type: 'phone' },
      { inputId: 'sender-address', errorId: 'error-sender-address', label: 'Pickup Address', type: 'text' },
      { inputId: 'recipient-name', errorId: 'error-recipient-name', label: 'Receiver Name', type: 'text' },
      { inputId: 'recipient-phone', errorId: 'error-recipient-phone', label: 'Receiver Phone Number', type: 'phone' },
      { inputId: 'recipient-address', errorId: 'error-recipient-address', label: 'Delivery Address', type: 'text' },
      { inputId: 'package-weight', errorId: 'error-package-weight', label: 'Package Weight', type: 'weight' },
      { inputId: 'package-description', errorId: 'error-package-description', label: 'Package Description', type: 'text' },
    ];

    // Clear individual field error as the user edits
    fieldSpecs.forEach(({ inputId, errorId }) => {
      const el = document.getElementById(inputId);
      if (el) {
        el.addEventListener('input', () => {
          setFieldError(inputId, errorId, '');
        });
      }
    });

    form.addEventListener('reset', () => {
      fieldSpecs.forEach(({ inputId, errorId }) => {
        setFieldError(inputId, errorId, '');
      });
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();

      let firstInvalidEl = null;
      let isValid = true;

      fieldSpecs.forEach(({ inputId, errorId, label, type }) => {
        const input = document.getElementById(inputId);
        const value = input ? input.value.trim() : '';
        let errorMsg = '';

        if (!value) {
          errorMsg = `${label} is required.`;
        } else if (type === 'phone' && !isValidPhone(value)) {
          errorMsg = `Enter a valid ${label.toLowerCase()} (7–15 digits).`;
        } else if (type === 'weight') {
          const parsedWeight = Number(value);
          if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
            errorMsg = 'Package weight must be a positive number.';
          }
        }

        setFieldError(inputId, errorId, errorMsg);
        if (errorMsg) {
          isValid = false;
          if (!firstInvalidEl && input) {
            firstInvalidEl = input;
          }
        }
      });

      if (!isValid) {
        if (successBanner) successBanner.hidden = true;
        if (firstInvalidEl) firstInvalidEl.focus();
        showToast('Please fix the highlighted validation errors.');
        return;
      }

      const packageId = store.generateInternalPackageId();
      const trackingId = store.generatePackageId();
      const priorityEl = document.getElementById('package-priority');

      const packageRecord = {
        id: packageId,
        packageId: packageId,
        trackingId: trackingId,
        senderName: document.getElementById('sender-name').value.trim(),
        senderPhone: document.getElementById('sender-phone').value.trim(),
        pickupAddress: document.getElementById('sender-address').value.trim(),
        receiverName: document.getElementById('recipient-name').value.trim(),
        receiverPhone: document.getElementById('recipient-phone').value.trim(),
        deliveryAddress: document.getElementById('recipient-address').value.trim(),
        weight: Number(document.getElementById('package-weight').value.trim()),
        priority: priorityEl ? priorityEl.value : 'Standard',
        description: document.getElementById('package-description').value.trim(),
        status: 'Pending',
        createdAt: new Date().toISOString(),
      };

      store.packages.insertPackage(packageRecord);
      store.saveToStorage();

      form.reset();
      refreshUI(store);

      if (successBanner && successMessage) {
        successMessage.textContent = `Package ID ${packageId} | Tracking ID ${trackingId} registered with status Pending.`;
        successBanner.hidden = false;
      }

      showToast(`Package registered! ${packageId} · ${trackingId}`);
    });
  }

  /**
   * Initializes search and status filter controls in All Packages.
   * @param {Object} store
   */
  function initPackagesDirectory(store) {
    const searchInput = document.getElementById('packages-search-input');
    const clearBtn = document.getElementById('packages-search-clear');

    if (searchInput) {
      searchInput.addEventListener('input', (event) => {
        activeSearch = event.target.value;
        renderAllPackages(store);
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        activeSearch = '';
        if (searchInput) searchInput.value = '';
        renderAllPackages(store);
      });
    }

    const filterPills = document.querySelectorAll('.filter-pill');
    filterPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        filterPills.forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        activeFilter = pill.dataset.filter || 'all';
        renderAllPackages(store);
      });
    });
  }

  /**
   * Wires remaining Step 1 placeholders for modules not yet implemented.
   */
  function initPendingModulePlaceholders() {
    document.querySelectorAll('[data-step2-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        showToast(btn.dataset.step2Action);
      });
    });
  }

  /**
   * Initializes the Delivery Personnel registration form and validation.
   * @param {Object} store
   */
  function initDeliveryPersonnel(store) {
    const form = document.getElementById('register-agent-form');
    const successBanner = document.getElementById('agent-success-banner');
    const successMessage = document.getElementById('agent-success-message');
    if (!form) {
      return;
    }

    const nameInput = document.getElementById('agent-name');
    const phoneInput = document.getElementById('agent-phone');
    const availabilitySelect = document.getElementById('agent-availability');

    if (nameInput) {
      nameInput.addEventListener('input', () => setFieldError('agent-name', 'error-agent-name', ''));
    }
    if (phoneInput) {
      phoneInput.addEventListener('input', () => setFieldError('agent-phone', 'error-agent-phone', ''));
    }

    form.addEventListener('reset', () => {
      setFieldError('agent-name', 'error-agent-name', '');
      setFieldError('agent-phone', 'error-agent-phone', '');
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();

      const nameVal = nameInput ? nameInput.value.trim() : '';
      const phoneVal = phoneInput ? phoneInput.value.trim() : '';
      const availabilityVal = availabilitySelect ? availabilitySelect.value : 'Available';

      let isValid = true;
      let firstInvalid = null;

      if (!nameVal) {
        setFieldError('agent-name', 'error-agent-name', 'Agent Name is required.');
        isValid = false;
        firstInvalid = nameInput;
      } else {
        setFieldError('agent-name', 'error-agent-name', '');
      }

      if (!phoneVal) {
        setFieldError('agent-phone', 'error-agent-phone', 'Phone Number is required.');
        isValid = false;
        if (!firstInvalid) firstInvalid = phoneInput;
      } else if (!isValidPhone(phoneVal)) {
        setFieldError('agent-phone', 'error-agent-phone', 'Enter a valid phone number (7–15 digits).');
        isValid = false;
        if (!firstInvalid) firstInvalid = phoneInput;
      } else {
        setFieldError('agent-phone', 'error-agent-phone', '');
      }

      if (!isValid) {
        if (successBanner) successBanner.hidden = true;
        if (firstInvalid) firstInvalid.focus();
        showToast('Please fix the highlighted agent form errors.');
        return;
      }

      const newAgent = store.addAgent({
        name: nameVal,
        phone: phoneVal,
        availability: availabilityVal,
        createdAt: new Date().toISOString(),
      });

      form.reset();
      renderPersonnelTable(store);
      renderAssignmentOptions(store);

      if (successBanner && successMessage) {
        successMessage.textContent = `${newAgent.name} (${newAgent.id}) has been registered as ${newAgent.availability}.`;
        successBanner.hidden = false;
      }

      showToast(`Agent registered! ID: ${newAgent.id}`);
    });
  }

  /**
   * Renders a key-value info list inside a preview card safely.
   * @param {HTMLElement} container
   * @param {Array<[string, string]>} rows
   */
  function renderInfoRows(container, rows) {
    if (!container) return;
    container.innerHTML = '';
    rows.forEach(([label, value]) => {
      const item = document.createElement('div');
      item.className = 'info-item';

      const labelSpan = document.createElement('span');
      labelSpan.className = 'info-label';
      labelSpan.textContent = label;

      const valueSpan = document.createElement('span');
      valueSpan.className = 'info-value';
      valueSpan.textContent = value;

      item.appendChild(labelSpan);
      item.appendChild(valueSpan);
      container.appendChild(item);
    });
  }

  /**
   * Populates Package ID and Delivery Agent dropdowns and updates previews.
   * @param {Object} store
   */
  function renderAssignmentOptions(store) {
    const pkgSelect = document.getElementById('assign-package-select');
    const agentSelect = document.getElementById('assign-agent-select');
    if (!pkgSelect || !agentSelect) return;

    const prevPkg = pkgSelect.value;
    const prevAgent = agentSelect.value;

    pkgSelect.innerHTML = '<option value="">Select a package…</option>';
    store.packages.displayPackages().forEach((pkg) => {
      const opt = document.createElement('option');
      opt.value = pkg.packageId || pkg.id;
      opt.textContent = `${pkg.packageId || pkg.id} — ${pkg.receiverName || 'Receiver'} (${pkg.status})`;
      pkgSelect.appendChild(opt);
    });
    if (prevPkg) pkgSelect.value = prevPkg;

    agentSelect.innerHTML = '<option value="">Select an agent…</option>';
    store.getAgents().forEach((agent) => {
      const opt = document.createElement('option');
      opt.value = agent.id;
      opt.textContent = `${agent.id} — ${agent.name} (${agent.availability})`;
      agentSelect.appendChild(opt);
    });
    if (prevAgent) agentSelect.value = prevAgent;

    updateAssignmentPreviews(store);
  }

  /**
   * Updates Tracking ID field, package preview, agent preview, and reassignment box.
   * @param {Object} store
   */
  function updateAssignmentPreviews(store) {
    const pkgSelect = document.getElementById('assign-package-select');
    const agentSelect = document.getElementById('assign-agent-select');
    const trackingDisplay = document.getElementById('assign-tracking-id-display');
    const pkgDetails = document.getElementById('assign-pkg-details');
    const agentDetails = document.getElementById('assign-agent-details');
    const reassignWrap = document.getElementById('reassign-confirm-wrap');
    const reassignCheck = document.getElementById('confirm-reassignment');

    const pkgId = pkgSelect ? pkgSelect.value : '';
    const pkg = pkgId ? store.packages.searchPackage(pkgId) : null;

    if (pkg) {
      if (trackingDisplay) trackingDisplay.value = pkg.trackingId || '';
      renderInfoRows(pkgDetails, [
        ['Package ID', pkg.packageId || pkg.id],
        ['Tracking ID', pkg.trackingId || '—'],
        ['Sender', pkg.senderName || '—'],
        ['Receiver', pkg.receiverName || '—'],
        ['Delivery Address', pkg.deliveryAddress || '—'],
        ['Status', pkg.status || 'Pending'],
        ['Assigned Agent', pkg.assignedAgentName ? `${pkg.assignedAgentName} (${pkg.assignedAgentId})` : 'Unassigned'],
      ]);
      if (reassignWrap) {
        reassignWrap.hidden = !pkg.assignedAgentId;
        if (!pkg.assignedAgentId && reassignCheck) reassignCheck.checked = false;
      }
    } else {
      if (trackingDisplay) trackingDisplay.value = '';
      renderInfoRows(pkgDetails, [['Status', 'No package selected']]);
      if (reassignWrap) reassignWrap.hidden = true;
      if (reassignCheck) reassignCheck.checked = false;
    }

    const agentId = agentSelect ? agentSelect.value : '';
    const agent = agentId ? store.getAgents().find((a) => a.id === agentId) : null;

    if (agent) {
      renderInfoRows(agentDetails, [
        ['Agent ID', agent.id],
        ['Agent Name', agent.name],
        ['Phone Number', agent.phone],
        ['Availability', agent.availability],
      ]);
    } else {
      renderInfoRows(agentDetails, [['Status', 'No agent selected']]);
    }
  }

  /**
   * Initializes Package Assignment form submission and live selection previews.
   * @param {Object} store
   */
  function initPackageAssignment(store) {
    const form = document.getElementById('assign-package-form');
    const pkgSelect = document.getElementById('assign-package-select');
    const agentSelect = document.getElementById('assign-agent-select');
    const reassignCheck = document.getElementById('confirm-reassignment');
    const successBanner = document.getElementById('assign-success-banner');
    const successMessage = document.getElementById('assign-success-message');
    if (!form) return;

    if (pkgSelect) {
      pkgSelect.addEventListener('change', () => {
        setFieldError('assign-package-select', 'error-assign-package', '');
        if (reassignCheck) reassignCheck.checked = false;
        updateAssignmentPreviews(store);
      });
    }

    if (agentSelect) {
      agentSelect.addEventListener('change', () => {
        setFieldError('assign-agent-select', 'error-assign-agent', '');
        updateAssignmentPreviews(store);
      });
    }

    form.addEventListener('reset', () => {
      setFieldError('assign-package-select', 'error-assign-package', '');
      setFieldError('assign-agent-select', 'error-assign-agent', '');
      window.setTimeout(() => updateAssignmentPreviews(store), 0);
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();

      const pkgId = pkgSelect ? pkgSelect.value.trim() : '';
      const agentId = agentSelect ? agentSelect.value.trim() : '';
      const allowReassign = Boolean(reassignCheck && reassignCheck.checked);

      setFieldError('assign-package-select', 'error-assign-package', '');
      setFieldError('assign-agent-select', 'error-assign-agent', '');

      const result = store.assignPackage(pkgId, agentId, allowReassign);

      if (!result.ok) {
        if (successBanner) successBanner.hidden = true;
        if (!pkgId || result.error.includes('Package')) {
          setFieldError('assign-package-select', 'error-assign-package', result.error);
        } else {
          setFieldError('assign-agent-select', 'error-assign-agent', result.error);
        }
        showToast(result.error);
        return;
      }

      form.reset();
      refreshUI(store);

      if (successBanner && successMessage) {
        successMessage.textContent = `Package ${result.package.packageId} (${result.package.trackingId}) assigned to ${result.agent.name} (${result.agent.id}).`;
        successBanner.hidden = false;
      }

      showToast(`Assigned ${result.package.packageId} to ${result.agent.name}.`);
    });
  }

  /**
   * Derives the 5-stage delivery progress stage (1..5) from live package status
   * and agent assignment without inventing fake events or timestamps.
   * 1: Package Registered, 2: Pending Dispatch, 3: Assigned to Delivery Agent,
   * 4: In Transit, 5: Delivered
   * @param {Object} pkg
   * @returns {number}
   */
  function getTimelineStage(pkg) {
    if (!pkg) return 0;
    const status = pkg.status || 'Pending';
    if (status === 'Delivered' || status === 'Completed') {
      return 5;
    }
    if (status === 'In Transit' || status === 'Out for Delivery') {
      return 4;
    }
    if (pkg.assignedAgentId) {
      return 3;
    }
    return 2;
  }

  /**
   * Updates the visual 5-stage tracking timeline.
   * @param {number} currentStage - 0 for idle, 1..5 for active package
   */
  function renderTrackingTimeline(currentStage) {
    const timeline = document.getElementById('track-timeline');
    if (!timeline) return;

    const steps = timeline.querySelectorAll('.milestone-step[data-stage]');
    const lines = timeline.querySelectorAll('.milestone-line[data-line]');

    steps.forEach((step) => {
      const stageNum = Number(step.dataset.stage);
      step.classList.remove('completed', 'current', 'upcoming');
      if (currentStage === 0) {
        step.classList.add('upcoming');
      } else if (currentStage === 5) {
        // Delivered: all 5 stages are completed
        step.classList.add('completed');
      } else if (stageNum < currentStage) {
        step.classList.add('completed');
      } else if (stageNum === currentStage) {
        step.classList.add('current');
      } else {
        step.classList.add('upcoming');
      }
    });

    lines.forEach((line) => {
      const lineNum = Number(line.dataset.line);
      line.classList.toggle('completed', currentStage > 0 && (currentStage === 5 || lineNum < currentStage));
    });
  }

  /**
   * Renders full Package Information and Delivery Personnel details for a tracked package.
   * @param {Object} store
   * @param {Object} pkg
   */
  function renderTrackedPackage(store, pkg) {
    const pkgInfoEl = document.getElementById('track-package-info');
    const agentInfoEl = document.getElementById('track-agent-info');

    const pkgRows = [
      ['Package ID', pkg.packageId || '—'],
      ['Tracking ID', pkg.trackingId || '—'],
      ['Sender Name', pkg.senderName || '—'],
      ['Receiver Name', pkg.receiverName || pkg.recipientName || '—'],
      ['Pickup Address', pkg.pickupAddress || '—'],
      ['Delivery Address', pkg.deliveryAddress || '—'],
      ['Package Weight', pkg.weight !== undefined ? `${pkg.weight} kg` : '—'],
      ['Package Description', pkg.description || '—'],
      ['Priority', pkg.priority || 'Standard'],
      ['Current Delivery Status', pkg.status || 'Pending'],
    ];

    if (pkg.deliveredAt) {
      pkgRows.push(['Delivered Date & Time', new Date(pkg.deliveredAt).toLocaleString()]);
    }

    renderInfoRows(pkgInfoEl, pkgRows);

    let agentAvailability = '—';
    if (pkg.assignedAgentId) {
      const matchedAgent = store.getAgents().find((a) => a.id === pkg.assignedAgentId);
      if (matchedAgent) {
        agentAvailability = matchedAgent.availability;
      }
    }

    renderInfoRows(agentInfoEl, [
      ['Assigned Agent ID', pkg.assignedAgentId || 'Not Assigned'],
      ['Assigned Agent Name', pkg.assignedAgentName || 'Unassigned'],
      ['Agent Availability', agentAvailability],
    ]);

    renderTrackingTimeline(getTimelineStage(pkg));
  }

  /**
   * Initializes the Track Package search form, Clear Search button, and
   * sequential PackageLinkedList traversal supporting Package ID, Tracking ID,
   * Sender Name, and Receiver Name (with multi-match selection list).
   * @param {Object} store
   */
  function initTrackPackage(store) {
    const form = document.getElementById('track-package-form');
    const input = document.getElementById('track-id-input');
    const clearBtn = document.getElementById('track-clear-btn');
    const idleState = document.getElementById('track-idle-state');
    const notFoundCard = document.getElementById('track-not-found');
    const notFoundMsg = document.getElementById('track-not-found-msg');
    const matchesPanel = document.getElementById('track-matches-panel');
    const matchesCount = document.getElementById('track-matches-count');
    const matchesList = document.getElementById('track-matches-list');
    const detailsGrid = document.getElementById('track-details-grid');
    if (!form || !input) return;

    function resetTrackView() {
      activeTrackedTrackingId = '';
      setFieldError('track-id-input', 'error-track-id', '');
      renderTrackingTimeline(0);
      if (idleState) idleState.hidden = false;
      if (notFoundCard) notFoundCard.hidden = true;
      if (matchesPanel) matchesPanel.hidden = true;
      if (matchesList) matchesList.innerHTML = '';
      if (detailsGrid) detailsGrid.hidden = true;
    }

    function selectTrackedPackage(pkg) {
      activeTrackedTrackingId = pkg.trackingId || '';
      if (idleState) idleState.hidden = true;
      if (notFoundCard) notFoundCard.hidden = true;
      if (detailsGrid) detailsGrid.hidden = false;
      renderTrackedPackage(store, pkg);
    }

    input.addEventListener('input', () => {
      setFieldError('track-id-input', 'error-track-id', '');
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        input.value = '';
        resetTrackView();
      });
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const rawQuery = input.value.trim();

      if (!rawQuery) {
        setFieldError('track-id-input', 'error-track-id', 'Please enter a Package ID, Tracking ID, Sender Name, or Receiver Name.');
        resetTrackView();
        input.focus();
        showToast('Enter a search term to track a package.');
        return;
      }

      setFieldError('track-id-input', 'error-track-id', '');
      const queryLower = rawQuery.toLowerCase();
      const matches = [];

      // Traverse PackageLinkedList nodes sequentially
      let current = store.packages.head;
      while (current !== null) {
        const pkg = current.data;
        current = current.next;
        if (!pkg) continue;

        const isMatch = [
          pkg.packageId,
          pkg.trackingId || pkg.id,
          pkg.senderName,
          pkg.receiverName || pkg.recipientName,
        ].some((val) => String(val || '').toLowerCase().includes(queryLower));

        if (isMatch) {
          matches.push(pkg);
        }
      }

      if (matches.length === 0) {
        activeTrackedTrackingId = '';
        renderTrackingTimeline(0);
        if (idleState) idleState.hidden = true;
        if (matchesPanel) matchesPanel.hidden = true;
        if (matchesList) matchesList.innerHTML = '';
        if (detailsGrid) detailsGrid.hidden = true;
        if (notFoundCard) notFoundCard.hidden = false;
        if (notFoundMsg) {
          notFoundMsg.textContent = `No packages found matching "${rawQuery}". Try another Package ID, Tracking ID, or name.`;
        }
        showToast('No packages found.');
        return;
      }

      if (matches.length === 1) {
        if (matchesPanel) matchesPanel.hidden = true;
        if (matchesList) matchesList.innerHTML = '';
        selectTrackedPackage(matches[0]);
        return;
      }

      // Multiple matches: show selection list and clear previous detail/timeline state
      activeTrackedTrackingId = '';
      renderTrackingTimeline(0);
      if (idleState) idleState.hidden = true;
      if (notFoundCard) notFoundCard.hidden = true;
      if (detailsGrid) detailsGrid.hidden = true;
      if (matchesPanel) matchesPanel.hidden = false;
      if (matchesCount) matchesCount.textContent = `${matches.length} Matches`;

      if (matchesList) {
        matchesList.innerHTML = '';
        matches.forEach((pkg) => {
          const itemBtn = document.createElement('button');
          itemBtn.type = 'button';
          itemBtn.className = 'track-match-item';

          const topRow = document.createElement('div');
          topRow.className = 'track-match-top';

          const idsSpan = document.createElement('span');
          idsSpan.className = 'tracking-id-cell';
          idsSpan.textContent = `${pkg.packageId || '—'} · ${pkg.trackingId || '—'}`;

          topRow.appendChild(idsSpan);
          topRow.appendChild(createStatusBadge(pkg.status));

          const namesMeta = document.createElement('div');
          namesMeta.className = 'track-match-meta';
          namesMeta.textContent = `From: ${pkg.senderName || '—'} → To: ${pkg.receiverName || pkg.recipientName || '—'}`;

          itemBtn.appendChild(topRow);
          itemBtn.appendChild(namesMeta);

          itemBtn.addEventListener('click', () => {
            matchesList.querySelectorAll('.track-match-item').forEach((el) => el.classList.remove('selected'));
            itemBtn.classList.add('selected');
            selectTrackedPackage(pkg);
          });

          matchesList.appendChild(itemBtn);
        });
      }
    });
  }

  /**
   * Renders package details and transition button states in Delivery Status Management.
   * @param {Object} store
   * @param {Object} pkg
   */
  function renderStatusManagementDetails(store, pkg) {
    const detailsEl = document.getElementById('status-pkg-details');
    const badgeEl = document.getElementById('status-current-badge');
    const ruleNoteEl = document.getElementById('status-rule-note');
    const inTransitBtn = document.getElementById('btn-mark-in-transit');
    const deliveredBtn = document.getElementById('btn-mark-delivered');
    const lockBox = document.getElementById('status-completed-lock');

    const rows = [
      ['Package ID', pkg.packageId || pkg.id],
      ['Tracking ID', pkg.trackingId || '—'],
      ['Sender Name', pkg.senderName || '—'],
      ['Receiver Name', pkg.receiverName || pkg.recipientName || '—'],
      ['Delivery Address', pkg.deliveryAddress || '—'],
      ['Assigned Agent ID', pkg.assignedAgentId || 'Not Assigned'],
      ['Assigned Agent Name', pkg.assignedAgentName || 'Unassigned'],
      ['Current Delivery Status', pkg.status || 'Pending'],
    ];

    if (pkg.deliveredAt) {
      rows.push(['Delivered Date & Time', new Date(pkg.deliveredAt).toLocaleString()]);
    }

    renderInfoRows(detailsEl, rows);

    const status = pkg.status || 'Pending';
    if (badgeEl) {
      badgeEl.className = 'status-badge';
      if (status === 'In Transit' || status === 'Out for Delivery') {
        badgeEl.classList.add('status-in-transit');
      } else if (status === 'Delivered' || status === 'Completed') {
        badgeEl.classList.add('status-delivered');
      } else {
        badgeEl.classList.add('status-pending');
      }
      badgeEl.textContent = status;
    }

    const isDelivered = status === 'Delivered' || status === 'Completed';
    const isInTransit = status === 'In Transit' || status === 'Out for Delivery';
    const isPending = status === 'Pending';

    if (inTransitBtn) {
      inTransitBtn.disabled = !isPending;
    }
    if (deliveredBtn) {
      deliveredBtn.disabled = !isInTransit;
    }
    if (lockBox) {
      lockBox.hidden = !isDelivered;
    }

    if (ruleNoteEl) {
      if (isDelivered) {
        ruleNoteEl.textContent = 'Delivery completed. Status controls are locked.';
      } else if (isInTransit) {
        ruleNoteEl.textContent = 'Package is currently In Transit and can be confirmed as Delivered.';
      } else if (!pkg.assignedAgentId) {
        ruleNoteEl.textContent = 'Assign an available delivery agent before moving this package to In Transit.';
      } else {
        ruleNoteEl.textContent = 'Assigned and ready for dispatch. Mark as In Transit when the courier departs.';
      }
    }
  }

  /**
   * Initializes Delivery Status Management search, transition controls,
   * and Delivery Confirmation modal.
   * @param {Object} store
   */
  function initDeliveryStatusManagement(store) {
    const form = document.getElementById('status-search-form');
    const input = document.getElementById('status-pkg-id-input');
    const clearBtn = document.getElementById('status-clear-btn');
    const idleState = document.getElementById('status-idle-state');
    const notFoundCard = document.getElementById('status-not-found');
    const notFoundMsg = document.getElementById('status-not-found-msg');
    const manageGrid = document.getElementById('status-manage-grid');
    const successBanner = document.getElementById('status-success-banner');
    const successMessage = document.getElementById('status-success-message');
    const inTransitBtn = document.getElementById('btn-mark-in-transit');
    const deliveredBtn = document.getElementById('btn-mark-delivered');

    const modal = document.getElementById('delivery-confirm-modal');
    const modalSummary = document.getElementById('confirm-delivery-summary');
    const modalCancel = document.getElementById('confirm-delivery-cancel');
    const modalOk = document.getElementById('confirm-delivery-ok');

    if (!form || !input) return;

    function resetStatusView() {
      activeStatusPackageId = '';
      setFieldError('status-pkg-id-input', 'error-status-pkg-id', '');
      if (idleState) idleState.hidden = false;
      if (notFoundCard) notFoundCard.hidden = true;
      if (manageGrid) manageGrid.hidden = true;
      if (successBanner) successBanner.hidden = true;
    }

    input.addEventListener('input', () => {
      setFieldError('status-pkg-id-input', 'error-status-pkg-id', '');
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        input.value = '';
        resetStatusView();
      });
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const rawQuery = input.value.trim();

      if (successBanner) successBanner.hidden = true;

      if (!rawQuery) {
        setFieldError('status-pkg-id-input', 'error-status-pkg-id', 'Please enter a Package ID (e.g. PKG001).');
        showToast('Enter a Package ID to search.');
        return;
      }

      setFieldError('status-pkg-id-input', 'error-status-pkg-id', '');
      const normalized = rawQuery.toUpperCase();
      const candidate = store.packages.searchPackage(normalized) || store.packages.searchPackage(rawQuery);
      const isPkgIdMatch =
        candidate &&
        typeof candidate.packageId === 'string' &&
        candidate.packageId.toUpperCase() === normalized;

      if (!isPkgIdMatch) {
        activeStatusPackageId = '';
        if (idleState) idleState.hidden = true;
        if (manageGrid) manageGrid.hidden = true;
        if (notFoundCard) notFoundCard.hidden = false;
        if (notFoundMsg) {
          notFoundMsg.textContent = `No package found for Package ID "${rawQuery}". Please verify the Package ID and try again.`;
        }
        showToast('Package ID not found.');
        return;
      }

      activeStatusPackageId = candidate.packageId;
      if (idleState) idleState.hidden = true;
      if (notFoundCard) notFoundCard.hidden = true;
      if (manageGrid) manageGrid.hidden = false;

      renderStatusManagementDetails(store, candidate);
    });

    if (inTransitBtn) {
      inTransitBtn.addEventListener('click', () => {
        if (!activeStatusPackageId) return;
        const result = store.updateDeliveryStatus(activeStatusPackageId, 'In Transit');
        if (!result.ok) {
          showToast(result.error);
          return;
        }
        refreshUI(store);
        if (successBanner && successMessage) {
          successMessage.textContent = `Package ${result.package.packageId} (${result.package.trackingId}) is now In Transit.`;
          successBanner.hidden = false;
        }
        showToast(`Status updated: ${result.package.packageId} is In Transit.`);
      });
    }

    if (deliveredBtn) {
      deliveredBtn.addEventListener('click', () => {
        if (!activeStatusPackageId) return;
        const pkg = store.packages.searchPackage(activeStatusPackageId);
        if (!pkg || pkg.status !== 'In Transit') {
          showToast('Only In Transit packages can be marked Delivered.');
          return;
        }
        if (modal && modalSummary) {
          renderInfoRows(modalSummary, [
            ['Package ID', pkg.packageId],
            ['Tracking ID', pkg.trackingId || '—'],
            ['Receiver', pkg.receiverName || '—'],
            ['Assigned Agent', pkg.assignedAgentName ? `${pkg.assignedAgentName} (${pkg.assignedAgentId})` : '—'],
          ]);
          modal.hidden = false;
        }
      });
    }

    if (modalCancel && modal) {
      modalCancel.addEventListener('click', () => {
        modal.hidden = true;
      });
    }

    if (modalOk && modal) {
      modalOk.addEventListener('click', () => {
        if (!activeStatusPackageId) {
          modal.hidden = true;
          return;
        }
        const result = store.updateDeliveryStatus(activeStatusPackageId, 'Delivered');
        modal.hidden = true;
        if (!result.ok) {
          showToast(result.error);
          return;
        }
        refreshUI(store);
        if (successBanner && successMessage) {
          const formattedTime = new Date(result.package.deliveredAt).toLocaleString();
          successMessage.textContent = `Package ${result.package.packageId} (${result.package.trackingId}) marked Delivered at ${formattedTime}.`;
          successBanner.hidden = false;
        }
        showToast(`Delivery confirmed for ${result.package.packageId}!`);
      });
    }
  }

  /**
   * Traverses PackageLinkedList nodes sequentially and aggregates live analytics
   * for packages and delivery personnel without creating secondary storage.
   * @param {Object} store
   * @returns {Object}
   */
  function computeAnalytics(store) {
    let totalPackages = 0;
    let pendingCount = 0;
    let inTransitCount = 0;
    let deliveredCount = 0;
    const agentStats = Object.create(null);

    const agents = store.getAgents();
    let availableAgents = 0;
    let unavailableAgents = 0;

    agents.forEach((agent) => {
      if (agent.availability === 'Available') {
        availableAgents += 1;
      } else {
        unavailableAgents += 1;
      }
      agentStats[agent.id] = {
        id: agent.id,
        name: agent.name,
        assigned: 0,
        completed: 0,
        active: 0,
      };
    });

    // Traverse PackageLinkedList nodes directly
    let current = store.packages.head;
    while (current !== null) {
      const pkg = current.data;
      totalPackages += 1;
      const status = (pkg && pkg.status) || 'Pending';

      const isDelivered = status === 'Delivered' || status === 'Completed';
      const isInTransit = status === 'In Transit' || status === 'Out for Delivery';

      if (isDelivered) {
        deliveredCount += 1;
      } else if (isInTransit) {
        inTransitCount += 1;
      } else {
        pendingCount += 1;
      }

      if (pkg && pkg.assignedAgentId) {
        if (!agentStats[pkg.assignedAgentId]) {
          agentStats[pkg.assignedAgentId] = {
            id: pkg.assignedAgentId,
            name: pkg.assignedAgentName || pkg.assignedAgentId,
            assigned: 0,
            completed: 0,
            active: 0,
          };
        }
        agentStats[pkg.assignedAgentId].assigned += 1;
        if (isDelivered) {
          agentStats[pkg.assignedAgentId].completed += 1;
        } else {
          agentStats[pkg.assignedAgentId].active += 1;
        }
      }

      current = current.next;
    }

    const completionPct = totalPackages > 0 ? Math.round((deliveredCount / totalPackages) * 100) : 0;

    return {
      totalPackages,
      pendingCount,
      inTransitCount,
      deliveredCount,
      completionPct,
      totalAgents: agents.length,
      availableAgents,
      unavailableAgents,
      agentStats,
    };
  }

  /**
   * Renders a reusable horizontal bar chart inside a container.
   * @param {HTMLElement|null} container
   * @param {Array<{label: string, count: number, pct: number, fillClass: string}>} items
   * @param {string} emptyText
   */
  function renderChartBars(container, items, emptyText) {
    if (!container) return;
    container.innerHTML = '';

    if (items.length === 0) {
      const p = document.createElement('p');
      p.className = 'chart-empty-msg';
      p.textContent = emptyText;
      container.appendChild(p);
      return;
    }

    items.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'chart-bar-row';

      const meta = document.createElement('div');
      meta.className = 'chart-bar-meta';

      const labelSpan = document.createElement('span');
      labelSpan.textContent = item.label;

      const valSpan = document.createElement('span');
      valSpan.textContent = `${item.count} (${item.pct}%)`;

      meta.appendChild(labelSpan);
      meta.appendChild(valSpan);

      const track = document.createElement('div');
      track.className = 'progress-track';

      const fill = document.createElement('div');
      fill.className = `progress-fill ${item.fillClass}`;
      fill.style.width = `${item.pct}%`;

      track.appendChild(fill);
      row.appendChild(meta);
      row.appendChild(track);
      container.appendChild(row);
    });
  }

  /**
   * Renders all Delivery Reports summary cards, charts, agent performance,
   * and recent delivery activity from live PackageLinkedList data.
   * @param {Object} store
   */
  function renderDeliveryReports(store) {
    const analytics = computeAnalytics(store);

    animateStatValue(document.getElementById('rep-total-packages'), analytics.totalPackages);
    animateStatValue(document.getElementById('rep-pending-deliveries'), analytics.pendingCount);
    animateStatValue(document.getElementById('rep-in-transit'), analytics.inTransitCount);
    animateStatValue(document.getElementById('rep-completed-deliveries'), analytics.deliveredCount);
    animateStatValue(document.getElementById('rep-total-agents'), analytics.totalAgents);
    animateStatValue(document.getElementById('rep-available-agents'), analytics.availableAgents);
    animateStatValue(document.getElementById('rep-unavailable-agents'), analytics.unavailableAgents);

    const pctEl = document.getElementById('rep-completion-pct');
    const badgeEl = document.getElementById('rep-completion-badge');
    const ringEl = document.getElementById('rep-completion-ring');
    if (pctEl) pctEl.textContent = `${analytics.completionPct}%`;
    if (badgeEl) badgeEl.textContent = `${analytics.completionPct}%`;
    if (ringEl) {
      const deg = Math.round((analytics.completionPct / 100) * 360);
      ringEl.style.background = `conic-gradient(var(--accent-primary) ${deg}deg, var(--light-highlight) ${deg}deg 360deg)`;
    }

    const safePct = (n) => (analytics.totalPackages > 0 ? Math.round((n / analytics.totalPackages) * 100) : 0);
    renderChartBars(
      document.getElementById('rep-status-chart'),
      [
        { label: 'Pending', count: analytics.pendingCount, pct: safePct(analytics.pendingCount), fillClass: 'progress-pending' },
        { label: 'In Transit', count: analytics.inTransitCount, pct: safePct(analytics.inTransitCount), fillClass: 'progress-transit' },
        { label: 'Delivered', count: analytics.deliveredCount, pct: safePct(analytics.deliveredCount), fillClass: 'progress-completed' },
      ],
      'No package data available.'
    );

    const agentList = Object.values(analytics.agentStats);
    const maxAssigned = agentList.reduce((max, a) => Math.max(max, a.assigned), 0);
    const agentChartItems = agentList.map((a) => ({
      label: `${a.name} (${a.id})`,
      count: a.assigned,
      pct: maxAssigned > 0 ? Math.round((a.assigned / maxAssigned) * 100) : 0,
      fillClass: 'progress-completed',
    }));
    renderChartBars(
      document.getElementById('rep-agent-chart'),
      agentChartItems,
      'Register delivery personnel to view agent assignment charts.'
    );

    // Agent Performance Table
    const agentTbody = document.getElementById('rep-agent-tbody');
    if (agentTbody) {
      agentTbody.innerHTML = '';
      if (agentList.length === 0) {
        agentTbody.innerHTML = '<tr class="empty-table-row"><td colspan="5"><div class="empty-state compact"><p>No delivery personnel registered yet.</p></div></td></tr>';
      } else {
        agentList.forEach((a) => {
          const tr = document.createElement('tr');
          tr.appendChild(createTextCell(a.id, 'tracking-id-cell'));
          tr.appendChild(createTextCell(a.name));
          tr.appendChild(createTextCell(String(a.assigned)));
          tr.appendChild(createTextCell(String(a.completed)));
          tr.appendChild(createTextCell(String(a.active)));
          agentTbody.appendChild(tr);
        });
      }
    }

    // Recent Delivery Activity Table
    const activityTbody = document.getElementById('rep-activity-tbody');
    if (activityTbody) {
      activityTbody.innerHTML = '';
      const pkgs = store.packages.displayPackages();
      if (pkgs.length === 0) {
        activityTbody.innerHTML = '<tr class="empty-table-row"><td colspan="6"><div class="empty-state compact"><p>No package activity recorded yet.</p></div></td></tr>';
      } else {
        pkgs
          .slice()
          .reverse()
          .forEach((pkg) => {
            const tr = document.createElement('tr');
            tr.appendChild(createTextCell(pkg.packageId || '—', 'package-id-cell'));
            tr.appendChild(createTextCell(pkg.trackingId || '—', 'tracking-id-cell'));
            tr.appendChild(createTextCell(pkg.receiverName || pkg.recipientName || '—'));
            tr.appendChild(
              createTextCell(
                pkg.assignedAgentName ? `${pkg.assignedAgentName} (${pkg.assignedAgentId})` : 'Unassigned'
              )
            );
            const statusTd = document.createElement('td');
            statusTd.appendChild(createStatusBadge(pkg.status));
            tr.appendChild(statusTd);
            tr.appendChild(
              createTextCell(pkg.deliveredAt ? new Date(pkg.deliveredAt).toLocaleString() : '—')
            );
            activityTbody.appendChild(tr);
          });
      }
    }

    renderDayWiseReports(store);
  }

  /**
   * Converts a valid ISO/date value into a local YYYY-MM-DD key.
   * Returns an empty string if the date is missing or invalid (never invents dates).
   * @param {string} dateValue
   * @returns {string}
   */
  function toLocalDateKey(dateValue) {
    if (!dateValue) return '';
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return '';
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  /**
   * Returns today's local YYYY-MM-DD date string.
   * @returns {string}
   */
  function getTodayDateKey() {
    return toLocalDateKey(new Date().toISOString());
  }

  /**
   * Traverses PackageLinkedList nodes to compute day-wise statistics and matching rows.
   * Separates registration date (createdAt) from delivery completion date (deliveredAt).
   * @param {Object} store
   * @param {string} selectedDate - YYYY-MM-DD
   * @returns {Object}
   */
  function computeDayWiseReport(store, selectedDate) {
    let registeredCount = 0;
    let deliveredCount = 0;
    let pendingFromDay = 0;
    let inTransitFromDay = 0;
    const dailyPackages = [];

    if (!selectedDate) {
      return { registeredCount, deliveredCount, pendingFromDay, inTransitFromDay, dailyPackages };
    }

    let current = store.packages.head;
    while (current !== null) {
      const pkg = current.data;
      current = current.next;
      if (!pkg) continue;

      const status = pkg.status || 'Pending';
      const isDeliveredStatus = status === 'Delivered' || status === 'Completed';
      const isInTransitStatus = status === 'In Transit' || status === 'Out for Delivery';

      const regKey = toLocalDateKey(pkg.createdAt);
      const delivKey = toLocalDateKey(pkg.deliveredAt);

      const isRegisteredOnDate = regKey === selectedDate;
      const isDeliveredOnDate = isDeliveredStatus && delivKey === selectedDate;

      if (isRegisteredOnDate) {
        registeredCount += 1;
        if (status === 'Pending') {
          pendingFromDay += 1;
        } else if (isInTransitStatus) {
          inTransitFromDay += 1;
        }
      }

      if (isDeliveredOnDate) {
        deliveredCount += 1;
      }

      if (isRegisteredOnDate || isDeliveredOnDate) {
        dailyPackages.push(pkg);
      }
    }

    return {
      registeredCount,
      deliveredCount,
      pendingFromDay,
      inTransitFromDay,
      dailyPackages,
    };
  }

  /**
   * Renders the Day-wise Delivery Reports cards and table for the selected date.
   * @param {Object} store
   */
  function renderDayWiseReports(store) {
    const dateInput = document.getElementById('day-report-date');
    const selectedDate = (dateInput && dateInput.value) || getTodayDateKey();
    if (dateInput && !dateInput.value) {
      dateInput.value = selectedDate;
    }

    const report = computeDayWiseReport(store, selectedDate);

    const regEl = document.getElementById('day-stat-registered');
    const delivEl = document.getElementById('day-stat-delivered');
    const pendEl = document.getElementById('day-stat-pending');
    const transEl = document.getElementById('day-stat-transit');

    if (regEl) regEl.textContent = String(report.registeredCount);
    if (delivEl) delivEl.textContent = String(report.deliveredCount);
    if (pendEl) pendEl.textContent = String(report.pendingFromDay);
    if (transEl) transEl.textContent = String(report.inTransitFromDay);

    const tbody = document.getElementById('day-report-tbody');
    if (!tbody) return;

    tbody.innerHTML = '';

    if (report.dailyPackages.length === 0) {
      tbody.innerHTML = '<tr class="empty-table-row"><td colspan="8"><div class="empty-state compact"><p>No records found for this date</p></div></td></tr>';
      return;
    }

    report.dailyPackages.forEach((pkg) => {
      const tr = document.createElement('tr');
      tr.appendChild(createTextCell(pkg.packageId || '—', 'package-id-cell'));
      tr.appendChild(createTextCell(pkg.trackingId || '—', 'tracking-id-cell'));
      tr.appendChild(createTextCell(pkg.senderName || '—'));
      tr.appendChild(createTextCell(pkg.receiverName || pkg.recipientName || '—'));
      tr.appendChild(
        createTextCell(pkg.assignedAgentName ? `${pkg.assignedAgentName} (${pkg.assignedAgentId})` : 'Unassigned')
      );

      const statusTd = document.createElement('td');
      statusTd.appendChild(createStatusBadge(pkg.status));
      tr.appendChild(statusTd);

      const regText = pkg.createdAt && toLocalDateKey(pkg.createdAt)
        ? new Date(pkg.createdAt).toLocaleDateString()
        : 'Date unavailable';
      tr.appendChild(createTextCell(regText));

      const delivText = pkg.deliveredAt && toLocalDateKey(pkg.deliveredAt)
        ? new Date(pkg.deliveredAt).toLocaleString()
        : '—';
      tr.appendChild(createTextCell(delivText));

      tbody.appendChild(tr);
    });
  }

  /**
   * Builds a CSV string for the selected day's package records.
   * @param {Object} store
   * @param {string} selectedDate
   * @returns {string}
   */
  function buildDayReportCsv(store, selectedDate) {
    const headers = [
      'Package ID',
      'Tracking ID',
      'Sender Name',
      'Receiver Name',
      'Assigned Delivery Agent',
      'Current Delivery Status',
      'Registration Date',
      'Delivered Date and Time',
    ];
    const lines = [headers.map(escapeCsvField).join(',')];
    const report = computeDayWiseReport(store, selectedDate);

    report.dailyPackages.forEach((pkg) => {
      const assigned = pkg.assignedAgentName
        ? `${pkg.assignedAgentName} (${pkg.assignedAgentId})`
        : 'Unassigned';
      const regText = pkg.createdAt && toLocalDateKey(pkg.createdAt)
        ? new Date(pkg.createdAt).toLocaleDateString()
        : 'Date unavailable';
      const delivText = pkg.deliveredAt && toLocalDateKey(pkg.deliveredAt)
        ? new Date(pkg.deliveredAt).toLocaleString()
        : '';
      const row = [
        pkg.packageId || '',
        pkg.trackingId || '',
        pkg.senderName || '',
        pkg.receiverName || pkg.recipientName || '',
        assigned,
        pkg.status || 'Pending',
        regText,
        delivText,
      ];
      lines.push(row.map(escapeCsvField).join(','));
    });

    return lines.join('\r\n');
  }

  /**
   * Initializes the Day-wise Delivery Reports date picker and CSV export button.
   * @param {Object} store
   */
  function initDayWiseReports(store) {
    const dateInput = document.getElementById('day-report-date');
    const exportBtn = document.getElementById('export-day-csv-btn');

    if (dateInput) {
      if (!dateInput.value) {
        dateInput.value = getTodayDateKey();
      }
      dateInput.addEventListener('change', () => {
        renderDayWiseReports(store);
      });
    }

    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const selectedDate = (dateInput && dateInput.value) || getTodayDateKey();
        const csvContent = buildDayReportCsv(store, selectedDate);
        const report = computeDayWiseReport(store, selectedDate);

        if (typeof window.Blob === 'function' && window.URL && typeof window.URL.createObjectURL === 'function') {
          const blob = new window.Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
          const url = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.setAttribute('download', `parcelflow-day-report-${selectedDate}.csv`);
          document.body.appendChild(link);
          link.click();
          link.remove();
          if (typeof window.URL.revokeObjectURL === 'function') {
            window.URL.revokeObjectURL(url);
          }
        }
        showToast(`Exported ${report.dailyPackages.length} record${report.dailyPackages.length === 1 ? '' : 's'} for ${selectedDate}.`);
      });
    }
  }

  /**
   * Escapes a single CSV field per RFC 4180.
   * @param {*} value
   * @returns {string}
   */
  function escapeCsvField(value) {
    const str = String(value === undefined || value === null ? '' : value);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  /**
   * Builds a CSV report directly by traversing PackageLinkedList nodes.
   * @param {Object} store
   * @returns {string}
   */
  function buildPackagesCsv(store) {
    const headers = [
      'Package ID',
      'Tracking ID',
      'Sender',
      'Receiver',
      'Delivery Address',
      'Assigned Agent',
      'Delivery Status',
      'Delivered Date and Time',
    ];
    const lines = [headers.map(escapeCsvField).join(',')];

    let current = store.packages.head;
    while (current !== null) {
      const pkg = current.data || {};
      const assigned = pkg.assignedAgentName
        ? `${pkg.assignedAgentName} (${pkg.assignedAgentId})`
        : 'Unassigned';
      const deliveredStr = pkg.deliveredAt ? new Date(pkg.deliveredAt).toLocaleString() : '';
      const row = [
        pkg.packageId || '',
        pkg.trackingId || '',
        pkg.senderName || '',
        pkg.receiverName || pkg.recipientName || '',
        pkg.deliveryAddress || '',
        assigned,
        pkg.status || 'Pending',
        deliveredStr,
      ];
      lines.push(row.map(escapeCsvField).join(','));
      current = current.next;
    }

    return lines.join('\r\n');
  }

  /**
   * Initializes the Delivery Reports CSV export button.
   * @param {Object} store
   */
  function initDeliveryReports(store) {
    const exportBtn = document.getElementById('export-report-csv-btn');
    if (!exportBtn) return;

    exportBtn.addEventListener('click', () => {
      const csvContent = buildPackagesCsv(store);
      if (typeof window.Blob === 'function' && window.URL && typeof window.URL.createObjectURL === 'function') {
        const blob = new window.Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', 'parcelflow-delivery-report.csv');
        document.body.appendChild(link);
        link.click();
        link.remove();
        if (typeof window.URL.revokeObjectURL === 'function') {
          window.URL.revokeObjectURL(url);
        }
      }
      showToast(`Exported ${store.packages.size} package record${store.packages.size === 1 ? '' : 's'} to CSV.`);
    });
  }

  let pendingDeletePackageId = '';

  /**
   * Opens the Delete Package confirmation modal for a specific package.
   * Shows an extra warning when the package is already Delivered.
   * @param {Object} store
   * @param {Object} pkg
   */
  function openDeleteModal(store, pkg) {
    const modal = document.getElementById('delete-confirm-modal');
    const summary = document.getElementById('delete-confirm-summary');
    const warning = document.getElementById('delete-delivered-warning');
    if (!modal || !pkg) return;

    pendingDeletePackageId = pkg.packageId || pkg.id;

    if (summary) {
      renderInfoRows(summary, [
        ['Package ID', pkg.packageId || pkg.id],
        ['Tracking ID', pkg.trackingId || '—'],
        ['Receiver', pkg.receiverName || pkg.recipientName || '—'],
        ['Delivery Status', pkg.status || 'Pending'],
      ]);
    }

    if (warning) {
      const isDelivered = pkg.status === 'Delivered' || pkg.status === 'Completed';
      warning.hidden = !isDelivered;
    }

    modal.hidden = false;
  }

  /**
   * Initializes the Delete Package confirmation modal actions.
   * Deletes via PackageLinkedList.deletePackage(), updates LocalStorage,
   * and refreshes Dashboard, All Packages, and Delivery Reports.
   * @param {Object} store
   */
  function initDeletePackageModal(store) {
    const modal = document.getElementById('delete-confirm-modal');
    const cancelBtn = document.getElementById('confirm-delete-cancel');
    const confirmBtn = document.getElementById('confirm-delete-ok');
    if (!modal) return;

    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        pendingDeletePackageId = '';
        modal.hidden = true;
      });
    }

    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        if (!pendingDeletePackageId) {
          modal.hidden = true;
          return;
        }

        const targetId = pendingDeletePackageId;
        const targetPkg = store.packages.searchPackage(targetId);
        const deleted = store.deletePackage(targetId);

        pendingDeletePackageId = '';
        modal.hidden = true;

        if (!deleted) {
          showToast('Unable to delete package. Record not found.');
          return;
        }

        // Reset Track Package or Status Management if they were displaying the deleted package
        if (targetPkg && activeTrackedTrackingId && targetPkg.trackingId === activeTrackedTrackingId) {
          activeTrackedTrackingId = '';
          const trackIdle = document.getElementById('track-idle-state');
          const trackGrid = document.getElementById('track-details-grid');
          const trackNotFound = document.getElementById('track-not-found');
          if (trackIdle) trackIdle.hidden = false;
          if (trackGrid) trackGrid.hidden = true;
          if (trackNotFound) trackNotFound.hidden = true;
          renderTrackingTimeline(0);
        }

        if (activeStatusPackageId && activeStatusPackageId === targetId) {
          activeStatusPackageId = '';
          const statusIdle = document.getElementById('status-idle-state');
          const statusGrid = document.getElementById('status-manage-grid');
          const statusNotFound = document.getElementById('status-not-found');
          if (statusIdle) statusIdle.hidden = false;
          if (statusGrid) statusGrid.hidden = true;
          if (statusNotFound) statusNotFound.hidden = true;
        }

        refreshUI(store);
        showToast(`Package ${targetId} deleted from ParcelFlow.`);
      });
    }
  }

  /**
   * Application bootstrap.
   */
  function initApp() {
    const dateEl = document.getElementById('current-date-display');
    if (dateEl) {
      dateEl.textContent = formatCurrentDate();
    }

    const store = new window.ParcelFlowDS.ParcelFlowStore();
    store.loadFromStorage();

    window.ParcelFlowApp = { store, buildPackagesCsv, buildDayReportCsv };

    initNavigation();
    initPackageRegistration(store);
    initPackagesDirectory(store);
    initDeliveryPersonnel(store);
    initPackageAssignment(store);
    initDeliveryStatusManagement(store);
    initTrackPackage(store);
    initDeliveryReports(store);
    initDayWiseReports(store);
    initDeletePackageModal(store);
    initPendingModulePlaceholders();
    refreshUI(store);
  }

  document.addEventListener('DOMContentLoaded', initApp);
})();
