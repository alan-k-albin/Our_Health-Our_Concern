import { Patient, TestReceipt, EncryptedRecord, QueueItem } from '../types';
import { SEED_PATIENTS, SEED_RECEIPTS, SEED_ENCRYPTED_RECORDS, SEED_QUEUE_ITEMS } from '../data/seedData';
import { db, isConnected } from './firebase';
import { 
  collection, 
  doc, 
  setDoc, 
  onSnapshot, 
  query, 
  orderBy 
} from 'firebase/firestore';

const STORAGE_KEYS = {
  PATIENTS: 'carereceipt_patients',
  RECEIPTS: 'carereceipt_receipts',
  RECORDS: 'carereceipt_records',
  QUEUE: 'carereceipt_queue',
  PRESCRIPTIONS: 'carereceipt_prescriptions',
  AUDIT_LOGS: 'carereceipt_audit_logs',
  INITIALIZED: 'carereceipt_initialized_v1',
};

class StorageService {
  private listeners: Map<string, Set<(data: any) => void>> = new Map();
  private broadcastChannel: BroadcastChannel | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.broadcastChannel = new BroadcastChannel('carereceipt_sync_channel');
        this.broadcastChannel.onmessage = (event) => {
          const { key, data } = event.data;
          this.notifyLocalListeners(key, data);
        };
      } catch {
        // Fallback if BroadcastChannel is not supported
      }
      this.initStorage();
    }
  }

  public initStorage(forceReset = false): void {
    if (typeof window === 'undefined') return;

    const isInitialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED);
    if (!isInitialized || forceReset) {
      localStorage.setItem(STORAGE_KEYS.PATIENTS, JSON.stringify(SEED_PATIENTS));
      localStorage.setItem(STORAGE_KEYS.RECEIPTS, JSON.stringify(SEED_RECEIPTS));
      localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(SEED_ENCRYPTED_RECORDS));
      localStorage.setItem(STORAGE_KEYS.QUEUE, JSON.stringify(SEED_QUEUE_ITEMS));
      localStorage.setItem(STORAGE_KEYS.PRESCRIPTIONS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');

      // Sync to Firestore if online
      if (isConnected && db) {
        this.seedFirestore();
      }

      this.broadcast(STORAGE_KEYS.PATIENTS, SEED_PATIENTS);
      this.broadcast(STORAGE_KEYS.RECEIPTS, SEED_RECEIPTS);
      this.broadcast(STORAGE_KEYS.RECORDS, SEED_ENCRYPTED_RECORDS);
      this.broadcast(STORAGE_KEYS.QUEUE, SEED_QUEUE_ITEMS);
    }
  }

  private async seedFirestore() {
    if (!db) return;
    try {
      for (const p of SEED_PATIENTS) {
        await setDoc(doc(db, 'patients', p.id), p, { merge: true });
      }
      for (const r of SEED_RECEIPTS) {
        await setDoc(doc(db, 'receipts', r.receiptId), r, { merge: true });
      }
      for (const q of SEED_QUEUE_ITEMS) {
        await setDoc(doc(db, 'queue', q.id), q, { merge: true });
      }
    } catch (e) {
      console.warn('Firestore seeding offline/failed:', e);
    }
  }

  private broadcast(key: string, data: any) {
    this.notifyLocalListeners(key, data);
    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({ key, data });
      } catch {
        // Ignore if channel failed
      }
    }
  }

  private notifyLocalListeners(key: string, data: any) {
    const subs = this.listeners.get(key);
    if (subs) {
      subs.forEach((cb) => cb(data));
    }
  }

  // Patients
  public getPatients(): Patient[] {
    const raw = localStorage.getItem(STORAGE_KEYS.PATIENTS);
    return raw ? JSON.parse(raw) : SEED_PATIENTS;
  }

  public getPatient(id: string): Patient | undefined {
    return this.getPatients().find((p) => p.id === id);
  }

  // Receipts
  public getReceipts(patientPublicId?: string): TestReceipt[] {
    const raw = localStorage.getItem(STORAGE_KEYS.RECEIPTS);
    const all: TestReceipt[] = raw ? JSON.parse(raw) : SEED_RECEIPTS;
    if (patientPublicId) {
      return all.filter((r) => r.patientPublicId === patientPublicId);
    }
    return all;
  }

  public addReceipt(receipt: TestReceipt): void {
    const receipts = this.getReceipts();
    const updated = [receipt, ...receipts.filter((r) => r.receiptId !== receipt.receiptId)];
    localStorage.setItem(STORAGE_KEYS.RECEIPTS, JSON.stringify(updated));
    this.broadcast(STORAGE_KEYS.RECEIPTS, updated);

    if (isConnected && db) {
      setDoc(doc(db, 'receipts', receipt.receiptId), receipt).catch((e) =>
        console.warn('Firestore addReceipt error:', e)
      );
    }
  }

  // Encrypted Records
  public getEncryptedRecords(patientPublicId?: string): EncryptedRecord[] {
    const raw = localStorage.getItem(STORAGE_KEYS.RECORDS);
    const all: EncryptedRecord[] = raw ? JSON.parse(raw) : SEED_ENCRYPTED_RECORDS;
    if (patientPublicId) {
      return all.filter((r) => r.patientPublicId === patientPublicId);
    }
    return all;
  }

  public addEncryptedRecord(record: EncryptedRecord): void {
    const records = this.getEncryptedRecords();
    const updated = [record, ...records.filter((r) => r.recordId !== record.recordId)];
    localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(updated));
    this.broadcast(STORAGE_KEYS.RECORDS, updated);

    if (isConnected && db) {
      setDoc(doc(db, 'records', record.recordId), record).catch((e) =>
        console.warn('Firestore addRecord error:', e)
      );
    }
  }

  // Queue
  public getQueue(department?: string): QueueItem[] {
    const raw = localStorage.getItem(STORAGE_KEYS.QUEUE);
    const all: QueueItem[] = raw ? JSON.parse(raw) : SEED_QUEUE_ITEMS;
    if (department) {
      return all.filter((q) => q.department === department);
    }
    return all;
  }

  public enqueue(item: QueueItem): void {
    const queue = this.getQueue();
    const updated = [...queue, item];
    localStorage.setItem(STORAGE_KEYS.QUEUE, JSON.stringify(updated));
    this.broadcast(STORAGE_KEYS.QUEUE, updated);

    if (isConnected && db) {
      setDoc(doc(db, 'queue', item.id), item).catch((e) =>
        console.warn('Firestore enqueue error:', e)
      );
    }
  }

  public updateQueueStatus(id: string, status: QueueItem['status']): void {
    const queue = this.getQueue();
    const updated = queue.map((item) => (item.id === id ? { ...item, status } : item));
    localStorage.setItem(STORAGE_KEYS.QUEUE, JSON.stringify(updated));
    this.broadcast(STORAGE_KEYS.QUEUE, updated);

    if (isConnected && db) {
      setDoc(doc(db, 'queue', id), { status }, { merge: true }).catch((e) =>
        console.warn('Firestore updateQueueStatus error:', e)
      );
    }
  }

  // Subscriptions
  public subscribeToQueue(callback: (queue: QueueItem[]) => void): () => void {
    const key = STORAGE_KEYS.QUEUE;
    if (!this.listeners.has(key)) {
      this.listeners.set(key, new Set());
    }
    const set = this.listeners.get(key)!;
    set.add(callback);

    // Initial emit
    callback(this.getQueue());

    // Connect to Firestore realtime if available
    let unsubscribeFirestore: (() => void) | null = null;
    if (isConnected && db) {
      try {
        const q = query(collection(db, 'queue'), orderBy('createdAt', 'asc'));
        unsubscribeFirestore = onSnapshot(q, (snapshot) => {
          if (!snapshot.empty) {
            const items = snapshot.docs.map((doc) => doc.data() as QueueItem);
            localStorage.setItem(STORAGE_KEYS.QUEUE, JSON.stringify(items));
            this.broadcast(STORAGE_KEYS.QUEUE, items);
          }
        });
      } catch (e) {
        console.warn('Firestore realtime queue subscription fallback:', e);
      }
    }

    return () => {
      set.delete(callback);
      if (unsubscribeFirestore) unsubscribeFirestore();
    };
  }

  public subscribeToReceipts(callback: (receipts: TestReceipt[]) => void): () => void {
    const key = STORAGE_KEYS.RECEIPTS;
    if (!this.listeners.has(key)) {
      this.listeners.set(key, new Set());
    }
    const set = this.listeners.get(key)!;
    set.add(callback);

    callback(this.getReceipts());

    return () => {
      set.delete(callback);
    };
  }

  public resetDemoData(): void {
    this.initStorage(true);
  }
}

export const storageService = new StorageService();
