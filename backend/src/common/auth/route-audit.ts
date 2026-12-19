import { RequestMethod, type INestApplication } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { ModulesContainer } from '@nestjs/core';
import type { Role } from './actor.js';
import { IS_PUBLIC, ROLES } from './decorators.js';

export interface RouteInfo {
  method: string;
  path: string;
  handler: string;
  isPublic: boolean;
  roles: Role[];
}

const asList = (v: unknown): string[] => (Array.isArray(v) ? v : [v ?? '']) as string[];
const join = (...parts: string[]) => `/${parts.join('/')}`.replace(/\/+/g, '/').replace(/(.)\/$/, '$1');

export function listRoutes(app: INestApplication): RouteInfo[] {
  const routes: RouteInfo[] = [];
  for (const module of app.get(ModulesContainer).values()) {
    for (const { metatype } of module.controllers.values()) {
      if (!metatype) continue;
      const proto = (metatype as { prototype: Record<string, unknown> }).prototype;
      for (const name of Object.getOwnPropertyNames(proto)) {
        const fn = proto[name];
        if (typeof fn !== 'function' || name === 'constructor') continue;
        const method = Reflect.getMetadata(METHOD_METADATA, fn) as RequestMethod | undefined;
        if (method === undefined) continue;
        for (const base of asList(Reflect.getMetadata(PATH_METADATA, metatype)))
          for (const sub of asList(Reflect.getMetadata(PATH_METADATA, fn)))
            routes.push({
              method: RequestMethod[method],
              path: join(base, sub),
              handler: `${(metatype as { name: string }).name}.${name}`,
              isPublic: Boolean(Reflect.getMetadata(IS_PUBLIC, fn) ?? Reflect.getMetadata(IS_PUBLIC, metatype)),
              roles: (Reflect.getMetadata(ROLES, fn) ?? Reflect.getMetadata(ROLES, metatype) ?? []) as Role[],
            });
      }
    }
  }
  return routes;
}

const EVERYONE: Role[] = ['admin', 'user', 'vendor'];
const EXPECTED: [prefix: string, access: 'public' | Role[]][] = [
  ['/public', 'public'],
  ['/auth', 'public'],
  ['/health', 'public'],
  ['/me', ['user']],
  ['/vendor', ['vendor']],
  ['/admin', ['admin']],
  ['/chats', EVERYONE],
  ['/notifications', EVERYONE],
  ['/files', EVERYONE],
];

/** The path prefix decides the role (SECURITY.md 2.5). Returns one line per route that disagrees. */
export function routeProblems(routes: RouteInfo[]): string[] {
  return routes.flatMap((r) => {
    const label = `${r.method} ${r.path} (${r.handler})`;
    if (!r.isPublic && r.roles.length === 0) return [`${label}: has neither @Public() nor @Roles()`];
    const rule = EXPECTED.find(([p]) => r.path === p || r.path.startsWith(`${p}/`));
    if (!rule) return [`${label}: is outside every known prefix`];
    const actual = r.isPublic ? 'public' : [...r.roles].sort().join(',');
    const expected = rule[1] === 'public' ? 'public' : [...rule[1]].sort().join(',');
    return actual === expected ? [] : [`${label}: is "${actual}" but its prefix requires "${expected}"`];
  });
}
