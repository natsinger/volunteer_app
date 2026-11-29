// Israeli phone number validation and normalization.
//
// Used at first-time registration so every volunteer record holds a number the
// workshop manager can actually dial (and that a future WhatsApp integration can
// address). Numbers are stored in one canonical local form: digits only,
// leading 0, no separators — e.g. "0521234567".

/** Mobile (05X) and VoIP (07X) numbers: 0 + 9 digits. */
const TEN_DIGIT_PATTERN = /^0[57]\d{8}$/;

/** Landlines: area code 02/03/04/08/09 + 7 digits. */
const LANDLINE_PATTERN = /^0[23489]\d{7}$/;

/**
 * Normalize an Israeli phone number to its canonical local form.
 *
 * Accepts spaces, dashes, dots and parentheses as separators, and the
 * international prefix in any of the forms "+972", "972" or "00972".
 *
 * @param input Raw text typed by the user.
 * @returns The canonical number (e.g. "0521234567"), or null when the input is
 *   not a valid Israeli phone number.
 */
export const normalizeIsraeliPhone = (input: string): string | null => {
  const compact = (input || '').replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(compact)) return null;

  const international = compact.match(/^(?:\+|00)?972(\d+)$/);
  // "+972 52..." and "+972 052..." are both written in practice
  const local = international ? `0${international[1].replace(/^0/, '')}` : compact;

  return TEN_DIGIT_PATTERN.test(local) || LANDLINE_PATTERN.test(local) ? local : null;
};
