# AURA — Feel the Sound. Live the Atmosphere.

Experiência musical imersiva para navegador, inspirada em interfaces translúcidas e iluminação dinâmica estilo Ambilight. Construída com **React**, **Vite**, **TypeScript**, **Tailwind CSS** e **Web Audio API**.

## Funcionalidades
- **Efeito Ambilight reativo**: análise de frequências em tempo real (subgrave, grave, médios e agudos) com suavização matemática.
- **8 Visualizadores**: Aura, Spectrum, Waveform, Circular, Partículas, Minimal, Orb e Ambilight.
- **10 Presets visuais**: Midnight, Nebula, Inferno, Ocean, Pure, Aurora, Vinyl, Apple, Club e Cinema.
- **Extração automática de cores da capa** usando Canvas API.
- **Importação de músicas locais**: MP3, WAV, OGG, M4A, FLAC (arrastar e soltar ou seletor de arquivos), processadas 100% localmente.
- **Músicas de demonstração com sintetizador Web Audio**: som real imediato, sem links quebrados.
- **Letras sincronizadas (.LRC e .TXT)** com clique para avançar na música.
- **Captura de áudio de aba** (`getDisplayMedia`) com prevenção de eco.
- **Personalização completa** com persistência no `localStorage`, exportação/importação JSON e modo economia de bateria.
- **Atalhos de teclado**: Espaço, Setas, `M`, `F`, `L`, `V` e `Esc`.

## Como executar localmente
```bash
npm install
npm run dev
```

## Build para produção
```bash
npm run build
```

## Publicar no GitHub e Vercel
1. Crie um repositório no GitHub e envie todos os arquivos desta pasta.
2. Na Vercel, clique em **Add New Project** e importe o repositório.
3. A Vercel detecta automaticamente **Vite** (`npm run build` / pasta `dist`). Clique em **Deploy**.

## Limitações do navegador
- Arquivos locais são processados apenas em memória por privacidade e segurança do navegador. Após recarregar a página, é necessário selecioná-los novamente.
- Serviços de streaming protegidos por DRM não expõem o áudio bruto para análise de frequência. Use arquivos locais ou a captura de aba autorizada.
