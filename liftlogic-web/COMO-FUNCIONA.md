# Como o DayForge funciona

Mapa do app inteiro, feito lendo o código em 01/01/2027. O estado do projeto e as regras combinadas ficam em `ESTADO.md`; melhorias e planos, em `IDEIAS.md`.

## 1. Visão geral

O DayForge junta rotina, treino, alimentação, saúde, estudo, planos e finanças num app só. O RPG dá XP por parte do que a pessoa registra.

| Parte | O que é |
|---|---|
| Tela | React 19 + Vite, tudo em `src/` |
| Banco e login | Supabase, direto do navegador. Não há servidor próprio: quem protege os dados é a RLS de cada tabela |
| Android | Capacitor 8: o mesmo site empacotado, com notificações, voz, arquivos e tela acesa nativos |
| Site | Vercel, publica sozinho a cada push na `main` |

### Do toque no ícone até a Home
1. `App.jsx` lê a sessão do Supabase (renovada a cada 10 min) e mostra a forja de abertura.
2. Sem sessão: `pages/Login.jsx` (e-mail e senha, ou Google). Link de senha nova abre `pages/RedefinirSenha.jsx`.
3. Com sessão e sem nome no perfil: `Onboarding.jsx` (nome, medidas, objetivo).
4. Depois entra `Treino.jsx`. **Apesar do nome, ele é a casca do app**: guarda a aba aberta (`abaPrincipal`), o menu e as janelas. Além disso contém o treino inteiro.
5. `/privacidade` e `/excluir-conta` abrem sem login (`pages/Legal.jsx`).

As telas grandes são carregadas sob demanda (`IMPORTS_TELAS`) e pré-carregadas quando o app fica ocioso. Se uma quebra, `ProtecaoTela` mostra o aviso só nela.

### Menu
- Barra de baixo: Home, Treino, Metas, Mais e Perfil. O botão **+** da Home é o registro rápido.
- "Mais": Treino & Movimento, Nutrição, Saúde e Outros (`BottomNav.jsx`). Conta profissional ganha "Alunos".

## 2. As telas

### Home (`Home.jsx`)
- Blocos que a pessoa arrasta ou esconde: tarefas, faculdade, inglês, água e peso, kcal e saldo, refeição da hora, passos e suplementos, hábitos, humor e energia, sono, semana de treino, calendário de streak, planos e nota rápida.
- Abre com o cache do aparelho e busca tudo de novo em paralelo.
- O streak da Home conta **dias em que o app foi aberto** (`streak_registro`).
- Mostra resumo da semana da rotina, frase do dia, e cartões especiais no aniversário, Natal e Ano Novo.
- **Registro rápido** (`RegistroRapido.jsx`): água, peso, refeição, só calorias, gasto e compra no cartão (com dono e parcelas). Muda a tela na hora e grava atrás; se falhar, avisa.

### Treino (`Treino.jsx`, `ModalDescanso.jsx`, `ModalResumo.jsx`)
- Divisão de A a E. Exercícios com séries, repetições, carga, descanso, aquecimento, observação, superset, técnica avançada e pirâmide (valores por série).
- Entram à mão, pela biblioteca animada (`lib/catalogoGifs.js`, `BibliotecaGifs.jsx`), por treino pronto ou importando PDF, foto (OCR no aparelho) ou texto (`lib/pdfImportarTreino.js`). Treino pronto e importação **substituem a ficha inteira**.
- **Treino guiado** (`ModalDescanso.jsx`): tela cheia, série por série, com descanso, voz, superset e carga editável que fica salva pros próximos.
- **Finalizar**: a pessoa diz a intensidade e o app calcula `kcal = MET × peso × horas` (`lib/intensidade.js`). Grava em `treinos_finalizados` e `historico_carga`, compara recordes e dá XP.
- O início e a letra do treino ficam no aparelho. As séries já feitas ficam só na memória.
- Mobilidade: rotinas prontas e próprias, guiadas por tempo ou repetição (`lib/mobilidadeRotinas.js`, `FlexHoje.jsx`).
- Histórico, estatísticas (`TreinoStats.jsx`), PDF da ficha e lembrete de troca de treino.

### Movimento
- **Cardio** (`Cardio.jsx`): atividades com MET; a pessoa pode pôr as kcal do relógio por cima.
- **Passos** (`Passos.jsx`): digitados à mão. 0,04 kcal e 0,0008 km por passo.
- **Round Timer** (`RoundTimer.jsx`, `lib/useRoundTimer.js`): lutas e HIIT. Calcula pelo horário de término, então não atrasa em segundo plano. Pode registrar no Cardio.
- **Hábitos** (`Habitos.jsx`): fixos e personalizados.
- **Rotina** (`Rotina.jsx`): tarefas por dia em Acordar, Manhã, Tarde e Noite. Cria os dias até o fim do ano, clona, exporta PDF e importa texto ou JSON (`ImportarRotina.jsx`, `lib/rotinaImport.js`).

