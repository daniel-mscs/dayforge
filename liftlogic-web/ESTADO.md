# Estado do DayForge (atualizado em 01/01/2027)

Arquivo pra começar uma sessão nova sem perder contexto. Leia inteiro antes de mexer.

- `COMO-FUNCIONA.md`: mapa do app, tela por tela.
- `IDEIAS.md`: o que consertar, melhorar e os planos futuros.

## O app
- **DayForge**: app de rotina, treino, dieta, metas, finanças e RPG.
- Código em `daniel-mscs/dayforge`, pasta `liftlogic-web/` (o repo `liftlogic-web` é antigo e não é mais usado).
- Stack:
  - React 19 + Vite
  - Supabase (auth + banco, com RLS)
  - Capacitor 8 (Android), appId `com.daniel.dayforge`
- **Site:** https://dayforge.nukze.com.br (domínio próprio, projeto `mydayforge` na Vercel; `dayforge-web.vercel.app` continua funcionando). O projeto `lift-logic-core` só publica 404 e pode ser apagado.
- **Android:** `versionCode 2` / `versionName "1.1"`, minSdk 24, target/compileSdk 36. APK debug até o v15. Release assinado já configurado (ver `PLAYSTORE.md`).
- **Branch de trabalho:** a da sessão. Antes de mexer, atualizar com a main: `git fetch origin main && git merge origin/main`.

## Regras combinadas
- Responder em português.
- Publicar na `main` sem perguntar, depois de testar. APK só quando o Daniel pedir.
- Supabase:
  - URL e anon key só como variáveis de build (`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`). Nunca commitar, nem em `.env`.
  - Nunca pedir nem usar a service_role.
  - Não rodar SQL no banco: o Daniel roda os arquivos de `supabase/`.
- O repo `treinadormathias` é só leitura (de lá vieram as técnicas e as animações de exercício).

## Como gerar o APK
```
npm run build:apk   # build sem o cache do PWA + cap sync
cd android && bash gradlew assembleDebug --no-daemon -q
# sai em android/app/build/outputs/apk/debug/app-debug.apk
```
O APK não usa service worker: com ele, a primeira abertura depois de atualizar rodava a versão antiga e as telas davam "Essa tela teve um problema" (v19). O `sw.js` do build do APK só remove o antigo. Nunca gerar o APK com `vite build` puro. No site, `src/lib/recarregar.js` recarrega uma vez quando falta um arquivo.

Rodar o gradlew com `bash`, sem `chmod`, pra não mudar o modo do arquivo no git.

## Como testar sem o banco real
- Build com `VITE_SUPABASE_URL=https://exemplo.supabase.co` e servir o `dist`.
- Playwright (modelo Pixel 7) interceptando `exemplo.supabase.co`.
- O mock de auth precisa devolver a sessão completa.
- Contagem (`count: exact`) precisa do header `access-control-expose-headers: content-range`.

## O que entrou recentemente (todos com merge na main e no site)
| PR | O quê |
|----|-------|
| #16 | Finalizar treino mais rápido; "Como foi seu treino?" com 3 intensidades (kcal = MET × peso × horas); treino guiado com edição de carga (salva pros próximos) e card de dropset; biblioteca com 478 exercícios animados (`public/ex/`, `src/lib/catalogoGifs.js`) |
| #17 | 10 técnicas avançadas (`src/lib/tecnicas.js`) com tag no card e quadro no treino guiado; personagem do RPG que evolui com o rank (`src/PersonagemRPG.jsx`, mídia em `public/rpg/f1/`) |
| #18 | Round Timer: tempo de 5 em 5 s até 1 min |
| #19 | Metas do ano (`src/MetasAno.jsx`, `src/lib/metasAno.js`): tipos `ano:*` na tabela `metas_pessoais`, automáticas (treinos, cardio, estudo, investimento, peso) e manuais (contador e conquista) |
| #20 | Assinatura "powered by nukze." (`src/PoweredNukze.jsx`, fonte Unbounded empacotada) na forja de abertura, no login e no menu Mais |

