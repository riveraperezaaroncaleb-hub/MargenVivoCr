# MargenVivo — Frontend

Interfaz web de MargenVivo CR, una plataforma multiempresa para la gestión financiera y operativa de PyMEs costarricenses. Consume la API REST del repositorio y ofrece autenticación, dashboard, inventario, compras, ventas, gastos, contactos y gobierno de datos.

## Stack

| Tecnología | Uso |
|------------|-----|
| React 19 | Interfaz de usuario |
| Vite 8 | Servidor de desarrollo y build |
| React Router 7 | Navegación SPA |
| Tailwind CSS 4 | Estilos utilitarios |
| Axios | Cliente HTTP |
| Lucide React | Iconografía |
| React Hot Toast | Notificaciones |
| ESLint | Calidad de código |

## Requisitos

- Node.js 20 o superior.
- npm 10 o superior.
- Backend de MargenVivo ejecutándose en `http://localhost:3000` para desarrollo completo.

## Inicio rápido

```bash
cd Frontend
npm install
npm run dev
```

Abrir `http://localhost:5173`.

En desarrollo, Vite redirige las peticiones `/api` hacia `http://localhost:3000` mediante el proxy definido en `vite.config.js`. Por eso no es obligatorio configurar una URL de API para trabajar localmente.

## Variables de entorno

| Variable | Obligatoria | Descripción |
|----------|-------------|-------------|
| `VITE_API_URL` | No | URL base de la API. Por defecto `/api`. |

Ejemplo para un backend local sin proxy o para un entorno específico:

```env
VITE_API_URL=http://localhost:3000/api
```

Archivo sugerido: `Frontend/.env.local`. No versionar archivos `.env` reales.

Para producción con frontend y API en el mismo dominio, se puede omitir `VITE_API_URL`. Si la API está en otro dominio, configurarla antes del build y actualizar la política CSP de `index.html`.

## Scripts

| Script | Comando | Descripción |
|--------|---------|-------------|
| Desarrollo | `npm run dev` | Inicia Vite con recarga en caliente. |
| Build | `npm run build` | Genera la versión de producción en `dist/`. |
| Preview | `npm run preview` | Sirve localmente la build generada. |
| Lint | `npm run lint` | Ejecuta ESLint sobre el proyecto. |

## Rutas

### Públicas

| Ruta | Vista |
|------|-------|
| `/` | Landing page |
| `/login` | Inicio de sesión |
| `/register` | Registro con código de invitación y consentimiento |
| `/recuperar-password` | Solicitud de recuperación de contraseña |
| `/restablecer-password` | Restablecimiento con token |
| `/privacidad` | Política de privacidad |
| `/terminos` | Términos y condiciones |

### Protegidas

Requieren sesión activa. Si no hay autenticación, redirigen a `/`.

| Ruta | Vista |
|------|-------|
| `/dashboard` | Dashboard financiero |
| `/inventario` | Inventario por CPP |
| `/compras` | Compras |
| `/ventas` | Ventas |
| `/gastos` | Gastos operativos |
| `/contactos` | Clientes y proveedores |
| `/perfil` | Perfil y solicitud de baja/anonimización |

La autorización fina por rol se valida en el backend. El frontend protege las rutas por autenticación, pero no sustituye los controles del servidor.

## Estructura

```text
Frontend/
├── public/                    # Recursos estáticos y theme-init.js
├── src/
│   ├── api/                   # axiosClient y servicios HTTP
│   │   ├── axiosClient.js     # Base URL, CSRF, cookies y manejo de 401
│   │   ├── authService.js     # Login, registro, perfil y recuperación
│   │   ├── finanzasService.js # Operaciones financieras
│   │   └── integracionesService.js
│   ├── components/
│   │   ├── auth/              # Layout de autenticación
│   │   ├── layout/            # MainLayout, Sidebar, header BCCR
│   │   └── shared/            # Logo, tema, alertas y utilidades visuales
│   ├── context/               # AuthContext y ThemeProvider
│   ├── pages/                 # Vistas de la aplicación
│   ├── styles/                # Variables y tema visual
│   ├── utils/                 # Formateadores y sanitización
│   ├── App.jsx                # Rutas y protección de acceso
│   ├── index.css              # Tailwind y estilos globales
│   └── main.jsx               # Punto de entrada
├── index.html                 # CSP, metadatos y carga de la app
├── vite.config.js             # Plugins, proxy y cabeceras de seguridad
└── package.json
```

