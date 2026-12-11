import { randomInt, randomUUID } from 'node:crypto';
import { JOIN_CODE_ALPHABET, JOIN_CODE_LENGTH } from '@piso/shared';

export const newId = (): string => randomUUID();

/** Codigo de union criptograficamente aleatorio (8 de 31 simbolos ≈ 8·10^11 combinaciones). */
export function generateJoinCode(): string {
  let code = '';
  for (let i = 0; i < JOIN_CODE_LENGTH; i++) {
    code += JOIN_CODE_ALPHABET[randomInt(JOIN_CODE_ALPHABET.length)];
  }
  return code;
}

export { normalizeName } from '@piso/shared';
