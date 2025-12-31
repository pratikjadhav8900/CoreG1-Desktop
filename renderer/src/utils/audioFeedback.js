/**
 * Audio feedback utility for barcode scanning and other actions
 */

class AudioFeedback {
    constructor() {
        this.audioContext = null;
        this.initialized = false;
    }

    init() {
        if (this.initialized) return;

        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.initialized = true;
        } catch (error) {
            console.warn('Audio context not supported:', error);
        }
    }

    playBeep(frequency = 800, duration = 100, type = 'success') {
        this.init();

        if (!this.audioContext) return;

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        // Different frequencies for different feedback types
        const frequencies = {
            success: 800,
            error: 400,
            warning: 600,
        };

        oscillator.frequency.value = frequencies[type] || frequency;
        oscillator.type = 'sine';

        // Envelope for smoother sound
        gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.3, this.audioContext.currentTime + 0.01);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration / 1000);

        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + duration / 1000);
    }

    playSuccess() {
        this.playBeep(800, 100, 'success');
    }

    playError() {
        this.playBeep(400, 200, 'error');
    }

    playWarning() {
        this.playBeep(600, 150, 'warning');
    }
}

export const audioFeedback = new AudioFeedback();
export default audioFeedback;
