/**
 * Print utility functions for CoreG1
 */

// Print template types
export const PRINT_TEMPLATES = {
    THERMAL_58MM: 'thermal_58mm',
    THERMAL_80MM: 'thermal_80mm',
    A4_PROFESSIONAL: 'a4_professional',
    A4_SIMPLE: 'a4_simple'
};

/**
 * Print invoice using selected template
 */
export const printInvoice = async (invoice, settings, template = PRINT_TEMPLATES.THERMAL_80MM) => {
    try {
        // Create a new window for printing
        const printWindow = window.open('', '_blank', 'width=800,height=600');

        if (!printWindow) {
            throw new Error('Pop-up blocked. Please allow pop-ups for printing.');
        }

        // Get the template HTML
        const templateHTML = await getTemplateHTML(invoice, settings, template);

        // Write to print window
        printWindow.document.write(templateHTML);
        printWindow.document.close();

        // Wait for content to load
        printWindow.onload = () => {
            // Trigger print
            printWindow.print();

            // Close window after printing
            setTimeout(() => {
                printWindow.close();
            }, 100);
        };

        return { success: true };
    } catch (error) {
        console.error('Print error:', error);
        return { success: false, error: error.message };
    }
};

/**
 * Save invoice as PDF
 */
export const saveAsPDF = async (invoice, settings, template = PRINT_TEMPLATES.A4_PROFESSIONAL) => {
    try {
        // Use browser's print to PDF functionality
        const templateHTML = await getTemplateHTML(invoice, settings, template);

        const printWindow = window.open('', '_blank');
        printWindow.document.write(templateHTML);
        printWindow.document.close();

        // User will use browser's "Save as PDF" option
        printWindow.print();

        return { success: true };
    } catch (error) {
        console.error('PDF save error:', error);
        return { success: false, error: error.message };
    }
};

/**
 * Get template HTML based on type
 */
const getTemplateHTML = async (invoice, settings, template) => {
    // Import React and ReactDOM for rendering
    const React = await import('react');
    const ReactDOMServer = await import('react-dom/server');

    let TemplateComponent;
    let cssFile;

    // Select template component
    switch (template) {
        case PRINT_TEMPLATES.THERMAL_58MM:
            TemplateComponent = (await import('../components/PrintTemplates/ThermalReceipt58mm')).default;
            cssFile = 'ThermalReceipt.css';
            break;
        case PRINT_TEMPLATES.THERMAL_80MM:
            TemplateComponent = (await import('../components/PrintTemplates/ThermalReceipt80mm')).default;
            cssFile = 'ThermalReceipt.css';
            break;
        case PRINT_TEMPLATES.A4_PROFESSIONAL:
            TemplateComponent = (await import('../components/PrintTemplates/A4InvoiceProfessional')).default;
            cssFile = 'A4Invoice.css';
            break;
        case PRINT_TEMPLATES.A4_SIMPLE:
            TemplateComponent = (await import('../components/PrintTemplates/A4InvoiceSimple')).default;
            cssFile = 'A4Invoice.css';
            break;
        default:
            throw new Error('Invalid template type');
    }

    // Render component to HTML string
    const componentHTML = ReactDOMServer.renderToString(
        React.createElement(TemplateComponent, { invoice, settings })
    );

    // Get CSS content (in production, this would be bundled)
    const cssContent = await fetch(`/src/components/PrintTemplates/${cssFile}`).then(r => r.text());

    // Create complete HTML document
    return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <title>Invoice ${invoice.invoice_no}</title>
        <style>${cssContent}</style>
      </head>
      <body>
        ${componentHTML}
      </body>
    </html>
  `;
};

/**
 * Get print settings from localStorage
 */
export const getPrintSettings = () => {
    const defaultSettings = {
        defaultTemplate: PRINT_TEMPLATES.THERMAL_80MM,
        showPreview: true,
        autoPrint: false,
        savePDF: false
    };

    try {
        const saved = localStorage.getItem('printSettings');
        return saved ? { ...defaultSettings, ...JSON.parse(saved) } : defaultSettings;
    } catch {
        return defaultSettings;
    }
};

/**
 * Save print settings to localStorage
 */
export const savePrintSettings = (settings) => {
    try {
        localStorage.setItem('printSettings', JSON.stringify(settings));
        return { success: true };
    } catch (error) {
        return { success: false, error: error.message };
    }
};

export default {
    PRINT_TEMPLATES,
    printInvoice,
    saveAsPDF,
    getPrintSettings,
    savePrintSettings
};
