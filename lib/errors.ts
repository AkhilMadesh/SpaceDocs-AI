// Turns Supabase and network errors into short, friendly messages.

export function friendlyError(message: string): string {
  const text = (message ?? '').toLowerCase();
  if (!text) return 'Something went wrong. Please try again.';

  if (text.includes('invalid login credentials')) return 'The email or password is not correct.';
  if (text.includes('email not confirmed')) return 'Please confirm your email first. Check your inbox for the link.';
  if (text.includes('already registered') || text.includes('already exists')) {
    return 'This email is already registered. Try to sign in instead.';
  }
  if (text.includes('password should be') || text.includes('weak password') || text.includes('password is too short')) {
    return 'The password is too weak. Use at least 6 characters.';
  }
  if (text.includes('same password') || text.includes('should be different')) {
    return 'The new password must be different from the old one.';
  }
  if (text.includes('rate limit') || text.includes('too many requests')) {
    return 'Too many tries. Wait a minute and try again.';
  }
  if (text.includes('invalid email') || text.includes('unable to validate email')) {
    return 'Please enter a valid email address.';
  }
  if (text.includes('expired') || text.includes('invalid token') || text.includes('otp')) {
    return 'This link is no longer valid. Request a new one and try again.';
  }
  if (text.includes('provider is not enabled') || text.includes('unsupported provider')) {
    return 'This sign-in option is not turned on yet. Use email and password for now.';
  }
  if (text.includes('failed to fetch') || text.includes('fetch failed') || text.includes('network')) {
    return 'Cannot reach the server. Check your internet connection and try again.';
  }
  return 'Something went wrong. Please try again.';
}
