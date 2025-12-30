import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from '../schema';
import { Expense, ExpenseCategory } from '../../types';
import { addToOutbox } from '../../sync/outbox';

// Expense Categories
export async function getAllExpenseCategories(): Promise<ExpenseCategory[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<ExpenseCategory>(
    'SELECT * FROM expense_categories WHERE deleted_at IS NULL ORDER BY name ASC'
  );
  return result;
}

export async function createExpenseCategory(
  data: Omit<ExpenseCategory, 'id' | 'created_at' | 'updated_at' | 'sync_status'>
): Promise<ExpenseCategory> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const id = uuidv4();

  const category: ExpenseCategory = {
    ...data,
    id,
    created_at: now,
    updated_at: now,
    sync_status: 'pending',
  };

  await db.runAsync(
    `INSERT INTO expense_categories (id, name, description, created_at, updated_at, sync_status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [category.id, category.name, category.description || null, category.created_at, category.updated_at, category.sync_status]
  );

  return category;
}

// Expenses
export async function getAllExpenses(): Promise<Expense[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<Expense>(
    'SELECT * FROM expenses WHERE deleted_at IS NULL ORDER BY expense_date DESC'
  );
  return result;
}

export async function getExpensesByDateRange(startDate: string, endDate: string): Promise<Expense[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<Expense>(
    'SELECT * FROM expenses WHERE expense_date >= ? AND expense_date <= ? AND deleted_at IS NULL ORDER BY expense_date DESC',
    [startDate, endDate]
  );
  return result;
}

export async function getExpensesByCategory(categoryId: string): Promise<Expense[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<Expense>(
    'SELECT * FROM expenses WHERE category_id = ? AND deleted_at IS NULL ORDER BY expense_date DESC',
    [categoryId]
  );
  return result;
}

export async function getExpenseById(id: string): Promise<Expense | null> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<Expense>(
    'SELECT * FROM expenses WHERE id = ? AND deleted_at IS NULL',
    [id]
  );
  return result || null;
}

export async function createExpense(
  data: Omit<Expense, 'id' | 'created_at' | 'updated_at' | 'sync_status'>
): Promise<Expense> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const id = uuidv4();

  const expense: Expense = {
    ...data,
    id,
    created_at: now,
    updated_at: now,
    sync_status: 'pending',
  };

  await db.runAsync(
    `INSERT INTO expenses (
      id, category_id, reason, amount, expense_date, payment_method,
      comments, status, created_at, updated_at, sync_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      expense.id,
      expense.category_id || null,
      expense.reason,
      expense.amount,
      expense.expense_date,
      expense.payment_method,
      expense.comments || null,
      expense.status,
      expense.created_at,
      expense.updated_at,
      expense.sync_status,
    ]
  );

  await addToOutbox('expense', id, 'create', expense);

  return expense;
}

export async function updateExpense(
  id: string,
  data: Partial<Omit<Expense, 'id' | 'created_at' | 'updated_at' | 'sync_status'>>
): Promise<Expense | null> {
  const db = await getDatabase();
  const existing = await getExpenseById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const updated: Expense = {
    ...existing,
    ...data,
    updated_at: now,
    sync_status: 'pending',
  };

  await db.runAsync(
    `UPDATE expenses SET
      category_id = ?, reason = ?, amount = ?, expense_date = ?,
      payment_method = ?, comments = ?, status = ?, updated_at = ?, sync_status = ?
    WHERE id = ?`,
    [
      updated.category_id || null,
      updated.reason,
      updated.amount,
      updated.expense_date,
      updated.payment_method,
      updated.comments || null,
      updated.status,
      updated.updated_at,
      updated.sync_status,
      id,
    ]
  );

  await addToOutbox('expense', id, 'update', updated);

  return updated;
}

export async function deleteExpense(id: string): Promise<boolean> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.runAsync(
    'UPDATE expenses SET deleted_at = ?, sync_status = ? WHERE id = ?',
    [now, 'pending', id]
  );

  await addToOutbox('expense', id, 'delete', { id, deleted_at: now });

  return true;
}

export async function getTotalExpenses(): Promise<number> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<{ total: number }>(
    'SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE status = ? AND deleted_at IS NULL',
    ['active']
  );
  return result?.total || 0;
}

export async function getTotalExpensesByDateRange(startDate: string, endDate: string): Promise<number> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<{ total: number }>(
    'SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE expense_date >= ? AND expense_date <= ? AND status = ? AND deleted_at IS NULL',
    [startDate, endDate, 'active']
  );
  return result?.total || 0;
}

export async function getExpensesPendingSync(): Promise<Expense[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<Expense>(
    'SELECT * FROM expenses WHERE sync_status = ?',
    ['pending']
  );
  return result;
}

export async function markExpenseAsSynced(id: string, serverId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE expenses SET sync_status = ?, server_id = ? WHERE id = ?',
    ['synced', serverId, id]
  );
}
