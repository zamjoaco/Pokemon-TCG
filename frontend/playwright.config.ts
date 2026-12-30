import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..');
const envFile = join(root, '.env');
const ci = !!process.env['CI'];
const mvnw = process.platform === 'win32' ? '.\\mvnw.cmd' : './mvnw';

// The backend reads the credentials of the data services from the environment.
if (existsSync(envFile)) process.loadEnvFile(envFile);
const env = process.env;
// The same Java that `mvnw` builds with; the one on PATH may be another version.
const javaHome = env['JAVA_HOME'];
const java = javaHome ? `"${join(javaHome, 'bin', 'java')}"` : 'java';

export default defineConfig({
  testDir: './e2e',
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4200',
    trace: 'retain-on-failure',
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      name: 'backend',
      // The jar and not `spring-boot:run`, which with `-am` would also try to run the engine.
      // The wildcard class path keeps the version of the jar out of here; `clean` makes sure it is
      // the only jar there, so an older one can't be loaded instead.
      command:
        `${mvnw} -B -q -pl backend/app -am -Dmaven.test.skip=true clean package && ` +
        `${java} -cp "backend/app/target/*" org.springframework.boot.loader.launch.JarLauncher`,
      cwd: root,
      // `app` has no data source of its own yet; the defaults are the ones of `.env.example`.
      env: {
        SPRING_DATASOURCE_URL: `jdbc:postgresql://127.0.0.1:${env['POSTGRES_PORT'] ?? 5432}/${env['POSTGRES_DB'] ?? 'pokeduelist'}`,
        SPRING_DATASOURCE_USERNAME: env['POSTGRES_USER'] ?? 'pokeduelist',
        SPRING_DATASOURCE_PASSWORD: env['POSTGRES_PASSWORD'] ?? 'change-me',
        LOGGING_LEVEL_ROOT: 'warn',
      },
      stdout: 'pipe',
      url: 'http://localhost:8081/api/cards?ids=xy1-1',
      timeout: 300_000,
      reuseExistingServer: !ci,
    },
    {
      name: 'frontend',
      command: 'npm start',
      url: 'http://localhost:4200',
      timeout: 120_000,
      reuseExistingServer: !ci,
    },
  ],
});
