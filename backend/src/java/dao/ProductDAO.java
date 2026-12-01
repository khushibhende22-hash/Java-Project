package dao;

import models.Product;
import utils.DatabaseConnection;
import utils.PortableProductCatalog;

import java.io.IOException;
import java.sql.*;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class ProductDAO {
    private final PortableProductCatalog catalog;
    private List<Product> products;

    public ProductDAO(PortableProductCatalog catalog) throws SQLException, IOException {
        this.catalog = catalog;
        initializeCatalog();
    }

    private void initializeCatalog() throws SQLException, IOException {
        List<Product> catalogProducts = catalog.loadProducts();
        if (!catalog.isInitialized()) {
            Map<Integer, Product> merged = new LinkedHashMap<>();
            for (Product product : readProductsFromDatabase()) {
                merged.put(product.getId(), product);
            }
            for (Product product : catalogProducts) {
                merged.put(product.getId(), product);
            }
            catalogProducts = new ArrayList<>(merged.values());
            catalog.saveProducts(catalogProducts);
        }
        products = catalogProducts;
        synchronizeProductsToDatabase(products);
    }

    public synchronized List<Product> getAllProducts() {
        return new ArrayList<>(products);
    }

    private List<Product> readProductsFromDatabase() throws SQLException {
        List<Product> products = new ArrayList<>();
        String sql = "SELECT id, name, price, category, image_path, details FROM products ORDER BY id";

        try (Connection conn = DatabaseConnection.getConnection();
             Statement stmt = conn.createStatement();
             ResultSet rs = stmt.executeQuery(sql)) {

            while (rs.next()) {
                Product product = new Product(rs.getInt("id"), rs.getString("name"),
                        rs.getDouble("price"), rs.getString("category"), rs.getString("image_path"));
                product.setDetails(rs.getString("details"));
                products.add(product);
            }
        } catch (SQLException e) {
            throw e;
        }
        return products;
    }

    private void synchronizeProductsToDatabase(List<Product> catalogProducts) throws SQLException {
        String sql = "INSERT INTO products (id, name, price, category, image_path, details) "
                + "VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE name = VALUES(name), "
                + "price = VALUES(price), category = VALUES(category), image_path = VALUES(image_path), "
                + "details = VALUES(details)";
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            for (Product product : catalogProducts) {
                stmt.setInt(1, product.getId());
                stmt.setString(2, product.getName());
                stmt.setDouble(3, product.getPrice());
                stmt.setString(4, product.getCategory());
                stmt.setString(5, product.getImagePath());
                stmt.setString(6, product.getDetails());
                stmt.addBatch();
            }
            stmt.executeBatch();
        }
    }

    public synchronized Product getProductById(int id) {
        for (Product product : products) {
            if (product.getId() == id) {
                return product;
            }
        }
        return null;
    }

    public synchronized int addProduct(Product product) {
        int nextId = products.stream().mapToInt(Product::getId).max().orElse(0) + 1;
        product.setId(nextId);
        List<Product> updatedProducts = new ArrayList<>(products);
        updatedProducts.add(product);

        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement stmt = conn.prepareStatement(
                     "INSERT INTO products (id, name, price, category, image_path, details) VALUES (?, ?, ?, ?, ?, ?)")) {
            bindProduct(stmt, product);
            stmt.executeUpdate();
            saveCatalog(updatedProducts);
            return nextId;
        } catch (SQLException e) {
            e.printStackTrace();
            return -1;
        } catch (IOException e) {
            e.printStackTrace();
            return -1;
        }
    }

    public synchronized int saveProduct(Product product, int previousId) {
        if (previousId <= 0) {
            return addProduct(product);
        }

        Product oldProduct = getProductById(previousId);
        if (oldProduct == null) {
            if (getProductById(product.getId()) != null) {
                return -1;
            }
            List<Product> updatedProducts = new ArrayList<>(products);
            updatedProducts.add(product);
            try (Connection conn = DatabaseConnection.getConnection();
                 PreparedStatement stmt = conn.prepareStatement(
                         "INSERT INTO products (id, name, price, category, image_path, details) VALUES (?, ?, ?, ?, ?, ?)")) {
                bindProduct(stmt, product);
                stmt.executeUpdate();
                saveCatalog(updatedProducts);
                return product.getId();
            } catch (SQLException e) {
                e.printStackTrace();
                return -1;
            } catch (IOException e) {
                e.printStackTrace();
                return -1;
            }
        }
        List<Product> updatedProducts = new ArrayList<>(products);
        updatedProducts.removeIf(existing -> existing.getId() == previousId);
        updatedProducts.add(product);

        String sql = "UPDATE products SET id = ?, name = ?, price = ?, category = ?, image_path = ?, details = ? WHERE id = ?";
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            stmt.setInt(1, product.getId());
            stmt.setString(2, product.getName());
            stmt.setDouble(3, product.getPrice());
            stmt.setString(4, product.getCategory());
            stmt.setString(5, product.getImagePath());
            stmt.setString(6, product.getDetails());
            stmt.setInt(7, previousId);
            if (stmt.executeUpdate() == 0) {
                try (PreparedStatement insert = conn.prepareStatement(
                        "INSERT INTO products (id, name, price, category, image_path, details) VALUES (?, ?, ?, ?, ?, ?)")) {
                    bindProduct(insert, product);
                    insert.executeUpdate();
                }
            }
            saveCatalog(updatedProducts);
            return product.getId();
        } catch (SQLException e) {
            e.printStackTrace();
            return -1;
        } catch (IOException e) {
            e.printStackTrace();
            return -1;
        }
    }

    public synchronized boolean updateProduct(Product product) {
        Product existing = getProductById(product.getId());
        if (existing == null) {
            return false;
        }
        List<Product> updatedProducts = new ArrayList<>(products);
        updatedProducts.removeIf(item -> item.getId() == product.getId());
        updatedProducts.add(product);
        String sql = "UPDATE products SET name = ?, price = ?, category = ?, image_path = ?, details = ? WHERE id = ?";

        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            stmt.setString(1, product.getName());
            stmt.setDouble(2, product.getPrice());
            stmt.setString(3, product.getCategory());
            stmt.setString(4, product.getImagePath());
            stmt.setString(5, product.getDetails());
            stmt.setInt(6, product.getId());
            if (stmt.executeUpdate() == 0) {
                return false;
            }
            saveCatalog(updatedProducts);
            return true;
        } catch (SQLException e) {
            e.printStackTrace();
            return false;
        } catch (IOException e) {
            e.printStackTrace();
            return false;
        }
    }

    public synchronized boolean deleteProduct(int id) {
        if (getProductById(id) == null) {
            return false;
        }
        String sql = "DELETE FROM products WHERE id = ?";
        List<Product> updatedProducts = new ArrayList<>(products);
        updatedProducts.removeIf(product -> product.getId() == id);
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            stmt.setInt(1, id);
            if (stmt.executeUpdate() == 0) {
                return false;
            }
            saveCatalog(updatedProducts);
            return true;
        } catch (SQLException e) {
            e.printStackTrace();
            return false;
        } catch (IOException e) {
            e.printStackTrace();
            return false;
        }
    }

    public synchronized List<String> getCategories() {
        List<String> categories = new ArrayList<>();
        for (Product product : products) {
            if (!categories.contains(product.getCategory())) {
                categories.add(product.getCategory());
            }
        }
        categories.sort(String::compareToIgnoreCase);
        return categories;
    }

    private void saveCatalog(List<Product> updatedProducts) throws IOException {
        catalog.saveProducts(updatedProducts);
        products = updatedProducts;
    }

    private void bindProduct(PreparedStatement stmt, Product product) throws SQLException {
        stmt.setInt(1, product.getId());
        stmt.setString(2, product.getName());
        stmt.setDouble(3, product.getPrice());
        stmt.setString(4, product.getCategory());
        stmt.setString(5, product.getImagePath());
        stmt.setString(6, product.getDetails());
    }
}