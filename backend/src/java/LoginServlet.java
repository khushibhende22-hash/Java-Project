import java.io.*;
import javax.servlet.*;
import javax.servlet.annotation.WebServlet;
import javax.servlet.http.*;
import dao.UserDAO;
import models.User;

@WebServlet("/LoginServlet")
public class LoginServlet extends HttpServlet {

protected void doPost(HttpServletRequest request, HttpServletResponse response)
throws ServletException, IOException {

String email = request.getParameter("email");
String password = request.getParameter("password");

UserDAO userDAO = new UserDAO();
User user = userDAO.loginUser(email, password);

if(user != null){

// login success → shop page
HttpSession session = request.getSession();
session.setAttribute("user", user);
response.sendRedirect(request.getContextPath() + "/../frontend/src/screens/shop.html");

}else{

response.getWriter().println("Login Failed");

}

}
}