| #22 | Play Store: exclusão de conta (Perfil e `/excluir-conta`, função `supabase/excluir_conta.sql`), `/privacidade`, assinatura do release, build sem console.log, splash base (lint do release). Treino guiado em tela cheia sem rolagem, com a animação do exercício ocupando o espaço livre (`AnimacaoGuiada` em `ModalDescanso.jsx`). `MidiaExercicio` com caixa quadrada de tamanho garantido. RPG: personagem menor e sem XP repetido |

| (pendente) | Login com Google (`src/lib/loginGoogle.js`): site via `signInWithOAuth`, app via `@capgo/capacitor-social-login` 8.x + `signInWithIdToken` com nonce. Botão só com `VITE_GOOGLE_WEB_CLIENT_ID`. Passo a passo em `PLAYSTORE.md`. E-mail de contato suporte@nukze.com.br |

| 26/12 (sem PR) | Finanças refeita, direto na main: abas Início, Extrato, Cartão, Pessoas, Investir e Planejar. Regras puras em `src/lib/financas.js`, dados em `src/financas/useFinancas.js`, telas em `src/financas/`; `SmartPocket.jsx` é só a casca |

### Velocidade das telas
- Cada consulta ao Supabase leva perto de meio segundo no celular: nunca fazer uma esperando a outra sem precisar (usar `Promise.all`).
- `src/lib/cacheTela.js`: Rotina e Finanças abrem com a última versão salva no aparelho e sempre buscam de novo. É apagado ao sair da conta. Quem usar precisa cuidar do que o usuário muda durante a busca (`mudarDia` na Rotina, `mudancas` na Finanças).
- Rotina: carrega o mês atual primeiro e o resto do ano depois. `tarefas[dia]` indefinido = dia ainda não carregado.

### Finanças: o que não é óbvio
- "De quem é" a compra: colunas de `supabase/financas_pessoas.sql` se existirem; senão, uma etiqueta no fim do nome (`⟦Mãe|valor|recebido|data⟧`). A leitura aceita as duas e o SQL converte as etiquetas.
- Pagamento de fatura é reconhecido pelo nome (`pagamentoDeFatura`), pra não contar as compras e a fatura duas vezes.
- `Reembolso · Fulano` é entrada que soma no saldo, mas não na renda. Só entra se a pessoa marcar "Somar no meu saldo" ao dar baixa (vem desmarcado).
- Plano do ano (Planejar › O ano inteiro): contas em `src/lib/planoAno.js`, guardado em `financeiro_config.regra.planos` e no aparelho. Sem o SQL fica só no aparelho e sobe sozinho depois. É projeção: não cria lançamento. Férias e 13º (`calcularCLT`) são estimativa sobre o líquido, sem tabela de INSS/IR.
- Assinaturas são recorrentes (gasto ou cartão) da categoria Assinaturas (`src/lib/assinaturas.js`). O dia da cobrança fica em `financeiro_config.regra.dias` (id do recorrente → dia). Mudar preço ou cartão ajusta os lançamentos do mês que vem em diante.
- Plano do ano = o que a pessoa preencheu + os lançamentos de cada mês, juntados na hora por `planoVivo` (`src/lib/contasNoPlano.js`), sem salvar as linhas `conta-...`. Salvar sempre em cima do `guardado`, nunca do plano juntado. `soManual` desliga. Entrada com nome de sobra/saldo não vira renda.
- Dono da meta: nome livre em `financeiro_config.regra.donos` (id da meta → nome). A coluna `pessoa` só é lida nas metas antigas. O app é pra ser vendido: não deixar nome de pessoa fixo no código.
- Guardar na meta lança também um investimento no mês atual, se a pessoa deixar marcado.
- Planos ligados às Finanças (`src/lib/planoLigado.js`): cada item de dinheiro pode puxar o valor de todos os aportes, de um tipo de aporte ou de uma meta. A escolha fica em `financeiro_config.regra.ligas` (id do item → fonte) e é feita no lápis do item, em Planos. O valor é lido na hora; `plano_itens.valor_atual` não muda. A mesma fonte não entra em dois itens do plano. Finanças › Metas mostra o plano e quanto falta por mês.
- Meta com mês: o prazo fica em `financeiro_config.regra.prazos` (id da meta → idxMes). `ritmoMeta` divide o que falta do mês que vem até o anterior ao da meta.
- Recorrentes só entram no mês atual e no próximo, nunca em mês passado.

