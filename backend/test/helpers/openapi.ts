import type { Method, TestApp } from './app.js';

export interface Operation {
  method: Method;
  /** Without the /api/v1 prefix, with {names} for path parameters. */
  path: string;
  key: string;
  params: string[];
  bodyFields: string[] | null;
}

/** Every operation the running app offers, read from the same document the frontend is generated from. */
export function operations(app: TestApp): Operation[] {
  const doc = app.openApi();
  const schemas = doc.components?.schemas as Record<string, { properties?: object }>;
  return Object.entries(doc.paths).flatMap(([full, item]) =>
    Object.entries(
      item as Record<string, { requestBody?: { content: Record<string, { schema: { $ref?: string } }> } }>,
    ).map(([method, op]) => {
      const path = full.replace('/api/v1', '');
      const ref = op.requestBody?.content['application/json']?.schema.$ref?.split('/').pop();
      return {
        method: method as Method,
        path,
        key: `${method.toUpperCase()} ${path}`,
        params: [...path.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!),
        bodyFields: op.requestBody ? Object.keys((ref && schemas[ref]?.properties) || {}) : null,
      };
    }),
  );
}
