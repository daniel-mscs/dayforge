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
**E-mail de contato:** (preencher no Console; é obrigatório e fica público)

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
