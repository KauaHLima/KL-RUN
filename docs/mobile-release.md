# Checklist de Publicação Mobile (iOS e Android) — Cadência

## 1. Contas e credenciais das lojas
- [ ] **Apple Developer Program** (US\$ 99/ano) ativo com Bundle ID `app.cadencia.mobile` e chave APNs configurada no EAS.
- [ ] **Google Play Console** (taxa única US\$ 25) ativo com Package `app.cadencia.mobile` e credencial FCM v1 configurada no EAS.
- [ ] Conta **Expo / EAS** vinculada ao repositório (`npx eas-cli login` e `npx eas-cli project:init`).

## 2. Declaração de Dados de Saúde e Privacidade nas Lojas
- [ ] **App Store Connect (App Privacy):** declarar coleta de Saúde e Fitness (anamnese, feedbacks e métricas de corrida), vinculada à identidade do usuário, **sem** rastreamento para publicidade (ATT não exigido).
- [ ] **Google Play Console (Data Safety + Health Apps):** declarar dados de saúde com criptografia em trânsito, finalidade exclusiva de treinamento esportivo e link público para `/privacidade` e exclusão de conta (RF-24).

## 3. ECA Digital / Sinal de Idade do Sistema Operacional (RF-28)
- [ ] Declarar classificação etária coerente com `MINORS_ENABLED`:
  - Enquanto `MINORS_ENABLED=false`: aplicativo voltado a maiores de 18 anos (`18+` / adultos), bloqueado pela data de nascimento no servidor.
  - Quando `MINORS_ENABLED=true` (pós-revisão jurídica): integrar leitura do sinal de faixa etária do SO (Apple Declared Age Range API / Google Play Age Signals quando disponíveis) somada à verificação do responsável legal (`verified_at`).

## 4. Build na nuvem via EAS (NUNCA compilar Android/iOS localmente)
Rodar a partir de `apps/mobile` (sem emulador nem Xcode/Android Studio local):
```powershell
cd apps\mobile
npx eas-cli build --profile preview --platform all
# Após validação em dispositivo físico (TestFlight / Internal Testing):
npx eas-cli build --profile production --platform all
npx eas-cli submit --platform all
```
