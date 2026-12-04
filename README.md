# Pixel Runner

Jogo de plataforma 2D em pixel art feito para o navegador com **Phaser 3**, **TypeScript** e **Vite**.
Projeto de portfólio de **Arthur Souza Soares**.

### ▶️ Jogue agora: **https://arthursouzas.github.io/pixel-runner**

Funciona no computador e no celular, em **português, inglês, espanhol, chinês simplificado, japonês e russo**, e pode ser **instalado como app** (PWA) para jogar **offline**.

![Gameplay do Pixel Runner](docs/gameplay.gif)

| Menu | Vila das Estrelas (hub do modo história) |
| :---: | :---: |
| ![Menu inicial](docs/menu.png) | ![Vila com diálogo de NPC](docs/vila.png) |
| **Mundo 3 — portais e lasers** | **Mundo 3 — gravidade baixa e asteroides** |
| ![Estação Orbital](docs/mundo3-portais.png) | ![Base Lunar](docs/mundo3-asteroides.png) |
| **Chefe final: Eclipse** | **Missões** |
| ![Chefe Eclipse](docs/chefe-eclipse.png) | ![Diário de missões](docs/missoes.png) |
| **Modo Infinito** | **Power-up entre salas** |
| ![Sala gerada do modo Infinito](docs/infinito-sala.png) | ![Escolha de power-up](docs/infinito.png) |
| **Desafio diário** | **Speedrun com fantasma** |
| ![Desafio diário](docs/diario.png) | ![Speedrun](docs/speedrun.png) |
| **Acessibilidade** | **Modos de jogo** |
| ![Opções de acessibilidade](docs/acessibilidade.png) | ![Modos de jogo](docs/modos.png) |

<details>
<summary>Mais imagens (partes 1 e 2)</summary>

| Mapa dos mundos | Mundo 2 — água e nado |
| :---: | :---: |
| ![Mapa de seleção de mundos](docs/mapa.png) | ![Recife Submerso](docs/mundo2-recife.png) |
| **Mundo 2 — correntes de ar** | **Chefe: Tempestade Rubra** |
| ![Penhasco dos Ventos](docs/mundo2-vento.png) | ![Chefe do Mundo 2](docs/chefe-tempestade.png) |
| **Modo cooperativo** | **Editor de fases** |
| ![Dois jogadores](docs/cooperativo.png) | ![Editor de fases](docs/editor.png) |
| **Loja** | **Conquistas** |
| ![Loja de skins e rastros](docs/loja.png) | ![Conquistas](docs/conquistas.png) |
| **Chefe: Núcleo Ancestral** | **Fase concluída** |
| ![Arena do primeiro chefe](docs/chefe.png) | ![Tela de vitória](docs/vitoria.png) |

</details>

---

## Sobre o jogo

Você controla **Pix**, um pequeno robô corredor de capacete verde e cachecol laranja. Partindo da **Vila das Estrelas**, ele atravessa **11 mundos e 55 fases** — da terra firme ao espaço, ao coração de um vulcão, a um abismo de cristal, a uma floresta encantada, à fortaleza mecânica do Capitão Vulto, a um deserto dourado, a um vale assombrado, a um reino de doces e a uma ilha coberta de névoa — e enfrenta o **Núcleo Ancestral**, a **Tempestade Rubra**, o **Eclipse**, o **Colosso de Cristal**, a **Árvore Anciã**, o **Titã de Aço**, o **Escaravelho Dourado**, o **Barão Espectral**, o **Rei Pudim** e o **Sentinela da Névoa**. E dizem que um planeta do mapa esconde chefes secretos...

Todo o visual e o som são gerados por código, sem arquivos de imagem ou áudio externos:

- **Sprites** desenhados como pixel art em texto (`src/gfx/sprites.ts`) e convertidos em texturas na inicialização.
- **Tiles e cenários** com parallax gerados proceduralmente para cada um dos 45 temas.
- **Efeitos sonoros e trilha sonora** sintetizados em tempo real com a **Web Audio API**: uma trilha própria para cada mundo (com baixo, melodia, arpejos, acordes e bateria), uma para cada chefe, além de vila, mapa e créditos. As músicas ficam em `src/audio/songs.ts`, numa notação simples de notas, e o arranjo dinâmico (que muda conforme o que acontece no jogo) em `src/audio/arranger.ts`.
- **Ícone do jogo** feito a partir da arte do Pix em `art/pix-icon-source.png`; os tamanhos (aba do navegador, PWA, Android e iPhone) são gerados por `scripts/generate-icons.py`.

## Atualização: Seis idiomas

