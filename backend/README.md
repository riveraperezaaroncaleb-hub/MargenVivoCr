# Proyecto Final Backend

Backend REST API con **Node.js**, **Express**, **MySQL** y **Sequelize ORM**.

> **Regla estricta de acceso a datos:** En este código **no se permite SQL puro (raw SQL)**; toda interacción con la base de datos se realiza exclusivamente mediante el **ORM (Sequelize)**. La base de datos se administra directamente en **MySQL Workbench**.

## Requisitos
- Node.js ≥ 18
- MySQL ≥ 8 (administrado en **MySQL Workbench**)

## Setup inicial

```bash
# 1. Clonar e instalar dependencias
npm install

# 2. Copiar y configurar variables de entorno
cp .env.example .env
# Edita .env con tus credenciales de MySQL

# 3. Crear el esquema de la base de datos en MySQL Workbench (ej. proyecto_final)

# 4. Ejecutar migraciones con Sequelize ORM
npx sequelize-cli db:migrate

# 5. (Opcional) Ejecutar seeders
npx sequelize-cli db:seed:all
```

## Scripts disponibles

| Script | Comando | Descripción |
|--------|---------|-------------|
| `start` | `node app.js` | Producción |
| `dev` | `nodemon app.js` | Desarrollo con hot-reload |
| `migrate` | `npx sequelize-cli db:migrate` | Ejecutar migraciones |
| `migrate:undo` | `npx sequelize-cli db:migrate:undo` | Revertir última migración |
| `seed` | `npx sequelize-cli db:seed:all` | Ejecutar seeders |

## Endpoints disponibles

### Usuarios

| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/usuarios` | Listar todos los usuarios |
| `GET` | `/api/usuarios/:id` | Obtener un usuario por ID |
| `POST` | `/api/usuarios` | Crear nuevo usuario |
| `PUT` | `/api/usuarios/:id` | Actualizar usuario |
| `DELETE` | `/api/usuarios/:id` | Eliminar usuario |

## Variables de entorno (.env)

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_password
DB_NAME=proyecto_final
DB_DIALECT=mysql
PORT=3000
NODE_ENV=development
```
