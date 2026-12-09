// Never include driver messages, query text/parameters, stack or connection details.
export function safeDatabaseDiagnostic(operation: string, error: unknown) {
  const value = error as { name?: unknown; code?: unknown } | null;
  const types = ['Error', 'TypeError', 'RangeError', 'QueryFailedError', 'AssertionError'];
  return {
    operation,
    errorType: typeof value?.name === 'string' && types.includes(value.name) ? value.name : 'Error',
    sqlstate: typeof value?.code === 'string' && /^[0-9A-Z]{5}$/.test(value.code) ? value.code : null,
  };
}
