import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { Filter } from "bad-words";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// lib/utils.ts
export function fuzzyMatch(term: string, target: string): boolean {
  const s1 = term.toLowerCase().trim();
  const s2 = (target || '').toLowerCase().trim();
  if (s2.includes(s1)) return true;

  const distance = (a: string, b: string): number => {
    const matrix = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) matrix[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + cost);
      }
    }
    return matrix[a.length][b.length];
  };
  return distance(s1, s2) <= (s1.length > 5 ? 2 : 1);
}

export function safeRedirectPath(next: string | null | undefined, fallback = '/dashboard'): string {
  if (!next) return fallback;
  const decoded = decodeURIComponent(next);
  // Reject anything that isn't a plain relative path (no protocol, no double-slash)
  return /^\/[^/]/.test(decoded) ? decoded : fallback;
}

const filter = new Filter();
// Custom alphabet: Alphanumeric minus ambiguous characters (0, O, 1, I, L)
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function generateCleanCode(length = 5): string {
  let code = '';
  // 1. Generate random string
  for (let i = 0; i < length; i++) {
    code += ALPHABET.charAt(Math.floor(Math.random() * ALPHABET.length));
  }

  // 2. Check for profanity
  if (filter.isProfane(code)) {
    return generateCleanCode(length); // Recursive retry if "bad"
  }

  return code;
}
