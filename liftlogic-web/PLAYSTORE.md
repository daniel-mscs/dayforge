# DayForge na Google Play: o que preencher

Respostas prontas para o Play Console. Conferir as telas do Console na hora, porque elas mudam.

## Links obrigatórios
- Política de privacidade: https://dayforge-web.vercel.app/privacidade
- Exclusão de conta (link na web): https://dayforge-web.vercel.app/excluir-conta
- No app: Perfil → Excluir minha conta.
- **Antes de publicar:** rodar `supabase/excluir_conta.sql` no Supabase (sem ele o botão de excluir dá erro).

## Ficha da loja
**Nome:** DayForge: treino, rotina e hábitos

**Descrição curta (até 80):**
Treino guiado, rotina, dieta, metas e finanças num app só. Forje seu dia.

**Descrição completa:**
O DayForge junta tudo o que você precisa para cuidar do seu dia num app só.

TREINO DE VERDADE
• Monte sua divisão (AB, ABC, ABCD, ABCDE) ou use treinos prontos
• Treino guiado: série por série, carga editável, timer de descanso e animação do exercício na tela
• Biblioteca com 478 exercícios animados
• Técnicas avançadas (drop-set, rest-pause, bi-set e mais)
• Histórico de cargas, recordes e estatísticas
• Round Timer para lutas e HIIT, mobilidade guiada e cardio

ROTINA E HÁBITOS
• Rotina do dia, hábitos, água, sono e passos
• Lembretes no horário certo

ALIMENTAÇÃO E CORPO
• Dieta, macros, suplementos, peso e medidas com gráficos

METAS E FINANÇAS
• Metas do ano que se atualizam sozinhas
• Controle de gastos, contas, cartões e investimentos

RPG
• Ganhe XP com o que você faz de verdade, suba de rank e veja seu personagem evoluir
• Quests, aliados e ranking

Seus dados ficam protegidos e só você tem acesso. Sem anúncios.

**Categoria:** Saúde e fitness · **Tags:** treino, academia, hábitos, rotina
**E-mail de contato:** suporte@nukze.com.br

## Segurança dos dados (Data safety)
- Coleta dados? **Sim**. Compartilha com terceiros? **Não**.
- Criptografados em trânsito? **Sim**. Usuário pode pedir exclusão? **Sim** (no app e pelo link).
- Tipos coletados (todos: "Funcionalidade do app" e "Gerenciamento da conta"; nenhum para publicidade):
  - Informações pessoais: nome, e-mail
  - Saúde e fitness: informações de saúde (peso, medidas, sono) e de condicionamento físico (treinos, cardio, passos)
  - Informações financeiras: outras informações financeiras (gastos, investimentos que o usuário digita)
  - Arquivos e documentos / Fotos: só se o usuário importar um treino por foto/PDF (processado no aparelho)
- Coleta opcional? Peso, medidas, finanças etc. são opcionais; nome e e-mail são obrigatórios para a conta.

## Outras declarações
- **Anúncios:** não contém anúncios.
- **Público-alvo:** 18+.
- **Classificação de conteúdo (IARC):** sem violência, sem conteúdo sexual, sem apostas; o RPG é só visual (personagem com espada, sem combate). Deve sair Livre.
- **Apps de saúde:** app de fitness/bem-estar, não é dispositivo médico, não faz diagnóstico.
- **Permissões no manifest final:** INTERNET, POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED, WAKE_LOCK. **Não** usa alarme exato, então não precisa justificar.
- **Acesso ao app (login):** o Console pede uma conta de teste para a revisão. Criar uma conta só para isso e informar e-mail e senha lá.

## Build de release
1. Gerar a chave UMA vez e guardar com backup, fora do repo:
   `keytool -genkey -v -keystore dayforge-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`
2. Criar `android/keystore.properties` (modelo em `android/keystore.properties.exemplo`; o arquivo é ignorado pelo git).
3. `npx vite build && npx cap sync android && cd android && bash gradlew bundleRelease --no-daemon`
4. Sai em `android/app/build/outputs/bundle/release/app-release.aab`. Subir no Console com Play App Signing ativado.
5. A cada envio: subir `versionCode` e `versionName` em `android/app/build.gradle`.

## Ainda falta (gráfico)
- Imagem de destaque 1024x500 e 6 a 8 prints de celular.

## Login com Google (código pronto; falta configurar)
O botão "Continuar com Google" só aparece quando o build tem `VITE_GOOGLE_WEB_CLIENT_ID`. O login por e-mail e senha continua.
1. Google Cloud Console (https://console.cloud.google.com): criar o projeto "DayForge".
2. "Google Auth Platform" → Branding/Tela de consentimento: nome DayForge, e-mail suporte@nukze.com.br, domínio autorizado `supabase.co`, link da política https://dayforge-web.vercel.app/privacidade. Público: Externo. Publicar o app (sair de "Teste").
3. Clientes → Criar cliente:
   - **Aplicativo da Web**: em "URIs de redirecionamento autorizados" colocar `https://waytrfctnwhlfiucpkhk.supabase.co/auth/v1/callback`. Guardar o Client ID e o secret.
   - **Android** (um por chave): pacote `com.daniel.dayforge` + SHA-1. Criar para a chave de debug, a de upload e a de assinatura do Play (Play Console → Integridade do app → Assinatura do app).
4. Supabase → Authentication → Sign In / Providers → Google: ativar, colar Client ID e secret do **Web**, e marcar "Skip nonce checks" desligado (o app manda nonce).
   Em Authentication → URL Configuration, adicionar em Redirect URLs: `https://dayforge-web.vercel.app/**`. Site URL: `https://dayforge-web.vercel.app`.
5. Vercel (o projeto que serve dayforge-web.vercel.app) → Environment Variables: `VITE_GOOGLE_WEB_CLIENT_ID` = Client ID do Web. Redeploy.
6. APK: buildar com a mesma variável.

O SHA-1 da chave de debug muda a cada ambiente novo; para o APK da loja vale o SHA-1 da chave de assinatura do Play.

## Domínio próprio: dayforge.nukze.com.br (pro Google mostrar "DayForge")
O site agora entra com o botão oficial do Google (token direto, sem redirecionar pelo Supabase), então a tela do Google mostra o domínio do site. Para mostrar o nome "DayForge", o domínio precisa ser nosso e a marca verificada.
1. Vercel → projeto `mydayforge` → Settings → Domains → Add `dayforge.nukze.com.br`. A Vercel mostra o registro DNS (normalmente CNAME `dayforge` → `cname.vercel-dns.com`).
2. No DNS do nukze.com.br: criar esse CNAME. Esperar a Vercel marcar "Valid Configuration".
3. Supabase → Authentication → URL Configuration: Site URL `https://dayforge.nukze.com.br`; Redirect URLs: `https://dayforge.nukze.com.br/**` (manter o `dayforge-web.vercel.app/**`).
4. Google Cloud → Clientes → cliente Web → Origens JavaScript autorizadas: adicionar `https://dayforge.nukze.com.br`.
5. Google Cloud → Branding: página inicial `https://dayforge.nukze.com.br`, política `https://dayforge.nukze.com.br/privacidade`, domínio autorizado `nukze.com.br`. Verificar a posse do nukze.com.br no Google Search Console (registro TXT no DNS). Depois, "Verificar marca" (alguns dias).
6. Os links do app (privacidade, redefinir senha) já apontam pro novo domínio (`src/lib/site.js`): só publicar depois dos passos 1 e 2.
