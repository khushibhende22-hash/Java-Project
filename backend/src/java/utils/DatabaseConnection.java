package utils;

import java.io.IOException;
import java.io.InputStream;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Properties;

public class DatabaseConnection {
    private static final Properties PROPS = loadProperties();
    private static final String DB_HOST = PROPS.getProperty("DB_HOST", System.getProperty("DB_HOST", System.getenv("DB_HOST") != null ? System.getenv("DB_HOST") : "localhost"));
    private static final String DB_PORT = PROPS.getProperty("DB_PORT", System.getProperty("DB_PORT", System.getenv("DB_PORT") != null ? System.getenv("DB_PORT") : "3306"));
    private static final String DB_NAME = PROPS.getProperty("DB_NAME", System.getProperty("DB_NAME", System.getenv("DB_NAME") != null ? System.getenv("DB_NAME") : "jewelry_shop"));
    private static final String USERNAME = PROPS.getProperty("DB_USER", System.getProperty("DB_USER", System.getenv("DB_USER") != null ? System.getenv("DB_USER") : "root"));
    private static final String PASSWORD = PROPS.getProperty("DB_PASSWORD", System.getProperty("DB_PASSWORD", System.getenv("DB_PASSWORD") != null ? System.getenv("DB_PASSWORD") : ""));
    private static final String DB_USE_SSL = PROPS.getProperty("DB_USE_SSL", System.getProperty("DB_USE_SSL", System.getenv("DB_USE_SSL") != null ? System.getenv("DB_USE_SSL") : "false"));
    private static final String DB_SERVER_TIMEZONE = PROPS.getProperty("DB_SERVER_TIMEZONE", System.getProperty("DB_SERVER_TIMEZONE", System.getenv("DB_SERVER_TIMEZONE") != null ? System.getenv("DB_SERVER_TIMEZONE") : "UTC"));
    private static final String URL = String.format("jdbc:mysql://%s:%s/%s?useSSL=%s&allowPublicKeyRetrieval=true&autoReconnect=true&serverTimezone=%s", DB_HOST, DB_PORT, DB_NAME, DB_USE_SSL, DB_SERVER_TIMEZONE);
    private static final String SERVER_URL = String.format("jdbc:mysql://%s:%s/?useSSL=%s&allowPublicKeyRetrieval=true&autoReconnect=true&serverTimezone=%s", DB_HOST, DB_PORT, DB_USE_SSL, DB_SERVER_TIMEZONE);
    private static volatile boolean schemaInitialized;

    private static Properties loadProperties() {
        Properties props = new Properties();
        // Try same package directory first, then classpath root as fallback
        InputStream in = DatabaseConnection.class.getResourceAsStream("db.properties");
        if (in == null) {
            in = DatabaseConnection.class.getClassLoader().getResourceAsStream("utils/db.properties");
        }
        if (in == null) {
            in = DatabaseConnection.class.getClassLoader().getResourceAsStream("db.properties");
        }
        if (in != null) {
            try (InputStream stream = in) {
                props.load(stream);
            } catch (IOException e) {
                throw new RuntimeException("Unable to load database configuration from db.properties", e);
            }
        }
        return props;
    }

    static {
        try {
            Class.forName("com.mysql.cj.jdbc.Driver");
            System.out.println("[DatabaseConnection] MySQL JDBC Driver loaded successfully.");
            try {
                ensureDatabaseSchema();
                System.out.println("[DatabaseConnection] Database schema initialized successfully.");
            } catch (SQLException e) {
                System.err.println("[DatabaseConnection] WARNING: Failed to initialize database schema on startup. Will retry on first connection: " + e.getMessage());
                // Do not throw - allow app to continue, schema will be created on first successful connection
            }
        } catch (ClassNotFoundException e) {
            System.err.println("[DatabaseConnection] CRITICAL: MySQL JDBC Driver not found: " + e.getMessage());
            throw new RuntimeException("MySQL JDBC Driver not found", e);
        }
    }

