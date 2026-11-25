/**
 * Accessible Alert Audio & Web Speech Synthesis Utilities
 * 
 * 1. Web Audio API gentle synthetic chime (no external MP3/WAV dependencies)
 * 2. Mobile vibration support
 * 3. Web Speech API read-aloud voice prompts in English and Hindi;
 *    Malayalam only if a device voice exists, otherwise returns caption text.
 */

// Gentle two-tone synthetic chime for 5-tokens-ahead callout
export function playSyntheticChime(): void {
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    // First tone (523.25 Hz - C5)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, now);
    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.exponentialRampToValueAtTime(0.2, now + 0.05);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.4);

    // Second harmonious tone (659.25 Hz - E5)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(659.25, now + 0.2);
    gain2.gain.setValueAtTime(0.001, now + 0.2);
    gain2.gain.exponentialRampToValueAtTime(0.25, now + 0.25);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.2);
    osc2.stop(now + 0.7);
  } catch (err) {
    console.warn('Web Audio chime not permitted or supported:', err);
  }
}

// Gentle vibration trigger for mobile devices
export function triggerHapticFeedback(): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([200, 100, 200]);
    } catch {
      // Haptics not allowed
    }
  }
}

/**
 * Checks whether the current browser environment has a native or device Malayalam TTS voice.
 */
export function hasMalayalamVoice(): boolean {
  if (typeof window === 'undefined' || !window.speechSynthesis) return false;
  try {
    const voices = window.speechSynthesis.getVoices();
    return voices.some(
      (v) => v.lang.toLowerCase().startsWith('ml') || v.name.toLowerCase().includes('malayalam')
    );
  } catch {
    return false;
  }
}

/**
 * Standard Kiosk Voice Prompts
 */
export const KIOSK_VOICE_PROMPTS = {
  welcome: {
    en: 'Welcome to CareReceipt Hospital. Please select your department or tap your health card.',
    hi: 'केयररिसीट अस्पताल में आपका स्वागत है। कृपया अपना विभाग चुनें या अपना स्वास्थ्य कार्ड टैप करें।',
    ml: 'കെയർറിസീറ്റ് ആശുപത്രിയിലേക്ക് സ്വാഗതം. ദയവായി വിഭാഗം തിരഞ്ഞെടുക്കുക അല്ലെങ്കിൽ ഹെൽത്ത് കാർഡ് ടാപ്പ് ചെയ്യുക.',
  },
  chooseDepartment: {
    en: 'Please select the hospital department you wish to visit.',
    hi: 'कृपया उस अस्पताल विभाग का चयन करें जहाँ आप जाना चाहते हैं।',
    ml: 'നിങ്ങൾ സന്ദർശിക്കാൻ ആഗ്രഹിക്കുന്ന ആശുപത്രി വിഭാഗം തിരഞ്ഞെടുക്കുക.',
  },
  tokenConfirmation: {
    en: (token: string, room: string) => `Your token number is ${token}. Please proceed to ${room}.`,
    hi: (token: string, room: string) => `आपका टोकन नंबर ${token} है। कृपया ${room} पर जाएं।`,
    ml: (token: string, room: string) => `നിങ്ങളുടെ ടോക്കൺ നമ്പർ ${token} ആണ്. ദയവായി ${room}-ലേക്ക് പോകുക.`,
  },
};

/**
 * Web Speech API read-aloud helper.
 * If language is Malayalam and no device voice is installed, it returns { spoken: false, caption: string }
 * so the kiosk displays on-screen accessible captions instead of speaking with an incorrect voice.
 */
export function speakGuidance(
  text: string, 
  lang: 'en' | 'hi' | 'ml'
): { spoken: boolean; caption: string } {
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    return { spoken: false, caption: text };
  }

  try {
    window.speechSynthesis.cancel(); // Stop prior speech

    // For Malayalam: only speak if a matching voice is actually present on this device
    if (lang === 'ml') {
      const mlAvailable = hasMalayalamVoice();
      if (!mlAvailable) {
        // Return caption for visual display instead of wrong pronunciation
        return { spoken: false, caption: text };
      }
    }

    const utterance = new SpeechSynthesisUtterance(text);
    
    if (lang === 'hi') {
      utterance.lang = 'hi-IN';
    } else if (lang === 'ml') {
      utterance.lang = 'ml-IN';
    } else {
      utterance.lang = 'en-IN';
    }
    
    utterance.rate = 0.95; // Slightly slower for hospital clarity
    utterance.pitch = 1.0;

    // Attach voice if matched
    const voices = window.speechSynthesis.getVoices();
    const matchingVoice = voices.find((v) => v.lang.toLowerCase().startsWith(lang));
    if (matchingVoice) utterance.voice = matchingVoice;

    window.speechSynthesis.speak(utterance);
    return { spoken: true, caption: text };
  } catch (err) {
    console.warn('Speech synthesis error:', err);
    return { spoken: false, caption: text };
  }
}
