# EasyBites

EasyBites is a local food-delivery project for Sarajevo, Bosnia and Herzegovina. It helps people discover the city's neighbourhood restaurants and, eventually, order from them.

> **Milestone 4 status:** JWT registration/login, reusable authentication and role middleware, request/error middleware, and info/error logging are implemented. The SPA uses frontend API service modules for auth, restaurant/menu, order, user, review, order-item, and weather operations, and includes 401/403 handling and role-aware admin controls.

## Project structure

```text
backend/
  config/       Safe config template and ignored local config
  database/     MySQL schema and sample restaurant/menu data
  dao/          PDO data-access objects
  logs/         Ignored runtime info and error logs
  public/       FlightPHP entry point, Apache rewrite rules, and OpenAPI/Swagger documentation
  routes/       Per-entity CRUD routes, error handlers, and HTTP request/response helpers
  middleware/   JWT authentication, role authorization, and request logging
  services/     Validation, business rules, logging, weather integration
  tests/        Isolated SQLite-backed HTTP integration checks
docs/
  AI_LOG.md     AI-use notes by milestone
  ERD.md        Entity relationships
frontend/
  css/          Responsive application styles
  js/           SPA fragment loader, interactions, and frontend service modules
  tests/        Frontend weather-service checks
  views/        Separately loaded SPA page fragments
  index.html    SPA shell with hash/history navigation
composer.json   FlightPHP and swagger-php dependencies and class autoloading
```

## Entities and relationships

The MySQL schema contains **Users, Restaurants, MenuItems, Orders, OrderItems, and Reviews**. A user can place many orders and write reviews; a restaurant owns menu items and receives orders and reviews; each order contains order items that refer to menu items. `OrderItems` records purchase-time quantity and price. See the [ERD](docs/ERD.md) and [schema export](backend/database/easybites.sql).

Each entity has a DAO inheriting prepared-statement CRUD operations from `BaseDAO`. Its service validates application input, checks related records, and is the only layer that calls DAOs. FlightPHP routes handle JSON and HTTP status codes. Review creation requires a delivered order from that restaurant, rejects HTML markup, and prevents duplicate reviews at the service layer as well as through the database constraint.

## Roles and test accounts

The schema defines **customer** and **admin** roles. Registration creates customer accounts with `password_hash()` and login issues a signed JWT. Protected writes require authentication; admin-only entity CRUD requires the `admin` role. User, order, and order-item reads are role-protected, with customers able to access customer operations and admins able to manage all entities. Password hashes and bearer tokens are never returned or logged. The API is local-development only. **Do not expose it to the internet.**

For local testing, register a customer through `POST /api/v1/auth/register`, then login through `POST /api/v1/auth/login`. The isolated integration suite creates a temporary admin account named `admin@example.test` and a temporary customer account only inside its SQLite database; those accounts are not seeded into MySQL and are not deployed credentials.

## External API

The Discover page displays current Sarajevo weather and a practical weather-aware dining tip using the free, no-key [Open-Meteo API](https://open-meteo.com/). The backend endpoint is `GET /api/v1/weather/sarajevo`; it validates the upstream response, has a five-second timeout, logs success/failure, and returns a user-friendly `503` during provider outages. The frontend shows loading and retry/fallback states so restaurant discovery remains usable if weather is unavailable. The UI credits Open-Meteo.

## Run locally

Install PHP 8.2 or newer with PDO MySQL and SQLite extensions, MySQL 8.0.16 or newer (the schema uses enforced `CHECK` constraints) or the XAMPP MariaDB version verified for M2, and Composer.

1. Install the PHP dependency:

   ```sh
   composer install
   ```

2. Import the schema and sample data from the repository root:

   ```sh
   mysql -u root -p < backend/database/easybites.sql
   ```

3. Create a local database account with CRUD-only permissions (replace the example password with a strong local password):

   ```sql
   CREATE USER 'easybites_app'@'127.0.0.1'
     IDENTIFIED BY 'replace_with_a_strong_local_password';
   GRANT SELECT, INSERT, UPDATE, DELETE ON easybites.*
     TO 'easybites_app'@'127.0.0.1';
   ```

4. Copy the safe configuration template and set the matching local database password and a random JWT signing secret of at least 32 characters:

   ```sh
   cp backend/config/config.example.php backend/config/config.php
   ```

   `backend/config/config.php` is ignored by Git. Never commit credentials or runtime log files.

5. Start the API server from the repository root:

   ```sh
   php -S 127.0.0.1:8000 -t backend/public backend/public/index.php
   ```

6. In another terminal, serve the SPA:

   ```sh
   php -S 127.0.0.1:5500 -t frontend
   ```

   Open `http://127.0.0.1:5500`. The weather service base URL is in the `easybites-api-base-url` meta tag in `frontend/index.html`. The API allows local frontend origins on ports 5500 and 8080.

The backend is not configured for production hosting. It must be used only on a local development server. Configure `jwt.secret` outside source control and do not use the example signing value.

## API documentation

After starting the backend, open the interactive Swagger UI at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs). The OpenAPI JSON is generated from PHP 8.2 attributes and is available at [http://127.0.0.1:8000/openapi.json](http://127.0.0.1:8000/openapi.json) or `/docs/swagger.php`; its server URL follows the request host and base path. The Swagger UI assets load from a pinned CDN and require an internet connection.

Authentication endpoints are `POST /api/v1/auth/register` and `POST /api/v1/auth/login`. CRUD endpoints remain under `/api/v1/` for `users`, `restaurants`, `menu-items`, `orders`, `order-items`, and `reviews`. Protected requests use `Authorization: Bearer <JWT>`. Missing or invalid/expired tokens return `401`; disallowed roles return `403`. The weather endpoint is `GET /api/v1/weather/sarajevo`.

## Verification

Run the isolated auth, authorization, CRUD, validation, HTTP status, logging, failure handling, OpenAPI-reference, and weather-stub integration checks:

```sh
php backend/tests/run.php
node --test frontend/tests/weather-service.test.js frontend/tests/checkout-service.test.js
composer validate --no-check-publish
```

The backend integration suite uses a temporary SQLite database and currently contains 119 passing checks, including cross-user ownership, expiry, request/error log, secret-redaction, server-derived order money, OpenAPI security/public-route, and order-item move assertions. Frontend service tests cover weather handling and checkout rollback. These tests do not replace testing against the project's MySQL/XAMPP configuration.

## Deployment and course submission

EasyBites is not deployed; no live URL or working test login exists. Pushes, pull requests, reviewer requests, merges, and LMS submissions are external steps and have not been performed by this repository setup.

See [AGENTS.md](AGENTS.md) for project-specific implementation rules, [docs/AI_LOG.md](docs/AI_LOG.md) for milestone AI-use notes, and [.agents/skills/update-ai-log/SKILL.md](.agents/skills/update-ai-log/SKILL.md) for the AI-log workflow.
