document.addEventListener('DOMContentLoaded', () => {
    const username = 'PTmiguel-ggs';
    // Busca até 100 repositórios ordenados pela data de atualização
    const url = `https://api.github.com/users/${username}/repos?per_page=100&sort=updated`;
    const grid = document.querySelector('.grid');

    if (grid) {
        fetch(url)
            .then(response => {
                if (!response.ok) throw new Error(`Erro HTTP: ${response.status}`);
                return response.json();
            })
            .then(repos => {
                grid.innerHTML = '';

                // Verifica se repos é uma lista (array). Se for erro da API, é um objeto.
                if (!Array.isArray(repos)) {
                    console.error('Erro na resposta da API:', repos);
                    grid.innerHTML = '<p style="color: white; text-align: center;">Erro ao carregar repositórios. Verifique a consola.</p>';
                    return;
                }

                repos.forEach(repo => {
                    const card = document.createElement('div');
                    card.className = 'card';

                    // SEGURANÇA: Usar textContent e createElement previne ataques XSS
                    const h3 = document.createElement('h3');
                    h3.textContent = repo.name;

                    const p = document.createElement('p');
                    p.textContent = repo.description || 'Sem descrição disponível.';

                    const a = document.createElement('a');
                    a.href = repo.html_url;
                    a.target = "_blank";
                    a.className = "btn";
                    a.textContent = "Ver no GitHub";

                    card.appendChild(h3);
                    card.appendChild(p);
                    card.appendChild(a);
                    
                    grid.appendChild(card);
                });
            })
            .catch(err => {
                console.error('Erro ao carregar projetos:', err);
                grid.innerHTML = '<p style="color: white; text-align: center;">Não foi possível carregar os projetos.</p>';
            });
    }

    // Lógica da Área Secreta (TradingView)
    const btnSecret = document.getElementById('btn-secret');
    const secretArea = document.getElementById('secret-area');

    if (btnSecret) {
        btnSecret.addEventListener('click', () => {
            const pass = prompt("Insira a palavra-passe de acesso:");
            
            if (pass === "2122") {
                alert("Acesso Autorizado.");
                secretArea.classList.remove('hidden');
                btnSecret.style.display = 'none'; // Esconde o botão após sucesso
                loadTradingView();
            } else {
                alert("Acesso Negado.");
            }
        });
    }

    function loadTradingView() {
        // Injeta o script do TradingView apenas se a password estiver correta
        const script = document.createElement('script');
        script.src = "https://s3.tradingview.com/tv.js";
        script.async = true;
        script.onload = () => {
            new TradingView.widget({
                "width": "100%",
                "height": 500,
                "symbol": "BINANCE:BTCUSDT",
                "interval": "D",
                "timezone": "Etc/UTC",
                "theme": "dark",
                "style": "1",
                "locale": "br",
                "toolbar_bg": "#f1f3f6",
                "enable_publishing": false,
                "allow_symbol_change": true,
                "container_id": "tradingview_chart"
            });
        };
        document.body.appendChild(script);
    }

    // Lógica do Bot de Trading (Simulação)
    const btnStartBot = document.getElementById('btn-start-bot');
    const botLogs = document.getElementById('bot-logs');
    const botBalanceEl = document.getElementById('bot-balance');
    const botProfitEl = document.getElementById('bot-profit');
    const btcPriceEl = document.getElementById('btc-price');
    
    let botActive = false;
    let balance = 10000;
    let startBalance = 10000;
    let ws = null;
    let position = null; // { entry: number, amount: number }
    let tradeHistory = [];
    let lastTradeTime = 0;

    if (btnStartBot) {
        btnStartBot.addEventListener('click', () => {
            if (!botActive) {
                startBot();
            } else {
                stopBot();
            }
        });
    }

    function startBot() {
        botActive = true;
        startBalance = balance;
        tradeHistory = [];
        
        btnStartBot.textContent = "PARAR BOT E VER RESUMO";
        btnStartBot.style.background = "#ef4444"; // Vermelho
        
        addLog("=== INICIANDO PAPER TRADING EM TEMPO REAL ===");
        addLog("Conectando à Binance (BTC/USDT)...");

        // Conexão WebSocket Real
        ws = new WebSocket('wss://stream.binance.com:9443/ws/btcusdt@trade');

        ws.onmessage = (event) => {
            const data = JSON.parse(event.data);
            const price = parseFloat(data.p);
            
            if (btcPriceEl) btcPriceEl.textContent = `BTC: $${price.toFixed(2)}`;
            
            runStrategy(price);
        };

        ws.onerror = (err) => {
            addLog("Erro de conexão. Tente novamente.");
            stopBot();
        };
    }

    function stopBot() {
        botActive = false;
        if (ws) ws.close();
        
        btnStartBot.textContent = "Iniciar Bot IA";
        btnStartBot.style.background = ""; // Reset cor
        
        // Fecha posição se existir
        if (position) {
            const currentPrice = parseFloat(btcPriceEl.textContent.split('$')[1]);
            const value = position.amount * currentPrice;
            balance += value;
            addLog(`Posição fechada ao parar. Saldo devolvido.`);
            position = null;
            updateUI();
        }

        generateSummary();
    }

    function addLog(msg) {
        const p = document.createElement('p');
        const time = new Date().toLocaleTimeString();
        p.textContent = `[${time}] ${msg}`;
        botLogs.prepend(p); // Adiciona a mensagem mais recente no topo
        // Mantém apenas os últimos 50 logs para não pesar
        if (botLogs.children.length > 50) {
            botLogs.removeChild(botLogs.lastChild);
        }
    }

    function runStrategy(price) {
        const now = Date.now();
        if (now - lastTradeTime < 1000) return; // Limita a 1 verificação por segundo

        if (!position) {
            // Estratégia de Entrada: Compra aleatória para demonstração (Paper Trading)
            // Na vida real, aqui entraria a análise de indicadores (RSI, MACD)
            if (Math.random() > 0.95) { // 5% de chance de comprar a cada tick
                const investAmount = balance * 0.5; // Investe 50% do saldo
                const amount = investAmount / price;
                balance -= investAmount;
                
                position = { entry: price, amount: amount };
                lastTradeTime = now;
                
                addLog(`COMPRA: ${amount.toFixed(5)} BTC a $${price.toFixed(2)}`);
                updateUI();
            }
        } else {
            // Estratégia de Saída: Scalping (Lucro pequeno ou Stop Loss curto)
            const currentValue = position.amount * price;
            const entryValue = position.amount * position.entry;
            const pnl = currentValue - entryValue;
            const pnlPercent = (pnl / entryValue) * 100;

            // Vende se lucro > 0.05% ou prejuízo < -0.02%
            if (pnlPercent > 0.05 || pnlPercent < -0.02) {
                balance += currentValue;
                
                const type = pnl > 0 ? "LUCRO" : "PREJUÍZO";
                addLog(`VENDA (${type}): Fechado a $${price.toFixed(2)}. PNL: $${pnl.toFixed(2)}`);
                
                tradeHistory.push({ pnl: pnl, type: type });
                position = null;
                lastTradeTime = now;
                updateUI();
            }
        }
    }

    function updateUI() {
        const totalProfit = balance - 10000; // Baseado no saldo inicial fixo de 10k
        
        botBalanceEl.textContent = `$${balance.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
        botProfitEl.textContent = `$${totalProfit.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
        botProfitEl.style.color = totalProfit >= 0 ? '#4ade80' : '#f87171';
    }

    function generateSummary() {
        const totalTrades = tradeHistory.length;
        const wins = tradeHistory.filter(t => t.pnl > 0).length;
        const totalPnl = balance - startBalance;

        const summary = `
        RESUMO DA SESSÃO:
        -----------------
        Total de Trades: ${totalTrades}
        Trades Vencedores: ${wins}
        Saldo Final: $${balance.toFixed(2)}
        Lucro Total: $${totalPnl.toFixed(2)}
        `;
        
        alert(summary);
        addLog("--- SESSÃO FINALIZADA ---");
    }
});