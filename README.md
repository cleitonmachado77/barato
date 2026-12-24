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

Nunca exponha essas chaves no frontend. As buscas passam pelas rotas `/api/*`.
