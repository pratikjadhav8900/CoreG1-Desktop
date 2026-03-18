// Enhanced Excel Export for Sales Reports using ExcelJS
// This function replaces the CSV export with proper Excel file generation

async function exportSalesExcel(data, dialog) {
    const ExcelJS = require('exceljs');
    const { sales, summary } = data;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'CoreG1 Management System';
    workbook.created = new Date();

    // ========== SHEET 1: SUMMARY ==========
    const summarySheet = workbook.addWorksheet('Summary', {
        views: [{ state: 'frozen', xSplit: 0, ySplit: 3 }]
    });

    // Header
    summarySheet.mergeCells('A1:D1');
    const titleCell = summarySheet.getCell('A1');
    titleCell.value = 'SALES REPORT SUMMARY';
    titleCell.font = { size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4472C4' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    summarySheet.getRow(1).height = 30;

    summarySheet.getCell('A2').value = 'Period:';
    summarySheet.getCell('B2').value = `${data.period.startDate} to ${data.period.endDate}`;
    summarySheet.getCell('A3').value = 'Generated:';
    summarySheet.getCell('B3').value = new Date().toLocaleString();

    // Summary Statistics
    let row = 5;
    summarySheet.mergeCells(`A${row}:D${row}`);
    const statsHeader = summarySheet.getCell(`A${row}`);
    statsHeader.value = 'SUMMARY STATISTICS';
    statsHeader.font = { size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    statsHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF70AD47' } };
    statsHeader.alignment = { horizontal: 'center' };

    row++;
    const statsData = [
        ['Metric', 'Value'],
        ['Total Invoices', summary.totalInvoices],
        ['Total Sales', summary.totalSales],
        ['Total Tax', summary.totalTax],
        ['Total Discount', summary.totalDiscount],
        ['Average Invoice Value', summary.averageInvoiceValue]
    ];

    statsData.forEach((rowData, idx) => {
        const currentRow = summarySheet.getRow(row + idx);
        currentRow.values = rowData;
        if (idx === 0) {
            currentRow.font = { bold: true };
            currentRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
        }
        if (idx > 0 && typeof rowData[1] === 'number') {
            summarySheet.getCell(row + idx, 2).numFmt = '₹#,##0.00';
        }
    });

    // Payment Mode Breakdown
    row += statsData.length + 2;
    summarySheet.mergeCells(`A${row}:C${row}`);
    const paymentModeHeader = summarySheet.getCell(`A${row}`);
    paymentModeHeader.value = 'PAYMENT MODE BREAKDOWN';
    paymentModeHeader.font = { size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
    paymentModeHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFED7D31' } };
    paymentModeHeader.alignment = { horizontal: 'center' };

    row++;
    summarySheet.getRow(row).values = ['Mode', 'Count', 'Amount'];
    summarySheet.getRow(row).font = { bold: true };
    summarySheet.getRow(row).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCE4D6' } };

    row++;
    Object.entries(summary.paymentModes).forEach(([mode, stats]) => {
        summarySheet.getRow(row).values = [mode, stats.count, stats.amount];
        summarySheet.getCell(row, 3).numFmt = '₹#,##0.00';
        row++;
    });

    // Payment Status Breakdown
    row += 1;
    summarySheet.mergeCells(`A${row}:C${row}`);
    const paymentStatusHeader = summarySheet.getCell(`A${row}`);
    paymentStatusHeader.value = 'PAYMENT STATUS BREAKDOWN';
    paymentStatusHeader.font = { size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
    paymentStatusHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFA5A5A5' } };
    paymentStatusHeader.alignment = { horizontal: 'center' };

    row++;
    summarySheet.getRow(row).values = ['Status', 'Count', 'Amount'];
    summarySheet.getRow(row).font = { bold: true };
    summarySheet.getRow(row).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE7E6E6' } };

    row++;
    Object.entries(summary.paymentStatus).forEach(([status, stats]) => {
        summarySheet.getRow(row).values = [status, stats.count, stats.amount];
        summarySheet.getCell(row, 3).numFmt = '₹#,##0.00';
        row++;
    });

    // Set column widths for summary sheet
    summarySheet.getColumn(1).width = 25;
    summarySheet.getColumn(2).width = 20;
    summarySheet.getColumn(3).width = 20;
    summarySheet.getColumn(4).width = 20;

    // Add borders to all cells
    summarySheet.eachRow((row) => {
        row.eachCell((cell) => {
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' }
            };
        });
    });

    // ========== SHEET 2: DETAILED SALES ==========
    const detailedSheet = workbook.addWorksheet('Detailed Sales', {
        views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }]
    });

    // Headers
    const detailedHeaders = ['Invoice', 'Date', 'Customer', 'Phone', 'Payment Mode', 'Payment Status', 'Total', 'Discount', 'Tax', 'CGST', 'SGST', 'Net Amount'];
    detailedSheet.getRow(1).values = detailedHeaders;
    detailedSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    detailedSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4472C4' } };
    detailedSheet.getRow(1).alignment = { horizontal: 'center', vertical: 'middle' };
    detailedSheet.getRow(1).height = 25;

    // Data rows
    let detailRow = 2;
    sales.forEach((sale, idx) => {
        const rowData = [
            `INV-${sale.id}`,
            sale.sale_date,
            sale.customer_name || 'Walk-in',
            sale.customer_phone || 'N/A',
            sale.payment_mode || 'CASH',
            sale.payment_status || 'PAID',
            sale.total_amount || 0,
            sale.discount || 0,
            sale.tax_amount || 0,
            sale.cgst || 0,
            sale.sgst || 0,
            sale.net_amount || 0
        ];

        detailedSheet.getRow(detailRow).values = rowData;

        // Alternating row colors
        if (idx % 2 === 0) {
            detailedSheet.getRow(detailRow).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F2F2' } };
        }

        // Format currency columns
        [7, 8, 9, 10, 11, 12].forEach(col => {
            detailedSheet.getCell(detailRow, col).numFmt = '₹#,##0.00';
        });

        // Color code payment status
        const statusCell = detailedSheet.getCell(detailRow, 6);
        if (sale.payment_status === 'PAID') {
            statusCell.font = { color: { argb: 'FF00B050' }, bold: true };
        } else {
            statusCell.font = { color: { argb: 'FFFF0000' }, bold: true };
        }

        detailRow++;
    });

    // Set column widths
    detailedSheet.getColumn(1).width = 12;
    detailedSheet.getColumn(2).width = 12;
    detailedSheet.getColumn(3).width = 20;
    detailedSheet.getColumn(4).width = 15;
    detailedSheet.getColumn(5).width = 14;
    detailedSheet.getColumn(6).width = 14;
    [7, 8, 9, 10, 11, 12].forEach(col => {
        detailedSheet.getColumn(col).width = 12;
    });

    // Add borders and auto-filter
    detailedSheet.eachRow((row) => {
        row.eachCell((cell) => {
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' }
            };
        });
    });
    detailedSheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: 12 }
    };

    // ========== SHEET 3: PRODUCT DETAILS ==========
    const productSheet = workbook.addWorksheet('Product Details', {
        views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }]
    });

    // Headers
    const productHeaders = ['Invoice', 'Date', 'Customer', 'Product', 'Code', 'Batch', 'Quantity', 'Unit', 'Rate', 'Discount', 'Tax Rate', 'Amount'];
    productSheet.getRow(1).values = productHeaders;
    productSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    productSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF70AD47' } };
    productSheet.getRow(1).alignment = { horizontal: 'center', vertical: 'middle' };
    productSheet.getRow(1).height = 25;

    // Data rows
    let productRow = 2;
    sales.forEach((sale, saleIdx) => {
        if (sale.items && sale.items.length > 0) {
            sale.items.forEach((item, itemIdx) => {
                const rowData = [
                    `INV-${sale.id}`,
                    sale.sale_date,
                    sale.customer_name || 'Walk-in',
                    item.product_name || 'N/A',
                    item.product_code || '',
                    item.batch_no || 'N/A',
                    item.quantity,
                    item.unit || '',
                    item.rate || 0,
                    item.discount || 0,
                    `${item.tax_rate || 0}%`,
                    item.amount || 0
                ];

                productSheet.getRow(productRow).values = rowData;

                // Alternating row colors
                if (saleIdx % 2 === 0) {
                    productSheet.getRow(productRow).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F2F2' } };
                }

                // Format currency columns
                [9, 10, 12].forEach(col => {
                    productSheet.getCell(productRow, col).numFmt = '₹#,##0.00';
                });

                productRow++;
            });
        }
    });

    // Set column widths
    productSheet.getColumn(1).width = 12;
    productSheet.getColumn(2).width = 12;
    productSheet.getColumn(3).width = 20;
    productSheet.getColumn(4).width = 25;
    productSheet.getColumn(5).width = 12;
    productSheet.getColumn(6).width = 12;
    productSheet.getColumn(7).width = 10;
    productSheet.getColumn(8).width = 8;
    [9, 10, 11, 12].forEach(col => {
        productSheet.getColumn(col).width = 12;
    });

    // Add borders and auto-filter
    productSheet.eachRow((row) => {
        row.eachCell((cell) => {
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' }
            };
        });
    });
    productSheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: 12 }
    };

    // Save the workbook
    const result = await dialog.showSaveDialog({
        title: 'Save Excel Report',
        defaultPath: `sales_report_${Date.now()}.xlsx`,
        filters: [{ name: 'Excel Files', extensions: ['xlsx'] }]
    });

    if (!result.canceled && result.filePath) {
        await workbook.xlsx.writeFile(result.filePath);
        return { success: true, path: result.filePath };
    }

    return { success: false };
}

