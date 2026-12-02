import bcrypt from "bcryptjs";

const ROUNDS = 10;

/** A partner PIN is 4 to 6 digits: short enough for staff to type on a member's phone. */
export function isValidPin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

export function hashPin(pin: string): Promise<string> {
  return bcrypt.hash(pin, ROUNDS);
}

export function verifyPin(pin: string, hash: string): Promise<boolean> {
  return isValidPin(pin) ? bcrypt.compare(pin, hash) : Promise.resolve(false);
}