Último APK: **DayForge v20** (debug, 01/01/2027), com tudo deste arquivo até aqui.

### Abas de Finanças (30/12/2026)
- Uma aba por coisa, com o nome dela: Resumo, Gastos, Entradas, Contas, Cartão, A receber, Assinaturas, Investir, Metas e Ano. Juntar tudo em Extrato/Planejar deixou confuso: não voltar.
- No PC (≥1100px com mouse) o menu de Finanças fica do lado, em grupos (`.fin` no `App.css`); no celular continuam as 10 abas em cima. "Regras" (`Regras.jsx`) só aparece no menu do PC; no celular abre pelo Resumo. `regra.rendaRef` fixa a renda; vazio usa a do mês.
- Resumo = o mês inteiro numa página, no modelo da planilha do Daniel (`MesNaFolha.jsx`): meses em abas, cartão, entradas, contas com quadradinho e gastos.
- O que é meu e o que é dos outros na fatura (`calcularMes().partes`): compras marcadas + entradas com nome de parente ou marcadas em `regra.partes`. A entrada continua somando; só sai da renda e dos gastos da pessoa.
- Adiantar parcelas (`src/lib/adiantar.js`) é pra quem lança a fatura inteira em Contas: soma na deste mês e tira das próximas. O mínimo a deixar fica em `regra.deixar`.
- `Extrato.jsx` serve Gastos e Entradas (`so`) e o Achar (tudo, em todos os meses). `Planejar.jsx` mostra uma parte por vez (`mostra`).
- No Ano, tocar numa linha que vem dos lançamentos abre cada um pra editar ou apagar (`lancamentosDaLinha`); o mês abre no Resumo.
- Tudo que aparece em lista tem lixeira (`onApagar` na `Linha`, `src/financas/apagar.js`). Compra parcelada abre a edição, pra escolher uma ou todas as parcelas.

### Guardar e investir no Ano: planejado x guardado
- `guardadoNoAno` (`lib/planoAno.js`) junta os aportes do ano com as linhas "Guardar" do plano: barra do ano e um quadrinho por mês. Com mais de uma linha, o aporte vai pra de mesmo nome ou de mesmo valor no mês.
- O que passa num mês cobre o que faltou em outro (`veio`), e `saldo` diz se está adiantado ou atrás. Tocar no mês mostra os aportes dele e registra outro.
- O simulador começa com a carteira mais os aportes de tipos que não estão nela.
- Aporte que já tinha saído da conta ou de freela (`regra.deFora[id]`; botão no Resumo marca todos do mês, vira `x.deFora` em `useFinancas`) conta no guardado e não desconta da sobra (`investDaRenda` x `totalInvest`).
- Em Investir, sem meta própria, a meta do mês é o que o plano manda guardar.

### Fatura anotada inteira + compras novas
- Compra nova no cartão soma na fatura já anotada em Contas (`regra.novas[id]`, `somarNovas` em `lib/financas.js`): o `planejado` que as telas leem já vem somado, o do banco não muda. Mudar o valor da fatura à mão limpa as marcas do mês. Assinaturas automáticas e lista colada não somam.