- 🌐 O jogo agora fala **português, inglês, espanhol, chinês simplificado, japonês e russo**. Troque em **Idioma** no menu principal ou nas Opções (as setas andam pela lista nos dois sentidos). Na primeira vez, o jogo escolhe o idioma do navegador.
- 🈶 Chinês e japonês usam a **Fusion Pixel Font** de 8 px, do mesmo tamanho da fonte do jogo. Para o download continuar pequeno e o jogo funcionar offline, o arquivo leva só os caracteres usados nas traduções (cerca de 30 KB por idioma). Depois de mudar textos em chinês ou japonês, gere de novo com `python3 scripts/cjk-font.py` (um teste avisa se faltar algum caractere).
- 🔤 O russo usa o pacote cirílico da Press Start 2P.

## Atualização: Ilha da Névoa, Pisão e segredos

- 🦶 **Quarta habilidade — Pisão**: no ar, aperte `V` (ou `J`, ou o botão com a seta para baixo no celular) e o Pix despenca com tudo. A onda de choque derrota inimigos em volta (até os blindados, se cair em cima) e quebra a **pedra rachada** (bloco com a seta dourada), que nada mais quebra.
- 🌫️ **Mundo 11 — Ilha da Névoa**: 5 fases novas (51 a 55). A ilha surge no mapa depois do Reino Doce. Pedras que só o pisão quebra, poços para descer e **plataformas de névoa** que viram pedra por alguns segundos depois de um pisão (piscam antes de sumir). No cume, o chefe **Sentinela da Névoa**: uma cabeça de pedra com duas mãos que esmagam o chão e **ficam presas** — suba na mão e dê um pisão para rachá-la; sem as mãos, a cabeça despenca e fica tonta.
- 🪞 **Terceiro chefe secreto — Reflexo**: o 3º portal do planeta secreto abre depois do Mundo 11. Uma cópia sombria do Pix **refaz o seu caminho com atraso**: não fique parado, dê a volta e pise nele. Depois ele espelha você do outro lado da arena e solta cacos de espelho. Vencer dá a skin **Espelho**.
- ⭐ **Saídas secretas e fases bônus**: as fases 7, 22 e 38 escondem uma caixa de pedra rachada com um portal dourado dentro (volte com o Pisão). Achar o portal abre uma **fase bônus** cheia de moedas, que aparece no mapa como uma estrela dourada ao lado da fase (toque nela ou aperte `B`). A primeira vitória dá moedas de prêmio.
- ⚔️ **Chefes revistos (Mundos 5 a 10)**: eles não fazem mais todos o mesmo "atira, leva um pisão, pula para longe e volta andando". O **Colosso** fica plantado no meio e foge rolando; a **Árvore Anciã** é enraizada e, depois de um pisão, afunda e brota do outro lado com bolotas caindo; o **Titã** patrulha de parede a parede e solta vapor quando é atingido; o **Escaravelho** corre de parede a parede e se enterra para sair embaixo de você; o **Barão** some e reaparece em cima de você; o **Rei Pudim** fica onde está e espirra balas de goma para todo lado.
- 🏆 As três prateleiras de troféus estão completas (Sentinela, Reflexo e Estrela secreta) e há conquistas novas.

## Atualização: Saves e ajustes

- 💾 **Saves**: em Opções > Saves há 3 espaços de save. Dá para trocar de save, começar um jogo novo, apagar e **mandar o save para outro aparelho** (por código copiado ou por arquivo) e recebê-lo do outro lado.
- 🌑 **Eclipse mais fácil**: o chefe da fase 15 tem menos vida, ataca mais devagar, descansa mais vezes no chão e avisa antes de virar a gravidade. Agora também solta o escudo extra durante a luta.

## Atualização: Estrelas, modo difícil e muito mais

- ⭐ **Estrelas por fase**: cada fase vale até 3 estrelas — concluir, fase perfeita (todas as moedas ou todos os inimigos) e terminar dentro do tempo-alvo. Aparecem no fim da fase e no mapa (total na barra de cima), e juntar estrelas dá prêmios: moedas, o bichinho Fantasminha (60) e a Auréola (todas as 150).
- 🎩 **Loja maior**: além de skins e rastros, **chapéus** (boné, festa, flor, fones, mago, viking, cartola), **efeitos de pulo** (corações, notas, estrelas, nuvens, faíscas) e **bichinhos que seguem o Pix** (pintinho, gatinho, morceguinho, robozinho, Fantasminha e o **Mini Orelha**, ganho ao vencer o chefe secreto Orelha).
- 🔥 **Modo difícil** (depois de zerar): chave no mapa. Inimigos mais rápidos, 3 vidas, sem escudo extra e chefes com armadura. Zerar tudo no difícil dá a **Coroa**.
- ⚔️ **Arena dos Chefes** (em Modos): os chefes que você já venceu, um atrás do outro, contra o relógio, com recorde.
- 📅 **Missões diárias e semanais**: 3 de cada, renovadas todo dia/semana, com moedas de prêmio (botão "Diárias" no quadro de missões da vila).
- 🏠 **Casa do Pix decorável**: botão "Decorar" no quarto — compre e coloque bandeirinhas ou pisca-pisca no teto, pelúcias na cama, aquário ou computador na mesa e vaso, globo, pufe, robô, foguete ou fliperama no chão.
- 📊 **Estatísticas por mundo** (aba Mundos): gráficos de barras de tempo, mortes, moedas, fases e estrelas de cada mundo. O mapa mostra também o tempo-alvo de cada fase.
- 🔗 **Fases do editor por código**: "Copiar código da fase" gera um código curto (PR1-...) para mandar a um amigo, que usa "Colar código de fase".
- 🎓 **Tutorial interativo** na primeira vez na fase 1: uma tarefa por vez, que se marca sozinha.
- 🏆 Novas conquistas e troféus: estrelas, modo difícil e Arena dos Chefes.