### Alimentação
- **Dieta** (`Dieta.jsx`): texto por refeição, com sugestão pronta por objetivo e renda.
- **Dieta programada** (`DietaProgramada.jsx`): cardápio de 7, 14 ou 30 dias e projeção de peso (Mifflin-St Jeor, 7.700 kcal por kg).
- **Macros** (`Macros.jsx`): alimentos da base e próprios, por 100 g. Saldo do dia com treino, cardio e passos; metas pelo peso e objetivo; vitaminas contando suplementos.
- **Suplementos** (`Suplementos.jsx`): check diário, estoque e lembrete.

### Saúde
- **Água** (`Agua.jsx`): meta sugerida de 35 ml/kg (parado) ou 50 ml/kg (ativo).
- **Peso** (`Peso.jsx`): média de 7 dias, tendência, IMC, gordura estimada (Deurenberg) e previsão da meta. Registrar aqui também atualiza o peso do perfil.
- **Medidas** (`Medidas.jsx`, `Corpo3D.jsx`, `lib/corpo3d.js`, `lib/desenharCorpo.js`): corpo 3D montado pelos centímetros, com antes e depois.
- **Sono** (`Sono.jsx`): horários e qualidade de 1 a 5.
- **Insights** (`Insights.jsx`): cruza 60 dias de sono, humor, água e treino. Cada comparação pede 3 amostras de cada lado.

### Metas (`Stats.jsx`)
- **Metas do ano** (`MetasAno.jsx`, `lib/metasAno.js`): automáticas (treinos, cardio, estudo, investimento, peso) e manuais.
- **Metas com prazo** (`MetasPessoais.jsx`) e os resumos de **Semana** (com imagem pra compartilhar) e **Mês**.

### Estudo e vida
- **Foco** (`Foco.jsx`): pomodoro que sobrevive a fechar o app; horas por matéria.
- **Faculdade** (`Faculdade.jsx`): tarefas com prazo.
- **Inglês** (`Ingles.jsx`, `MontarFrase.jsx`): repetição espaçada em 1, 2, 4, 8, 16 e 30 dias; 5 revisões contam o dia.
- **Diário** (`Notas.jsx`): notas com humor e busca.
- **Planos** (`Planos.jsx`): objetivos longos em grupos de itens, com modelos. Item de dinheiro pode puxar o valor das Finanças (`lib/planoLigado.js`).
- **Coach** (`Coach.jsx`): monta um relatório com os dados do período pra pessoa copiar e colar numa IA. O app não conversa com nenhuma IA.

### RPG (`RPG.jsx`, `lib/rpg.js`, `lib/social.js`)
| Ação | XP |
|---|---|
| Treino finalizado ou cardio | 50 |
| Meta de água ou de passos | 20 |
| Alimento registrado, mobilidade (1ª do dia) | 15 |
| Hábito, foco de 15+ min (até 4 por dia) | 10 |
| Peso registrado na aba Peso | 5 |
| Dias seguidos ganhando XP | 5 por dia da sequência, até 50 |

- Ranks: E (0), D (200), C (500), B (1.000), A (2.000) e S (5.000). O personagem muda com o rank.
- Missões do dia, ranking, aliados por pedido, e feed de conquistas com curtida.

### Finanças (`SmartPocket.jsx`, `src/financas/`)
- Abas: Resumo, Gastos, Entradas, Contas, Cartão, A receber, Assinaturas, Investir, Metas e Ano. No PC há menu do lado e a tela Regras.
- **Dados:** `useFinancas.js` carrega e grava tudo. **Contas:** funções puras em `lib/financas.js`, `planoAno.js`, `contasNoPlano.js`, `assinaturas.js`, `adiantar.js`, `diaUtil.js`. Nunca calcular dentro da tela.
- `calcularMes(d, i, regra)` é o retrato do mês. Mês é um número só: `idxMes = ano × 12 + mês` (janeiro = 0).
- Compra depois do fechamento cai na fatura seguinte. Parcelas fecham nos centavos.
- Pagamento de fatura, gasto repetido, sobra do mês, reembolso e parte de outra pessoa têm regra própria pra nada contar duas vezes. Os detalhes estão em `ESTADO.md`.
- Escolhas da pessoa ficam no JSON `financeiro_config.regra`: `dias`, `donos`, `prazos`, `ligas`, `planos`, `recebidos`, `quinto`, `partes`, `deFora`, `novas`, `deixar`, `rendaRef`.
- `Carteira.jsx` cuida de ativos, compras e proventos, com valores digitados pela pessoa.

