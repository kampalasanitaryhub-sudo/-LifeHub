// Shared utilities, currencies, CSV/Blob helpers, and image resizer for Business Tools

export interface CurrencyDescriptor {
  code: string;
  symbol: string;
  name: string;
}

export const WORLD_CURRENCIES: CurrencyDescriptor[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'UGX', symbol: 'UGX ', name: 'Ugandan Shilling' },
  { code: 'KES', symbol: 'KES ', name: 'Kenyan Shilling' },
  { code: 'TZS', symbol: 'TZS ', name: 'Tanzanian Shilling' },
  { code: 'NGN', symbol: 'NGN ', name: 'Nigerian Naira' },
  { code: 'ZAR', symbol: 'R ', name: 'South African Rand' },
  { code: 'GHS', symbol: 'GHS ', name: 'Ghanaian Cedi' },
  { code: 'INR', symbol: 'INR ', name: 'Indian Rupee' },
  { code: 'AED', symbol: 'AED ', name: 'UAE Dirham' },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'RWF', symbol: 'RWF ', name: 'Rwandan Franc' },
  { code: 'ZMW', symbol: 'ZMW ', name: 'Zambian Kwacha' },
  { code: 'ETB', symbol: 'ETB ', name: 'Ethiopian Birr' },
  { code: 'EGP', symbol: 'EGP ', name: 'Egyptian Pound' },
  { code: 'MAD', symbol: 'MAD ', name: 'Moroccan Dirham' },
  { code: 'CHF', symbol: 'CHF ', name: 'Swiss Franc' },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan' },
  { code: 'HKD', symbol: 'HK$', name: 'Hong Kong Dollar' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
  { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar' },
  { code: 'SAR', symbol: 'SAR ', name: 'Saudi Riyal' },
  { code: 'QAR', symbol: 'QAR ', name: 'Qatari Riyal' },
  { code: 'SEK', symbol: 'SEK ', name: 'Swedish Krona' },
  { code: 'NOK', symbol: 'NOK ', name: 'Norwegian Krone' },
  { code: 'DKK', symbol: 'DKK ', name: 'Danish Krone' },
  { code: 'PLN', symbol: 'PLN ', name: 'Polish Zloty' },
  { code: 'TRY', symbol: 'TRY ', name: 'Turkish Lira' },
  { code: 'BRL', symbol: 'R$ ', name: 'Brazilian Real' },
  { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso' },
  { code: 'PHP', symbol: 'PHP ', name: 'Philippine Peso' },
  { code: 'MYR', symbol: 'MYR ', name: 'Malaysian Ringgit' },
  { code: 'IDR', symbol: 'IDR ', name: 'Indonesian Rupiah' },
  { code: 'THB', symbol: 'THB ', name: 'Thai Baht' },
  { code: 'KRW', symbol: 'KRW ', name: 'South Korean Won' },
  { code: 'PKR', symbol: 'PKR ', name: 'Pakistani Rupee' },
  { code: 'BDT', symbol: 'BDT ', name: 'Bangladeshi Taka' },
];

export function getCurrencyPrefix(code: string): string {
  return WORLD_CURRENCIES.find((c) => c.code === code)?.symbol ?? `${code} `;
}

export function formatMoney(amount: number, currencyCode: string): string {
  const prefix = getCurrencyPrefix(currencyCode);
  const abs = Math.abs(amount);
  const decimals = currencyCode === 'UGX' || currencyCode === 'JPY' || currencyCode === 'KRW' ? 0 : 2;
  const formatted = abs.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${amount < 0 ? '-' : ''}${prefix}${formatted}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadText(
  content: string,
  filename: string,
  mime = 'text/plain;charset=utf-8'
): void {
  downloadBlob(new Blob([content], { type: mime }), filename);
}

export function csvEscape(value: string | number | boolean): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(headers: string[], rows: Array<Array<string | number | boolean>>): string {
  const lines = [headers.map(csvEscape).join(',')];
  for (const row of rows) {
    lines.push(row.map(csvEscape).join(','));
  }
  return lines.join('\n');
}

export async function readImageAsLogoDataUrl(file: File, maxDim = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid or unsupported image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        // PNG preserves transparency for logos and guarantees pdf-lib embedPng compatibility
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
