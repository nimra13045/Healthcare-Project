export async function loadNestCore() {
  return await import('@nestjs/core');
}

export async function loadAppModule() {
  return await import('../src/app.module.js');
}