### Perfil e profissionais
- **Perfil** (`PerfilTab.jsx`): dados, ajuda, alertas, sair e excluir conta.
- **Profissional** (`ConexaoProfissional.jsx`, `Alunos.jsx`, `lib/profissional.js`): gera um código; o aluno pede, o profissional aceita e qualquer um desfaz. Ele **vê** perfil, macros, água, peso, medidas e treinos feitos, e **edita** ficha e dieta. A regra está no banco (`supabase/perfil_profissional.sql`).

## 3. Banco (Supabase)

Cada linha tem `user_id`. Fogem disso as listas comuns e `rotina_tarefas`, que pertence a um dia.

| Área | Tabelas |
|---|---|
| Conta | `perfil`, `vinculos_profissional`, `streak_registro` |
| Treino | `exercicio`, `treinos_finalizados`, `historico_carga`, `mobilidade_exercicios`, `mobilidade_log`, `cardio_registro`, `passos_registro`, `passos_meta` |
| Alimentação | `macros_registro`, `macros_meta`, `alimentos_custom`, `dieta_plano`, `dieta_programada`, `suplementos`, `suplementos_check` |
| Saúde | `agua_registro`, `agua_meta`, `peso_registro`, `medidas_registro`, `sono_registro`, `humor_registro` |
| Rotina e estudo | `rotina_dias`, `rotina_tarefas`, `habitos_custom`, `habitos_registro`, `foco_sessoes`, `faculdade_tarefas`, `ingles_dias`, `ingles_progresso`, `notas_dia` |
| Metas e planos | `metas_pessoais`, `planos`, `plano_itens`, `plano_aportes` |
| RPG | `rpg_perfil`, `rpg_xp_log`, `rpg_missoes_log`, `rpg_amizades`, `rpg_conquistas`, `rpg_impactos` |
| Finanças | `financeiro_` + `gastos`, `cartao`, `cartoes`, `entradas`, `contas`, `dividas`, `investimentos`, `metas`, `limites`, `recorrentes`, `saldo_inicial`, `config`, `ativos`, `compras`, `proventos` |
| Listas comuns | `alimentos_base`, `exercicios_preset`, `exercicio_gifs`, `treinos_prontos`, `treinos_prontos_exercicios`, `frases`, `ingles_palavras` |

- `lib/supabase.js` busca sozinho as páginas seguintes quando a lista passa de 1000 linhas.
- As mudanças ficam em `supabase/*.sql`, e o dono do projeto roda. A criação original das tabelas não está no repositório.

### O que fica só no aparelho
Some ao trocar de celular: divisão escolhida, ciclo de troca de treino, ordem dos blocos da Home, alertas, ajustes do Round Timer, chave Pix da cobrança, treino e foco em andamento, e os caches.

## 4. Notificações (`lib/notifications.js`)
São locais e só existem no Android. Há os alertas fixos diários, fim do descanso, rotina por período, refeições, suplementos, contas do mês, dia do salário, resumo da noite e aviso de sumiço (3 dias).

Rotina, dieta e resumo da noite são agendados **só pro próprio dia, quando a tela certa é aberta**. Sem abrir o app, não há aviso no dia seguinte.

## 5. Regras pra mexer sem quebrar
- Gravou? Usar `salvou()`; em Finanças, as funções de `useFinancas`. A tela não finge que salvou.
- Botão que salva usa `useTravado`, contra toque duplo.
- Falha de rede não é "sem dados": nunca abrir formulário vazio que possa gravar por cima.
- Consultas em paralelo (`Promise.all`).
- Datas sempre locais. `toISOString()` direto erra o dia à noite.
- Confirmar com `askConfirm`, avisar com `toast`.
- Nenhum nome de pessoa fixo no código.

## 6. Rodar, testar e publicar
```
npm install --legacy-peer-deps
npm run dev          # precisa de VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run build        # site
npm run build:apk    # APK (nunca usar o build comum pro APK)
npm run lint
```
Push na `main` publica o site em 1 a 2 minutos. O passo a passo do APK e de como testar sem o banco real está em `ESTADO.md`; o da loja, em `PLAYSTORE.md`. Ainda não há testes automáticos no repositório.

## 7. Onde mexer
| Quero mudar | Arquivo |
|---|---|
| Menu | `BottomNav.jsx` + a lista de abas em `Treino.jsx` |
| Uma conta de dinheiro | `lib/financas.js` ou `lib/planoAno.js` |
| XP | `XP_REGRAS` em `lib/rpg.js` |
| Textos de ajuda | `PerfilTab.jsx` |
| Avisos | `lib/notifications.js` |
| Cores e layout | `App.css` e os estilos dentro de cada tela |
