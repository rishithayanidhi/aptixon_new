export const INFOTECH_MIN_AGE = 18;
export const INFOTECH_MAX_AGE = 100;

export function validateInfotechEmail(value: string): string | null {
  const email = value.trim();

  if (!email) {
    return "Email address is required.";
  }

  if (email.length > 255) {
    return "Email address must not exceed 255 characters.";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return "Enter a valid email address.";
  }

  return null;
}

export function validateInfotechAge(value: string): string | null {
  if (!value.trim()) {
    return "Age is required.";
  }

  if (!/^\d+$/.test(value)) {
    return "Enter a whole-number age without letters or special characters.";
  }

  const age = Number(value);
  if (!Number.isInteger(age) || age === 0) {
    return "Age must be a positive whole number.";
  }

  if (age < INFOTECH_MIN_AGE || age > INFOTECH_MAX_AGE) {
    return `Age must be between ${INFOTECH_MIN_AGE} and ${INFOTECH_MAX_AGE}.`;
  }

  return null;
}

export function validateInfotechMobile(value: string): string | null {
  if (!value.trim()) {
    return "Mobile number is required.";
  }

  if (!/^(\+)?\d+$/.test(value)) {
    return "Enter digits only. A leading + is allowed for country codes.";
  }

  const digits = value.replace(/^\+/, "");
  if (/^0+$/.test(digits)) {
    return "Mobile number cannot contain only zeros.";
  }

  if (value.startsWith("+")) {
    if (digits.length < 8 || digits.length > 15) {
      return "Country-code mobile numbers must contain 8 to 15 digits.";
    }
  } else if (digits.length < 10 || digits.length > 15) {
    return "Mobile numbers must contain 10 to 15 digits.";
  }

  return null;
}

export function isValidCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function getLocalTodayIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function validateInfotechEventDate(
  value: string,
  today = getLocalTodayIsoDate(),
): string | null {
  if (!value.trim()) {
    return "Event date is required.";
  }

  if (!isValidCalendarDate(value)) {
    return "Enter a valid event date.";
  }

  if (value < today) {
    return "Please select today or a future event date.";
  }

  return null;
}
