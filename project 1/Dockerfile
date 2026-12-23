FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
COPY .mvn .mvn
COPY mvnw .
COPY src src
RUN chmod +x mvnw && ./mvnw clean package -DskipTests

FROM eclipse-temurin:17-jre-jammy
WORKDIR /app
COPY --from=build /app/target/medreminder-system.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-Dspring.profiles.active=h2", "-jar", "app.jar"]
