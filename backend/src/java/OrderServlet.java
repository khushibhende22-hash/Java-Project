import java.io.IOException;
import java.util.List;
import javax.servlet.ServletException;
import javax.servlet.annotation.WebServlet;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import com.google.gson.Gson;
import dao.OrderDAO;
import models.Order;

@WebServlet("/api/orders/*")
public class OrderServlet extends HttpServlet {

    private OrderDAO orderDAO = new OrderDAO();
    private Gson gson = new Gson();

    private void setCorsHeaders(HttpServletResponse resp) {
        resp.setHeader("Access-Control-Allow-Origin", "*");
        resp.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
        resp.setHeader("Access-Control-Allow-Headers", "Content-Type");
    }

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        setCorsHeaders(resp);
        resp.setContentType("application/json;charset=UTF-8");

        List<Order> orders = orderDAO.getAllOrders();
        String json = gson.toJson(orders);

        resp.getWriter().write(json);
    }

    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        setCorsHeaders(resp);
        String userIdStr = req.getParameter("userId");
        String customerName = req.getParameter("customerName");
        String customerEmail = req.getParameter("customerEmail");
        String totalStr = req.getParameter("total");
        String itemsJson = req.getParameter("items");

        try {
            int userId = 0;
            if (userIdStr != null && !userIdStr.isEmpty()) {
                userId = Integer.parseInt(userIdStr);
            }
            double total = Double.parseDouble(totalStr);
            java.lang.reflect.Type itemListType = new com.google.gson.reflect.TypeToken<java.util.List<models.OrderItem>>() {}.getType();
            java.util.List<models.OrderItem> items = gson.fromJson(itemsJson, itemListType);

            Order order = new Order();
            order.setUserId(userId);
            order.setCustomerName(customerName);
            order.setCustomerEmail(customerEmail);
            order.setTotal(total);
            order.setItems(items);

            boolean success = orderDAO.createOrder(order);
            resp.setContentType("application/json;charset=UTF-8");
            resp.getWriter().write("{\"success\":" + success + "}");
        } catch (NumberFormatException e) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write("{\"error\":\"Invalid order data\"}");
        }
    }

    @Override
    protected void doDelete(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        setCorsHeaders(resp);
        String pathInfo = req.getPathInfo();
        if (pathInfo != null && pathInfo.length() > 1) {
            try {
                int orderId = Integer.parseInt(pathInfo.substring(1));
                boolean success = orderDAO.deleteOrder(orderId);

                resp.setContentType("application/json;charset=UTF-8");
                resp.getWriter().write("{\"success\":" + success + "}");

            } catch (NumberFormatException e) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                resp.getWriter().write("{\"error\":\"Invalid order ID\"}");
            }
        } else {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.getWriter().write("{\"error\":\"Order ID required\"}");
        }
    }

    @Override
    protected void doOptions(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        setCorsHeaders(resp);
        resp.setStatus(HttpServletResponse.SC_OK);
    }
}