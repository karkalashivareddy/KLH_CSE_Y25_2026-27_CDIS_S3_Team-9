# maven:3.9.11-eclipse-temurin-25
FROM maven@sha256:407c4423cec0cf2981055bc2c6c0dc211d9605b6669279b95997f2d1c7e91e2c AS build
WORKDIR /workspace
COPY pom.xml .
RUN for attempt in 1 2 3 4 5; do \
      mvn -B -ntp dependency:go-offline && exit 0; \
      if [ "$attempt" -eq 5 ]; then exit 1; fi; \
      sleep $((attempt * 10)); \
    done
COPY src ./src
RUN mvn -q -ntp verify

# eclipse-temurin:25.0.5_8-jre-alpine-3.24
FROM eclipse-temurin@sha256:e1898fd6a11fc965a994d8ace186fd3585aeb636cf8f05f47a723fcfee0b0918
RUN apk upgrade --no-cache
RUN addgroup -S app && adduser -S -G app app
WORKDIR /app
COPY --from=build /workspace/target/cloudresilience-api-0.1.0-SNAPSHOT.jar app.jar
USER app
ENV MANAGEMENT_SERVER_PORT=8081
EXPOSE 8080 8081
HEALTHCHECK --interval=30s --timeout=3s --start-period=30s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8081/actuator/health/liveness || exit 1
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]
