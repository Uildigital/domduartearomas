# Fluxo de Trabalho Supervisionado — Dom Duarte Atelier de Aromas

Este documento define as regras obrigatórias para qualquer alteração no repositório `Uildigital/domduartearomas` (site, admin e APIs publicadas na Vercel). A partir deste fluxo, toda tarefa passa por revisão externa no GitHub antes de chegar à branch principal (`main`) e à produção.

## Regras Obrigatórias

1. **Sempre começar em branch própria:** toda tarefa nova começa em uma branch criada a partir da `main` atualizada — nunca commitar nem trabalhar direto na branch principal (`main`).
2. **Padrão de nome da branch:** usar o formato `tipo/descricao-curta`, por exemplo:
   - `feat/painel-metricas`
   - `fix/total-entrega`
   - `chore/fluxo-supervisao-github`
3. **Commits claros em português:** cada commit deve ter mensagem objetiva em português explicando **o que mudou** e **por quê**.
4. **Push e Pull Request obrigatório ao concluir:** ao terminar uma tarefa, fazer `push` da branch e abrir um **Pull Request** para a branch `main` contendo na descrição:
   - **Objetivo:** qual problema ou demanda a tarefa resolve.
   - **O que foi alterado:** lista dos arquivos e mudanças feitas.
   - **Como foi testado:** validações, builds ou testes executados.
   - **Riscos:** possíveis impactos ou pontos de atenção na revisão.
5. **Aprovação obrigatória antes de ir para produção:** nada entra na `main` nem vai para produção sem a aprovação expressa do **Uiltemberg** após a revisão do Pull Request. Não fazer merge sem aprovação.
6. **Segurança de segredos:** nunca commitar senhas, tokens, chaves de API ou arquivos `.env` / `.env.local`.
7. **Histórico seguro:** nunca usar `force push` (`git push --force` ou `-f`).
8. **Proteção comercial e de rastreamento:** não alterar preços, textos comerciais, Meta Pixel, CAPI ou estrutura de campanhas sem pedido explícito na tarefa.