async function exportGSTR1Excel(data, dialog) {
    const ExcelJS = require('exceljs');
    const { table4, table5, table7, table12, summary, period } = data;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'CoreG1 Management System';
    workbook.created = new Date();

    // ========== SHEET 1: B2B Supplies (Table 4) ==========
    const b2bSheet = workbook.addWorksheet('B2B Supplies', {
        views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }]
    });
    const b2bHeaders = ['GSTIN', 'Invoice No', 'Date', 'POS', 'Total Value', 'Taxable Value', 'Tax Rate', 'CGST', 'SGST', 'IGST', 'Cess'];
    b2bSheet.getRow(1).values = b2bHeaders;
    b2bSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    b2bSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4472C4' } };

    table4.table4A.forEach((row, idx) => {
        b2bSheet.addRow([
            row.recipient_gstin, row.invoice_no, row.invoice_date, row.place_of_supply,
            row.invoice_value, row.taxable_value, row.tax_rate, row.cgst, row.sgst, row.igst, row.cess
        ]);
    });
    [5, 6, 8, 9, 10, 11].forEach(col => b2bSheet.getColumn(col).numFmt = '₹#,##0.00');
    b2bSheet.columns.forEach(col => col.width = 15);

    // ========== SHEET 2: B2C Large (Table 5) ==========
    const b2cLargeSheet = workbook.addWorksheet('B2C Large', {
        views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }]
    });
    const b2cLargeHeaders = ['Invoice No', 'Date', 'POS', 'Total Value', 'Taxable Value', 'Tax Rate', 'CGST', 'SGST', 'IGST', 'Cess'];
    b2cLargeSheet.getRow(1).values = b2cLargeHeaders;
    b2cLargeSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    b2cLargeSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFED7D31' } };

    table5.forEach(row => {
        b2cLargeSheet.addRow([
            row.invoice_no, row.invoice_date, row.place_of_supply,
            row.invoice_value, row.taxable_value, row.tax_rate, row.cgst, row.sgst, row.igst, row.cess
        ]);
    });
    [4, 5, 7, 8, 9, 10].forEach(col => b2cLargeSheet.getColumn(col).numFmt = '₹#,##0.00');
    b2cLargeSheet.columns.forEach(col => col.width = 15);

    // ========== SHEET 3: B2C Others (Table 7) ==========
    const b2cOthersSheet = workbook.addWorksheet('B2C Others', {
        views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }]
    });
    const b2cOthersHeaders = ['POS', 'Tax Rate', 'Supply Type', 'Invoice Count', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Cess'];
    b2cOthersSheet.getRow(1).values = b2cOthersHeaders;
    b2cOthersSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    b2cOthersSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFA5A5A5' } };

    table7.forEach(row => {
        b2cOthersSheet.addRow([
            row.place_of_supply, row.tax_rate, row.supply_type, row.invoice_count,
            row.taxable_value, row.cgst, row.sgst, row.igst, row.cess
        ]);
    });
    [5, 6, 7, 8, 9].forEach(col => b2cOthersSheet.getColumn(col).numFmt = '₹#,##0.00');
    b2cOthersSheet.columns.forEach(col => col.width = 15);

    // ========== SHEET 4: HSN Summary (Table 12) ==========
    const hsnSheet = workbook.addWorksheet('HSN Summary', {
        views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }]
    });
    const hsnHeaders = ['HSN', 'Description', 'UQC', 'Total Qty', 'Taxable Value', 'Tax Rate', 'CGST', 'SGST', 'IGST', 'Cess'];
    hsnSheet.getRow(1).values = hsnHeaders;
    hsnSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    hsnSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF70AD47' } };

    // B2B HSN
    hsnSheet.addRow(['B2B Supplies']).font = { bold: true };
    table12.table12A.forEach(row => {
        hsnSheet.addRow([
            row.hsn_code, row.description, row.uqc, row.total_quantity,
            row.taxable_value, row.tax_rate, row.cgst, row.sgst, row.igst, row.cess
        ]);
    });

    // B2C HSN
    hsnSheet.addRow([]);
    hsnSheet.addRow(['B2C Supplies']).font = { bold: true };
    table12.table12B.forEach(row => {
        hsnSheet.addRow([
            row.hsn_code, row.description, row.uqc, row.total_quantity,
            row.taxable_value, row.tax_rate, row.cgst, row.sgst, row.igst, row.cess
        ]);
    });
    [5, 7, 8, 9, 10].forEach(col => hsnSheet.getColumn(col).numFmt = '₹#,##0.00');
    hsnSheet.columns.forEach(col => col.width = 15);

    // Save the workbook
    const result = await dialog.showSaveDialog({
        title: 'Save GSTR-1 Excel Report',
        defaultPath: `GSTR1_${Date.now()}.xlsx`,
        filters: [{ name: 'Excel Files', extensions: ['xlsx'] }]
    });

    if (!result.canceled && result.filePath) {
        await workbook.xlsx.writeFile(result.filePath);
        return { success: true, path: result.filePath };
    }
    return { success: false };
}

