# RoadFlow — App Local Portátil de Roadmaps de Tecnologia

Aplicativo web **100% offline-first**, sem backend e sem banco de dados externo, para acompanhamento de roadmaps de estudo em tecnologia (Front-end, Back-end, Analista de Dados, Cientista de Dados & IA e Git/GitHub).

Todos os dados (progresso, notas em Markdown, links pessoais, histórico do heatmap, tarefas e trilhas customizadas) ficam salvos localmente no navegador via **IndexedDB** (com espelhamento em `localStorage`).

---

## Como rodar no PC (Linux e Windows)

### Linux
1. Dê permissão de execução (apenas na primeira vez):
   ```bash
   chmod +x iniciar.sh
   ```
2. Execute:
   ```bash
   ./iniciar.sh
   ```

### Windows
1. Dê duplo clique no arquivo `iniciar.bat`.

Ambos os scripts verificam se a pasta `dist/` existe (gerando o build se necessário), sobem um servidor local na porta `8080`, abrem o navegador e exibem o endereço da sua rede Wi-Fi.

---

## Como acessar e instalar no Celular (PWA)

1. Certifique-se de que o celular e o PC estão na **mesma rede Wi-Fi**.
2. Inicie o app no PC com `iniciar.sh` ou `iniciar.bat`.
3. No navegador do celular (Chrome no Android / Safari no iOS), acesse o link exibido no terminal (ex.: `http://192.168.0.15:8080`).
4. Toque em **Adicionar à tela inicial** (ou **Instalar aplicativo**) para usar como PWA offline.

---

## Modo Arquivo Único (`build:standalone`)

Caso queira abrir o app com duplo clique diretamente em `file://` sem servidor local:

```bash
npm run build:standalone
```

Isso gera `dist-standalone/index.html`. *(Para melhor estabilidade de armazenamento e cache PWA, prefira `iniciar.sh` / `iniciar.bat`.)*

---

## Backup e Restauração entre Dispositivos

Como os dados ficam no navegador de cada dispositivo:

1. No dispositivo de origem, clique em **Backup Rápido** (ícone de download na barra direita) ou vá em **Backup & Dados → Exportar JSON Completo** para baixar `roadflow-backup-YYYY-MM-DD.json`.
2. No outro dispositivo (ex.: celular ou outro sistema operacional), abra **Backup & Dados → Importar Backup JSON**, escolha o arquivo e selecione **Mesclar** (mantém os registros mais recentes) ou **Substituir Tudo**.