### Salário: planejado x recebido
- Entrada com nome de salário (ou marcada em `regra.quinto`) mostra o 5º dia útil (`lib/diaUtil.js`: sábado conta, como na lei; `regra.semSabado` muda). Feriado municipal não entra.
- O valor da entrada é o planejado até a pessoa dizer quanto caiu. Aí vira o recebido e o planejado fica em `regra.recebidos[id]`. Sem SQL novo.

### Medidas (Peso › Medidas)
- O corpo é 3D de verdade: `lib/corpo3d.js` monta a malha pelas medidas (a volta de cada parte bate com o cm digitado) e `lib/desenharCorpo.js` desenha com WebGL, sem biblioteca. `Corpo3D.jsx` também aparece em Alunos.
- Parte não medida usa o último valor conhecido (`medidasEm`) e, sem nenhum, um corpo médio. Medir duas vezes no mesmo dia completa a mesma medição.

### Regras que saíram da revisão geral (29/12/2026)
- Dinheiro que a pessoa recebe todo mês de alguém pode ser lançado como **entrada**. "Emprestei" é só pra cobrar: não soma no que entra. O Lançar da aba Pessoas abre em Entrada.
- "Sobra", "Saldo anterior" etc. lançados como entrada valem como o saldo do começo daquele mês (`ehSobra`), não como renda. Na tela a sobra aparece dentro de Entradas e soma no total (`m.entrou`), lançada ou automática (`LinhaSobra`). O Daniel pediu: não separar em "já tinha".
- Gasto sem dia que também está em Contas no mesmo mês é marcado `repetido` (`marcarRepetidos`): aparece no Extrato e não soma. Quem apaga é a pessoa, no plano do ano.
- Gravação usa `src/lib/salvou.js` (Finanças tem o próprio aviso em `useFinancas`): se falhar, avisa e a tela não finge que salvou.
- Falha de rede não é "sem dados": não abrir cadastro nem perfil vazio, porque salvar por cima apaga o que existe.
- As janelas (`Folha` e o + rápido) têm altura fixa: não crescem nem encolhem ao trocar de item.
- `.xxx-section` anima com `backwards`. Com `both` o transform fica preso e as janelas `fixed` abrem dentro da página.
- Ícone do lucide é componente: desenhar com `<Icone />`, nunca `{item.icon}` (quebrava Metas › Semana e Mês).

## Como pegar as variáveis do Supabase pro build
A anon key é pública (vai no JS do site). Se não tiver, dá pra ler do site publicado `dayforge-web.vercel.app` (host liberado no ambiente "dayforge") e guardar num arquivo FORA do repo. O Android SDK não vem no container: baixar de `dl.google.com` (cmdline-tools + `platforms;android-36` + `build-tools;36.0.0`) em `/root/android-sdk` e criar `android/local.properties` com `sdk.dir`.

## Pendências antigas
- `supabase/financas_pessoas.sql` já foi rodado (26/12/2026, colunas conferidas pela API).
- O Daniel precisa rodar `supabase/tecnica_exercicio.sql` (coluna `tecnica`). Enquanto não rodar, a técnica fica salva na observação e funciona igual.
- RPG:
  - Refazer os vídeos dos níveis 1, 2 e 4 sem a transformação no meio (o Daniel gera no Flow).
  - Animação de subir de nível usando os clipes de transformação.
  - Personagem masculino e seletor de visual (loiro, castanho, moreno, cacheado).
- Ideias de planos (só conversa, nada feito):
  - Treino grátis, Pro por volta de R$ 9,90/mês, plano Profissional.
  - Anúncios no grátis, nunca durante treino ou timer.
  - Vídeo premiado que libera 24 h de Pro.

## Divulgação (feito)
- Vídeo de apresentação 9:16 de 36 s e story "Em breve disponível" de 19 s, no estilo Modo Flow da skill `nukze-reel-montagem` (repo `daniel-mscs/nukze`).
- As telas foram capturadas com dados de exemplo.
- Os arquivos ficaram no scratchpad da sessão. Se precisar de novo, dá pra refazer com os mesmos passos.

