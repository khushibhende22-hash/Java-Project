import java.io.IOException;
import java.util.List;
import javax.servlet.ServletException;
import javax.servlet.annotation.MultipartConfig;
import javax.servlet.annotation.WebServlet;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import com.google.gson.Gson;
import com.google.gson.JsonObject;
import dao.ProductDAO;
import models.Product;
import utils.PortableProductCatalog;


@WebServlet("/api/products/*")
@MultipartConfig
public class ProductServletStub extends HttpServlet {

    private ProductDAO productDAO;
    private Gson gson = new Gson();

    @Override
    public void init() throws ServletException {
        try {
            productDAO = new ProductDAO(new PortableProductCatalog(getServletContext()));
        } catch (Exception e) {
            throw new ServletException("Unable to initialize the portable product catalog", e);
        }
    }

    private void setCorsHeaders(HttpServletResponse resp) {
        resp.setHeader("Access-Control-Allow-Origin", "*");
        resp.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        resp.setHeader("Access-Control-Allow-Headers", "Content-Type");
    }

    @Override
    protected void doOptions(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        setCorsHeaders(resp);
        resp.setStatus(HttpServletResponse.SC_OK);
    }

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        setCorsHeaders(resp);
        resp.setContentType("application/json;charset=UTF-8");

        String pathInfo = req.getPathInfo();
        if (pathInfo != null && pathInfo.length() > 1) {
            String pathId = pathInfo.substring(1);
            try {
                int productId = Integer.parseInt(pathId);
                Product product = productDAO.getProductById(productId);
                if (product != null) {
                    resp.getWriter().write(gson.toJson(product));
                } else {
                    resp.setStatus(HttpServletResponse.SC_NOT_FOUND);
                    resp.getWriter().write(gson.toJson(new JsonObject()));
                }
                return;
            } catch (NumberFormatException ignored) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                resp.getWriter().write(gson.toJson(new JsonObject()));
                return;
            }
        }

        List<Product> products = productDAO.getAllProducts();
        resp.getWriter().write(gson.toJson(products));
    }

    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        setCorsHeaders(resp);
        resp.setContentType("application/json;charset=UTF-8");

        String idParam = null;
        String previousIdParam = null;
        String name = null;
        String priceParam = null;
        String category = null;
        String imagePath = null;
        String productDetails = null;

        String contentType = req.getContentType();
        if (contentType != null && contentType.toLowerCase().contains("application/json")) {
            JsonObject body = gson.fromJson(req.getReader(), JsonObject.class);
            if (body != null) {
                if (body.has("id")) idParam = body.get("id").getAsString();
                if (body.has("previousId")) previousIdParam = body.get("previousId").getAsString();
                if (body.has("name")) name = body.get("name").getAsString();
                if (body.has("price")) priceParam = body.get("price").getAsString();
                if (body.has("category")) category = body.get("category").getAsString();
                if (body.has("imagePath")) imagePath = body.get("imagePath").getAsString();
                if (body.has("details")) productDetails = body.get("details").getAsString();
            }
        }

        if (name == null && priceParam == null && category == null && imagePath == null) {
            idParam = req.getParameter("id");
            previousIdParam = req.getParameter("previousId");
            name = req.getParameter("name");
            priceParam = req.getParameter("price");
            category = req.getParameter("category");
            imagePath = req.getParameter("imagePath");
            productDetails = req.getParameter("details");
        }

        if (name == null || priceParam == null || category == null) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write("{\"message\":\"Missing required product fields\"}");
            return;
        }

        double price;
        try {
            price = Double.parseDouble(priceParam);
        } catch (NumberFormatException e) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write("{\"message\":\"Invalid price value\"}");
            return;
        }

        Product product = new Product();
        product.setName(name);
        product.setPrice(price);
        product.setCategory(category);
        product.setImagePath(imagePath != null ? imagePath : "");
        product.setDetails(productDetails != null ? productDetails : "");

        JsonObject responseJson = new JsonObject();

        if (idParam != null && !idParam.isEmpty()) {
            try {
                int productId = Integer.parseInt(idParam);
                int previousProductId = previousIdParam == null || previousIdParam.isEmpty()
                        ? productId
                        : Integer.parseInt(previousIdParam);
                product.setId(productId);
                int savedId = productDAO.saveProduct(product, previousProductId);
                if (savedId > 0) {
                    responseJson.addProperty("success", true);
                    responseJson.addProperty("id", savedId);
                } else {
                    resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
                    responseJson.addProperty("success", false);
                    responseJson.addProperty("message", "Unable to save product");
                }
            } catch (NumberFormatException e) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                responseJson.addProperty("success", false);
                responseJson.addProperty("message", "Invalid product ID");
            }
        } else {
            int insertedId = productDAO.addProduct(product);
            if (insertedId > 0) {
                responseJson.addProperty("success", true);
                responseJson.addProperty("id", insertedId);
            } else {
                resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
                responseJson.addProperty("success", false);
                responseJson.addProperty("message", "Unable to create product");
            }
        }

        resp.getWriter().write(gson.toJson(responseJson));
    }

    @Override
    protected void doDelete(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        setCorsHeaders(resp);
        resp.setContentType("application/json;charset=UTF-8");

        String pathInfo = req.getPathInfo();
        if (pathInfo == null || pathInfo.length() <= 1) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write("{\"message\":\"Product ID is required\"}");
            return;
        }

        try {
            int productId = Integer.parseInt(pathInfo.substring(1));
            boolean deleted = productDAO.deleteProduct(productId);
            JsonObject responseJson = new JsonObject();
            responseJson.addProperty("success", deleted);
            if (!deleted) {
                resp.setStatus(HttpServletResponse.SC_NOT_FOUND);
                responseJson.addProperty("message", "Product not found");
            }
            resp.getWriter().write(gson.toJson(responseJson));
        } catch (NumberFormatException e) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write("{\"message\":\"Invalid product ID\"}");
        }
    }
}
