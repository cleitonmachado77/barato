# BaratoHoje

Monte o PC peça por peça com anúncios usados do Facebook Marketplace e da OLX, o mais perto possível de você.

## Rodar

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

As chaves ficam em `.env.local`:

- `LOBSTR_API_KEY` — Facebook Marketplace
- `PILOTERR_API_KEY` — OLX (e fallback do Marketplace)
- `NEXT_PUBLIC_GA_MEASUREMENT_ID` — Google Analytics 4 (`G-LVC9RWYS9G`)
- `NEXT_PUBLIC_ADSENSE_CLIENT` — Google AdSense (`ca-pub-1748171953398330`)
- `NEXT_PUBLIC_ADSENSE_SLOT_LATERAL` — bloco vertical da lateral direita (`8288905048`)
- `NEXT_PUBLIC_ADSENSE_SLOT_LATERAL_ESQ` — bloco vertical da lateral esquerda (`5103650146`)
- `NEXT_PUBLIC_ADSENSE_SLOT_FAIXA` — bloco horizontal do rodapé (`6975823374`)

Nunca exponha as chaves de API no frontend. As buscas passam pelas rotas `/api/*`. Os IDs do Analytics e do AdSense são públicos e vão no layout. O arquivo `public/ads.txt` autoriza o Google a vender anúncios neste domínio.
