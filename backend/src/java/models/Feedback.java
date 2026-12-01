package models;

import java.sql.Timestamp;

public class Feedback {
    private int id;
    private String name;
    private String email;
    private int rating;
    private String message;
    private Timestamp createdAt;

    public Feedback() {}

    public Feedback(int id, String name, String email, int rating, String message, Timestamp createdAt) {
        this.id = id;
        this.name = name;
        this.email = email;
        this.rating = rating;
        this.message = message;
        this.createdAt = createdAt;
    }

    // Getters and setters
    public int getId() { return id; }
    public void setId(int id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public int getRating() { return rating; }
    public void setRating(int rating) { this.rating = rating; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public Timestamp getCreatedAt() { return createdAt; }
    public void setCreatedAt(Timestamp createdAt) { this.createdAt = createdAt; }
}