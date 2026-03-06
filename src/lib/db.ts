import Dexie, { type Table } from 'dexie';

export interface Product {
  id?: number;
  name: string;
  marathiName?: string;
  price: number;
  stock: number;
}

export interface BillItem {
  name: string;
  marathiName?: string;
  price: number;
  qty: number;
}

export interface Bill {
  id?: number;
  billNumber: number;
  date: string;
  customerName: string;
  items: BillItem[];
  totalAmount: number;
  amountPaid: number;
  balance: number;
}

export interface Expense {
  id?: number;
  name: string;
  amount: number;
  date: string;
}

export interface Payment {
  id?: number;
  name: string;
  amount: number;
  date: string;
}

export interface AppMeta {
  key: string;
  value: string;
}

export interface Chillar {
  id?: number;
  date: string;
  amount: number;
}

class BillingDB extends Dexie {
  products!: Table<Product>;
  bills!: Table<Bill>;
  expenses!: Table<Expense>;
  payments!: Table<Payment>;
  meta!: Table<AppMeta>;
  chillar!: Table<Chillar>;

  constructor() {
    super('BestTrunkHouseDB');
    this.version(1).stores({
      products: '++id, name',
      bills: '++id, billNumber, date, customerName',
      expenses: '++id, date',
      payments: '++id, date',
      meta: 'key',
      chillar: '++id, date',
    });
    // Version 2: added marathiName to products (no index change needed)
    this.version(2).stores({
      products: '++id, name',
      bills: '++id, billNumber, date, customerName',
      expenses: '++id, date',
      payments: '++id, date',
      meta: 'key',
      chillar: '++id, date',
    });
  }
}

export const db = new BillingDB();

export async function getMeta(key: string, fallback: string = ''): Promise<string> {
  const row = await db.meta.get(key);
  return row ? row.value : fallback;
}

export async function setMeta(key: string, value: string): Promise<void> {
  await db.meta.put({ key, value });
}

export async function getNextBillNumber(): Promise<number> {
  const val = await getMeta('billCounter', '1');
  return parseInt(val) || 1;
}

export async function incrementBillNumber(): Promise<void> {
  const current = await getNextBillNumber();
  await setMeta('billCounter', String(current + 1));
}

export async function getChillarForDate(date: string): Promise<number> {
  const record = await db.chillar.where('date').equals(date).first();
  return record ? record.amount : 0;
}

export async function setChillarForDate(date: string, amount: number): Promise<void> {
  const existing = await db.chillar.where('date').equals(date).first();
  if (existing) {
    await db.chillar.update(existing.id!, { amount });
  } else {
    await db.chillar.add({ date, amount });
  }
}

export function todayString(): string {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export function tomorrowString(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export function yesterdayString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export async function getLPNumber(date: string): Promise<number> {
  const history = JSON.parse(await getMeta('lpHistory', '{}'));
  if (!history[date]) {
    const nums = Object.values(history).map((n: any) => parseInt(n) || 0);
    const lastNum = nums.length > 0 ? Math.max(...nums) : 0;
    history[date] = lastNum + 1;
    await setMeta('lpHistory', JSON.stringify(history));
  }
  return history[date];
}
