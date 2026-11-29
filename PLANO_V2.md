# Plano — atualização do Arquipélago Celeste

Checklist de desenvolvimento da versão 2. **Status: todas as fases concluídas.** Ao fim de cada fase: testes, build, correções, atualização deste plano, commit e push na `main`.
Decisões tomadas sem consulta ficam registradas em [DECISOES.md](DECISOES.md).

## Fase 1 — Mundo 2
- [x] 5 novas fases (6 a 10) em arquivos de dados
- [x] Gelo escorregadio
- [x] Molas
- [x] Plataformas que caem
- [x] Vento
- [x] Água com nado
- [x] Chefe novo com 3 fases de ataque
- [x] Testes das fases novas

## Fase 2 — Habilidades desbloqueáveis
- [x] Escalar paredes
- [x] Planar
- [x] Ataque em investida
- [x] Itens de habilidade nas fases e tutorial curto ao ganhar cada uma
- [x] Habilidades salvas no save

## Fase 3 — 2 jogadores no mesmo teclado
- [x] Modo cooperativo
- [x] Modo corrida
- [x] Câmera que acompanha os dois jogadores

## Fase 4 — Editor de fases
- [x] Grade de tiles, inimigos, moedas e checkpoints
- [x] Salvar no localStorage
- [x] Exportar e importar JSON
- [x] Jogar a fase criada

## Fase 5 — Loja
- [x] Carteira de moedas
- [x] Skins de cores do Pix
- [x] Rastros de partícula

## Fase 6 — Conquistas, estatísticas e créditos
- [x] Pelo menos 15 conquistas
- [x] Tela de estatísticas
- [x] Tela de créditos

## Fase 7 — Mapa de mundos e áudio
- [x] Mapa de seleção de mundos
- [x] Trilha sonora por mundo (Web Audio)
- [x] Opções de volume

## Fase 8 — Gamepad
- [x] Controles por gamepad (jogo e menus), junto com teclado e toque

## Fase 9 — Testes e revisão
- [x] Testes do editor (validar e serializar), conquistas, loja e save
- [x] Revisão do código: bugs e performance
  - Corrigido: o handler de "resume" da fase acumulava a cada reinício (vazamento de listeners).
  - Corrigido: morcegos e peixes longe da câmera continuavam com a última velocidade e saíam da rota.
  - Desempenho: o tempo de jogo deixou de gerar um objeto novo de save a cada quadro (agora soma ao pausar/sair/terminar).
  - Desempenho: partículas de água e vento só emitem quando a região está visível na câmera.
  - Desempenho: o HUD não cria arrays por quadro fora do modo corrida.
  - Save passa a ter `version: 2`, com migração automática do save da v1 (testada).
  - Teste de fumaça no navegador passou por todas as cenas, as 10 fases e os modos sem erros, a 60 FPS.

## Fase 10 — Documentação
- [x] README atualizado com as novidades e o link do jogo
