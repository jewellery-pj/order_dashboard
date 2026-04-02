import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const apiFetch = async (...args: Parameters<typeof fetch>) => {
  return fetch(...args);
};

const GRAMS_PER_KYAT = 16.329;

export const formatWeight = (gram: number, unit: 'gram' | 'kpy') => {
  if (unit === 'gram') return gram.toFixed(3) + ' g';
  
  const kyat = Math.floor(gram / GRAMS_PER_KYAT);
  const remainingGramAfterKyat = gram % GRAMS_PER_KYAT;
  
  const pae = Math.floor(remainingGramAfterKyat / (GRAMS_PER_KYAT / 16));
  const remainingGramAfterPae = remainingGramAfterKyat % (GRAMS_PER_KYAT / 16);
  
  const yway = remainingGramAfterPae / (GRAMS_PER_KYAT / 128);
  
  return `${kyat}K ${pae}P ${yway.toFixed(1)}Y`;
};
