# Catálogo compartilhado do Recomeço

O serviço publica clínicas aprovadas, grupos, profissionais, catálogo de substâncias e mensagens administrativas. Diário, registros de uso, vínculos familiares, avaliações e outros dados pessoais ficam no navegador. Os convites de grupo publicados ficam disponíveis aos leitores do catálogo.

1. Execute `node directory-server.mjs` em um servidor com Node, armazenamento persistente e HTTPS via proxy reverso. Configure `RECOMECO_DIRECTORY_TOKEN` com uma chave aleatória de pelo menos 32 caracteres. `RECOMECO_DIRECTORY_FILE` indica o arquivo persistente. Use uma instância do serviço por arquivo.
2. Configure `VITE_RECOMECO_DIRECTORY_URL` com a URL HTTPS completa de `/directory` e execute `npm run build`. Distribua a pasta `dist` atualizada para todas as instalações uma vez. A configuração da URL é pública. A chave de publicação pertence ao servidor e nunca deve ser incluída no build.
3. No navegador que contém os cadastros existentes, abra o painel administrativo e informe a chave de publicação. A primeira alteração administrativa publica os cadastros públicos desse navegador junto com a alteração. Depois disso, todas as instalações configuradas consultam o catálogo central a cada 15 segundos enquanto o painel está carregado e quando a janela volta ao foco.

Sem a URL configurada, a extensão continua no modo local. As atualizações do código da extensão seguem o canal de distribuição instalado em cada navegador.
