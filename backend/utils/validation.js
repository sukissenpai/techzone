export function requiredString(value, fieldName, minLength = 1) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length < minLength) throw new Error(`Trường ${fieldName} là bắt buộc.`);
  return text;
}

export function positiveNumber(value, fieldName) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) throw new Error(`${fieldName} không hợp lệ.`);
  return number;
}
