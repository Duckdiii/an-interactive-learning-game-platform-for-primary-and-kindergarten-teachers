FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY backend/pom.xml .
RUN mvn -B -q dependency:go-offline
COPY backend/src src
RUN mvn -B -q -Dmaven.test.skip=true package

FROM eclipse-temurin:21-jre
RUN useradd --system --uid 10001 app && mkdir -p /data/media && chown app /data/media
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
USER app
EXPOSE 8080
# Giữ nguyên fat jar: LessonParserProcess chạy tiến trình con từ chính file jar này.
# -Xmx đặt ở đây (không dùng JAVA_TOOL_OPTIONS) để chừa RAM cho tiến trình con trên máy 2 GB.
ENTRYPOINT ["java", "-Xmx768m", "-jar", "app.jar"]
