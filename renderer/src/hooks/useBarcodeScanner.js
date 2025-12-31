import { useEffect, useRef, useState } from 'react';

/**
 * Custom hook for barcode scanner detection
 * Detects rapid keyboard input (barcode scanner) vs manual typing
 */
export const useBarcodeScanner = (onScan, options = {}) => {
    const {
        minLength = 3,
        maxDelay = 100, // Max time between keystrokes (ms)
        endKey = 'Enter', // Key that ends the scan
    } = options;

    const [buffer, setBuffer] = useState('');
    const [isScanning, setIsScanning] = useState(false);
    const lastKeystrokeTime = useRef(Date.now());
    const timeoutRef = useRef(null);

    useEffect(() => {
        const handleKeyPress = (event) => {
            // Ignore if user is typing in an input (unless it's the barcode input)
            const target = event.target;
            const isBarcodeInput = target.dataset?.barcodeInput === 'true';

            if (!isBarcodeInput && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
                return;
            }

            const currentTime = Date.now();
            const timeSinceLastKey = currentTime - lastKeystrokeTime.current;

            // If too much time has passed, reset buffer
            if (timeSinceLastKey > maxDelay && buffer.length > 0) {
                setBuffer('');
                setIsScanning(false);
            }

            lastKeystrokeTime.current = currentTime;

            // Handle Enter key (end of scan)
            if (event.key === endKey) {
                event.preventDefault();

                if (buffer.length >= minLength) {
                    setIsScanning(false);
                    onScan(buffer);
                    setBuffer('');
                }
                return;
            }

            // Ignore special keys
            if (event.key.length > 1 && event.key !== 'Enter') {
                return;
            }

            // Add character to buffer
            setBuffer(prev => prev + event.key);
            setIsScanning(true);

            // Clear buffer after delay if no more input
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }

            timeoutRef.current = setTimeout(() => {
                if (buffer.length < minLength) {
                    setBuffer('');
                    setIsScanning(false);
                }
            }, maxDelay * 2);
        };

        window.addEventListener('keypress', handleKeyPress);

        return () => {
            window.removeEventListener('keypress', handleKeyPress);
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
        };
    }, [buffer, onScan, minLength, maxDelay, endKey]);

    return { isScanning, scannedCode: buffer };
};

export default useBarcodeScanner;
