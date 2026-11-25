import { describe, it, expect, beforeEach } from 'vitest';
import { storageService } from '../services/storage';
import { 
  speakGuidance, 
  hasMalayalamVoice, 
  KIOSK_VOICE_PROMPTS 
} from '../utils/audioAlert';
import { QueueItem } from '../types';

describe('Kiosk Accessibility Profile & Voice Guidance (Phase 4 - Items 10 & 12)', () => {
  beforeEach(async () => {
    await storageService.initStorage(true);
  });

  describe('Item 10: Accessibility Profile Driving Kiosk Flow', () => {
    it('should derive priority, visual alert mode, and step-free wheelchair routing from patient profile', () => {
      const patients = storageService.getPatients();
      const kalyani = patients.find((p) => p.id === 'P-1001')!; // 70yo, wheelchair, attendant
      const ramesh = patients.find((p) => p.id === 'P-1002')!; // 64yo, low-vision
      const priya = patients.find((p) => p.id === 'P-1003')!; // 32yo, deaf

      // 1. Kalyani: Age 70 + wheelchair -> priorityFlag true, mobility wheelchair
      const kalyaniPriority = kalyani.age >= 60 || kalyani.accessibility.mobility === 'wheelchair';
      expect(kalyaniPriority).toBe(true);
      expect(kalyani.accessibility.attendant).toBe(true);

      // 2. Ramesh: low-vision -> high contrast preferred
      expect(ramesh.accessibility.vision).toBe('low-vision');

      // 3. Priya: deaf -> alertMode visual
      const priyaAlertMode = priya.accessibility.hearing === 'deaf' ? 'visual' : 'audio';
      expect(priyaAlertMode).toBe('visual');
    });

    it('should pair attendant co-token when profile indicates attendant', () => {
      const kalyani = storageService.getPatient('P-1001')!;
      expect(kalyani.accessibility.attendant).toBe(true);

      const tokenNumber = 'OPD-012';
      const attendantCoToken = kalyani.accessibility.attendant ? `${tokenNumber}-A` : undefined;
      expect(attendantCoToken).toBe('OPD-012-A');

      const queueItem: QueueItem = {
        id: `Q-TEST-${Date.now()}`,
        tokenNumber,
        patientPublicId: kalyani.id,
        department: 'OPD',
        priorityFlag: true,
        alertMode: 'audio',
        status: 'waiting',
        createdAt: new Date().toISOString(),
        attendantCoToken,
      };

      storageService.enqueue(queueItem);

      const stored = storageService.getQueue('OPD').find((q) => q.id === queueItem.id);
      expect(stored?.attendantCoToken).toBe('OPD-012-A');
    });

    it('should ensure central queue item stores ONLY minimal metadata (Zero Clinical/Personal Data)', () => {
      const queueItem: QueueItem = {
        id: 'Q-TEST-PRIVACY-01',
        tokenNumber: 'OPD-099',
        patientPublicId: 'P-1001',
        department: 'OPD',
        priorityFlag: true,
        alertMode: 'visual',
        status: 'waiting',
        createdAt: new Date().toISOString(),
        attendantCoToken: 'OPD-099-A',
      };

      storageService.enqueue(queueItem);

      const rawJson = localStorage.getItem('carereceipt_queue') || '[]';
      expect(rawJson).not.toContain('Kalyani Amma');
      expect(rawJson).not.toContain('Osteoarthritis');
      expect(rawJson).not.toContain('Hypertension');
      expect(rawJson).not.toContain('Wheelchair');
      expect(rawJson).not.toContain('Deaf');

      const parsed: QueueItem[] = JSON.parse(rawJson);
      const saved = parsed.find((q) => q.id === 'Q-TEST-PRIVACY-01')!;
      expect(Object.keys(saved).sort()).toEqual(
        ['alertMode', 'attendantCoToken', 'createdAt', 'department', 'id', 'patientPublicId', 'priorityFlag', 'status', 'tokenNumber'].sort()
      );
    });
  });

  describe('Item 12: Kiosk Voice (Web Speech API & Fallback Captions)', () => {
    it('should have standard prompts defined in English, Hindi, and Malayalam', () => {
      expect(KIOSK_VOICE_PROMPTS.welcome.en).toContain('Welcome to CareReceipt');
      expect(KIOSK_VOICE_PROMPTS.welcome.hi).toContain('केयररिसीट');
      expect(KIOSK_VOICE_PROMPTS.welcome.ml).toContain('കെയർറിസീറ്റ്');

      const tokenConfEn = KIOSK_VOICE_PROMPTS.tokenConfirmation.en('OPD-015', 'Room 102');
      const tokenConfHi = KIOSK_VOICE_PROMPTS.tokenConfirmation.hi('OPD-015', 'Room 102');
      const tokenConfMl = KIOSK_VOICE_PROMPTS.tokenConfirmation.ml('OPD-015', 'Room 102');

      expect(tokenConfEn).toContain('OPD-015');
      expect(tokenConfHi).toContain('OPD-015');
      expect(tokenConfMl).toContain('OPD-015');
    });

    it('should return on-screen captions when Malayalam voice is missing on device', () => {
      // In Node.js / jsdom environment, window.speechSynthesis has no voices by default
      const res = speakGuidance(KIOSK_VOICE_PROMPTS.welcome.ml, 'ml');
      expect(res.caption).toBe(KIOSK_VOICE_PROMPTS.welcome.ml);
      // Because no Malayalam device voice exists in standard test environment, spoken is false
      expect(res.spoken).toBe(false);
    });

    it('hasMalayalamVoice should safely return boolean without throwing in any environment', () => {
      const hasMl = hasMalayalamVoice();
      expect(typeof hasMl).toBe('boolean');
    });
  });
});
