import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge conditional Tailwind classes without conflict duplication. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