## Autenticación y CSRF

- El backend entrega el JWT en una cookie `HttpOnly`; el frontend no guarda tokens en `localStorage`.
- `axiosClient.js` usa `withCredentials: true`.
- Antes de `POST`, `PUT`, `PATCH` o `DELETE`, el cliente obtiene un token desde `/api/auth/csrf-token` y lo envía en `X-CSRF-Token`.
- Si el token CSRF expira, el cliente lo renueva y reintenta una vez.
- Ante un `401`, se limpia el estado CSRF y se redirige al inicio.
- El contexto de autenticación mantiene el usuario y expone `login`, `logout` e `isAuthenticated`.

## Integración con la API

El cliente HTTP central está en `src/api/axiosClient.js`:

```js
const BASE_URL = import.meta.env.VITE_API_URL || '/api';
```

Servicios principales:

- `authService.js`: autenticación, perfil, recuperación de contraseña y baja de cuenta.
- `finanzasService.js`: compras, ventas, gastos, inventario y catálogo.
- `integracionesService.js`: BCCR, Hacienda y servicios relacionados.

El backend expone la documentación de rutas en [`../backend/README.md`](../backend/README.md).

## Interfaz y tema

- Tailwind CSS 4 integrado mediante `@tailwindcss/vite`.
- Variables de diseño en `src/styles/theme.css`.
- Modo claro/oscuro con `ThemeProvider`, `ThemeToggle` y `theme-init.js`.
- Componentes compartidos para logo, fondo animado, alertas y consulta de Hacienda.
- Enlace de accesibilidad para saltar al contenido principal.
- Layout responsive con sidebar en escritorio y navegación adaptada en pantallas pequeñas.

## Seguridad del cliente

- La cookie de sesión es `HttpOnly` y no es accesible desde JavaScript.
- Las mutaciones requieren CSRF.
- `index.html` define una Content Security Policy restrictiva.
- `vite.config.js` agrega cabeceras `X-Content-Type-Options`, `X-Frame-Options` y `Referrer-Policy`.
- Las entradas se sanitizan y formatean en `src/utils/`.

Si el frontend y la API se publican en dominios distintos, la directiva `connect-src` de `index.html` debe incluir el dominio de la API.

## Build y despliegue

```bash
cd Frontend
npm install
npm run build
```

El resultado queda en `dist/`.

Recomendaciones de despliegue:

1. Publicar `dist/` en un hosting estático (Vercel, Netlify, Cloudflare Pages, Nginx, etc.).
2. Configurar fallback SPA hacia `index.html` para que funcionen rutas como `/dashboard` o `/reset-password`.
3. Definir `VITE_API_URL` antes del build si la API no está en el mismo origen.
4. Servir siempre por HTTPS.
5. Verificar que `CORS_ORIGINS` del backend incluya el dominio del frontend.
6. Actualizar la CSP si la API usa otro dominio.

## Calidad

```bash
npm run lint
npm run build
```

La integración continua del repositorio ejecuta `npm ci`, `npm run lint` y `npm run build` para el frontend. Actualmente no hay una suite de pruebas unitarias de frontend configurada.

## Documentación relacionada

- [`../README.md`](../README.md): descripción general, arquitectura y puesta en marcha completa.
- [`../backend/README.md`](../backend/README.md): API, permisos, base de datos, agentes IA y n8n.
