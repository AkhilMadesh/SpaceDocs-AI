import { describe, it, expect } from 'vitest';
import {
  isValidEmail,
  validateEmail,
  validatePassword,
  isAllowedLanguage,
  isValidChatMessage,
  isAllowedHistoryRole,
  ALLOWED_LANGUAGES,
  MAX_MESSAGE_LENGTH,
} from '../../lib/validation';

describe('email validation', () => {
  it('accepts a normal email', () => {
    expect(isValidEmail('student@example.com')).toBe(true);
    expect(validateEmail('student@example.com')).toBe('');
  });

  it('rejects empty and broken emails', () => {
    expect(validateEmail('')).toBe('Email is required.');
    expect(isValidEmail('not-an-email')).toBe(false);
    expect(isValidEmail('a@b')).toBe(false);
    expect(isValidEmail('a b@example.com')).toBe(false);
  });
});

describe('password validation', () => {
  it('needs at least six characters', () => {
    expect(validatePassword('')).toBe('Password is required.');
    expect(validatePassword('12345')).not.toBe('');
    expect(validatePassword('123456')).toBe('');
  });
});

describe('chat input validation', () => {
  it('accepts only the supported languages', () => {
    expect(ALLOWED_LANGUAGES).toHaveLength(16);
    expect(isAllowedLanguage('Spanish')).toBe(true);
    expect(isAllowedLanguage('Klingon')).toBe(false);
  });

  it('checks message length', () => {
    expect(isValidChatMessage('')).toBe(false);
    expect(isValidChatMessage('   ')).toBe(false);
    expect(isValidChatMessage('Hello')).toBe(true);
    expect(isValidChatMessage('a'.repeat(MAX_MESSAGE_LENGTH))).toBe(true);
    expect(isValidChatMessage('a'.repeat(MAX_MESSAGE_LENGTH + 1))).toBe(false);
  });

  it('allows only user and assistant history roles', () => {
    expect(isAllowedHistoryRole('user')).toBe(true);
    expect(isAllowedHistoryRole('assistant')).toBe(true);
    expect(isAllowedHistoryRole('system')).toBe(false);
    expect(isAllowedHistoryRole('tool')).toBe(false);
  });
});
