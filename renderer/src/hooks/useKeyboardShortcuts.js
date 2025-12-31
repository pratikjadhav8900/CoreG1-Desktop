import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * Custom hook for keyboard shortcuts
 * Handles both global and in-app shortcuts
 */
export const useKeyboardShortcuts = () => {
    const navigate = useNavigate();

    useEffect(() => {
        const handleKeyPress = (event) => {
            // Ignore if user is typing in an input/textarea
            if (
                event.target.tagName === 'INPUT' ||
                event.target.tagName === 'TEXTAREA' ||
                event.target.isContentEditable
            ) {
                // Allow Esc to work even in inputs
                if (event.key !== 'Escape') {
                    return;
                }
            }

            // F2: New Sale
            if (event.key === 'F2') {
                event.preventDefault();
                navigate('/sales/new');
            }

            // F3: Search Product (focus search if on products page)
            if (event.key === 'F3') {
                event.preventDefault();
                navigate('/products');
                // Focus search input after navigation
                setTimeout(() => {
                    const searchInput = document.querySelector('input[type="search"], input[placeholder*="Search"]');
                    if (searchInput) {
                        searchInput.focus();
                    }
                }, 100);
            }

            // F4: Add Customer
            if (event.key === 'F4') {
                event.preventDefault();
                navigate('/customers/new');
            }

            // F5: Refresh (allow default browser behavior)
            if (event.key === 'F5') {
                // Let browser handle refresh
                return;
            }

            // F1: Help (show shortcuts)
            if (event.key === 'F1') {
                event.preventDefault();
                // Dispatch custom event to show help modal
                window.dispatchEvent(new CustomEvent('show-shortcuts-help'));
            }

            // Ctrl+P: Print (prevent default browser print)
            if (event.ctrlKey && event.key === 'p') {
                event.preventDefault();
                // Dispatch custom event for print
                window.dispatchEvent(new CustomEvent('trigger-print'));
            }

            // Ctrl+S: Save
            if (event.ctrlKey && event.key === 's') {
                event.preventDefault();
                // Dispatch custom event for save
                window.dispatchEvent(new CustomEvent('trigger-save'));
            }

            // Ctrl+N: New (context-dependent)
            if (event.ctrlKey && event.key === 'n') {
                event.preventDefault();
                // Navigate to new sale by default
                navigate('/sales/new');
            }

            // Esc: Close modals/cancel
            if (event.key === 'Escape') {
                // Dispatch custom event for escape
                window.dispatchEvent(new CustomEvent('trigger-escape'));
            }
        };

        // Add event listener
        window.addEventListener('keydown', handleKeyPress);

        // Cleanup
        return () => {
            window.removeEventListener('keydown', handleKeyPress);
        };
    }, [navigate]);
};

export default useKeyboardShortcuts;
