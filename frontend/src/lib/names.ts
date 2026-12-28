/** The same rules as the server's PersonName and CityName: letters of any script, no digits or symbols. */
export const isPersonName = (text: string) => /^\p{L}[\p{L}\p{M} .'’-]{1,79}$/u.test(text.trim());
export const isCity = (text: string) => /^\p{L}[\p{L}\p{M} .,'’()/-]{1,79}$/u.test(text.trim());