---

## PRÓXIMO PLANO: publicar na Google Play
Feito no código (#22): exclusão de conta, política de privacidade, release assinado, versão 2/1.1, permissões conferidas (sem alarme exato). Respostas pro Console em `PLAYSTORE.md`.
Falta do Daniel: rodar `supabase/excluir_conta.sql`, criar a conta no Console, gerar a chave de upload, imagens da loja, testadores.
Ordem sugerida. Conferir as regras atuais no Play Console, porque elas mudam.

### 1. Conta e testes
- Criar a conta de desenvolvedor no Play Console (taxa única de US$ 25) e fazer a verificação de identidade.
- Conta pessoal nova: o Google costuma exigir **teste fechado com pelo menos 12 testadores por 14 dias** antes de liberar a produção. Juntar os testadores cedo (amigos, alunos, o professor do Round Timer).

### 2. Build de release assinado
- Gerar a chave de upload, guardada **fora do repo** e com backup:
  `keytool -genkey -v -keystore dayforge-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`
- Configurar o `signingConfigs.release` no `android/app/build.gradle`, lendo a senha de `keystore.properties` ou de variáveis de ambiente (nunca commitar senha nem `.jks`).
- Gerar o bundle `.aab` com `bash gradlew bundleRelease` e ativar o Play App Signing.
- A cada envio, subir `versionCode` (1, 2, 3...) e `versionName`.
- Revisar o `minifyEnabled` e tirar `console.log` de debug.

### 3. Exigências de política
- **Política de privacidade** com URL pública. Ainda não existe: criar uma página (ex.: `/privacidade` no site) dizendo o que é coletado (e-mail, peso, medidas, sono, finanças, treinos), onde fica (Supabase) e como pedir exclusão.
- **Exclusão de conta**: o Google exige que app com login permita excluir a conta dentro do app e também por um link na web. Conferir se o Perfil já tem isso; se não tiver, implementar (apagar os dados do usuário nas tabelas e a conta no auth, via função segura).
- **Segurança dos dados (Data safety)**: declarar os dados coletados (conta, saúde e fitness, financeiros), que vão criptografados em trânsito e que o usuário pode pedir exclusão.
- **Apps de saúde**: o DayForge entra em saúde e fitness, então preencher a declaração de apps de saúde. Sem promessa médica.
- **Classificação de conteúdo** (questionário IARC) e **público-alvo**: adultos, não crianças.
- **Permissões**: conferir no manifest final o que as notificações locais pedem (`POST_NOTIFICATIONS`, alarme exato). Alarme exato tem regra própria: usar só se precisar e justificar.
- **Anúncios**: marcar "não tem" por enquanto. Se entrar AdMob depois, atualizar a declaração.

### 4. Ficha da loja
- Ícone 512x512 (já existe em `public/pwa-512x512.png`, conferir a qualidade).
- Imagem de destaque 1024x500 (dá pra montar no estilo do story: forja + "DayForge").
- Pelo menos 2 prints de celular (melhor 6 a 8): início, rotina, treino, treino guiado, biblioteca, metas do ano, RPG, Round Timer. Já foram capturados com dados de exemplo pro vídeo; refazer em boa resolução.
- Descrição curta (até 80 caracteres) e descrição completa (até 4000).
- Categoria: Saúde e fitness. E-mail de contato.

### 5. Antes de enviar
- Testar o `.aab` instalado (teste interno) num celular real: login, cadastro, treino, notificações, uso offline.
- Conferir que o "powered by nukze." abre o navegador, sem quebrar o app.
- Depois: teste fechado, juntar os 12 testadores, esperar 14 dias e pedir acesso à produção.

### Ideia paralela
- O **Round Timer** já existe como app separado (`com.daniel.roundtimer`). Pode ir pra loja depois com o mesmo processo.
