declare module "node:test" {
  export function test(name: string, fn: () => void | Promise<void>): void;
  export function beforeEach(fn: () => void | Promise<void>): void;
  export function afterEach(fn: () => void | Promise<void>): void;
  export default test;
}
declare module "node:assert/strict" {
  const assert: any;
  export default assert;
}
declare module "node:fs" {
  export const readFileSync: any;
  export const existsSync: any;
  export const readdirSync: any;
  export const statSync: any;
  const fs: any;
  export default fs;
}
declare module "node:path" {
  export const resolve: any;
  export const join: any;
  export const dirname: any;
  export const basename: any;
  const path: any;
  export default path;
}
declare module "node:url" {
  export function fileURLToPath(url: string | URL): string;
}
declare const process: { cwd: () => string; env: Record<string, string | undefined>; exit: (code?: number) => never };
