import { QueueItem } from '../types';

export interface NextSlotResult {
  nextItem: QueueItem | null;
  isPrioritySlot: boolean;
  reason?: string;
}

/**
 * Pure 1-in-10 Priority Queue Interleaving Function
 *
 * Rules:
 * 1. Only items with status === 'waiting' are eligible.
 * 2. Every 10th slot served (i.e. (servedCount + 1) % 10 === 0) is a reserved priority slot.
 * 3. On a priority slot:
 *    - If any priority patients (priorityFlag === true) are waiting, the longest-waiting one
 *      (earliest createdAt) is served next.
 *    - If NO priority patients are waiting, the queue DOES NOT STARVE: it falls back to normal FIFO.
 * 4. On non-priority slots:
 *    - Normal FIFO among all waiting patients (earliest createdAt).
 * 5. Attendant co-tokens travel with the patient and are called together under the same token.
 * 6. Completed, called, and cancelled items are never selected.
 */
export function getNextServedItem(queue: QueueItem[], servedCount: number): NextSlotResult {
  // Filter active waiting items
  const waitingItems = queue.filter((item) => item.status === 'waiting');
  if (waitingItems.length === 0) {
    return { nextItem: null, isPrioritySlot: false, reason: 'Queue is empty' };
  }

  // Sort helper: earliest createdAt first (FIFO)
  const sortByArrival = (a: QueueItem, b: QueueItem) => 
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();

  const isTenthSlot = (servedCount + 1) % 10 === 0;

  if (isTenthSlot) {
    // Look for waiting priority patients
    const waitingPriority = waitingItems.filter((item) => item.priorityFlag).sort(sortByArrival);
    
    if (waitingPriority.length > 0) {
      return {
        nextItem: waitingPriority[0],
        isPrioritySlot: true,
        reason: `Slot #${servedCount + 1}: Priority slot allocated to longest-waiting priority patient (${waitingPriority[0].tokenNumber})`,
      };
    }

    // No priority patient waiting -> fallback to normal FIFO without starvation
    const sortedAll = [...waitingItems].sort(sortByArrival);
    return {
      nextItem: sortedAll[0],
      isPrioritySlot: false,
      reason: `Slot #${servedCount + 1}: Priority slot fallback (no priority patient waiting) -> FIFO (${sortedAll[0].tokenNumber})`,
    };
  }

  // Normal FIFO slot
  const sortedAll = [...waitingItems].sort(sortByArrival);
  return {
    nextItem: sortedAll[0],
    isPrioritySlot: false,
    reason: `Slot #${servedCount + 1}: Standard FIFO served (${sortedAll[0].tokenNumber})`,
  };
}

/**
 * Calculates the predicted service sequence for all currently waiting items,
 * simulating the 1-in-10 rule until all waiting items are scheduled.
 */
export function simulateServiceOrder(queue: QueueItem[], servedCount: number): QueueItem[] {
  const result: QueueItem[] = [];
  let currentWaiting = queue.filter((item) => item.status === 'waiting');
  let currentServed = servedCount;

  while (currentWaiting.length > 0) {
    const { nextItem } = getNextServedItem(currentWaiting, currentServed);
    if (!nextItem) break;
    result.push(nextItem);
    currentWaiting = currentWaiting.filter((item) => item.id !== nextItem.id);
    currentServed++;
  }

  return result;
}

/**
 * Calculates how many tokens are ahead of targetTokenNumber.
 * Returns -1 if patient is not in waiting state.
 */
export function getTokensAhead(queue: QueueItem[], targetTokenNumber: string, servedCount: number): number {
  const target = queue.find((q) => q.tokenNumber === targetTokenNumber);
  if (!target || target.status !== 'waiting') {
    return -1;
  }

  const order = simulateServiceOrder(queue, servedCount);
  const index = order.findIndex((item) => item.tokenNumber === targetTokenNumber);
  return index; // 0 means next to be called, 1 means 1 token ahead, etc.
}

/**
 * Checks if the 5-tokens-ahead alert should fire.
 * Fires when tokensAhead is between 1 and 5 (or 0 when currently being summoned).
 */
export function isWithin5Tokens(queue: QueueItem[], targetTokenNumber: string, servedCount: number): boolean {
  const ahead = getTokensAhead(queue, targetTokenNumber, servedCount);
  return ahead >= 0 && ahead <= 5;
}
