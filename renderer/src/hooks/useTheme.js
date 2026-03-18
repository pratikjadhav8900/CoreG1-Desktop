import { useEffect } from 'react';

export default function useTheme() {
    useEffect(() => {
        const root = window.document.documentElement;
        root.classList.remove('light');
        root.classList.add('dark');
        localStorage.setItem('theme', 'dark');
    }, []);

    const toggleTheme = () => { };

    return { theme: 'dark', toggleTheme };
}
