# Calcinador UI

Panel de control web para el **Calcinador** — PWM, osciloscopio, integración ESP8266 → Arduino Mega.

## Sitio publico

**https://degonzalezs.github.io/calsinador-ui/**

## Desarrollo local

```bash
npm install
npm run dev
```

Abrir http://localhost:5173

## Configuracion ESP

Copiar `.env.example` a `.env` y ajustar la IP del ESP-01:

- FAMILIA GONZALEZ GARCIA: `http://192.168.2.12`
- Dani Gonzalez: `http://192.168.40.6`

## Publicar cambios

Cada push a `main` despliega automaticamente en GitHub Pages.

Manual:

```bash
npm run deploy
```

## Repositorio

https://github.com/degonzalezs/calsinador-ui
