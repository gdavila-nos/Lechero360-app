import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from '../schema';
import { Payment, ScheduledPayment } from '../../types';
import { addToOutbox } from '../../sync/outbox';

// Scheduled Payments
export async function getAllScheduledPayments(): Promise<ScheduledPayment[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<ScheduledPayment>(
    'SELECT * FROM scheduled_payments WHERE deleted_at IS NULL ORDER BY scheduled_date ASC'
  );
  return result;
}

export async function getPendingScheduledPayments(): Promise<ScheduledPayment[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<ScheduledPayment>(
    'SELECT * FROM scheduled_payments WHERE status = ? AND deleted_at IS NULL ORDER BY scheduled_date ASC',
    ['pending']
  );
  return result;
}

export async function getScheduledPaymentsByProvider(providerId: string): Promise<ScheduledPayment[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<ScheduledPayment>(
    'SELECT * FROM scheduled_payments WHERE provider_id = ? AND deleted_at IS NULL ORDER BY scheduled_date ASC',
    [providerId]
  );
  return result;
}

export async function getScheduledPaymentById(id: string): Promise<ScheduledPayment | null> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<ScheduledPayment>(
    'SELECT * FROM scheduled_payments WHERE id = ? AND deleted_at IS NULL',
    [id]
  );
  return result || null;
}

export async function createScheduledPayment(
  data: Omit<ScheduledPayment, 'id' | 'created_at' | 'updated_at' | 'sync_status'>
): Promise<ScheduledPayment> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const id = uuidv4();

  const scheduledPayment: ScheduledPayment = {
    ...data,
    id,
    created_at: now,
    updated_at: now,
    sync_status: 'pending',
  };

  await db.runAsync(
    `INSERT INTO scheduled_payments (
      id, provider_id, scheduled_date, amount, status, notes,
      created_at, updated_at, sync_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      scheduledPayment.id,
      scheduledPayment.provider_id,
      scheduledPayment.scheduled_date,
      scheduledPayment.amount,
      scheduledPayment.status,
      scheduledPayment.notes || null,
      scheduledPayment.created_at,
      scheduledPayment.updated_at,
      scheduledPayment.sync_status,
    ]
  );

  await addToOutbox('scheduled_payment', id, 'create', scheduledPayment);

  return scheduledPayment;
}

export async function updateScheduledPaymentStatus(
  id: string,
  status: 'pending' | 'paid' | 'cancelled'
): Promise<ScheduledPayment | null> {
  const db = await getDatabase();
  const existing = await getScheduledPaymentById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const updated: ScheduledPayment = {
    ...existing,
    status,
    updated_at: now,
    sync_status: 'pending',
  };

  await db.runAsync(
    'UPDATE scheduled_payments SET status = ?, updated_at = ?, sync_status = ? WHERE id = ?',
    [status, now, 'pending', id]
  );

  await addToOutbox('scheduled_payment', id, 'update', updated);

  return updated;
}

// Payments (actual payments made)
export async function getAllPayments(): Promise<Payment[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<Payment>(
    'SELECT * FROM payments WHERE deleted_at IS NULL ORDER BY payment_date DESC'
  );
  return result;
}

export async function getPaymentsByProvider(providerId: string): Promise<Payment[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<Payment>(
    'SELECT * FROM payments WHERE provider_id = ? AND deleted_at IS NULL ORDER BY payment_date DESC',
    [providerId]
  );
  return result;
}

export async function getPaymentById(id: string): Promise<Payment | null> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<Payment>(
    'SELECT * FROM payments WHERE id = ? AND deleted_at IS NULL',
    [id]
  );
  return result || null;
}

export async function createPayment(
  data: Omit<Payment, 'id' | 'created_at' | 'updated_at' | 'sync_status' | 'receipt_number'>
): Promise<Payment> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const id = uuidv4();
  const receiptNumber = `REC-${Date.now()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`;

  const payment: Payment = {
    ...data,
    id,
    receipt_number: receiptNumber,
    created_at: now,
    updated_at: now,
    sync_status: 'pending',
  };

  await db.runAsync(
    `INSERT INTO payments (
      id, scheduled_payment_id, provider_id, payment_date, amount_total,
      discount, amount_paid, amount_debt, amount_change, payment_method,
      receipt_number, comments, status, created_at, updated_at, sync_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      payment.id,
      payment.scheduled_payment_id || null,
      payment.provider_id,
      payment.payment_date,
      payment.amount_total,
      payment.discount,
      payment.amount_paid,
      payment.amount_debt,
      payment.amount_change,
      payment.payment_method,
      payment.receipt_number,
      payment.comments || null,
      payment.status,
      payment.created_at,
      payment.updated_at,
      payment.sync_status,
    ]
  );

  // If this payment is for a scheduled payment, update its status
  if (data.scheduled_payment_id) {
    await updateScheduledPaymentStatus(data.scheduled_payment_id, 'paid');
  }

  await addToOutbox('payment', id, 'create', payment);

  return payment;
}

export async function getTotalPaidByProvider(providerId: string): Promise<number> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<{ total: number }>(
    'SELECT COALESCE(SUM(amount_paid), 0) as total FROM payments WHERE provider_id = ? AND status != ? AND deleted_at IS NULL',
    [providerId, 'voided']
  );
  return result?.total || 0;
}

export async function getPaymentsPendingSync(): Promise<Payment[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<Payment>(
    'SELECT * FROM payments WHERE sync_status = ?',
    ['pending']
  );
  return result;
}

export async function markPaymentAsSynced(id: string, serverId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE payments SET sync_status = ?, server_id = ? WHERE id = ?',
    ['synced', serverId, id]
  );
}
