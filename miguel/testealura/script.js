let cardContainer = document.querySelector(".card-container");
let inputBusca = document.querySelector("#input-busca");
let filtroRaridade = document.querySelector("#filtro-raridade");
let filtroElixir = document.querySelector("#filtro-elixir");
let filtroArena = document.querySelector("#filtro-arena");
let filtroEvolucao = document.querySelector("#filtro-evolucao");
let cardCountElement = document.querySelector("#card-count");

// Adiciona um "ouvinte de evento" para a tecla Enter no campo de busca
inputBusca.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
        iniciarBusca();
    }
});

let dados = [];

// Função que carrega os dados do JSON uma única vez
async function carregarDados() {
    try {
        const resposta = await fetch("data.json");
        dados = await resposta.json();
        renderizarCards(dados); // Mostra todos os cards inicialmente
    } catch (error) {
        console.error("Erro ao carregar os dados:", error);
    }
}

// Função chamada pelo botão "Buscar"
function iniciarBusca() {
    const termoBusca = inputBusca.value.toLowerCase().trim();
    const raridade = filtroRaridade.value;
    const elixir = filtroElixir.value;
    const arena = filtroArena.value;
    const temEvolucao = filtroEvolucao.checked;

    const resultados = dados.filter(dado => {
        const buscaValida = !termoBusca ||
            dado.nome.toLowerCase().includes(termoBusca) ||
            dado.descrição.toLowerCase().includes(termoBusca) ||
            dado.raridade.toLowerCase().includes(termoBusca) ||
            dado.elixir.toString().includes(termoBusca);

        let raridadeValida;
        if (raridade === 'todas') {
            raridadeValida = true;
        } else if (raridade === 'herois') {
            raridadeValida = !!dado.heroi; // A carta é válida se tiver a propriedade 'heroi'
        } else {
            raridadeValida = dado.raridade === raridade;
        }

        const elixirValido = elixir === 'todos' || dado.elixir == elixir;

        const arenaValida = arena === 'todas' || dado.arena == arena;

        const evolucaoValida = !temEvolucao || (temEvolucao && dado.evolucao);


        // A carta só aparece se passar em TODOS os filtros
        return buscaValida && raridadeValida && elixirValido && arenaValida && evolucaoValida;
    });

    renderizarCards(resultados);
}

function renderizarCards(cardsParaRenderizar) {
    cardContainer.innerHTML = ""; // Limpa o container antes de renderizar

    // Atualiza o contador de cartas
    cardCountElement.textContent = `Exibindo ${cardsParaRenderizar.length} de ${dados.length} cartas`;

    if (cardsParaRenderizar.length === 0) {
        cardContainer.innerHTML = `<p class="sem-resultados">Nenhum resultado encontrado para sua busca.</p>`;
        return;
    }

    for (let dado of cardsParaRenderizar) {
        // Cria um nome de classe seguro para CSS, removendo acentos e convertendo para minúsculas.
        const raridadeClass = dado.raridade.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

        let article = document.createElement("article");
        article.classList.add(raridadeClass); // Adiciona a classe de raridade segura
        if (dado.evolucao) {
            article.classList.add('evolucao'); // Adiciona classe de evolução
        }

        // Lógica para adicionar o link da wiki, se existir
        let linkWikiHTML = '';
        if (dado.link) {
            linkWikiHTML = `<a href="${dado.link}" target="_blank">Saiba Mais na Wiki</a>`;
        }

        // Adiciona os URLs das imagens como data attributes para facilitar o acesso
        article.dataset.normalImage = dado.imagem;
        if (dado.imagem_evolucao) {
            article.dataset.evolvedImage = dado.imagem_evolucao;
        }
        article.innerHTML = `
            <div class="imagem-container">
                <img src="${dado.evolucao ? dado.imagem_evolucao : dado.imagem}" alt="Imagem da carta ${dado.nome}" class="card-imagem">
            </div>
            <h2>${dado.nome}</h2>
            <p class="card-info"><strong>Raridade:</strong> ${dado.raridade} | <strong>Custo:</strong> ${dado.elixir} Elixir | <strong>Arena:</strong> ${dado.arena}</p>
            <p class="card-descricao">${dado.descrição}</p>
            ${linkWikiHTML}
        `;
        cardContainer.appendChild(article);

        // Adiciona o evento de clique APENAS se a carta tiver evolução
        if (dado.evolucao) {
            article.addEventListener('click', (event) => {
                const imageContainer = article.querySelector('.imagem-container');
                // Impede o giro se o clique for no botão/link ou se o modo herói estiver ativo
                if (event.target.tagName === 'BUTTON' || event.target.tagName === 'A' || article.classList.contains('modo-heroi')) {
                    return;
                }

                // Impede múltiplos cliques durante a animação
                if (imageContainer.classList.contains('is-flipping')) {
                    return;
                }
                imageContainer.classList.add('is-flipping');

                // Lógica para trocar a imagem no meio da animação
                setTimeout(() => {
                    const cardImage = imageContainer.querySelector('.card-imagem');
                    const normalImage = article.dataset.normalImage;
                    const evolvedImage = article.dataset.evolvedImage;

                    if (cardImage.src === normalImage) {
                        cardImage.src = evolvedImage;
                    } else {
                        cardImage.src = normalImage;
                    }
                    // Remove a classe de animação DEPOIS que ela terminar
                    setTimeout(() => {
                        imageContainer.classList.remove('is-flipping');
                    }, 300);
                }, 300); // Metade da duração da animação (0.6s)
            });
        }

        // Lógica para o botão de Herói
        if (dado.heroi) {
            const botaoHeroi = document.createElement('button');
            botaoHeroi.classList.add('botao-habilidade');
            article.appendChild(botaoHeroi);

            botaoHeroi.addEventListener('click', (event) => {
                event.stopPropagation(); // Impede que o clique no botão ative outros eventos do card

                const cardImage = article.querySelector('.card-imagem');
                const cardDescricao = article.querySelector('.card-descricao');
                const isHeroActive = article.classList.toggle('modo-heroi');
                const imageContainer = article.querySelector('.imagem-container');

                if (isHeroActive) {
                    // Ativa o modo Herói
                    imageContainer.classList.add('is-flipping'); // Inicia a animação de virar
                    setTimeout(() => {
                        cardImage.src = dado.heroi.imagem;
                        cardDescricao.innerHTML = `<strong>Habilidade de Evolução:</strong> ${dado.heroi.descricao}`;
                        botaoHeroi.textContent = 'Desativar Heroi';
                        // A imagem já virou, agora removemos a classe para permitir que vire de volta
                        imageContainer.classList.remove('is-flipping');
                    }, 150); // Metade da animação de 0.3s

                    // Remove a animação de evolução se estiver ativa
                    if (dado.evolucao) article.classList.remove('evolucao');
                } else {
                    // Desativa o modo Herói
                    imageContainer.classList.add('is-flipping'); // Inicia a animação para virar de volta
                    setTimeout(() => {
                        cardImage.src = dado.evolucao ? dado.imagem_evolucao : dado.imagem;
                        cardDescricao.textContent = dado.descrição;
                        botaoHeroi.textContent = 'Heroi';
                        imageContainer.classList.remove('is-flipping');
                    }, 150);

                    // Readiciona a animação de evolução se necessário
                    if (dado.evolucao) article.classList.add('evolucao');
                }
            });

            // Define o texto inicial do botão
            botaoHeroi.textContent = article.classList.contains('modo-heroi') ? 'Desativar Heroi' : 'Heroi';
        }
    }
}

// Carrega os dados assim que a página é aberta
carregarDados();