## Atualização: Reino Doce

- 🍮 **Mundo 10 — Reino Doce**: 5 fases novas (46 a 50). O Capitão Vulto rouba a chave do Portal do Vazio e foge para um reino onde tudo é doce. Mecânicas: **blocos de gelatina** que fazem o Pix quicar (segurando o pulo, ele quica bem mais alto) e **nuvens de algodão-doce** que afundam devagar enquanto você está em cima. Tem rio de chocolate, montanha de gelatina, caverna de caramelo e o chefe **Rei Pudim**, que pula atrás de você soltando balas de goma e dá saltos enormes, caindo onde está a sombra. No fim ele devolve a chave.

## Atualização: Vale Assombrado

- 👻 **Mundo 9 — Vale Assombrado**: 5 fases novas (41 a 45) com **blocos que trocam a cada pulo** (cada pulo inverte quais ficam sólidos: os azuis da lua ou os laranjas da chama), **fantasminhas** que atravessam paredes, um cemitério enevoado, uma mansão, um pântano, catacumbas escuras e o chefe **Barão Espectral**, que flutua no alto da torre do relógio, lança chamas fantasmas, some e reaparece em cima de você e mergulha até o chão (é aí que dá para pisar nele). No fim ele entrega a chave do Portal do Vazio.

## Atualização: Areias Douradas

- 🏜️ **Mundo 8 — Areias Douradas**: 5 fases novas (36 a 40) com **areia movediça** (afunda devagar: pule várias vezes para sair), **tempestades de areia** que avisam e empurram todo mundo, **cactos**, um **oásis**, a **Grande Pirâmide**, uma **tumba escura** e o chefe **Escaravelho Dourado**, que faz rochas rolarem e se enterra para sair embaixo de você.
- 🎵 **Música que reage ao jogo**: a mesma trilha fica mais suave com o Pix parado, completa correndo, ganha segunda voz, chimbal acelerado e viradas de bateria com inimigos por perto ou na tempestade, e chega ao máximo (melodia dobrada e pratos) na fuga da lava e no fim das lutas de chefe, que também **aceleram a música** a cada fase. Com **uma vida só**, entra uma batida de coração; **embaixo d'água** e na pausa a música fica abafada; ao cair, ela "afunda" até o Pix voltar. Instrumentos mais ricos (eco na melodia, vibrato, vozes dobradas, bumbo, caixa e pratos novos) e **músicas novas** para o menu, a vila, o mapa, os créditos e o final.
- ✨ **Polimento visual**: telas de 2 jogadores e desafio diário refeitas, botão "Pular" nas cenas e textos sem sobreposição no PC e no celular.
- ⚡ **Desempenho** (Opções > Desempenho: Automático / Leve / Bonito): no automático, PCs e celulares bons ficam com a tela em alta resolução e celulares simples entram no **modo leve**, com resolução menor, menos partículas, música com menos vozes e tremidas mais curtas. Se uma fase travar, o jogo alivia na hora e lembra disso no aparelho. O jogo também fica limitado a 60 quadros por segundo, para economizar bateria em telas de 90/120 Hz.
- ⭐ **Fase perfeita**: pegar todas as moedas ou derrotar todos os inimigos de uma fase dá **+1 vida** (para os dois no cooperativo), com um aviso curto no fim da fase.
- 🛡️ **Escudo extra nas lutas de chefe** (secretos e a partir do Mundo 4): um tempo depois de perder o escudo, aparece outro no chão ou numa plataforma da arena. Ele some se não for pego e são no máximo 2 por luta.
- 💡 **Dica ao abrir o jogo**: no computador sugere a **tela cheia** (um botão ou F11) e some sozinha em 4,5 s; no celular sugere **instalar o atalho** na tela inicial, com o passo a passo do aparelho, e fica até o jogador escolher instalar ou fechar. Só aparece na primeira vez, e depois fica em Opções > Instalar atalho. Em seguida, uma **abertura** desce do espaço estrelado pelo céu até o chão, o Pix cai no gramado e o menu aparece.
- 📱 No celular, os menus não mostram mais o destaque de opção escolhida (tocar já abre a tela); ele continua com teclado, mouse e controle.
- 🎮 **Tela de conexão do controle** (Opções > Conectar controle, ou tocando no aviso do menu): mostra se o navegador lê controles, espera a conexão com passo a passo, avisa quando conecta, desconecta ou falha (com dicas), lista os controles de cada jogador e testa cada botão, o analógico e a vibração num controle desenhado.

