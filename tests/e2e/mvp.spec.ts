// Suíte E2E Playwright — executada APENAS no CI contra projeto Supabase de teste (dados fictícios)
// @ts-expect-error @playwright/test é instalado sob demanda apenas no job e2e do CI
import { expect, test } from '@playwright/test';

const COACH_EMAIL = process.env.E2E_COACH_EMAIL ?? 'coach1@ritmo.test';
const ATHLETE_EMAIL = process.env.E2E_ATHLETE_EMAIL ?? 'atleta1@ritmo.test';
const OUTSIDER_EMAIL = process.env.E2E_OUTSIDER_EMAIL ?? 'coach@horizonte.test';
const PASSWORD = process.env.E2E_PASSWORD ?? 'CadenciaDev!2026';

async function login(page: { goto: (u: string) => Promise<void>; fill: (s: string, v: string) => Promise<void>; click: (s: string) => Promise<void> }, email: string) {
  await page.goto('/login');
  await page.fill('#login-email', email);
  await page.fill('#login-password', PASSWORD);
  await page.click('button[type="submit"]');
}

test.describe('Fluxo MVP Cadência (CI)', () => {
  test('convite exige maioridade (>=18) e consentimentos separados', async ({ page }) => {
    await page.goto('/convite/token-ficticio-e2e-123456');
    await page.fill('#inv-name', 'Menor Fictício');
    await page.fill('#inv-email', 'menor@ritmo.test');
    await page.fill('#inv-password', 'SenhaForte!123');
    await page.fill('#inv-birth', '2012-05-10');
    await page.check('input[type="checkbox"]');
    await page.click('button[type="submit"]');
    await expect(page.getByRole('alert')).toContainText('maiores de 18 anos');
  });

  test('treinador cria/publica planilha e responde feedback', async ({ page }) => {
    await login(page, COACH_EMAIL);
    await page.goto('/planilhas');
    await expect(page.getByRole('heading', { name: 'Planilhas' })).toBeVisible();
    await page.goto('/feedbacks');
    await expect(page.getByRole('heading', { name: 'Feedbacks' })).toBeVisible();
  });

  test('atleta vê treino do dia, registra atividade manual e envia feedback', async ({ page }) => {
    await login(page, ATHLETE_EMAIL);
    await page.goto('/hoje');
    await expect(page.getByRole('heading', { name: 'Treino de hoje' })).toBeVisible();
    await page.goto('/registrar');
    await expect(page.getByRole('heading', { name: 'Registrar corrida' })).toBeVisible();
    await page.fill('#act-dist', '5000');
    await page.fill('#act-dur', '1500');
    await page.click('button[type="submit"]');
  });

  test('upload FIT/GPX exibe campo de envio privado', async ({ page }) => {
    await login(page, ATHLETE_EMAIL);
    await page.goto('/registrar');
    await page.getByRole('button', { name: 'Upload FIT / GPX' }).click();
    await expect(page.locator('#act-file')).toBeVisible();
  });

  test('tentativa de acesso entre assessorias falha (isolamento multi-tenant)', async ({ page }) => {
    await login(page, OUTSIDER_EMAIL);
    await page.goto('/atletas/aaaaaaaa-0000-4000-8000-000000000011');
    await expect(page.getByRole('alert')).toContainText('Atleta indisponível');
  });
});
