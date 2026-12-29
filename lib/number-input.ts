/** Display commas without converting through Number (POINT may exceed safe integers). */
export function formatNumberInput(raw: string) {
  const [whole, fraction] = raw.split('.');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction === undefined ? '' : '.' + fraction);
}

export function parseNumberInput(display: string, decimals = 0, maxDigits = 19): string | null {
  const raw = display.replace(/[,\s]/g, '');
  if (!new RegExp(`^\\d{0,${maxDigits}}${decimals ? `(?:\\.\\d{0,${decimals}})?` : ''}$`).test(raw)) return null;
  return raw.startsWith('.') ? '0' + raw : raw;
}

export function numberInputError(raw: string, min?: string | number, max?: string | number, step?: string | number) {
  if (!raw) return '';
  if (!/^\d+(?:\.\d+)?$/.test(raw)) return 'Vui lòng nhập số đầy đủ.';
  const scale = Math.max(...[raw, min, max, step].map(value => String(value ?? '').split('.')[1]?.length ?? 0));
  const units = (value: string | number) => { const [whole, fraction = ''] = String(value).split('.'); return BigInt(whole) * 10n ** BigInt(scale) + BigInt(fraction.padEnd(scale, '0') || '0'); };
  const value = units(raw);
  if (min !== undefined && value < units(min)) return `Giá trị tối thiểu là ${formatNumberInput(String(min))}.`;
  if (max !== undefined && value > units(max)) return `Giá trị tối đa là ${formatNumberInput(String(max))}.`;
  if (step !== undefined && units(step) > 0n && (value - units(min ?? 0)) % units(step)) return `Nhập theo bước ${formatNumberInput(String(step))}.`;
  return '';
}