## Atualização: Fortaleza Mecânica

- ⚙️ **Mundo 7 — Fortaleza Mecânica**: 5 fases novas (31 a 35) com **serras circulares**, **esteiras**, **prensas** que tremem e descem do teto, **piso elétrico** e o chefe **Titã de Aço**, um robô gigante pilotado pelo Capitão Vulto (mísseis, saltos com onda de choque e varreduras de laser).
- 🏆 Troféu do Eclipse e uma terceira prateleira no quarto do Pix, com lugares reservados para as próximas atualizações; no mapa, uma ilha misteriosa espera o próximo mundo.

## Atualização: Floresta Encantada

- 🌳 **Mundo 6 — Floresta Encantada**: 5 fases novas (26 a 30) com **flores-plataforma** que abrem e fecham, **cogumelos saltitantes**, **plantas papa-moscas** (pise nelas fechadas!), **sementes no vento** nas copas das árvores, uma **toca escura com vaga-lumes** e o chefe **Árvore Anciã**, que faz brotar raízes espinhosas, atira bolotas e solta um vendaval de folhas.
- 🗺️ O mapa agora **rola arrastando** com o dedo ou o mouse.

## Atualização: Abismo de Cristal e chefes secretos

- 💎 **Mundo 5 — Abismo de Cristal**: 5 fases novas (21 a 25) com **plataformas de cristal** que acendem e apagam, **correnteza** no lago subterrâneo, **estalactites** que caem quando você passa embaixo, uma fase **no escuro** (só um círculo de luz em volta do Pix) e o chefe **Colosso de Cristal**, que soca o chão, faz chover cristais e rola pela arena.
- 🐕 **Chefes secretos** no planeta anelado: **Orelha, o Guardião** e o **Capitão Vulto** (que guarda um segredo sobre o Pix), cada um com arena e música próprias e uma **skin exclusiva** (Orelha e Rei do Vácuo).
- ✨ **Rastros da loja refeitos**, muito mais visíveis, com efeitos ao pular, pousar e dar dash.
- 📱 **Tela cheia no celular**, sem faixas pretas nas laterais.

## Atualização: Vale Vulcânico e planeta secreto

- 🌋 **Mundo 4 — Vale Vulcânico**: 5 fases novas (16 a 20) com **lava**, **gêiseres de fogo** que borbulham antes de disparar, **esteiras** que empurram, **brasas** que saltam da lava (não dá para pisar nelas — só a investida apaga), a **maré de lava** que sobe e desce nas Cavernas de Obsidiana e uma **fuga da parede de lava** no Coração do Vulcão.
- 🗺️ **Mapa maior**, que rola até a nova ilha do vulcão, e um **portal do Mundo 4** na vila.
- 🎬 Novas cenas de história (o vulcão acorda depois do final e a conclusão do Mundo 4) e novas falas dos personagens.
- 🪐 **Um segredo**: há um lugar no mapa que não dá para alcançar com as setas... Siga as pistas dos personagens. Lá dentro, três portais selados guardam **chefes que estão por vir**.
- 🏆 3 conquistas novas e categoria de speedrun do Mundo 4 (o "jogo completo" agora tem 20 fases).
- 🎵 **Trilha nova**: uma música para cada mundo e uma para cada luta contra chefe (e uma já pronta para os chefes do planeta secreto).
- 📱 Revisão de toda a interface no celular: as dicas de teclado (Esc, Enter, setas...) viram instruções de toque e toda tela tem um jeito de voltar tocando.

## Atualização: Fronteira Estelar

