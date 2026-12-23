#  MedReminder System

##  About the Project

MedReminder System is a web-based medicine management and reminder application developed to help users manage their medications, maintain regular medicine schedules, and track their medication history.

The application provides a simple interface to manage medicines, monitor medication status, view adherence statistics, and maintain doctor notes.

##  Features

- **User Management:** Manage user information.
- **Medicine Management:** Add, view, and delete medicines.
- **Medicine Scheduling:** Maintain medicine timings and date ranges.
- **Schedule Conflict Detection:** Detect overlapping medicine schedules at the same time.
- **Medicine Tracking:** Mark medicines as Taken, Missed, Skipped, or Pending.
- **Medication History:** View medicine tracking records.
- **Dashboard:** View medication statistics and adherence percentage.
- **Doctor Notes:** Store and manage doctor-related notes.
- **Symptom Tracking:** Record symptoms and their severity.
- **Notifications:** Browser-based medication notification functionality.

## 🛠️ Technologies Used

### Frontend
- HTML5
- CSS3
- JavaScript

### Backend
- Java 17
- Spring Boot
- Spring Web MVC
- Spring Data JPA
- Hibernate
- Lombok

### Database
- MySQL

### Build Tool
- Apache Maven

##  Project Architecture

The project follows a layered architecture:

- **Controller Layer:** Handles HTTP requests and REST APIs.
- **Service Layer:** Handles application business logic.
- **Repository Layer:** Manages database operations.
- **Model Layer:** Defines application entities.
- **Frontend Layer:** Provides the user interface using HTML, CSS, and JavaScript.

##  Database Structure

The application uses MySQL to store application data.

Main database entities include:

- Users
- Medicines
- Medicine Logs
- Doctor Notes
- Symptom Logs

## ⚙️ Installation and Setup

### Prerequisites

Make sure you have installed:

- Java JDK 17
- MySQL Server
- Apache Maven
- Visual Studio Code or Spring Tool Suite

### Step 1: Clone the Repository

```bash
git clone https://github.com/SushmaSB2004/MedReminder-System.git
```

### Step 2: Open the Project

Open the downloaded project folder in VS Code.

### Step 3: Configure MySQL

Create a database named:

```sql
CREATE DATABASE medreminder_db;
```

### Step 4: Configure Database Connection

Update `src/main/resources/application.properties` with your MySQL credentials.

```properties
spring.datasource.url=jdbc:mysql://localhost:3306/medreminder_db
spring.datasource.username=root
spring.datasource.password=YOUR_PASSWORD

spring.jpa.hibernate.ddl-auto=update
spring.jpa.show-sql=true

server.port=8080
```

Use environment variables or another secure method for database credentials. Do not commit passwords to GitHub.

### Step 5: Run the Application

Using Maven:

```bash
mvn spring-boot:run
```

### Step 6: Access the Application

Open your browser:

```text
http://localhost:8080
```

## 📂 Project Structure

```text
MedReminder-System/
│
├── src/
│   ├── main/
│   │   ├── java/
│   │   │   └── com/medreminder/
│   │   │       ├── controller/
│   │   │       ├── model/
│   │   │       ├── repository/
│   │   │       └── service/
│   │   │
│   │   └── resources/
│   │       ├── static/
│   │       │   ├── css/
│   │       │   ├── js/
│   │       │   └── HTML pages
│   │       └── application.properties
│   │
│   └── test/
│
├── pom.xml
├── schema.sql
└── README.md
```

## 🎯 Project Objective

The main objective of this project is to simplify medication management by providing an organized platform to schedule medicines, track medication history, and monitor adherence.

## 👩‍💻 Developed By

**Aspiring Full Stack Java Developer**

**Technologies:** Java | Spring Boot | MySQL | HTML | CSS | JavaScript

---

⭐ If you find this project useful, feel free to explore the repository!
