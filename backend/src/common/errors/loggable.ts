/**
 * What may be written to the log about an unexpected error (SECURITY.md 12).
 * Prisma puts the values being saved into its messages: phone numbers, names, chat text. For those
 * errors only the kind, the code and the place in the code are kept.
 */
export function loggable(error: unknown): { name: string; code?: string; message?: string; at: string[] } {
  if (!(error instanceof Error)) return { name: 'unknown', at: [] };
  const code = (error as { code?: unknown }).code;
  return {
    name: error.name,
    ...(typeof code === 'string' && { code }),
    ...(!error.name.startsWith('PrismaClient') && { message: error.message }),
    // The stack begins with the message, so only its "at ..." lines are used.
    at: (error.stack ?? '')
      .replace(`${error.name}: ${error.message}`, '')
      .replace(error.message, '')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^at .*:\d+:\d+\)?$/.test(l)),
  };
}
