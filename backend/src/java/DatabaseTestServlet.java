import java.io.IOException;
import java.sql.Connection;
import javax.servlet.ServletException;
import javax.servlet.annotation.WebServlet;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import utils.DatabaseConnection;

@WebServlet("/test-db")
public class DatabaseTestServlet extends HttpServlet {

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
       resp.setHeader("Access-Control-Allow-Origin", "*");
       resp.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
       
        resp.setContentType("text/plain;charset=UTF-8");

        try {
            Connection conn = DatabaseConnection.getConnection();
            if (conn != null && !conn.isClosed()) {
                resp.getWriter().write("Database connection successful!");
                DatabaseConnection.closeConnection(conn);
            } else {
                resp.getWriter().write("Database connection failed!");
            }
        } catch (Exception e) {
            resp.getWriter().write("Database connection error: " + e.getMessage());
            e.printStackTrace();
        }
    }
}