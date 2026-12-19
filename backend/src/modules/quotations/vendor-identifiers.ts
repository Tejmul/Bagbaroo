import { maskContacts } from '../../common/masking/masking.js';

export interface VendorIdentity {
  companyName: string;
  contactPerson: string;
  contactPhone: string;
  email: string;
}

const flat = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');
const digits = (s: string) => s.normalize('NFKC').replace(/\D/g, '');

/** What in a quotation could tell the user who the vendor is. The admin must confirm before such a quotation is sent. */
export function findVendorIdentifiers(text: string, vendors: VendorIdentity[]): string[] {
  const found = new Set<string>();
  const body = flat(text);
  const numbers = digits(text);
  for (const v of vendors) {
    for (const value of [v.companyName, v.contactPerson, v.email])
      if (value.trim().length >= 3 && body.includes(flat(value.trim()))) found.add(value.trim());
    const phone = digits(v.contactPhone).slice(-10);
    if (phone.length >= 8 && numbers.includes(phone)) found.add(v.contactPhone);
  }
  const LABEL = {
    phone: 'a phone number',
    email: 'an email address',
    link: 'a web address',
    handle: 'a social media name',
  };
  for (const kind of maskContacts(text).kinds) found.add(LABEL[kind]);
  return [...found];
}