- 🚀 **Mundo 3 — Fronteira Estelar**: 5 fases espaciais com **gravidade baixa**, **inversores de gravidade** (andar no teto!), **portais**, **asteroides em movimento**, **lasers temporizados** (com aviso antes de ligar) e o drone patrulheiro.
- 🌑 **Chefe final, o Eclipse**, com **4 fases de ataque** — bombardeio estelar, varredura de lasers, inversão da gravidade da arena e fúria com teleportes — e uma **cena de final** com créditos.
- 📖 **Modo história**: cenas curtas entre os mundos com **caixas de diálogo** (retrato, nome e texto letra por letra) e a **Vila das Estrelas**, um hub com portais para os 3 mundos, loja, quadro de missões e **4 NPCs originais**: Vovó Bolt, Lumi, Capitão Brisa e Dra. Órbita.
- 📜 **Missões** principais e secundárias dadas pelos NPCs: **coletar itens** espalhados pelas fases, **vencer uma fase sem levar dano** e **terminar abaixo de um tempo**. Recompensas em **moedas** e **4 skins exclusivas**.
- ♾️ **Modo Infinito** (roguelike): salas montadas a partir de **blocos prontos**, **dificuldade crescente**, escolha de **power-up temporário** entre as salas (escudo, ímã, super pulo, turbo, vida extra e câmera lenta) e **seed compartilhável** — digite a seed de um amigo para jogar exatamente as mesmas salas.
- 📅 **Desafio diário**: uma fase gerada a partir da data — **igual para todo mundo** no mesmo dia — com **placar local do dia** e histórico dos dias anteriores.
- 🎬 **Clipes das fases**: o jogo grava a fase enquanto você joga (imagem e som). No painel de fase concluída, **Salvar clipe** baixa o vídeo (MP4 ou WebM, com o final da fase: até 2 minutos) e **Compartilhar** abre o compartilhar do celular com o vídeo e a mensagem que convida os amigos para o jogo, com o link.
- ⏱️ **Speedrun**: cronômetro com centésimos **por fase e geral**, categorias por fase, por mundo e jogo completo, **splits** com a diferença para o recorde, soma dos melhores trechos e um **fantasma** que grava os seus comandos e reproduz a melhor corrida ao seu lado.
- ♿ **Acessibilidade**: **modo daltônico** (protanopia, deuteranopia e tritanopia), **desligar tremida de câmera e flashes**, **velocidade do jogo 75%/100%**, **remapear teclas e botões do controle** e **texto grande**.
- 🌐 **Seis idiomas** — português, inglês, espanhol, chinês simplificado, japonês e russo —, com troca no menu principal e nas Opções (na primeira vez, o jogo usa o idioma do navegador). Todos os textos são traduzidos, inclusive diálogos, missões, conquistas e nomes das fases. Chinês e japonês usam uma fonte pixel de 8 px (Fusion Pixel Font) recortada só com os caracteres do jogo.
- 📱 **PWA**: instalável no celular e no computador e **jogável offline** depois da primeira visita (service worker e manifest próprios).
- ✅ **207 testes** cobrindo geração procedural (a mesma seed gera sempre a mesma fase e toda fase gerada é possível de terminar), missões, gravação e reprodução do fantasma, migração de save e traduções faltando.
- 💾 **Saves das partes 1 e 2 continuam funcionando**: o save é versionado e migrado automaticamente (quem zerou a parte 2 já encontra o Mundo 3 liberado).

## Atualização: Arquipélago Celeste

- 🌍 **Mundo 2 — Arquipélago Celeste**: 5 fases com **gelo escorregadio**, **molas**, **plataformas que caem**, **vento** (empurrões e correntes de ar) e **água com nado**, além do peixe-espinho e do inimigo blindado.
- ⛈️ **Chefe Tempestade Rubra**, com **3 fases de ataque**: chuva de gelo e rasantes, explosões radiais e mergulhos com onda de choque.
- 🧗 **Habilidades desbloqueáveis** com tutorial: **escalar paredes**, **planar** e **investida** (quebra blocos rachados e derrota blindados).
- 👥 **2 jogadores no mesmo teclado**: **cooperativo** (cada jogador com as próprias vidas; quem zera volta no próximo checkpoint) e **corrida**, com **câmera que acompanha os dois** e dá zoom.
- 🛠️ **Editor de fases**: **43 peças em 5 abas** (terreno, objetos, inimigos, mecânicas e especial) — lava, água, areia movediça, gelatina, névoa, todos os 10 inimigos, plataformas móveis, cristais, blocos que trocam no pulo, esteiras, gêiseres, prensas, lasers, serras, portais e correntes de ar; **minimapa**, prévia da peça no cursor, **3 slots** com miniatura, **exportar/importar JSON** e **teste instantâneo**.
- 🛍️ **Loja**: troque as moedas por **skins de cores** do Pix e **rastros de partícula**.
- 🏆 **Conquistas**, **estatísticas do jogador** e **tela de créditos**.
- 🗺️ **Mapa de seleção de mundos**, **trilha sonora por mundo** e **volume** separado (geral, música e efeitos).
- 🎮 **Gamepad** no jogo e em todos os menus.

