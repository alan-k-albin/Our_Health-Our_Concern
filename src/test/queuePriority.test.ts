import { describe, it, expect } from 'vitest';
import { QueueItem } from '../types';
import { 
  getNextServedItem, 
  simulateServiceOrder, 
  getTokensAhead, 
  isWithin5Tokens 
} from '../queue/priorityQueue';

function createMockQueueItem(overrides: Partial<QueueItem>): QueueItem {
  return {
    id: `Q-${Math.random().toString(36).substring(2, 7)}`,
    tokenNumber: overrides.tokenNumber || 'OPD-100',
    patientPublicId: overrides.patientPublicId || 'P-1001',
    department: 'OPD',
    priorityFlag: overrides.priorityFlag ?? false,
    alertMode: overrides.alertMode || 'audio',
    status: overrides.status || 'waiting',
    createdAt: overrides.createdAt || new Date().toISOString(),
    ...overrides,
  };
}

describe('Smart Queue Engine — 1-in-10 Priority Interleaving & Alert Tests', () => {
  const baseTime = 1700000000000;

  it('1. Priority present on 10th slot: should prioritize longest-waiting priority patient on 10th served slot', () => {
    // 9 patients already served -> next is slot 10 ((9+1)%10 === 0)
    const servedCount = 9;

    const queue: QueueItem[] = [
      createMockQueueItem({
        tokenNumber: 'OPD-010',
        priorityFlag: false,
        createdAt: new Date(baseTime + 1000).toISOString(),
      }),
      createMockQueueItem({
        tokenNumber: 'OPD-011',
        priorityFlag: false,
        createdAt: new Date(baseTime + 2000).toISOString(),
      }),
      createMockQueueItem({
        tokenNumber: 'OPD-012-SR',
        priorityFlag: true, // Priority patient who arrived AFTER OPD-010 and OPD-011
        createdAt: new Date(baseTime + 3000).toISOString(),
      }),
    ];

    const result = getNextServedItem(queue, servedCount);
    expect(result.isPrioritySlot).toBe(true);
    expect(result.nextItem).not.toBeNull();
    expect(result.nextItem?.tokenNumber).toBe('OPD-012-SR');
    expect(result.reason).toContain('Priority slot allocated');
  });

  it('2. Priority absent on 10th slot: should NOT starve queue, falling back to FIFO gracefully', () => {
    // 9 patients already served -> next is slot 10 ((9+1)%10 === 0)
    const servedCount = 9;

    const queue: QueueItem[] = [
      createMockQueueItem({
        tokenNumber: 'OPD-010',
        priorityFlag: false,
        createdAt: new Date(baseTime + 1000).toISOString(),
      }),
      createMockQueueItem({
        tokenNumber: 'OPD-011',
        priorityFlag: false,
        createdAt: new Date(baseTime + 2000).toISOString(),
      }),
    ];

    const result = getNextServedItem(queue, servedCount);
    expect(result.isPrioritySlot).toBe(false); // Graceful fallback
    expect(result.nextItem).not.toBeNull();
    expect(result.nextItem?.tokenNumber).toBe('OPD-010'); // FIFO oldest
    expect(result.reason).toContain('fallback');
  });

  it('3. 10th-slot boundary: slots 9 vs 10 vs 11 follow strict interleaving', () => {
    // General patient arrived at t=1000
    // Priority patient arrived at t=2000
    // General patient arrived at t=3000
    const itemGen1 = createMockQueueItem({
      tokenNumber: 'GEN-1',
      priorityFlag: false,
      createdAt: new Date(baseTime + 1000).toISOString(),
    });
    const itemPrio = createMockQueueItem({
      tokenNumber: 'PRIO-1',
      priorityFlag: true,
      createdAt: new Date(baseTime + 2000).toISOString(),
    });
    const itemGen2 = createMockQueueItem({
      tokenNumber: 'GEN-2',
      priorityFlag: false,
      createdAt: new Date(baseTime + 3000).toISOString(),
    });

    const queue = [itemGen1, itemPrio, itemGen2];

    // Slot 9 (servedCount = 8): (8+1)%10 = 9 != 0 -> standard FIFO
    const slot9 = getNextServedItem(queue, 8);
    expect(slot9.isPrioritySlot).toBe(false);
    expect(slot9.nextItem?.tokenNumber).toBe('GEN-1'); // Oldest waiting item

    // Slot 10 (servedCount = 9): (9+1)%10 = 0 -> priority slot
    const slot10 = getNextServedItem(queue, 9);
    expect(slot10.isPrioritySlot).toBe(true);
    expect(slot10.nextItem?.tokenNumber).toBe('PRIO-1'); // Priority jumped ahead of GEN-1

    // Slot 11 (servedCount = 10): (10+1)%10 = 1 != 0 -> standard FIFO resumes
    const slot11 = getNextServedItem(queue, 10);
    expect(slot11.isPrioritySlot).toBe(false);
    expect(slot11.nextItem?.tokenNumber).toBe('GEN-1');
  });

  it('4. Multiple priority patients: breaks ties by earliest createdAt', () => {
    const servedCount = 19; // Slot 20 -> priority slot

    const seniorEarlier = createMockQueueItem({
      tokenNumber: 'SR-EARLY',
      priorityFlag: true,
      createdAt: new Date(baseTime + 1000).toISOString(),
    });
    const seniorLater = createMockQueueItem({
      tokenNumber: 'SR-LATER',
      priorityFlag: true,
      createdAt: new Date(baseTime + 5000).toISOString(),
    });

    const queue = [seniorLater, seniorEarlier];

    const result = getNextServedItem(queue, servedCount);
    expect(result.isPrioritySlot).toBe(true);
    expect(result.nextItem?.tokenNumber).toBe('SR-EARLY');
  });

  it('5. Cancellations and completed items: ignores non-waiting items', () => {
    const servedCount = 9; // Slot 10 -> priority slot

    const cancelledPriority = createMockQueueItem({
      tokenNumber: 'SR-CANCELLED',
      priorityFlag: true,
      status: 'cancelled',
      createdAt: new Date(baseTime + 1000).toISOString(),
    });
    const completedPriority = createMockQueueItem({
      tokenNumber: 'SR-COMPLETED',
      priorityFlag: true,
      status: 'completed',
      createdAt: new Date(baseTime + 2000).toISOString(),
    });
    const activeGeneral = createMockQueueItem({
      tokenNumber: 'GEN-WAITING',
      priorityFlag: false,
      status: 'waiting',
      createdAt: new Date(baseTime + 3000).toISOString(),
    });

    const queue = [cancelledPriority, completedPriority, activeGeneral];

    const result = getNextServedItem(queue, servedCount);
    // Cancelled and completed priority items must be ignored; falls back to general
    expect(result.nextItem?.tokenNumber).toBe('GEN-WAITING');
  });

  it('6. Attendant co-token: carries companion token with priority patient', () => {
    const servedCount = 9; // Slot 10

    const seniorWithAttendant = createMockQueueItem({
      tokenNumber: 'OPD-050',
      attendantCoToken: 'OPD-050-A',
      priorityFlag: true,
      createdAt: new Date(baseTime + 1000).toISOString(),
    });

    const result = getNextServedItem([seniorWithAttendant], servedCount);
    expect(result.nextItem?.tokenNumber).toBe('OPD-050');
    expect(result.nextItem?.attendantCoToken).toBe('OPD-050-A');
  });

  it('7. 5-tokens-ahead alert calculation: triggers alert when within 5 positions in simulated queue', () => {
    // Construct a queue of 8 waiting general patients
    const queue: QueueItem[] = Array.from({ length: 8 }, (_, i) => 
      createMockQueueItem({
        tokenNumber: `GEN-${i + 1}`,
        createdAt: new Date(baseTime + i * 1000).toISOString(),
      })
    );

    // If servedCount = 0:
    // Order: GEN-1 (0 ahead), GEN-2 (1 ahead), ... GEN-6 (5 ahead), GEN-7 (6 ahead)
    expect(getTokensAhead(queue, 'GEN-1', 0)).toBe(0);
    expect(isWithin5Tokens(queue, 'GEN-1', 0)).toBe(true);

    expect(getTokensAhead(queue, 'GEN-6', 0)).toBe(5);
    expect(isWithin5Tokens(queue, 'GEN-6', 0)).toBe(true);

    expect(getTokensAhead(queue, 'GEN-7', 0)).toBe(6);
    expect(isWithin5Tokens(queue, 'GEN-7', 0)).toBe(false);

    // Unknown or cancelled patient
    expect(getTokensAhead(queue, 'NON-EXISTENT', 0)).toBe(-1);
    expect(isWithin5Tokens(queue, 'NON-EXISTENT', 0)).toBe(false);
  });

  it('8. simulateServiceOrder: accurately projects interleaved priority slots over full queue', () => {
    // 8 general items + 1 priority item
    const queue: QueueItem[] = [
      ...Array.from({ length: 8 }, (_, i) => 
        createMockQueueItem({
          tokenNumber: `GEN-${i + 1}`,
          createdAt: new Date(baseTime + i * 1000).toISOString(),
        })
      ),
      createMockQueueItem({
        tokenNumber: 'PRIO-1',
        priorityFlag: true,
        createdAt: new Date(baseTime + 10000).toISOString(),
      }),
    ];

    // Starting at servedCount = 8:
    // Next served will be slot 9 (GEN-1), then slot 10 (PRIO-1 jumping ahead of GEN-2)
    const order = simulateServiceOrder(queue, 8);
    expect(order.length).toBe(9);
    expect(order[0].tokenNumber).toBe('GEN-1');
    expect(order[1].tokenNumber).toBe('PRIO-1');
  });
});
