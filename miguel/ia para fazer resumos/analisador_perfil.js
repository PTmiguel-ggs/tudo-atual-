const https = require('https');
const http = require('http');
const url = require('url');

// Função auxiliar para fazer requisições HTTPS sem dependências externas
function fetchGitHubAPI(endpoint) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'api.github.com',
            path: endpoint,
            method: 'GET',
            headers: {
                'User-Agent': 'NodeJS-Profile-Analyzer', // GitHub exige User-Agent
                'Accept': 'application/vnd.github.v3+json'
            }
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                if (res.statusCode === 404) {
                    resolve(null);
                } else if (res.statusCode === 403) {
                    reject(new Error(`Limite da API do GitHub excedido (403). Tente novamente em uma hora.`));
                } else if (res.statusCode !== 200) {
                    reject(new Error(`Erro na API (${res.statusCode}): ${res.statusMessage}`));
                } else {
                    try {
                        resolve(JSON.parse(data));
                    } catch (e) {
                        reject(e);
                    }
                }
            });
        });

        req.on('error', (e) => reject(e));
        req.end();
    });
}

// Lógica de Análise (separada para ser usada pela API)
async function gerarAnalise(username) {
    try {
        const [perfil, repos] = await Promise.all([
            fetchGitHubAPI(`/users/${username}`),
            fetchGitHubAPI(`/users/${username}/repos?sort=updated&per_page=10`)
        ]);

        if (!perfil) {
            return { erro: "Usuário não encontrado." };
        }

        const dadosParaAnalise = {
            usuario: {
                nome: perfil.name || username,
                bio: perfil.bio,
                empresa: perfil.company,
                localizacao: perfil.location,
                site: perfil.blog,
                seguidores: perfil.followers,
                repos_publicos: perfil.public_repos
            },
            ultimos_projetos: repos.map(r => ({
                nome: r.name,
                descricao: r.description,
                linguagem_principal: r.language,
                estrelas: r.stargazers_count,
                topicos: r.topics
            }))
        };

        const prompt = `
Aja como um recrutador técnico sênior. Analise os seguintes dados brutos de um perfil do GitHub e forneça um resumo profissional:

DADOS DO CANDIDATO:
\`\`\`json
${JSON.stringify(dadosParaAnalise, null, 2)}
\`\`\`

TAREFA:
1. Resuma a senioridade estimada e stack principal.
2. Destaque 3 pontos fortes baseados nos projetos recentes.
3. Sugira uma abordagem para recrutamento.
`;

        return { sucesso: true, prompt: prompt };
    } catch (error) {
        return { erro: error.message };
    }
}

// HTML da Interface
const htmlTemplate = `
<!DOCTYPE html>
<html lang="pt">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Analisador de GitHub</title>
    <style>
        body { font-family: sans-serif; max-width: 800px; margin: 40px auto; padding: 0 20px; background: #f4f4f9; }
        .container { background: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        input { padding: 10px; width: 70%; border: 1px solid #ddd; border-radius: 4px; font-size: 16px; }
        button { padding: 10px 20px; background: #2ea44f; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 16px; }
        button:hover { background: #2c974b; }
        #resultado { margin-top: 20px; white-space: pre-wrap; background: #f6f8fa; padding: 15px; border-radius: 4px; border: 1px solid #ddd; display: none; }
        .loading { color: #666; display: none; margin-top: 10px; }
    </style>
</head>
<body>
    <div class="container">
        <h1>🔍 Analisador de Perfil GitHub</h1>
        <div style="display: flex; gap: 10px;">
            <input type="text" id="username" placeholder="Digite o usuário do GitHub (ex: torvalds)" />
            <button onclick="analisar()">Gerar Relatório</button>
        </div>
        <div id="loading" class="loading">Analisando... aguarde...</div>
        <div id="resultado"></div>
    </div>

    <script>
        async function analisar() {
            const user = document.getElementById('username').value;
            if (!user) return alert('Digite um usuário!');
            
            document.getElementById('loading').style.display = 'block';
            document.getElementById('resultado').style.display = 'none';
            document.getElementById('resultado').innerText = '';

            try {
                const res = await fetch('/api/analisar?user=' + user);
                const data = await res.json();
                
                document.getElementById('loading').style.display = 'none';
                const resultadoDiv = document.getElementById('resultado');
                resultadoDiv.style.display = 'block';
                
                if (data.erro) {
                    resultadoDiv.innerText = '❌ ' + data.erro;
                    resultadoDiv.style.color = 'red';
                } else {
                    resultadoDiv.innerText = data.prompt;
                    resultadoDiv.style.color = '#333';
                    
                    // Botão de copiar
                    const copyBtn = document.createElement('button');
                    copyBtn.innerText = 'Copiar Texto para IA';
                    copyBtn.style.marginTop = '10px';
                    copyBtn.style.background = '#0969da';
                    copyBtn.onclick = () => {
                        navigator.clipboard.writeText(data.prompt);
                        alert('Copiado para a área de transferência!');
                    };
                    resultadoDiv.prepend(document.createElement('br'));
                    resultadoDiv.prepend(copyBtn);
                }
            } catch (e) {
                alert('Erro ao conectar com o servidor.');
            }
        }
    </script>
</body>
</html>
`;

// Servidor HTTP
const server = http.createServer(async (req, res) => {
    const parsedUrl = url.parse(req.url, true);

    // Rota da API
    if (parsedUrl.pathname === '/api/analisar' && req.method === 'GET') {
        const resultado = await gerarAnalise(parsedUrl.query.user);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(resultado));
        return;
    }

    // Rota Principal (Site)
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(htmlTemplate);
});

server.listen(3000, () => {
    console.log('✅ Servidor rodando! Acesse: http://localhost:3000');
});