## Modos de jogo

| Modo | Como acessar | O que é |
| --- | --- | --- |
| **História** | Menu → *Novo jogo* / *Continuar* | Campanha de 15 fases a partir da Vila das Estrelas, com cenas, NPCs e missões. Também dá para escolher fases liberadas no mapa dos mundos. |
| **Infinito** | Menu → *Modos de jogo* | Salas geradas sem fim, cada vez mais difíceis, com power-ups entre elas. Seed aleatória ou digitada; placar das melhores corridas. |
| **Desafio diário** | Menu → *Modos de jogo* | A fase do dia (seed baseada na data, em UTC), a mesma para todos. Placar local do dia com o seu nome. |
| **Speedrun** | Menu → *Modos de jogo* | Corridas cronometradas por fase, por mundo ou do jogo completo, com splits, recordes e fantasma (tecla `G` liga/desliga). Vidas infinitas. |
| **2 jogadores** | Menu → *Modos de jogo* | Cooperativo ou corrida no mesmo teclado (ou com dois gamepads). |
| **Editor de fases** | Menu → *Modos de jogo* | Crie, teste, salve e exporte suas próprias fases. |

## Recursos

- Correr, pular (altura variável, *coyote time* e *buffer* de pulo), **pulo duplo**, **dash** e as 3 habilidades
- 40 fases: Campos Verdes, Caverna de Cristal, Fábrica Enferrujada, Picos Gelados, Fortaleza do Núcleo, Lago Congelado, Recife Submerso, Ruínas Desmoronando, Penhasco dos Ventos, Olho da Tempestade, Base Lunar, Estação Orbital, Nebulosa Invertida, Cinturão de Asteroides, Cidadela do Eclipse, Encosta de Cinzas, Forja Antiga, Rio de Magma, Cavernas de Obsidiana, Coração do Vulcão, Geodo Cintilante, Lago Subterrâneo, Mina Abandonada, Prisma Sombrio, Coração do Abismo, Bosque Encantado, Pântano Florido, Copas Gigantes, Toca Sombria, Coração da Floresta, Fábrica de Engrenagens, Corredor das Prensas, Linha de Montagem, Circuito Elétrico, Topo da Fortaleza, Dunas Douradas, Oásis Escondido, Grande Pirâmide, Tumba Escura e Santuário do Sol
- 8 tipos de inimigo: gosma, saltador, morcego, torreta, peixe-espinho, gosma blindada, drone e brasa
- 3 chefes com padrões de ataque diferentes, várias fases de ataque e música própria
- **Orbes de energia** nas lutas das fases 10 e 15: aparecem de tempos em tempos numa plataforma da arena e, ao serem pegos, voam até o chefe causando o dano de um pisão
- **Escudo de chefe**: ao começar a luta, cada jogador ganha uma bolha azul que aguenta um golpe e, ao quebrar, dá alguns segundos de invencibilidade
- 5 vidas no início, moedas (vida extra a cada 50), checkpoints, plataformas móveis, espinhos, combos e bônus de tempo
- 30 conquistas, 11 missões, 12 skins (4 exclusivas de missões) e 7 rastros
- Tudo **salvo no `localStorage`** com save versionado e migração automática
- Partículas, rastros, tremida de câmera e transições (com opção de desligar)
- **Teclado**, **botões na tela** (celular/tablet) e **gamepad**, com controles remapeáveis
- **Botões na tela configuráveis**: arraste cada botão para outro lugar e mude o tamanho em **Opções → Acessibilidade → Botões na tela**; em **Remapear controles** dá para trocar as setas por um **joystick**
- **2 jogadores no mesmo celular**: cada jogador tem joystick e botões no seu lado da tela
- **Controles de videogame** (Xbox, PlayStation, Switch Pro, 8BitDo e genéricos USB/Bluetooth) no computador e no celular, com vibração

## Controles

### Um jogador

| Ação | Teclado | Toque | Gamepad |
| --- | --- | --- | --- |
| Correr | `←` `→` ou `A` `D` | Setas na tela | Analógico / direcional |
| Pular / nadar | `Espaço`, `W`, `Z` ou `↑` | Botão **A** | **A** |
| Pulo duplo | Pular de novo no ar | **A** no ar | **A** no ar |
| Dash | `Shift`, `X`, `K`, `S` ou `↓` | Botão **B** | **X** / **Y** / **RB** |
| Planar* | Segurar o pulo caindo | Segurar **A** | Segurar **A** |
| Escalar* | No ar, segurar a direção da parede | Idem | Idem |
| Investida* | Segurar `C` ou `L` e soltar | Segurar **C** | Segurar **B** / **LB** |
| Pisão** | No ar, `V` ou `J` | Botão com a seta para baixo | Direcional para baixo no ar |
| Pausar | `Esc` ou `P` | Botão **II** | **Start** |
| Ligar/desligar som | `M` | Menu de opções | — |

