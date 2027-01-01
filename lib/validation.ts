// Shared input rules. The Edge Functions keep their own copy because they are
// deployed as single files from the Supabase dashboard.

export const ALLOWED_LANGUAGES = [
  'Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Russian',
  'Chinese (Simplified)', 'Japanese', 'Korean', 'Arabic', 'Hindi', 'Dutch',
  'Swedish', 'Turkish', 'Polish', 'Greek',
] as const;

export const MAX_MESSAGE_LENGTH = 4000;
export const MIN_PASSWORD_LENGTH = 6;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

/** Returns a short error message, or '' when the email is good. */
export function validateEmail(value: string): string {
  if (!value.trim()) return 'Email is required.';
  if (!isValidEmail(value)) return 'Please enter a valid email address.';
  return '';
}

/** Returns a short error message, or '' when the password is good. */
export function validatePassword(value: string): string {
  if (!value) return 'Password is required.';
  if (value.length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  return '';
}

export function isAllowedLanguage(value: string): boolean {
  return (ALLOWED_LANGUAGES as readonly string[]).includes(value);
}

export function isValidChatMessage(value: string): boolean {
  const length = value.trim().length;
  return length > 0 && value.length <= MAX_MESSAGE_LENGTH;
}

export function isAllowedHistoryRole(role: string): boolean {
  return role === 'user' || role === 'assistant';
}
