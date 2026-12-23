/**
 * ParcelFlow – Package Delivery Management System (PS29)
 * dataStructures.js
 *
 * Step 2: Manually coded Singly Linked List as the sole primary
 * package storage structure, with LocalStorage serialization and
 * persistent unique package ID generation.
 */

(function (global) {
  'use strict';

  /**
   * Represents a single node in the Singly Linked List.
   */
  class PackageNode {
    /**
     * @param {Object} packageData - Package object stored in this node
     */
    constructor(packageData) {
      this.data = packageData;
      this.next = null;
    }
  }

  /**
   * Singly Linked List for primary package storage.
   * Arrays are never used as primary storage; temporary arrays are
   * created only when returning snapshots for rendering or serialization.
   */
  class PackageLinkedList {
    constructor() {
      this.head = null;
      this.tail = null;
      this.size = 0;
    }

    /**
     * Checks whether a node's package matches the given ID.
     * Supports `id`, `packageId`, or `trackingId` fields.
     * @param {Object} pkg
     * @param {string} packageId
     * @returns {boolean}
     */
    _matchesId(pkg, packageId) {
      if (!pkg || packageId === undefined || packageId === null) {
        return false;
      }
      return (
        pkg.id === packageId ||
        pkg.packageId === packageId ||
        pkg.trackingId === packageId
      );
    }

    /**
     * Inserts a new package at the tail of the linked list.
     * @param {Object} packageData
     * @returns {PackageNode}
     */
    insertPackage(packageData) {
      const newNode = new PackageNode(packageData);

      if (!this.head) {
        this.head = newNode;
        this.tail = newNode;
      } else {
        this.tail.next = newNode;
        this.tail = newNode;
      }

      this.size += 1;
      return newNode;
    }

    /**
     * Traverses nodes sequentially from head to find a package by ID.
     * @param {string} packageId
     * @returns {Object|null}
     */
    searchPackage(packageId) {
      let current = this.head;
      while (current !== null) {
        if (this._matchesId(current.data, packageId)) {
          return current.data;
        }
        current = current.next;
      }
      return null;
    }

    /**
     * Traverses nodes sequentially and updates the matching node's data in place.
     * @param {string} packageId
     * @param {Object} updatedData
     * @returns {Object|null} Updated package object, or null if not found
     */
    updatePackage(packageId, updatedData) {
      if (!updatedData || typeof updatedData !== 'object') {
        return null;
      }

      let current = this.head;
      while (current !== null) {
        if (this._matchesId(current.data, packageId)) {
          current.data = Object.assign({}, current.data, updatedData);
          return current.data;
        }
        current = current.next;
      }
      return null;
    }

    /**
     * Deletes a node matching packageId, handling empty list, head,
     * middle, and tail node cases accurately.
     * @param {string} packageId
     * @returns {boolean} True if deleted, false if not found or empty
     */
    deletePackage(packageId) {
      if (!this.head) {
        return false;
      }

      // Case 1: Deleting the head node
      if (this._matchesId(this.head.data, packageId)) {
        this.head = this.head.next;
        if (!this.head) {
          this.tail = null;
        }
        this.size -= 1;
        return true;
      }

      // Case 2: Deleting a middle or tail node
      let previous = this.head;
      let current = this.head.next;

      while (current !== null) {
        if (this._matchesId(current.data, packageId)) {
          previous.next = current.next;
          if (current === this.tail) {
            this.tail = previous;
          }
          this.size -= 1;
          return true;
        }
        previous = current;
        current = current.next;
      }

      return false;
    }

    /**
     * Traverses the linked list and returns a temporary array of all packages
     * for rendering or LocalStorage serialization.
     * @returns {Array<Object>}
     */
    displayPackages() {
      const result = [];
      let current = this.head;
      while (current !== null) {
        result.push(current.data);
        current = current.next;
      }
      return result;
    }

    /**
     * Traverses nodes and returns a temporary array of Pending packages.
     * @returns {Array<Object>}
     */
    getPendingPackages() {
      const pending = [];
      let current = this.head;
      while (current !== null) {
        if (current.data && current.data.status === 'Pending') {
          pending.push(current.data);
        }
        current = current.next;
      }
      return pending;
    }

    /**
     * Traverses nodes and returns a temporary array of In Transit packages.
     * @returns {Array<Object>}
     */
    getInTransitPackages() {
      const inTransit = [];
      let current = this.head;
      while (current !== null) {
        const status = current.data && current.data.status;
        if (status === 'In Transit' || status === 'Out for Delivery') {
          inTransit.push(current.data);
        }
        current = current.next;
      }
      return inTransit;
    }

    /**
     * Traverses nodes and returns a temporary array of Delivered packages.
     * @returns {Array<Object>}
     */
    getDeliveredPackages() {
      const delivered = [];
      let current = this.head;
      while (current !== null) {
        const status = current.data && current.data.status;
        if (status === 'Delivered' || status === 'Completed') {
          delivered.push(current.data);
        }
        current = current.next;
      }
      return delivered;
    }

    /**
     * Computes live status counts by traversing the linked list.
     * @returns {{ total: number, pending: number, inTransit: number, completed: number }}
     */
    getStatusCounts() {
      const counts = {
        total: this.size,
        pending: 0,
        inTransit: 0,
        completed: 0,
      };

      let current = this.head;
      while (current !== null) {
        const status = current.data && current.data.status;
        if (status === 'Pending') {
          counts.pending += 1;
        } else if (status === 'In Transit' || status === 'Out for Delivery') {
          counts.inTransit += 1;
        } else if (status === 'Delivered' || status === 'Completed') {
          counts.completed += 1;
        }
        current = current.next;
      }

      return counts;
    }

    /**
     * Resets the linked list to an empty state.
     */
    clear() {
      this.head = null;
      this.tail = null;
      this.size = 0;
    }
  }

  /**
   * Persistence and coordination layer around PackageLinkedList.
   * Uses PackageLinkedList as the sole primary package storage.
   */
  class ParcelFlowStore {
    /**
     * @param {string} storageKey
     */
    constructor(storageKey = 'parcelflow_store_v1') {
      this.storageKey = storageKey;
      this.packages = new PackageLinkedList();
      this._idCounter = 0;
      this._pkgIdCounter = 0;
      this.agents = [];
      this._agentIdCounter = 0;
    }

    /**
     * Generates a unique internal Package ID (e.g., PKG001, PKG002).
     * @returns {string}
     */
    generateInternalPackageId() {
      this._pkgIdCounter += 1;
      const padded = String(this._pkgIdCounter).padStart(3, '0');
      const candidate = `PKG${padded}`;

      if (this.packages.searchPackage(candidate) !== null) {
        return this.generateInternalPackageId();
      }
      return candidate;
    }

    /**
     * Generates a unique package ID (e.g., PF-2026-0001) and persists
     * the counter state when saved.
     * @returns {string}
     */
    generatePackageId() {
      this._idCounter += 1;
      const year = new Date().getFullYear();
      const padded = String(this._idCounter).padStart(4, '0');
      const candidate = `PF-${year}-${padded}`;

      // Guard against any pre-existing collision
      if (this.packages.searchPackage(candidate) !== null) {
        return this.generatePackageId();
      }
      return candidate;
    }

    /**
     * Inserts a package into the linked list and persists to LocalStorage.
     * Automatically assigns a unique ID if one is not provided.
     * @param {Object} packageData
     * @returns {Object} The stored package object
     */
    insertPackage(packageData) {
      const record = Object.assign({}, packageData);
      if (!record.trackingId) {
        record.trackingId = this.generatePackageId();
      }
      if (!record.packageId) {
        record.packageId = this.generateInternalPackageId();
      }
      if (!record.id) {
        record.id = record.packageId;
      }
      this.packages.insertPackage(record);
      this.saveToStorage();
      return record;
    }

    /**
     * Assigns (or explicitly reassigns) a package to an available delivery agent.
     * Uses PackageLinkedList searchPackage and updatePackage methods.
     * @param {string} packageId
     * @param {string} agentId
     * @param {boolean} [allowReassign=false]
     * @returns {{ ok: boolean, error?: string, package?: Object, agent?: Object }}
     */
    assignPackage(packageId, agentId, allowReassign = false) {
      if (!packageId) {
        return { ok: false, error: 'Please select a valid Package ID.' };
      }

      const pkg = this.packages.searchPackage(packageId);
      if (!pkg) {
        return { ok: false, error: `Package "${packageId}" was not found.` };
      }

      if (pkg.status === 'Delivered' || pkg.status === 'Completed') {
        return { ok: false, error: `Package ${pkg.packageId || packageId} is already delivered and cannot be assigned.` };
      }

      if (pkg.assignedAgentId && !allowReassign) {
        return {
          ok: false,
          error: `Package ${pkg.packageId || packageId} is already assigned to ${pkg.assignedAgentName || pkg.assignedAgentId}. Confirm reassignment to change agent.`,
        };
      }

      if (!agentId) {
        return { ok: false, error: 'Please select a delivery agent.' };
      }

      const agent = this.agents.find((a) => a.id === agentId);
      if (!agent) {
        return { ok: false, error: `Delivery agent "${agentId}" was not found.` };
      }

      if (agent.availability !== 'Available') {
        return { ok: false, error: `Agent ${agent.name} (${agent.id}) is currently Unavailable.` };
      }

      const updated = this.packages.updatePackage(pkg.packageId || pkg.id, {
        assignedAgentId: agent.id,
        assignedAgentName: agent.name,
      });

      if (!updated) {
        return { ok: false, error: 'Unable to update package assignment.' };
      }

      this.saveToStorage();
      return { ok: true, package: updated, agent };
    }

    /**
     * Validates and applies a delivery status transition on an existing
     * PackageNode using PackageLinkedList.searchPackage and updatePackage.
     * Allowed transitions:
     *   Pending (with assigned available agent) -> In Transit -> Delivered
     * @param {string} packageId
     * @param {string} newStatus
     * @returns {{ ok: boolean, error?: string, package?: Object }}
     */
    updateDeliveryStatus(packageId, newStatus) {
      if (!packageId) {
        return { ok: false, error: 'Please enter a valid Package ID.' };
      }

      const pkg = this.packages.searchPackage(packageId);
      if (!pkg) {
        return { ok: false, error: `Package "${packageId}" was not found.` };
      }

      const currentStatus = pkg.status || 'Pending';

      if (currentStatus === 'Delivered' || currentStatus === 'Completed') {
        return { ok: false, error: `Package ${pkg.packageId || packageId} is already Delivered and cannot be reverted.` };
      }

      if (newStatus === 'In Transit') {
        if (currentStatus !== 'Pending') {
          return { ok: false, error: `Only Pending packages can move to In Transit (current: ${currentStatus}).` };
        }
        if (!pkg.assignedAgentId) {
          return { ok: false, error: `Package ${pkg.packageId || packageId} must be assigned to an available delivery agent before moving to In Transit.` };
        }
        const agent = this.agents.find((a) => a.id === pkg.assignedAgentId);
        if (!agent || agent.availability !== 'Available') {
          return { ok: false, error: `Assigned agent (${pkg.assignedAgentId}) must be Available to start transit.` };
        }

        const updated = this.packages.updatePackage(pkg.packageId || pkg.id, {
          status: 'In Transit',
        });
        this.saveToStorage();
        return { ok: true, package: updated };
      }

      if (newStatus === 'Delivered') {
        if (currentStatus !== 'In Transit' && currentStatus !== 'Out for Delivery') {
          return { ok: false, error: `Package ${pkg.packageId || packageId} must be In Transit before it can be marked Delivered.` };
        }

        const updated = this.packages.updatePackage(pkg.packageId || pkg.id, {
          status: 'Delivered',
          deliveredAt: new Date().toISOString(),
        });
        this.saveToStorage();
        return { ok: true, package: updated };
      }

      return { ok: false, error: `Invalid status transition to "${newStatus}".` };
    }

    /**
     * Searches the linked list for a package by ID.
     * @param {string} packageId
     * @returns {Object|null}
     */
    searchPackage(packageId) {
      return this.packages.searchPackage(packageId);
    }

    /**
     * Updates a package in the linked list and persists changes.
     * @param {string} packageId
     * @param {Object} updatedData
     * @returns {Object|null}
     */
    updatePackage(packageId, updatedData) {
      const updated = this.packages.updatePackage(packageId, updatedData);
      if (updated) {
        this.saveToStorage();
      }
      return updated;
    }

    /**
     * Deletes a package from the linked list and persists changes.
     * @param {string} packageId
     * @returns {boolean}
     */
    deletePackage(packageId) {
      const deleted = this.packages.deletePackage(packageId);
      if (deleted) {
        this.saveToStorage();
      }
      return deleted;
    }

    /**
     * Generates a unique delivery agent ID (e.g., AGT001, AGT002).
     * @returns {string}
     */
    generateAgentId() {
      this._agentIdCounter += 1;
      const padded = String(this._agentIdCounter).padStart(3, '0');
      const candidate = `AGT${padded}`;

      const exists = this.agents.some((agent) => agent.id === candidate);
      if (exists) {
        return this.generateAgentId();
      }
      return candidate;
    }

    /**
     * Registers a new delivery agent and persists to LocalStorage.
     * @param {Object} agentData
     * @returns {Object}
     */
    addAgent(agentData) {
      const record = Object.assign({}, agentData);
      if (!record.id) {
        record.id = this.generateAgentId();
      }
      this.agents.push(record);
      this.saveToStorage();
      return record;
    }

    /**
     * Updates an agent's availability status and persists to LocalStorage.
     * @param {string} agentId
     * @param {string} availability - 'Available' | 'Unavailable'
     * @returns {Object|null}
     */
    updateAgentAvailability(agentId, availability) {
      const agent = this.agents.find((a) => a.id === agentId);
      if (!agent) {
        return null;
      }
      agent.availability = availability;
      this.saveToStorage();
      return agent;
    }

    /**
     * Returns all registered delivery agents.
     * @returns {Array<Object>}
     */
    getAgents() {
      return this.agents.slice();
    }

    /**
     * Returns live statistics computed directly from the linked list.
     * @returns {{ total: number, pending: number, inTransit: number, completed: number }}
     */
    getStats() {
      return this.packages.getStatusCounts();
    }

    /**
     * Checks whether LocalStorage is available.
     * @returns {boolean}
     */
    isStorageAvailable() {
      try {
        const testKey = '__parcelflow_storage_test__';
        global.localStorage.setItem(testKey, '1');
        global.localStorage.removeItem(testKey);
        return true;
      } catch (err) {
        return false;
      }
    }

    /**
     * Serializes the linked list and ID counter into LocalStorage.
     * @returns {boolean}
     */
    saveToStorage() {
      if (!this.isStorageAvailable()) {
        return false;
      }
      try {
        const payload = {
          idCounter: this._idCounter,
          pkgIdCounter: this._pkgIdCounter,
          packages: this.packages.displayPackages(),
          agentIdCounter: this._agentIdCounter,
          agents: this.agents,
        };
        global.localStorage.setItem(this.storageKey, JSON.stringify(payload));
        return true;
      } catch (err) {
        return false;
      }
    }

    /**
     * Restores the linked list by reconstructing PackageNode instances
     * from serialized LocalStorage data, preserving the ID counter.
     * @returns {boolean}
     */
    loadFromStorage() {
      if (!this.isStorageAvailable()) {
        return false;
      }
      try {
        const raw = global.localStorage.getItem(this.storageKey);
        if (!raw) {
          return false;
        }
        const parsed = JSON.parse(raw);
        this.packages.clear();

        if (typeof parsed.idCounter === 'number' && parsed.idCounter >= 0) {
          this._idCounter = parsed.idCounter;
        }

        if (typeof parsed.pkgIdCounter === 'number' && parsed.pkgIdCounter >= 0) {
          this._pkgIdCounter = parsed.pkgIdCounter;
        }

        let migrated = false;

        if (Array.isArray(parsed.packages)) {
          // Track highest existing PKG numeric suffix to avoid collisions
          for (let i = 0; i < parsed.packages.length; i += 1) {
            const pkg = parsed.packages[i];
            if (pkg && typeof pkg.packageId === 'string') {
              const match = /^PKG(\d+)$/.exec(pkg.packageId);
              if (match) {
                const num = Number(match[1]);
                if (num > this._pkgIdCounter) {
                  this._pkgIdCounter = num;
                }
              }
            }
          }

          for (let i = 0; i < parsed.packages.length; i += 1) {
            const pkg = parsed.packages[i];
            if (pkg && typeof pkg === 'object') {
              const restored = Object.assign({}, pkg);
              // Safe migration: assign PKGxxx if missing while preserving trackingId
              if (!restored.packageId) {
                restored.packageId = this.generateInternalPackageId();
                migrated = true;
              }
              if (!restored.trackingId && restored.id && !/^PKG\d+$/.test(restored.id)) {
                restored.trackingId = restored.id;
                migrated = true;
              }
              if (!restored.id) {
                restored.id = restored.packageId;
              }
              this.packages.insertPackage(restored);
            }
          }
        }

        this.agents = [];
        if (typeof parsed.agentIdCounter === 'number' && parsed.agentIdCounter >= 0) {
          this._agentIdCounter = parsed.agentIdCounter;
        }
        if (Array.isArray(parsed.agents)) {
          for (let i = 0; i < parsed.agents.length; i += 1) {
            const agent = parsed.agents[i];
            if (agent && typeof agent === 'object') {
              this.agents.push(agent);
            }
          }
        }

        if (migrated) {
          this.saveToStorage();
        }
        return true;
      } catch (err) {
        return false;
      }
    }
  }

  global.ParcelFlowDS = {
    PackageNode,
    PackageLinkedList,
    ParcelFlowStore,
  };
})(window);
