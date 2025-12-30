import NetInfo from '@react-native-community/netinfo';
import {
  getPendingOutboxEntries,
  markOutboxEntryAsProcessing,
  markOutboxEntryAsCompleted,
  markOutboxEntryAsError,
  getOutboxStats,
} from './outbox';
import { apiClient } from '../api/client';
import { OutboxEntry } from '../types';

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

export interface SyncResult {
  success: boolean;
  synced: number;
  failed: number;
  errors: string[];
}

class SyncService {
  private isSyncing = false;
  private listeners: ((status: SyncStatus) => void)[] = [];

  async checkConnectivity(): Promise<boolean> {
    const state = await NetInfo.fetch();
    return state.isConnected === true && state.isInternetReachable === true;
  }

  async sync(): Promise<SyncResult> {
    if (this.isSyncing) {
      return { success: false, synced: 0, failed: 0, errors: ['Sync already in progress'] };
    }

    const isConnected = await this.checkConnectivity();
    if (!isConnected) {
      return { success: false, synced: 0, failed: 0, errors: ['No internet connection'] };
    }

    this.isSyncing = true;
    this.notifyListeners({ status: 'syncing', progress: 0 });

    const result: SyncResult = {
      success: true,
      synced: 0,
      failed: 0,
      errors: [],
    };

    try {
      const pendingEntries = await getPendingOutboxEntries();
      const total = pendingEntries.length;

      for (let i = 0; i < pendingEntries.length; i++) {
        const entry = pendingEntries[i];
        
        if (entry.retry_count >= MAX_RETRIES) {
          result.failed++;
          result.errors.push(`Max retries exceeded for ${entry.entity_type}:${entry.entity_id}`);
          continue;
        }

        try {
          await this.processOutboxEntry(entry);
          result.synced++;
        } catch (error) {
          result.failed++;
          result.errors.push(
            `Failed to sync ${entry.entity_type}:${entry.entity_id}: ${error instanceof Error ? error.message : 'Unknown error'}`
          );
        }

        this.notifyListeners({
          status: 'syncing',
          progress: Math.round(((i + 1) / total) * 100),
        });
      }

      result.success = result.failed === 0;
    } catch (error) {
      result.success = false;
      result.errors.push(error instanceof Error ? error.message : 'Unknown sync error');
    } finally {
      this.isSyncing = false;
      this.notifyListeners({ status: 'idle', progress: 100 });
    }

    return result;
  }

  private async processOutboxEntry(entry: OutboxEntry): Promise<void> {
    await markOutboxEntryAsProcessing(entry.id);

    try {
      const payload = JSON.parse(entry.payload);
      
      switch (entry.entity_type) {
        case 'provider':
          await this.syncProvider(entry.operation_type, payload);
          break;
        case 'collection':
          await this.syncCollection(entry.operation_type, payload);
          break;
        case 'payment':
          await this.syncPayment(entry.operation_type, payload);
          break;
        case 'scheduled_payment':
          await this.syncScheduledPayment(entry.operation_type, payload);
          break;
        case 'expense':
          await this.syncExpense(entry.operation_type, payload);
          break;
        default:
          throw new Error(`Unknown entity type: ${entry.entity_type}`);
      }

      await markOutboxEntryAsCompleted(entry.id);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      await markOutboxEntryAsError(entry.id, errorMessage);
      throw error;
    }
  }

  private async syncProvider(operation: string, payload: any): Promise<void> {
    switch (operation) {
      case 'create':
        await apiClient.post('/api/v1/kapso/milkmaid/providers', payload);
        break;
      case 'update':
        await apiClient.put(`/api/v1/kapso/milkmaid/providers/${payload.id}`, payload);
        break;
      case 'delete':
        await apiClient.delete(`/api/v1/kapso/milkmaid/providers/${payload.id}`);
        break;
    }
  }

  private async syncCollection(operation: string, payload: any): Promise<void> {
    switch (operation) {
      case 'create':
        await apiClient.post('/api/v1/kapso/milkmaid/recollections/store', {
          producer_id: payload.provider_id,
          liters: payload.liters,
          price_per_liter: payload.price_per_liter,
          amount: payload.amount,
          collection_date: payload.collection_date,
          notes: payload.notes,
        });
        break;
      case 'update':
        await apiClient.put(`/api/v1/kapso/milkmaid/recollections/${payload.id}`, payload);
        break;
      case 'delete':
        await apiClient.delete(`/api/v1/kapso/milkmaid/recollections/${payload.id}`);
        break;
    }
  }

  private async syncPayment(operation: string, payload: any): Promise<void> {
    switch (operation) {
      case 'create':
        await apiClient.post('/api/v1/kapso/milkmaid/payments', payload);
        break;
      case 'update':
        await apiClient.put(`/api/v1/kapso/milkmaid/payments/${payload.id}`, payload);
        break;
      case 'delete':
        await apiClient.delete(`/api/v1/kapso/milkmaid/payments/${payload.id}`);
        break;
    }
  }

  private async syncScheduledPayment(operation: string, payload: any): Promise<void> {
    switch (operation) {
      case 'create':
        await apiClient.post('/api/v1/kapso/milkmaid/scheduled-payments', payload);
        break;
      case 'update':
        await apiClient.put(`/api/v1/kapso/milkmaid/scheduled-payments/${payload.id}`, payload);
        break;
      case 'delete':
        await apiClient.delete(`/api/v1/kapso/milkmaid/scheduled-payments/${payload.id}`);
        break;
    }
  }

  private async syncExpense(operation: string, payload: any): Promise<void> {
    switch (operation) {
      case 'create':
        await apiClient.post('/api/v1/kapso/milkmaid/expenses', payload);
        break;
      case 'update':
        await apiClient.put(`/api/v1/kapso/milkmaid/expenses/${payload.id}`, payload);
        break;
      case 'delete':
        await apiClient.delete(`/api/v1/kapso/milkmaid/expenses/${payload.id}`);
        break;
    }
  }

  addListener(listener: (status: SyncStatus) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners(status: SyncStatus): void {
    this.listeners.forEach((listener) => listener(status));
  }

  async getStats() {
    return getOutboxStats();
  }

  get syncing(): boolean {
    return this.isSyncing;
  }
}

export interface SyncStatus {
  status: 'idle' | 'syncing' | 'error';
  progress: number;
}

export const syncService = new SyncService();
