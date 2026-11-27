export function formatCurrency(amount, currency = 'CRC') {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('es-CR', {
    style: 'currency',
    currency: currency === 'USD' ? 'USD' : 'CRC',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatNumber(amount, decimals = 2) {
  return new Intl.NumberFormat('es-CR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(amount || 0));
}

export function formatDateCR(dateValue) {
  if (!dateValue) return '-';
  return new Intl.DateTimeFormat('es-CR', {
    dateStyle: 'short',
  }).format(new Date(dateValue));
}
