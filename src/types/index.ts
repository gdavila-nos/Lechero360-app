export interface Provider {
  id: string;
  name: string;
  lastname: string;
  maternal_lastname?: string;
  email?: string;
  phone?: string;
  birthdate?: string;
  gender?: 'male' | 'female' | 'other';
  address?: string;
  latitude?: number;
  longitude?: number;
  document_type?: 'dni' | 'ruc' | 'passport' | 'other';
  document_number?: string;
  price_per_liter: number;
  status: 'active' | 'inactive';
  created_at: string;
  updated_at: string;
  sync_status: 'pending' | 'synced' | 'error';
  server_id?: string;
}

export interface Collection {
  id: string;
  provider_id: string;
  liters: number;
  price_per_liter: number;
  amount: number;
  collection_date: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  sync_status: 'pending' | 'synced' | 'error';
  server_id?: string;
}

export interface ScheduledPayment {
  id: string;
  provider_id: string;
  scheduled_date: string;
  amount: number;
  status: 'pending' | 'paid' | 'cancelled';
  notes?: string;
  created_at: string;
  updated_at: string;
  sync_status: 'pending' | 'synced' | 'error';
  server_id?: string;
}

export interface Payment {
  id: string;
  scheduled_payment_id?: string;
  provider_id: string;
  payment_date: string;
  amount_total: number;
  discount: number;
  amount_paid: number;
  amount_debt: number;
  amount_change: number;
  payment_method: 'cash' | 'transfer' | 'other';
  receipt_number?: string;
  comments?: string;
  status: 'completed' | 'partial' | 'voided';
  created_at: string;
  updated_at: string;
  sync_status: 'pending' | 'synced' | 'error';
  server_id?: string;
}

export interface Expense {
  id: string;
  category_id?: string;
  reason: string;
  amount: number;
  expense_date: string;
  payment_method: 'cash' | 'transfer' | 'other';
  comments?: string;
  status: 'active' | 'voided';
  created_at: string;
  updated_at: string;
  sync_status: 'pending' | 'synced' | 'error';
  server_id?: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
  sync_status: 'pending' | 'synced' | 'error';
  server_id?: string;
}

export interface OutboxEntry {
  id: string;
  operation_id: string;
  entity_type: 'provider' | 'collection' | 'payment' | 'scheduled_payment' | 'expense';
  entity_id: string;
  operation_type: 'create' | 'update' | 'delete';
  payload: string;
  status: 'pending' | 'processing' | 'completed' | 'error';
  error_message?: string;
  retry_count: number;
  created_at: string;
  processed_at?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  token?: string;
  milkmaid_id?: string;
}

export type SyncStatus = 'pending' | 'synced' | 'error';
