const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function gmailEmailError(value: string): string {
  const email = value.trim()
  if (!emailPattern.test(email)) return 'Email không đúng định dạng'
  return email.toLowerCase().endsWith('@gmail.com') ? '' : 'Chỉ chấp nhận địa chỉ email @gmail.com'
}