\* Habilidades conquistadas no Mundo 2. \*\* Conquistado no Mundo 11. As teclas e os botões do gamepad podem ser trocados em **Opções → Acessibilidade → Remapear controles**.

### Vila e diálogos

| Ação | Teclado | Toque | Gamepad |
| --- | --- | --- | --- |
| Falar com NPC / entrar no portal | `↓`, `S`, `E` ou `Enter` | Botão **!** (ou tocar no aviso) | **X** |
| Avançar o diálogo | `Enter`, `Espaço` ou `Z` | Tocar na tela | **A** |
| Ver missões / abrir a loja | Interagir com o quadro de missões / a loja da vila | Idem | Idem |
| Voltar ao menu | `Esc` | Botão **Menu** (canto superior direito) | **Start** |

A primeira tecla completa a frase que está sendo digitada; a seguinte passa para a próxima.

### Dois jogadores (mesmo teclado)

| Ação | Jogador 1 | Jogador 2 |
| --- | --- | --- |
| Mover | `A` `D` | `←` `→` |
| Pular | `W` | `↑` |
| Dash | `S` | `↓` |
| Investida | `E` | `Enter` |

Com dois gamepads, cada um comanda um jogador; com apenas um, ele fica com o jogador 2.

### Controle de videogame

Conecte o controle (USB ou Bluetooth) e **aperte qualquer botão**: por segurança, os navegadores só mostram o controle ao jogo depois de um botão ser apertado. Aparece um aviso de "controle conectado", e **Opções** mostra o nome do controle. Funciona nos menus e no jogo, inclusive com controles genéricos (direcional "hat"), vibra ao levar dano e ao acertar chefes (dá para desligar em **Acessibilidade**) e os botões podem ser trocados em **Remapear controles**.

### Editor de fases

Clique (ou toque) para desenhar, botão direito apaga, `Tab` troca de aba, `1`–`9` escolhem a peça da aba, `0` é a borracha, setas, roda do mouse ou o minimapa rolam o mapa, `T` testa, `Ctrl+S` salva, `Ctrl+Z` desfaz e `Esc` abre o menu (testar, salvar, slots com miniatura, tema, largura, código e JSON; dá para navegar com as setas).

As peças de mecânica usam símbolos que só existem no editor e viram os dados da fase ao testar: faixas seguidas formam uma peça só (uma plataforma móvel de 3 blocos, uma esteira de 5...), areia/gelatina/névoa/vento viram retângulos, a água fica numa camada própria por baixo das peças (dá para pôr peixes, moedas e espinhos dentro dela), prensas e lasers descem até o primeiro chão abaixo e os portais se ligam em pares, da esquerda para a direita.

## Instalar como app (PWA)

- **Android / Chrome / Edge**: abra o site e use **Opções → Instalar no dispositivo** (ou o botão de instalar do navegador).
- **iPhone / iPad**: no Safari, toque em **Compartilhar → Adicionar à Tela de Início**.

Depois da primeira visita o jogo inteiro fica guardado no aparelho e funciona **sem internet**. Quando há uma versão nova, ela é baixada na próxima vez que o jogo é aberto com conexão.

## Como rodar localmente

Requisitos: **Node.js 20+**.

```bash
npm install
```

```bash
npm run dev
```

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento em `http://localhost:5173/pixel-runner/` |
| `npm test` | Testes com Vitest |
| `npm run build` | Checagem de tipos + build de produção em `dist/` (com o service worker) |
| `npm run preview` | Serve o build de produção localmente (dá para testar o modo offline) |

## Estrutura do código