async function exportGSTR3BExcel(data, dialog) {
    const ExcelJS = require('exceljs');
    const { section3_1, table4, netTaxLiability, period } = data;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'CoreG1 Management System';
    workbook.created = new Date();

    // ========== SHEET 1: Summary ==========
    const sheet = workbook.addWorksheet('GSTR-3B Summary');

    // 3.1 Outward Supplies
    sheet.addRow(['3.1 Details of Outward Supplies and inward supplies liable to reverse charge']).font = { bold: true, size: 12 };
    sheet.addRow(['Nature of Supplies', 'Total Taxable Value', 'Integrated Tax', 'Central Tax', 'State/UT Tax', 'Cess']).font = { bold: true };

    const addSection31Row = (label, rowData) => {
        sheet.addRow([label, rowData.taxable_value, rowData.igst, rowData.cgst, rowData.sgst, rowData.cess]);
    };

    addSection31Row('(a) Outward taxable supplies (other than zero rated, nil rated and exempted)', section3_1.table3_1a);
    addSection31Row('(b) Outward taxable supplies (zero rated)', section3_1.table3_1b);
    sheet.addRow(['(c) Other outward supplies (Nil rated, exempted)', section3_1.table3_1c.taxable_value, '', '', '', '']);
    addSection31Row('(d) Inward supplies (liable to reverse charge)', section3_1.table3_1d);
    sheet.addRow(['(e) Non-GST outward supplies', section3_1.table3_1e.taxable_value, '', '', '', '']);

    sheet.addRow([]);

    // 4. Eligible ITC
    sheet.addRow(['4. Eligible ITC']).font = { bold: true, size: 12 };
    sheet.addRow(['Details', 'Integrated Tax', 'Central Tax', 'State/UT Tax', 'Cess']).font = { bold: true };

    sheet.addRow(['(A) ITC Available (whether in full or part)']).font = { italic: true };
    sheet.addRow(['(1) Import of goods', table4.table4A.imports.igst, '', '', table4.table4A.imports.cess]);
    sheet.addRow(['(2) Import of services', table4.table4A.importServices.igst, '', '', table4.table4A.importServices.cess]);
    sheet.addRow(['(3) Inward supplies liable to reverse charge', table4.table4A.reverseCharge.igst, table4.table4A.reverseCharge.cgst, table4.table4A.reverseCharge.sgst, table4.table4A.reverseCharge.cess]);
    sheet.addRow(['(4) Inward supplies from ISD', table4.table4A.isd.igst, table4.table4A.isd.cgst, table4.table4A.isd.sgst, table4.table4A.isd.cess]);
    sheet.addRow(['(5) All other ITC', table4.table4A.others.igst, table4.table4A.others.cgst, table4.table4A.others.sgst, table4.table4A.others.cess]);
    sheet.addRow(['Total (A)', table4.table4A_total.igst, table4.table4A_total.cgst, table4.table4A_total.sgst, table4.table4A_total.cess]).font = { bold: true };

    sheet.addRow([]);
    sheet.addRow(['(B) ITC Reversed']).font = { italic: true };
    sheet.addRow(['(1) As per rules 38, 42 & 43 and section 17(5)', table4.table4B.rules.igst, table4.table4B.rules.cgst, table4.table4B.rules.sgst, table4.table4B.rules.cess]);
    sheet.addRow(['(2) Others', table4.table4B.others.igst, table4.table4B.others.cgst, table4.table4B.others.sgst, table4.table4B.others.cess]);
    sheet.addRow(['Total (B)', table4.table4B_total.igst, table4.table4B_total.cgst, table4.table4B_total.sgst, table4.table4B_total.cess]).font = { bold: true };

    sheet.addRow(['(C) Net ITC Available (A - B)', table4.table4C.igst, table4.table4C.cgst, table4.table4C.sgst, table4.table4C.cess]).font = { bold: true };

    sheet.addRow([]);
    sheet.addRow(['Summary: Net Tax Liability']).font = { bold: true, size: 12 };
    sheet.addRow(['IGST', 'CGST', 'SGST', 'Cess', 'Total Payable']).font = { bold: true };
    sheet.addRow([netTaxLiability.igst, netTaxLiability.cgst, netTaxLiability.sgst, netTaxLiability.cess, netTaxLiability.total]);

    sheet.columns.forEach(col => col.width = 40);
    sheet.eachRow(r => r.eachCell(c => {
        if (typeof c.value === 'number') c.numFmt = '₹#,##0.00';
    }));

    // Save the workbook
    const result = await dialog.showSaveDialog({
        title: 'Save GSTR-3B Excel Report',
        defaultPath: `GSTR3B_${Date.now()}.xlsx`,
        filters: [{ name: 'Excel Files', extensions: ['xlsx'] }]
    });

    if (!result.canceled && result.filePath) {
        await workbook.xlsx.writeFile(result.filePath);
        return { success: true, path: result.filePath };
    }
    return { success: false };
}

