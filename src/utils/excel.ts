import * as XLSX from 'xlsx';

export function downloadAsExcel(data: any[], filename: string) {
    if (!data || !data.length) return;

    // 1. Convert JSON to Worksheet
    const worksheet = XLSX.utils.json_to_sheet(data);

    // 2. Create Workbook and append sheet
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Data Produk");

    // 3. Write file (triggers download in browser)
    XLSX.writeFile(workbook, `${filename}.xlsx`);
}