```
src/
├── main.ts               # Configuração do Phaser, idioma, acessibilidade, gamepad e service worker
├── scenes/               # Boot, Menu, Hub (vila), Cutscene, MissionLog, WorldMap, Level (Fase), HUD,
│                         # Pause, Tutorial, GameOver, Ending, Modes, Infinite, PowerUp, Daily, Speedrun,
│                         # TwoPlayer, Editor, Shop, Achievements, Options, Accessibility, Remap, TouchLayout,
│                         # SecretPlanet, Credits, Toast
├── levels/               # As 40 fases em arquivos de dados + blocos do modo Infinito (chunks.ts)
├── logic/                # Lógica pura, sem Phaser (testada com Vitest)
│   ├── score.ts          #   pontuação, vidas, combos, bônus e formatação de tempo
│   ├── progress.ts       #   desbloqueio e sequência de fases
│   ├── save.ts           #   save versionado, validação e migração
│   ├── levelParser.ts    #   conversão do mapa ASCII em dados
│   ├── procgen.ts        #   seeds, geração de salas e verificador de "fase possível"
│   ├── powerups.ts       #   power-ups e placar do modo Infinito
│   ├── daily.ts          #   desafio diário e placar do dia
│   ├── speedrun.ts       #   categorias, splits e recordes
│   ├── ghost.ts          #   gravação e reprodução do fantasma
│   ├── missions.ts       #   missões, itens e recompensas
│   ├── accessibility.ts  #   filtros de daltonismo, controles remapeados e opções
│   ├── laser.ts          #   ciclo dos lasers temporizados
│   ├── volcano.ts        #   gêiseres, maré e parede de lava (Mundo 4)
│   ├── crystal.ts        #   cristais que piscam e estalactites (Mundo 5)
│   ├── bossAssist.ts     #   orbes de energia das lutas de chefe
│   ├── touchLayout.ts    #   botões de toque, joystick e layout de 2 jogadores
│   ├── abilities.ts, editor.ts, shop.ts, stats.ts, achievements.ts, audioSettings.ts
├── story/                # NPCs, cenas, falas e os portais do planeta secreto (secretBosses.ts)
├── i18n/                 # Dicionários pt/en e traduções dos dados do jogo
├── objects/              # Player, inimigos, 3 chefes, perigos espaciais e vulcânicos, molas e plataformas
├── gfx/                  # Paleta, sprites em pixel art, skins e geração de texturas
├── audio/                # Efeitos e músicas com Web Audio (barramentos de volume separados)
├── input/                # Teclado por jogador (remapeável), toque e gamepad
├── systems/              # Save no localStorage, fantasmas, acessibilidade global e instalação do PWA
└── ui/                   # Texto pixelado, menus navegáveis, caixa de diálogo e botões de toque
build/serviceWorker.ts    # Plugin do Vite que gera o service worker no build
scripts/generate-icons.py # Gera os ícones a partir de art/pix-icon-source.png
art/                      # Arte original do Pix usada no ícone
public/                   # Manifest do PWA e ícones
tests/                    # Testes do Vitest
```

### Formato das fases

Cada fase é um arquivo em `src/levels/` com um mapa ASCII de 17 linhas (o mesmo formato usado pelo editor, pelo JSON exportado e pelos blocos do modo Infinito):

| Caractere | Significado |
| --- | --- |
| `#` | Chão (o topo é escolhido automaticamente) |
| `X` / `I` / `Q` | Bloco sólido / gelo escorregadio / bloco rachado |
| `Z` | Pedra rachada (só o Pisão quebra) |
| `-` / `F` | Plataforma atravessável / plataforma que cai |
| `^` / `S` / `V` | Espinhos / mola / inversor de gravidade |
| `o` | Moeda (algumas viram itens de missão quando a missão está ativa) |
| `P` / `G` / `K` | Início / chegada / checkpoint |
| `w` `h` `b` `t` `f` `a` `d` `e` | Gosma, saltador, morcego, torreta, peixe, blindado, drone, brasa |
| `L` | Lava (mata ao encostar) |
| `A` | Orbe de habilidade |
| `B` / `\|` | Chefe / portão da arena |

Gravidade, água, vento, plataformas móveis, portais, asteroides, lasers, gêiseres, esteiras, maré e parede de lava, orbes de energia dos chefes e dicas ficam em listas separadas no mesmo arquivo. Os testes verificam que todas as fases são válidas.

### Formato do JSON exportado pelo editor

```json
{
  "format": "pixel-runner-level",
  "version": 1,
  "name": "Minha fase",
  "theme": "grass",
  "map": ["....", "...", "17 linhas no total"],
  "water": ["opcional: mesma forma do mapa, ~ = água por baixo das peças"]
}
```

## Publicação

O deploy é automático no **GitHub Pages** pelo workflow `.github/workflows/deploy.yml` a cada push na `main`: instala as dependências, roda os testes, gera o build (com `base: "/pixel-runner/"`) e publica a pasta `dist/`.

> Na primeira vez, ative em **Settings → Pages → Build and deployment → Source: GitHub Actions**.

O planejamento está em [PLANO_V2.md](PLANO_V2.md), [PLANO_V3.md](PLANO_V3.md) e [PLANO_V4.md](PLANO_V4.md), e as decisões de design em [DECISOES.md](DECISOES.md).

## Créditos

- Código, design de fases, história, pixel art, música e sons: **Arthur Souza Soares**
- Fonte [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) (SIL Open Font License), empacotada via `@fontsource`
- Feito com [Phaser 3](https://phaser.io), [TypeScript](https://www.typescriptlang.org), [Vite](https://vite.dev) e [Vitest](https://vitest.dev)

Licença MIT.