    private static void ensureDatabaseSchema() throws SQLException {
        try (Connection serverConn = DriverManager.getConnection(SERVER_URL, USERNAME, PASSWORD);
             Statement serverStmt = serverConn.createStatement()) {
            serverStmt.executeUpdate("CREATE DATABASE IF NOT EXISTS " + DB_NAME);
        }

        try (Connection conn = DriverManager.getConnection(URL, USERNAME, PASSWORD);
             Statement stmt = conn.createStatement()) {
            stmt.executeUpdate("CREATE TABLE IF NOT EXISTS users ("
                    + "id INT PRIMARY KEY AUTO_INCREMENT,"
                    + "name VARCHAR(255) NOT NULL,"
                    + "email VARCHAR(255) UNIQUE NOT NULL,"
                    + "password VARCHAR(255) NOT NULL,"
                    + "created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP"
                    + ") ENGINE=InnoDB");

            stmt.executeUpdate("CREATE TABLE IF NOT EXISTS products ("
                    + "id INT PRIMARY KEY AUTO_INCREMENT,"
                    + "name VARCHAR(255) NOT NULL,"
                    + "price DECIMAL(10,2) NOT NULL,"
                    + "category VARCHAR(100) NOT NULL,"
                    + "image_path MEDIUMTEXT,"
                    + "details TEXT,"
                    + "created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP"
                    + ") ENGINE=InnoDB");

            try (PreparedStatement detailsColumn = conn.prepareStatement(
                    "SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS "
                    + "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = 'details'");
                 ResultSet rs = detailsColumn.executeQuery()) {
                if (!rs.next()) {
                    stmt.executeUpdate("ALTER TABLE products ADD COLUMN details TEXT");
                }
            }

            try (PreparedStatement columnType = conn.prepareStatement(
                    "SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS "
                    + "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = 'image_path'");
                 ResultSet rs = columnType.executeQuery()) {
                if (rs.next() && !"mediumtext".equalsIgnoreCase(rs.getString(1))) {
                    stmt.executeUpdate("ALTER TABLE products MODIFY COLUMN image_path MEDIUMTEXT");
                }
            }

            stmt.executeUpdate("CREATE TABLE IF NOT EXISTS orders ("
                    + "id INT PRIMARY KEY AUTO_INCREMENT,"
                    + "user_id INT,"
                    + "customer_name VARCHAR(255) NOT NULL,"
                    + "customer_email VARCHAR(255) NOT NULL,"
                    + "total DECIMAL(10,2) NOT NULL,"
                    + "created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,"
                    + "FOREIGN KEY (user_id) REFERENCES users(id)"
                    + ") ENGINE=InnoDB");

            stmt.executeUpdate("CREATE TABLE IF NOT EXISTS order_items ("
                    + "id INT PRIMARY KEY AUTO_INCREMENT,"
                    + "order_id INT NOT NULL,"
                    + "product_id INT NOT NULL,"
                    + "product_name VARCHAR(255) NOT NULL,"
                    + "price DECIMAL(10,2) NOT NULL,"
                    + "quantity INT NOT NULL,"
                    + "FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,"
                    + "FOREIGN KEY (product_id) REFERENCES products(id)"
                    + ") ENGINE=InnoDB");

            stmt.executeUpdate("CREATE TABLE IF NOT EXISTS feedback ("
                    + "id INT PRIMARY KEY AUTO_INCREMENT,"
                    + "name VARCHAR(255) NOT NULL,"
                    + "email VARCHAR(255) NOT NULL,"
                    + "rating INT NOT NULL,"
                    + "message TEXT,"
                    + "created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP"
                    + ") ENGINE=InnoDB");

            seedInitialData(conn);
            schemaInitialized = true;
        }
    }

    private static void seedInitialData(Connection conn) throws SQLException {
        if (isTableEmpty(conn, "users")) {
            try (Statement stmt = conn.createStatement()) {
                stmt.executeUpdate("INSERT INTO users (name, email, password) VALUES "
                        + "('Admin User', 'admin@gmail.com', 'aura-admin')");
            }
        }

        if (isTableEmpty(conn, "products")) {
            try (Statement stmt = conn.createStatement()) {
                stmt.executeUpdate("INSERT INTO products (name, price, category, image_path) VALUES "
                        + "('Eternal Pearl Strand', 98500.00, 'Necklaces', 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=900&q=85'),"
                        + "('Solitaire Diamond Band', 125000.00, 'Rings', 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=900&q=85'),"
                        + "('Golden Halo Drops', 42000.00, 'Earrings', 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=900&q=85'),"
                        + "('Sapphire Link Cuff', 78000.00, 'Bracelets', 'https://images.unsplash.com/photo-1611085583191-a3b15820bb02?auto=format&fit=crop&w=900&q=85')");
            }
        }

        if (isTableEmpty(conn, "feedback")) {
            try (Statement stmt = conn.createStatement()) {
                stmt.executeUpdate("INSERT INTO feedback (name, email, rating, message) VALUES "
                        + "('Sarah Johnson', 'sarah@example.com', 5, 'Beautiful jewelry collection!'),"
                        + "('Mike Chen', 'mike@example.com', 4, 'Great quality and fast shipping.')");
            }
        }
    }

    private static boolean isTableEmpty(Connection conn, String tableName) throws SQLException {
        try (Statement stmt = conn.createStatement();
             ResultSet rs = stmt.executeQuery("SELECT COUNT(*) FROM " + tableName)) {
            if (rs.next()) {
                return rs.getInt(1) == 0;
            }
        }
        return true;
    }

    public static Connection getConnection() throws SQLException {
        if (!schemaInitialized) {
            synchronized (DatabaseConnection.class) {
                if (!schemaInitialized) {
                    ensureDatabaseSchema();
                }
            }
        }

        try {
            return DriverManager.getConnection(URL, USERNAME, PASSWORD);
        } catch (SQLException e) {
            System.err.println("[DatabaseConnection] Failed to get database connection: " + e.getMessage());
            throw e;
        }
    }

    public static void closeConnection(Connection conn) {
        if (conn != null) {
            try {
                conn.close();
            } catch (SQLException e) {
                e.printStackTrace();
            }
        }
    }
}