package utils;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import models.Product;

import javax.servlet.ServletContext;
import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.List;

public class PortableProductCatalog {
    private static final String INITIALIZED_KEY = "portableCatalogVersion";
    private final Path file;
    private final Gson gson = new GsonBuilder().setPrettyPrinting().create();

    public PortableProductCatalog(ServletContext context) throws IOException {
        this.file = resolveFile(context);
    }

    private Path resolveFile(ServletContext context) throws IOException {
        String configuredPath = System.getProperty("AURA_PRODUCTS_FILE");
        if (configuredPath == null || configuredPath.trim().isEmpty()) {
            configuredPath = System.getenv("AURA_PRODUCTS_FILE");
        }
        if (configuredPath != null && !configuredPath.trim().isEmpty()) {
            return Paths.get(configuredPath).toAbsolutePath().normalize();
        }

        List<Path> searchRoots = new ArrayList<>();
        searchRoots.add(Paths.get(System.getProperty("user.dir")));
        String realPath = context.getRealPath("/");
        if (realPath != null) {
            searchRoots.add(Paths.get(realPath));
        }

        for (Path root : searchRoots) {
            Path current = root.toAbsolutePath().normalize();
            for (int depth = 0; current != null && depth < 8; depth++, current = current.getParent()) {
                Path projectCatalog = current.resolve("frontend").resolve("src").resolve("assets")
                        .resolve("data").resolve("products.json");
                if (Files.isRegularFile(projectCatalog)
                        && Files.isDirectory(current.resolve("backend").resolve("src").resolve("java"))) {
                    return projectCatalog;
                }
            }
        }

        if (realPath != null) {
            Path deployedCatalog = Paths.get(realPath).resolve("frontend").resolve("src").resolve("assets")
                    .resolve("data").resolve("products.json");
            if (Files.isRegularFile(deployedCatalog)) {
                return deployedCatalog;
            }
        }

        throw new IOException("Unable to locate frontend/src/assets/data/products.json. "
                + "Set the AURA_PRODUCTS_FILE system property or environment variable.");
    }

    public synchronized List<Product> loadProducts() throws IOException {
        JsonObject root = readRoot();
        JsonElement productsElement = root.get("products");
        if (productsElement == null || !productsElement.isJsonArray()) {
            throw new IOException("Product catalog must contain a products array: " + file);
        }

        List<Product> products = new ArrayList<>();
        JsonArray array = productsElement.getAsJsonArray();
        for (JsonElement element : array) {
            if (!element.isJsonObject()) {
                throw new IOException("Invalid product entry in catalog: " + file);
            }
            JsonObject item = element.getAsJsonObject();
            Product product = new Product();
            product.setId(readInt(item, "id"));
            product.setName(readString(item, "name"));
            product.setPrice(readDouble(item, "price"));
            product.setCategory(readString(item, "category"));
            product.setImagePath(readString(item, "img", "imagePath", "image"));
            product.setDetails(readString(item, "details", "description"));
            products.add(product);
        }
        return products;
    }

    public synchronized boolean isInitialized() throws IOException {
        JsonObject root = readRoot();
        return root.has(INITIALIZED_KEY) && root.get(INITIALIZED_KEY).getAsInt() >= 1;
    }

    public synchronized void saveProducts(List<Product> products) throws IOException {
        JsonObject root = readRoot();
        JsonArray array = new JsonArray();
        for (Product product : products) {
            JsonObject item = new JsonObject();
            item.addProperty("id", product.getId());
            item.addProperty("name", product.getName());
            item.addProperty("price", product.getPrice());
            item.addProperty("category", product.getCategory());
            item.addProperty("details", product.getDetails() == null ? "" : product.getDetails());
            item.addProperty("img", product.getImagePath() == null ? "" : product.getImagePath());
            array.add(item);
        }
        root.add("products", array);
        root.addProperty(INITIALIZED_KEY, 1);

        Path parent = file.getParent();
        if (parent != null) {
            Files.createDirectories(parent);
        }
        Path temporaryFile = Files.createTempFile(parent, "products-", ".json.tmp");
        try {
            Files.write(temporaryFile, gson.toJson(root).getBytes(StandardCharsets.UTF_8));
            try {
                Files.move(temporaryFile, file, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            } catch (AtomicMoveNotSupportedException e) {
                Files.move(temporaryFile, file, StandardCopyOption.REPLACE_EXISTING);
            }
        } finally {
            Files.deleteIfExists(temporaryFile);
        }
    }

    private JsonObject readRoot() throws IOException {
        if (!Files.isRegularFile(file)) {
            throw new IOException("Product catalog file does not exist: " + file);
        }
        try (Reader reader = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
            JsonElement parsed = JsonParser.parseReader(reader);
            if (!parsed.isJsonObject()) {
                throw new IOException("Product catalog must be a JSON object: " + file);
            }
            return parsed.getAsJsonObject();
        } catch (RuntimeException e) {
            throw new IOException("Unable to parse product catalog: " + file, e);
        }
    }

    private int readInt(JsonObject object, String key) throws IOException {
        try {
            return object.get(key).getAsInt();
        } catch (RuntimeException e) {
            throw new IOException("Invalid product " + key + " in " + file, e);
        }
    }

    private double readDouble(JsonObject object, String key) throws IOException {
        try {
            return object.get(key).getAsDouble();
        } catch (RuntimeException e) {
            throw new IOException("Invalid product " + key + " in " + file, e);
        }
    }

    private String readString(JsonObject object, String... keys) {
        for (String key : keys) {
            JsonElement value = object.get(key);
            if (value != null && !value.isJsonNull()) {
                return value.getAsString();
            }
        }
        return "";
    }
}
