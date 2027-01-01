# Ideias e planos do DayForge

Lista feita lendo o código em 01/01/2027. Nada aqui foi feito ainda. Como o app funciona está em `COMO-FUNCIONA.md`.

## 1. Consertar (achado no código)

| # | O que acontece | Onde | Tamanho |
|---|---|---|---|
| 1 | Se o Android fechar o app no meio do treino, as séries feitas somem. Só o tempo e a letra ficam salvos | `Treino.jsx` (`seriesFeitas`, `concluidos`) | Pequeno |
| 2 | Aplicar treino pronto ou importar ficha apaga a atual **antes** de gravar a nova. Se a internet cair no meio, a pessoa fica sem ficha | `aplicarPreset`, `aplicarTreinoImportado` | Pequeno |
| 3 | O peso registrado pelo + não atualiza o perfil nem dá XP. As kcal continuam usando o peso antigo | `RegistroRapido.jsx` | Pequeno |
| 4 | A água pelo + não dá o XP da meta | `RegistroRapido.jsx` | Pequeno |
| 5 | O saldo de kcal da Home não conta o cardio; o de Macros conta. Os dois números não batem | `Home.jsx` | Pequeno |
| 6 | As missões "Fazer cardio" e "Medir corpo" nunca são marcadas: nada no código registra elas | `RPG.jsx`, `lib/rpg.js` | Pequeno |
| 7 | Desmarcar e marcar o mesmo hábito dá XP de novo, sem limite. Isso fura o ranking | `Habitos.jsx`, `lib/rpg.js` | Médio |
| 8 | O texto de Insights diz que o humor "caiu" com pouco sono mesmo quando subiu | `Insights.jsx` | Pequeno |
| 9 | Rotina e dieta só avisam no dia em que o app foi aberto | `lib/notifications.js` | Médio |
| 10 | A política de privacidade diz que o profissional vê os treinos. Ele também vê perfil, macros, água, peso e medidas, e edita a ficha e a dieta. **Corrigir antes da Play Store** | `pages/Legal.jsx` | Pequeno |

## 2. Melhorar

**Uso do dia a dia**
- Menos coisa no "Mais": são cerca de 20 telas. No cadastro, perguntar o que a pessoa quer usar e esconder o resto.
- Um streak só. Hoje há três com regras diferentes: Home (abriu o app), Hábitos e RPG.
- Juntar Dieta, Dieta programada e Macros: o cardápio planejado vira registro com um toque em "comi isso".
- Uma conta só de gasto calórico. Hoje há duas fórmulas de metabolismo basal.
- Desfazer no aviso de "apagado", em vez de só perguntar antes.

**Dados**
- Guardar na conta o que hoje fica só no aparelho (divisão, Home, alertas).
- Registrar sem internet: guardar na fila e enviar quando voltar. A academia é onde mais falta sinal.
- Exportar tudo num arquivo, pra backup.

**Código**
- Pôr testes no repositório, começando pelas contas de Finanças, que já são funções puras, e rodar a cada push.
- Dividir `Treino.jsx` (6.500 linhas): separar a casca do app do treino.
- Um lugar só pras funções de data, repetidas em 25 arquivos.
- Tirar o que não é usado: `HomeWP.jsx`, `dev-dist/`, `axios`.
- Guardar em `supabase/` a criação completa do banco. Hoje não dá pra recriar do zero.
- Receber aviso de erro dos usuários, sem dados pessoais. Hoje só se sabe quando alguém manda print.

**Acesso**
- Permitir zoom (`index.html` bloqueia) e conferir contraste e leitor de tela.

## 3. Planos futuros

### Etapa 1: ficar firme (janeiro)
Os consertos da seção 1, testes das contas e o treino em andamento salvo.

### Etapa 2: loja (fevereiro e março)
1. Rodar `excluir_conta.sql`, corrigir a privacidade e criar a conta no Play Console.
2. Teste fechado. Conferir no Console quantos testadores e dias ele pede.
3. Cadastro que pergunta o objetivo e monta a Home sozinho.
4. Medir o básico: quantos voltam no dia seguinte e em 7 dias, e qual tela usam.

### Etapa 3: cobrar (depois de ter gente usando)
| Plano | O que teria |
|---|---|
| Grátis | Treino, rotina, água, peso, hábitos e RPG |
| Pro | Finanças completa, planos ligados, metas do ano, corpo 3D, relatórios e Coach dentro do app |
| Profissional | Alunos, fichas e dietas, acompanhamento e mensagens |

- O Profissional pode render antes: um personal traz os alunos dele. Testar com 2 ou 3 antes de construir mais.
- Na Play Store, assinatura digital costuma passar pelo pagamento do Google. Conferir a regra e a taxa na hora.

### Etapa 4: o que pode diferenciar
- **Passos, sono e treino automáticos** pelo Health Connect do Android. É o que mais tira trabalho de digitar.
- **Coach dentro do app**, com limite por pessoa e a chave protegida num servidor com login. Precisa de aviso e autorização, porque envia dados de saúde.
- **Resumo da semana**: treino, sono, dinheiro e planos numa página, no domingo.
- **Insights cruzando tudo**: gasto x humor, sono x carga no treino.
- **Widget** de água e do treino do dia.
- **Importar extrato** do banco (OFX ou CSV) e a fatura, pra não digitar.
- **Conta de casal ou família** em Finanças, com convite, como já existe entre aluno e profissional.
- **Desafios** entre aliados no RPG, depois de resolver o XP repetido.
- iPhone, só se o Android der certo.

### O que eu não faria agora
- Telas novas. O app já tem muita coisa; falta ligar e simplificar.
- Anúncios. Numa base pequena rendem pouco e pesam num app com dados de saúde e dinheiro.
