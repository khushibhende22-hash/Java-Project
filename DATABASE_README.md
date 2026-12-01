# Jewelry Website Database Setup

This project now includes a MySQL database backend for persistent data storage.

## Prerequisites

1. **MySQL Server** - Install MySQL 8.0+ on your system
2. **Java Development Kit (JDK)** - JDK 8 or higher
3. **Apache Tomcat** - For deploying the web application

## Database Setup

1. **Install MySQL Server:**
   - Download and install MySQL from https://dev.mysql.com/downloads/mysql/
   - Or use XAMPP/WAMP which includes MySQL

2. **Create Database:**
   - Open MySQL command line or phpMyAdmin
   - Run the SQL script: `database_schema.sql`
   - This will create the `jewelry_shop` database with all required tables
   - Note: the backend now auto-creates the database schema and seed data on first connection

   - If you are using XAMPP, start `MySQL` from the XAMPP control panel first.
   - Confirm your MySQL credentials in `backend/src/java/utils/db.properties`.
   - Default XAMPP settings are usually:
     - `DB_HOST=localhost`
     - `DB_PORT=3306`
     - `DB_USER=root`
     - `DB_PASSWORD=`

3. **Test Database Connection:**
   - Access: `http://localhost:8080/JewelleryShopWeb/test-db`
   - Should show "Database connection successful!" if configured correctly

## Project Structure

```
backend/
├── src/java/
│   ├── models/          # Data models (User, Product, Order, etc.)
│   ├── dao/            # Data Access Objects
│   ├── utils/          # Database connection utility
│   └── servlets/       # HTTP servlets
├── lib/                # JAR dependencies
└── build.xml          # Ant build configuration

database_schema.sql    # Database creation script
```

## Building and Running

1. **Build the project:**
   ```bash
   cd backend
   ant dist
   ```

2. **Deploy to Tomcat:**
   - The WAR is generated at `backend/dist/JewelleryShopWeb.war`.
   - Copy it to Tomcat's `webapps/` directory, then start or restart Tomcat.
   - Tomcat is configured to use port 8080 in `C:\xampp\tomcat\conf\server.xml`; the frontend's local backend default is `http://localhost:8080`.
   - For a different backend host or port, set `window.AURA_BACKEND_ORIGIN` before loading `../assets/script.js` in `admin.html`.

4. **Access the application:**
   - Frontend: `http://localhost:8080/JewelleryShopWeb/frontend/src/screens/`
   - Admin: `http://localhost:8080/JewelleryShopWeb/frontend/src/screens/admin.html`
   - If using VS Code Live Server (`127.0.0.1:5500`), keep it for the frontend only and make sure the WAR is deployed in Tomcat on port 8080. Live Server does not start the Java backend.

> If you deploy with a different context root, replace `JewelleryShopWeb` with your deployed application name.
> If you deploy under a different context root, set `window.AURA_BACKEND_CONTEXT` before loading `../assets/script.js` in `admin.html`.

## API Endpoints

- `GET /api/products` - Get all products
- `GET /api/orders` - Get all orders
- `DELETE /api/orders/{id}` - Delete an order
- `GET /api/feedback` - Get all feedback
- `POST /api/feedback` - Submit feedback
- `DELETE /api/feedback/{id}` - Delete feedback
- `POST /LoginServlet` - User login
- `POST /RegisterServlet` - User registration

## Default Login

- Email: `admin@gmail.com`
- Password: `1234`

## Migration Notes

The application previously used localStorage for demo purposes. Now it uses:
- MySQL database for persistent storage
- Session management for user authentication
- RESTful API endpoints for data operations

## Portable Product Catalog

Products managed in the admin console are stored in `frontend/src/assets/data/products.json` as well as MySQL. Keep this file when copying the project to another PC. On startup, the backend loads the file into MySQL so the catalog is available on that PC too. Product descriptions and images are included in the file.

The first startup merges any existing MySQL products with the catalog. After that, the catalog file is the portable source of truth. Make sure the account running Tomcat can write to the file.

If the project source folder is not available beside the deployed application, set the `AURA_PRODUCTS_FILE` environment variable or Java system property to the full path of the catalog file before starting Tomcat. MySQL/XAMPP must still be installed and configured on each PC.