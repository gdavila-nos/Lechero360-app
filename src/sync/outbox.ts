import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from '../db/schema';
import { OutboxEntry } from '../types';

export async function addToOutbox(
  entityType: OutboxEntry['entity_type'],
  entityId: string,
  operationType: OutboxEntry['operation_type'],
  payload: object
): Promise<OutboxEntry> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const id = uuidv4();
  const operationId = uuidv4();

  const entry: OutboxEntry = {
    id,
    operation_id: operationId,
    entity_type: entityType,
    entity_id: entityId,
    operation_type: operationType,
    payload: JSON.stringify(payload),
    status: 'pending',
    retry_count: 0,
    created_at: now,
  };

  await db.runAsync(
    `INSERT INTO outbox (
      id, operation_id, entity_type, entity_id, operation_type,
      payload, status, retry_count, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      entry.id,
      entry.operation_id,
      entry.entity_type,
      entry.entity_id,
      entry.operation_type,
      entry.payload,
      entry.status,
      entry.retry_count,
      entry.created_at,
    ]
  );

  return entry;
}

export async function getPendingOutboxEntries(): Promise<OutboxEntry[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<OutboxEntry>(
    'SELECT * FROM outbox WHERE status = ? ORDER BY created_at ASC',
    ['pending']
  );
  return result;
}

export async function getOutboxEntriesWithErrors(): Promise<OutboxEntry[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<OutboxEntry>(
    'SELECT * FROM outbox WHERE status = ? ORDER BY created_at ASC',
    ['error']
  );
  return result;
}

export async function markOutboxEntryAsProcessing(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE outbox SET status = ? WHERE id = ?',
    ['processing', id]
  );
}

export async function markOutboxEntryAsCompleted(id: string): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    'UPDATE outbox SET status = ?, processed_at = ? WHERE id = ?',
    ['completed', now, id]
  );
}

export async function markOutboxEntryAsError(id: string, errorMessage: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE outbox SET status = ?, error_message = ?, retry_count = retry_count + 1 WHERE id = ?',
    ['error', errorMessage, id]
  );
}

export async function resetOutboxEntryForRetry(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE outbox SET status = ?, error_message = NULL WHERE id = ?',
    ['pending', id]
  );
}

export async function deleteCompletedOutboxEntries(olderThanDays: number = 7): Promise<number> {
  const db = await getDatabase();
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
  
  const result = await db.runAsync(
    'DELETE FROM outbox WHERE status = ? AND processed_at < ?',
    ['completed', cutoffDate.toISOString()]
  );
  
  return result.changes;
}

export async function getOutboxStats(): Promise<{
  pending: number;
  processing: number;
  completed: number;
  error: number;
}> {
  const db = await getDatabase();
  
  const pending = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM outbox WHERE status = ?',
    ['pending']
  );
  
  const processing = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM outbox WHERE status = ?',
    ['processing']
  );
  
  const completed = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM outbox WHERE status = ?',
    ['completed']
  );
  
  const error = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM outbox WHERE status = ?',
    ['error']
  );
  
  return {
    pending: pending?.count || 0,
    processing: processing?.count || 0,
    completed: completed?.count || 0,
    error: error?.count || 0,
  };
}