async function exportHSNSummaryExcel(data, dialog) {
    const ExcelJS = require('exceljs');
    const { b2bSummary, b2cSummary, period } = data;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'CoreG1 Management System';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('HSN Summary');
    const headers = ['HSN', 'Description', 'UQC', 'Total Qty', 'Taxable Value', 'Tax Rate', 'CGST', 'SGST', 'IGST', 'Cess'];
    sheet.getRow(1).values = headers;
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF70AD47' } };

    const addHSNRows = (summaryData) => {
        summaryData.forEach(row => {
            sheet.addRow([
                row.hsn_code, row.description, row.uqc, row.total_quantity,
                row.taxable_value, row.tax_rate, row.cgst, row.sgst, row.igst, row.cess
            ]);
        });
    };

    if (b2bSummary.length > 0) {
        sheet.addRow(['B2B Supplies']).font = { bold: true };
        addHSNRows(b2bSummary);
    }

    if (b2cSummary.length > 0) {
        sheet.addRow([]);
        sheet.addRow(['B2C Supplies']).font = { bold: true };
        addHSNRows(b2cSummary);
    }

    sheet.columns.forEach(col => col.width = 15);
    sheet.eachRow(r => r.eachCell(c => {
        if (typeof c.value === 'number' && c.address.match(/[EFGHIJ]/)) c.numFmt = '₹#,##0.00';
    }));

    const result = await dialog.showSaveDialog({
        title: 'Save HSN Summary Excel Report',
        defaultPath: `HSN_Summary_${Date.now()}.xlsx`,
        filters: [{ name: 'Excel Files', extensions: ['xlsx'] }]
    });

    if (!result.canceled && result.filePath) {
        await workbook.xlsx.writeFile(result.filePath);
        return { success: true, path: result.filePath };
    }
    return { success: false };
}

module.exports = {
    exportSalesExcel,
    exportGSTR1Excel,
    exportGSTR3BExcel,
    exportHSNSummaryExcel
};
