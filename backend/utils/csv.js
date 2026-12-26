function flattenObject(obj, prefix = '', result = {}) {
  for (const [key, value] of Object.entries(obj || {})) {
    if (key === 'password' || key === '__v') continue;
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
      if (typeof value.toHexString === 'function') {
        result[fullKey] = value.toHexString();
      } else {
        flattenObject(value, fullKey, result);
      }
    } else if (Array.isArray(value)) {
      result[fullKey] = value
        .map((item) => (typeof item === 'object' ? JSON.stringify(item) : String(item)))
        .join('; ');
    } else if (value instanceof Date) {
      result[fullKey] = value.toISOString();
    } else {
      result[fullKey] = value ?? '';
    }
  }
  return result;
}

function escapeCsvCell(value) {
  let str = String(value ?? '');
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function documentsToCsv(docs) {
  if (!Array.isArray(docs) || docs.length === 0) {
    return '';
  }
  const flattened = docs.map((doc) => flattenObject(typeof doc.toObject === 'function' ? doc.toObject() : doc));
  const headers = [...new Set(flattened.flatMap((row) => Object.keys(row)))];
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...flattened.map((row) => headers.map((header) => escapeCsvCell(row[header])).join(',')),
  ];
  return lines.join('\r\n');
}
