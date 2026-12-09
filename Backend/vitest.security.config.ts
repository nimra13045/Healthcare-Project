import { defineConfig } from 'vitest/config';

// Deliberately excludes AppModule/e2e and disables Vite environment-file loading.
export default defineConfig({
  envDir: false,
  test: {
    globals: true,
    include: ['src/database/application-activation.spec.ts', 'src/admin/admin-metrics.spec.ts', 'src/database/rehearsal-policy.spec.ts', 'src/internships/*.spec.ts', 'src/security/security.spec.ts', 'src/auth/auth.service.spec.ts', 'src/auth/auth.session.spec.ts', 'src/auth/registration-name.spec.ts', 'src/doctors/doctor-profile.spec.ts', 'src/database/dev-safety.spec.ts', 'src/database/local-browser.spec.ts', 'src/appointments/sprint2.spec.ts'],
    setupFiles: ['test/security.setup.ts'],
  },
});
